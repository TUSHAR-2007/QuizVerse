import { useContext } from "react";
import { UserContext } from "../context/UserContext";

export default function SyncStatusBanner({ compact = false }) {
  const {
    syncStatus,
    syncError,
    queueCorrupted,
    pendingSyncCount,
    retrySync,
    recoverCorruptedSyncQueue,
  } = useContext(UserContext);

  if (syncStatus === "idle" && pendingSyncCount === 0) {
    return null;
  }

  let statusClass = "is-pending";
  let icon = "⏳";
  let title = `Pending sync (${pendingSyncCount})`;
  let detail = "Your latest progress is saved locally and ready to sync.";
  let showRetry = true;

  if (syncStatus === "syncing") {
    statusClass = "is-syncing";
    icon = "🔄";
    title = "Syncing";
    detail = "Updating your quiz history and mistakes with the cloud...";
    showRetry = false;
  } else if (syncStatus === "synced") {
    statusClass = "is-synced";
    icon = "✅";
    title = "Synced";
    detail = "All quiz progress and mistakes are up to date.";
    showRetry = false;
  } else if (syncStatus === "error") {
    statusClass = "is-error";
    icon = "⚠️";
    title = "Sync Error";
    detail =
      syncError ||
      "Could not sync with the cloud right now. Your progress is safely saved on this device.";
    showRetry = true;
  }

  return (
    <div
      className={`sync-status-banner ${statusClass}${compact ? " is-compact" : ""}`}
      role={syncStatus === "error" ? "alert" : "status"}
      aria-live="polite"
    >
      <div className="sync-status-content">
        <span className="sync-status-icon" aria-hidden="true">
          {icon}
        </span>
        <div className="sync-status-text">
          <strong className="sync-status-title">{title}</strong>
          {!compact && <span className="sync-status-detail">{detail}</span>}
          {compact && syncStatus === "error" && (
            <span className="sync-status-detail">Saved locally. Retry when connected.</span>
          )}
        </div>
      </div>
      {showRetry && queueCorrupted && typeof recoverCorruptedSyncQueue === "function" && (
        <button
          type="button"
          className="btn btn-secondary btn-sync-retry"
          onClick={() => void Promise.resolve(recoverCorruptedSyncQueue()).catch(() => {})}
        >
          Recover Queue
        </button>
      )}
      {showRetry && typeof retrySync === "function" && (
        <button
          type="button"
          className="btn btn-secondary btn-sync-retry"
          onClick={() => void Promise.resolve(retrySync()).catch(() => {})}
        >
          Retry
        </button>
      )}
    </div>
  );
}
