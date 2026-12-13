import { createContext, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { mergeRemoteMistakesWithLocal } from "../data/mistakes";
import {
  computeStatsAndProgress,
  getQuizVerseUser,
  getQuizVerseUserKey,
  getRawQuizVerseUser,
  mergeProfileWithLocalData,
  mergeQuizAttempts,
  recoverLocalQuizAttempts,
  saveQuizVerseUser,
  setActiveQuizVerseUserId,
} from "../data/profile";
import {
  getSyncQueue,
  processSyncQueue,
  recoverSyncQueue,
  registerOnlineSyncListener,
} from "../data/syncQueue";
import { classifyAuthError } from "../lib/authErrors";
import { fetchUserMistakes } from "../lib/mistakesService";
import { fetchUserProfile } from "../lib/profileService";
import { fetchUserQuizAttempts } from "../lib/quizService";
import { isSupabaseConfigured, supabase, supabaseConfigError } from "../lib/supabaseClient";

function getMissingConfigError() {
  return classifyAuthError(null, {
    isConfigured: false,
    configError: supabaseConfigError,
  });
}

// Shares the authenticated Supabase session, auth helpers, Supabase profile loading state,
// and scoped local student profile with every screen in the application.
export const UserContext = createContext({
  session: null,
  authUser: null,
  user: null,
  setUser: () => {},
  isAuthConfigured: Boolean(supabase && isSupabaseConfigured),
  authError: null,
  clearAuthError: () => {},
  authLoading: false,
  profileLoading: false,
  profileError: null,
  syncStatus: "idle",
  syncError: null,
  queueCorrupted: false,
  pendingSyncCount: 0,
  retrySync: async () => ({ ok: false, error: null }),
  recoverCorruptedSyncQueue: async () => ({ ok: false, error: null }),
  retryProfileLoad: async () => ({ data: null, exists: false, error: null }),
  signIn: async () => ({ data: null, error: getMissingConfigError() }),
  signUp: async () => ({ data: null, error: getMissingConfigError() }),
  signOut: async () => ({ error: getMissingConfigError() }),
});

export function UserProvider({ children }) {
  const { pathname, search } = useLocation();
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(() => Boolean(supabase));
  const [authError, setAuthError] = useState(() =>
    !supabase ? getMissingConfigError().message : null,
  );
  const [user, setUserState] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState(null);
  const [syncStatus, setSyncStatus] = useState("idle");
  const [syncError, setSyncError] = useState(null);
  const [queueCorrupted, setQueueCorrupted] = useState(false);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const mountedRef = useRef(true);
  const activeUserIdRef = useRef(null);
  const lastRawUserRef = useRef(null);
  const profileRequestIdRef = useRef(0);
  const syncRequestIdRef = useRef(0);
  const activeUserSyncRef = useRef(null);
  const hasConfirmedRemoteProfileRef = useRef(false);
  const remoteProfileRef = useRef(null);

  const authUserId = session?.user?.id ?? null;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      profileRequestIdRef.current += 1;
      syncRequestIdRef.current += 1;
      activeUserSyncRef.current = null;
    };
  }, []);

  const readPendingCountSafely = useCallback((userId) => {
    try {
      const queue = getSyncQueue(userId);
      return { count: queue.length, queue, error: null, unrecoverable: false };
    } catch (queueError) {
      if (queueError?.canAutoRepair) {
        try {
          recoverSyncQueue(userId, { allowQuarantineUnreadable: false });
          const repairedQueue = getSyncQueue(userId);
          return {
            count: repairedQueue.length,
            queue: repairedQueue,
            error: null,
            unrecoverable: false,
            repaired: true,
          };
        } catch (repairError) {
          return {
            count: 0,
            queue: null,
            error:
              repairError instanceof Error
                ? repairError
                : new Error("Pending sync queue data is corrupted."),
            unrecoverable: Boolean(repairError?.unrecoverable),
          };
        }
      }
      return {
        count: 0,
        queue: null,
        error:
          queueError instanceof Error
            ? queueError
            : new Error("Pending sync queue data is corrupted."),
        unrecoverable: Boolean(queueError?.unrecoverable),
      };
    }
  }, []);

  const synchronizeUserData = useCallback(
    async (userId, baseRemoteProfile) => {
      const normalizedUserId = typeof userId === "string" && userId.trim() ? userId.trim() : null;
      if (!normalizedUserId || !baseRemoteProfile) {
        return { ok: false, error: null };
      }

      const activeRun = activeUserSyncRef.current;
      if (activeRun && activeRun.userId === normalizedUserId) {
        activeRun.resyncRequested = true;
        activeRun.baseRemoteProfile = baseRemoteProfile;
        return activeRun.promise;
      }

      const syncRequestId = ++syncRequestIdRef.current;
      const isCurrentSync = () =>
        mountedRef.current &&
        activeUserIdRef.current === normalizedUserId &&
        syncRequestIdRef.current === syncRequestId;

      const syncEntry = {
        userId: normalizedUserId,
        baseRemoteProfile,
        resyncRequested: false,
        promise: null,
      };

      const runSyncLoop = async () => {
        const MAX_FOLLOWUP_PASSES = 3;
        let pass = 0;

        while (true) {
          pass += 1;
          syncEntry.resyncRequested = false;
          const activeBaseProfile = syncEntry.baseRemoteProfile;

          if (!isCurrentSync()) {
            return { ok: false, error: null, cancelled: true };
          }

          setSyncStatus("syncing");
          setSyncError(null);
          setQueueCorrupted(false);

          const initialQueueState = readPendingCountSafely(normalizedUserId);
          if (!isCurrentSync()) {
            return { ok: false, error: null, cancelled: true };
          }
          if (initialQueueState.error) {
            setSyncStatus("error");
            setSyncError(initialQueueState.error.message);
            setQueueCorrupted(Boolean(initialQueueState.unrecoverable));
            return { ok: false, error: initialQueueState.error };
          }
          setPendingSyncCount(initialQueueState.count);

          const [attemptsRes, mistakesRes] = await Promise.all([
            fetchUserQuizAttempts(normalizedUserId),
            fetchUserMistakes(normalizedUserId),
          ]);

          if (!isCurrentSync()) {
            return { ok: false, error: null, cancelled: true };
          }

          if (attemptsRes.error || mistakesRes.error) {
            const afterRecovery = readPendingCountSafely(normalizedUserId);
            if (!isCurrentSync()) {
              return { ok: false, error: null, cancelled: true };
            }
            if (afterRecovery.error) {
              setSyncStatus("error");
              setSyncError(afterRecovery.error.message);
              setQueueCorrupted(Boolean(afterRecovery.unrecoverable));
              return { ok: false, error: afterRecovery.error };
            }
            setPendingSyncCount(afterRecovery.count);
            const fetchError = attemptsRes.error || mistakesRes.error;
            setSyncStatus("error");
            setSyncError(fetchError.message || "Could not load your latest quiz data from Supabase.");
            return { ok: false, error: fetchError };
          }

          try {
            const currentLocal = getQuizVerseUser(normalizedUserId);
            recoverLocalQuizAttempts(normalizedUserId, currentLocal?.quizHistory, attemptsRes.data);
          } catch (recoverError) {
            const afterRecovery = readPendingCountSafely(normalizedUserId);
            setSyncStatus("error");
            setSyncError(
              recoverError instanceof Error
                ? recoverError.message
                : "Could not inspect pending quiz queue.",
            );
            setQueueCorrupted(Boolean(afterRecovery.unrecoverable));
            return { ok: false, error: recoverError };
          }

          const preFlushQueueState = readPendingCountSafely(normalizedUserId);
          if (!isCurrentSync()) {
            return { ok: false, error: null, cancelled: true };
          }
          if (preFlushQueueState.error) {
            setSyncStatus("error");
            setSyncError(preFlushQueueState.error.message);
            setQueueCorrupted(Boolean(preFlushQueueState.unrecoverable));
            return { ok: false, error: preFlushQueueState.error };
          }

          let finalAttempts = attemptsRes.data;
          let finalMistakes = mistakesRes.data;

          if (preFlushQueueState.count > 0) {
            const queueResult = await processSyncQueue(normalizedUserId, {
              shouldContinue: isCurrentSync,
            });

            if (!isCurrentSync() || queueResult.cancelled) {
              return { ok: false, error: null, cancelled: true };
            }

            const postFlushQueueState = readPendingCountSafely(normalizedUserId);
            if (postFlushQueueState.error) {
              setSyncStatus("error");
              setSyncError(postFlushQueueState.error.message);
              setQueueCorrupted(Boolean(postFlushQueueState.unrecoverable));
              return { ok: false, error: postFlushQueueState.error };
            }
            setPendingSyncCount(postFlushQueueState.count);

            if (!queueResult.ok) {
              const latestLocal = getQuizVerseUser(normalizedUserId);
              const partialHistory = mergeQuizAttempts(finalAttempts, latestLocal?.quizHistory);
              const { subjectProgress, stats } = computeStatsAndProgress(partialHistory);
              const partialMistakes = mergeRemoteMistakesWithLocal(
                finalMistakes,
                latestLocal?.mistakes,
                postFlushQueueState.queue,
                { remoteAuthoritative: true },
              );
              const partialMerged = mergeProfileWithLocalData(activeBaseProfile, {
                ...latestLocal,
                quizHistory: partialHistory,
                subjectProgress,
                stats,
                mistakes: partialMistakes,
              });

              try {
                saveQuizVerseUser(partialMerged, normalizedUserId);
                lastRawUserRef.current = getRawQuizVerseUser(normalizedUserId);
                setUserState(partialMerged);
              } catch (storageError) {
                console.error("Could not cache partially synced profile:", storageError);
              }

              const syncErr =
                queueResult.error || new Error("Some pending quiz changes could not be synchronized.");
              setSyncStatus("error");
              setSyncError(syncErr.message);
              return { ok: false, error: syncErr };
            }

            const [refreshedAttemptsRes, refreshedMistakesRes] = await Promise.all([
              fetchUserQuizAttempts(normalizedUserId),
              fetchUserMistakes(normalizedUserId),
            ]);

            if (!isCurrentSync()) {
              return { ok: false, error: null, cancelled: true };
            }

            if (refreshedAttemptsRes.error || refreshedMistakesRes.error) {
              const refreshErr = refreshedAttemptsRes.error || refreshedMistakesRes.error;
              setSyncStatus("error");
              setSyncError(
                refreshErr.message || "Synchronized changes, but could not refresh latest data.",
              );
              return { ok: false, error: refreshErr };
            }

            finalAttempts = refreshedAttemptsRes.data;
            finalMistakes = refreshedMistakesRes.data;
          }

          const finalQueueState = readPendingCountSafely(normalizedUserId);
          if (!isCurrentSync()) {
            return { ok: false, error: null, cancelled: true };
          }
          if (finalQueueState.error) {
            setSyncStatus("error");
            setSyncError(finalQueueState.error.message);
            setQueueCorrupted(Boolean(finalQueueState.unrecoverable));
            return { ok: false, error: finalQueueState.error };
          }

          const latestLocal = getQuizVerseUser(normalizedUserId);
          const mergedHistory = mergeQuizAttempts(finalAttempts, latestLocal?.quizHistory);
          const { subjectProgress, stats } = computeStatsAndProgress(mergedHistory);
          const mergedMistakes = mergeRemoteMistakesWithLocal(
            finalMistakes,
            latestLocal?.mistakes,
            finalQueueState.queue,
            { remoteAuthoritative: true },
          );
          const mergedUser = mergeProfileWithLocalData(activeBaseProfile, {
            ...latestLocal,
            quizHistory: mergedHistory,
            subjectProgress,
            stats,
            mistakes: mergedMistakes,
          });

          try {
            saveQuizVerseUser(mergedUser, normalizedUserId);
            lastRawUserRef.current = getRawQuizVerseUser(normalizedUserId);
          } catch (storageError) {
            if (!isCurrentSync()) {
              return { ok: false, error: null, cancelled: true };
            }
            const err =
              storageError instanceof Error
                ? storageError
                : new Error("Could not save synchronized quiz data to browser storage.");
            setUserState(mergedUser);
            setPendingSyncCount(finalQueueState.count);
            setSyncStatus("error");
            setSyncError(err.message);
            return { ok: false, error: err };
          }

          setUserState(mergedUser);
          setPendingSyncCount(finalQueueState.count);

          if ((syncEntry.resyncRequested || finalQueueState.count > 0) && pass < MAX_FOLLOWUP_PASSES) {
            continue;
          }

          if (finalQueueState.count > 0) {
            setSyncStatus("idle");
            setSyncError(null);
            return { ok: false, error: null };
          }

          setSyncStatus("synced");
          setSyncError(null);
          return { ok: true, error: null };
        }
      };

      syncEntry.promise = runSyncLoop().finally(() => {
        if (activeUserSyncRef.current === syncEntry) {
          activeUserSyncRef.current = null;
        }
      });
      activeUserSyncRef.current = syncEntry;

      return syncEntry.promise;
    },
    [readPendingCountSafely],
  );

  const loadUserProfile = useCallback(
    async (userId) => {
      const normalizedUserId = typeof userId === "string" && userId.trim() ? userId.trim() : null;
      if (!normalizedUserId) {
        return { data: null, exists: false, error: null };
      }

      const requestId = ++profileRequestIdRef.current;
      setProfileLoading(true);
      setProfileError(null);

      try {
        const { data, exists, error } = await fetchUserProfile(normalizedUserId);

        if (
          !mountedRef.current ||
          activeUserIdRef.current !== normalizedUserId ||
          profileRequestIdRef.current !== requestId
        ) {
          return { data: null, exists: false, error: null };
        }

        if (error) {
          hasConfirmedRemoteProfileRef.current = false;
          remoteProfileRef.current = null;
          setProfileError(error.message || "Could not load your profile from Supabase.");
          setProfileLoading(false);
          return { data: null, exists: false, error };
        }

        if (!exists || !data) {
          hasConfirmedRemoteProfileRef.current = false;
          remoteProfileRef.current = null;
          setUserState(null);
          setProfileError(null);
          setProfileLoading(false);
          return { data: null, exists: false, error: null };
        }

        const localUser = getQuizVerseUser(normalizedUserId);
        const mergedProfile = mergeProfileWithLocalData(data, localUser);
        hasConfirmedRemoteProfileRef.current = true;
        remoteProfileRef.current = data;

        try {
          saveQuizVerseUser(mergedProfile, normalizedUserId);
          lastRawUserRef.current = getRawQuizVerseUser(normalizedUserId);
        } catch (storageError) {
          console.error("Could not cache Supabase profile in localStorage:", storageError);
        }

        setUserState(mergedProfile);
        setProfileError(null);
        setProfileLoading(false);

        void synchronizeUserData(normalizedUserId, data);

        return { data: mergedProfile, exists: true, error: null };
      } catch (unexpectedError) {
        if (
          !mountedRef.current ||
          activeUserIdRef.current !== normalizedUserId ||
          profileRequestIdRef.current !== requestId
        ) {
          return { data: null, exists: false, error: null };
        }

        const errorMessage =
          unexpectedError instanceof Error && unexpectedError.message
            ? unexpectedError.message
            : "Unexpected error loading your profile.";
        hasConfirmedRemoteProfileRef.current = false;
        remoteProfileRef.current = null;
        setProfileError(errorMessage);
        setProfileLoading(false);
        return { data: null, exists: false, error: new Error(errorMessage) };
      }
    },
    [synchronizeUserData],
  );

  const applySession = useCallback(
    (nextSession) => {
      const nextUserId = nextSession?.user?.id ?? null;
      setSession(nextSession ?? null);

      if (nextUserId !== activeUserIdRef.current) {
        profileRequestIdRef.current += 1;
        syncRequestIdRef.current += 1;
        activeUserSyncRef.current = null;
        activeUserIdRef.current = nextUserId;
        hasConfirmedRemoteProfileRef.current = false;
        remoteProfileRef.current = null;
        setActiveQuizVerseUserId(nextUserId);
        lastRawUserRef.current = getRawQuizVerseUser(nextUserId);
        setUserState(null);
        setProfileError(null);
        setSyncStatus("idle");
        setSyncError(null);
        setQueueCorrupted(false);
        setPendingSyncCount(0);

        if (nextUserId) {
          void loadUserProfile(nextUserId);
        } else {
          setProfileLoading(false);
        }
      }
    },
    [loadUserProfile],
  );

  const retryProfileLoad = useCallback(async () => {
    const currentUserId = activeUserIdRef.current;
    if (!currentUserId) {
      return { data: null, exists: false, error: null };
    }
    return loadUserProfile(currentUserId);
  }, [loadUserProfile]);

  const retrySync = useCallback(async () => {
    const currentUserId = activeUserIdRef.current;
    if (!currentUserId) {
      return { ok: false, error: new Error("Cannot synchronize without an authenticated user.") };
    }
    if (!hasConfirmedRemoteProfileRef.current || !remoteProfileRef.current) {
      const profileResult = await loadUserProfile(currentUserId);
      if (profileResult.error || !profileResult.exists) {
        return {
          ok: false,
          error: profileResult.error || new Error("Profile is not loaded yet."),
        };
      }
      return { ok: true, error: null };
    }
    return synchronizeUserData(currentUserId, remoteProfileRef.current);
  }, [loadUserProfile, synchronizeUserData]);

  const recoverCorruptedSyncQueue = useCallback(async () => {
    const currentUserId = activeUserIdRef.current;
    if (!currentUserId) {
      return { ok: false, error: new Error("Cannot recover sync queue without an authenticated user.") };
    }
    try {
      const recovery = recoverSyncQueue(currentUserId, { allowQuarantineUnreadable: true });
      setQueueCorrupted(false);
      setPendingSyncCount(recovery.recoveredCount || 0);
      setSyncError(null);
      return retrySync();
    } catch (recoveryError) {
      const err =
        recoveryError instanceof Error
          ? recoveryError
          : new Error("Could not recover pending sync queue.");
      setSyncStatus("error");
      setSyncError(err.message);
      return { ok: false, error: err };
    }
  }, [retrySync]);

  const retrySyncRef = useRef(retrySync);
  retrySyncRef.current = retrySync;

  useEffect(() => {
    if (!authUserId || typeof window === "undefined") {
      return undefined;
    }

    return registerOnlineSyncListener(window, {
      userId: authUserId,
      shouldSync: (listenerUserId) =>
        mountedRef.current &&
        activeUserIdRef.current === listenerUserId &&
        (typeof navigator === "undefined" || navigator.onLine !== false),
      onOnline: () => {
        void Promise.resolve(retrySyncRef.current()).catch(() => {});
      },
    });
  }, [authUserId]);

  const syncUserFromStorage = useCallback(
    (event) => {
      const currentUserId = activeUserIdRef.current;
      if (!currentUserId) {
        lastRawUserRef.current = null;
        setUserState((previous) => (previous === null ? previous : null));
        setPendingSyncCount(0);
        return;
      }

      if (!hasConfirmedRemoteProfileRef.current) {
        lastRawUserRef.current = getRawQuizVerseUser(currentUserId);
        return;
      }

      const expectedUserKey = getQuizVerseUserKey(currentUserId);
      if (
        event?.type === "storage" &&
        event.key !== null &&
        event.key !== expectedUserKey &&
        event.key !== `quizVerseSyncQueue_${currentUserId}`
      ) {
        return;
      }

      const raw = getRawQuizVerseUser(currentUserId);
      if (raw !== lastRawUserRef.current) {
        lastRawUserRef.current = raw;
        const storedUser = getQuizVerseUser(currentUserId);
        if (storedUser?.name) {
          setUserState(storedUser);
        }
      }

      const queueState = readPendingCountSafely(currentUserId);
      if (queueState.error) {
        setSyncStatus("error");
        setSyncError(queueState.error.message);
        setQueueCorrupted(Boolean(queueState.unrecoverable));
      } else {
        setQueueCorrupted(false);
        setPendingSyncCount(queueState.count);
        if (queueState.count > 0) {
          setSyncStatus((previous) => (previous === "synced" ? "idle" : previous));
        }
      }
    },
    [readPendingCountSafely],
  );

  const setUser = useCallback((nextUser) => {
    if (activeUserIdRef.current && nextUser?.name) {
      hasConfirmedRemoteProfileRef.current = true;
      remoteProfileRef.current = nextUser;
    } else if (!nextUser) {
      hasConfirmedRemoteProfileRef.current = false;
      remoteProfileRef.current = null;
    }
    setUserState(nextUser);
  }, []);

  // Keep lastRawUserRef synchronized after state commits instead of mutating inside a state updater.
  useEffect(() => {
    lastRawUserRef.current = getRawQuizVerseUser(authUserId);
  }, [authUserId, user]);

  // Keep the scoped local app user synced across navigation, browser back/forward cache,
  // and cross-tab storage updates while profile/quiz data still lives locally.
  useEffect(() => {
    syncUserFromStorage();
  }, [pathname, search, syncUserFromStorage]);

  useEffect(() => {
    window.addEventListener("pageshow", syncUserFromStorage);
    window.addEventListener("storage", syncUserFromStorage);
    return () => {
      window.removeEventListener("pageshow", syncUserFromStorage);
      window.removeEventListener("storage", syncUserFromStorage);
    };
  }, [syncUserFromStorage]);

  const clearAuthError = useCallback(() => {
    if (!supabase) return;
    setAuthError(null);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setAuthError(getMissingConfigError().message);
      applySession(null);
      setAuthLoading(false);
      return;
    }

    let mounted = true;
    let authEventHandled = false;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      authEventHandled = true;
      if (nextSession) {
        setAuthError(null);
      }
      applySession(nextSession ?? null);
      setAuthLoading(false);
    });

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!mounted) return;
        if (error) {
          console.error("Failed to restore authentication session:", error.message);
          setAuthError(
            classifyAuthError(error, { action: "session", isConfigured: true }).message,
          );
        }
        if (!authEventHandled) {
          applySession(data?.session ?? null);
        }
        setAuthLoading(false);
      })
      .catch((error) => {
        if (!mounted) return;
        console.error("Unexpected authentication initialization error:", error);
        setAuthError(
          classifyAuthError(error, { action: "session", isConfigured: true }).message,
        );
        if (!authEventHandled) {
          applySession(null);
        }
        setAuthLoading(false);
      });

    return () => {
      mounted = false;
      subscription?.unsubscribe();
    };
  }, [applySession]);

  const signIn = useCallback(
    async (email, password) => {
      if (!supabase) {
        const configErr = getMissingConfigError();
        setAuthError(configErr.message);
        return { data: null, error: configErr };
      }
      setAuthError(null);
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          return {
            data,
            error: classifyAuthError(error, { action: "signin", isConfigured: true }),
          };
        }
        if (data?.session) {
          applySession(data.session);
        }
        return { data, error: null };
      } catch (unexpectedError) {
        return {
          data: null,
          error: classifyAuthError(unexpectedError, { action: "signin", isConfigured: true }),
        };
      }
    },
    [applySession],
  );

  const signUp = useCallback(
    async (email, password) => {
      if (!supabase) {
        const configErr = getMissingConfigError();
        setAuthError(configErr.message);
        return { data: null, error: configErr };
      }
      setAuthError(null);
      try {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (error) {
          return {
            data,
            error: classifyAuthError(error, { action: "signup", isConfigured: true }),
          };
        }
        if (data?.session) {
          applySession(data.session);
        }
        return { data, error: null };
      } catch (unexpectedError) {
        return {
          data: null,
          error: classifyAuthError(unexpectedError, { action: "signup", isConfigured: true }),
        };
      }
    },
    [applySession],
  );

  const signOut = useCallback(async () => {
    if (!supabase) {
      return { error: getMissingConfigError() };
    }
    try {
      const { error } = await supabase.auth.signOut();
      if (!error) {
        setAuthError(null);
        applySession(null);
        return { error: null };
      }
      return {
        error: classifyAuthError(error, { action: "signout", isConfigured: true }),
      };
    } catch (unexpectedError) {
      return {
        error: classifyAuthError(unexpectedError, { action: "signout", isConfigured: true }),
      };
    }
  }, [applySession]);

  const isAuthConfigured = Boolean(supabase && isSupabaseConfigured);

  const value = useMemo(
    () => ({
      session,
      authUser: session?.user ?? null,
      user,
      setUser,
      isAuthConfigured,
      authError,
      clearAuthError,
      authLoading,
      profileLoading,
      profileError,
      syncStatus,
      syncError,
      queueCorrupted,
      pendingSyncCount,
      retrySync,
      recoverCorruptedSyncQueue,
      retryProfileLoad,
      signIn,
      signUp,
      signOut,
    }),
    [
      session,
      user,
      setUser,
      isAuthConfigured,
      authError,
      clearAuthError,
      authLoading,
      profileLoading,
      profileError,
      syncStatus,
      syncError,
      queueCorrupted,
      pendingSyncCount,
      retrySync,
      recoverCorruptedSyncQueue,
      retryProfileLoad,
      signIn,
      signUp,
      signOut,
    ],
  );

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
}
