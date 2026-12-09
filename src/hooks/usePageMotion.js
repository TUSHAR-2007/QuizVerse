import { useEffect } from "react";

export function usePageMotion() {
  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const compactScreen = window.matchMedia("(max-width: 768px)");
    const header = document.querySelector(".header");
    const hero = document.querySelector(".hero");
    const heroImage = document.querySelector(".hero-img");
    const root = document.querySelector(".main-content, .onboarding-container");
    if (!root) return;

    const targets = [
      ".hero-title",
      ".hero-description",
      ".hero-buttons",
      ".hero-image-box",
      ".section-title-box",
      ".feature-card",
      ".category-page-card",
      ".stat-card",
      ".testimonial-card",
      ".cta-box",
      ".footer-col",
      ".profile-header-card",
      ".profile-section-title",
      ".profile-stat-card",
      ".subject-progress-card",
      ".activity-card",
      ".category-selection-card",
      ".leaderboard-table-card",
      ".onboarding-card",
    ].join(",");
    const seen = new WeakSet();
    const activeAnimations = new Map();
    const ease = "cubic-bezier(0.22, 1, 0.36, 1)";

    function animate(element, frames, options) {
      if (reducedMotion.matches || !element.animate || element.contains(document.activeElement))
        return;
      const animation = element.animate(frames, options);
      activeAnimations.set(animation, element);
      const release = () => activeAnimations.delete(animation);
      animation.addEventListener("finish", release, { once: true });
      animation.addEventListener("cancel", release, { once: true });
    }

    // Content is visible by default. No hidden CSS state can strand a section
    // if JavaScript, observers, or animation support are unavailable.
    const observer =
      "IntersectionObserver" in window
        ? new IntersectionObserver(
            (entries) => {
              const entering = entries.filter(
                (entry) => entry.isIntersecting && entry.intersectionRatio >= 0.08,
              );
              entering.sort(
                (a, b) =>
                  a.boundingClientRect.top - b.boundingClientRect.top ||
                  a.boundingClientRect.left - b.boundingClientRect.left,
              );
              entering.forEach((entry, index) => {
                const element = entry.target;
                observer.unobserve(element);
                if (!element.isConnected || document.body.classList.contains("quiz-active")) return;
                const delay = compactScreen.matches ? 0 : Math.min(index, 3) * 65;
                animate(
                  element,
                  [
                    { opacity: 0, translate: `0 ${compactScreen.matches ? 14 : 26}px` },
                    { opacity: 1, translate: "0 0" },
                  ],
                  { duration: 650, delay, easing: ease, fill: "backwards" },
                );
                const progress = element.querySelector(".progress-bar-fill");
                if (progress) {
                  animate(progress, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
                    duration: 900,
                    delay: delay + 120,
                    easing: ease,
                    fill: "backwards",
                  });
                }
              });
            },
            { threshold: 0.08, rootMargin: "0px 0px -24px 0px" },
          )
        : null;

    function register(element) {
      if (!observer || seen.has(element) || element.closest("#quiz-form")) return;
      seen.add(element);
      observer.observe(element);
    }

    function scan(node) {
      if (!(node instanceof Element)) return;
      if (node.matches(targets)) register(node);
      node.querySelectorAll(targets).forEach(register);
    }

    scan(root);
    // Recommended subjects, profile cards and quiz results are rendered by the
    // existing app. Observe inserted elements without touching their handlers.
    const mutations = new MutationObserver((records) => {
      for (const record of records) {
        record.removedNodes.forEach((node) => {
          if (!(node instanceof Element)) return;
          if (node.matches(targets)) observer?.unobserve(node);
          node.querySelectorAll(targets).forEach((element) => observer?.unobserve(element));
        });
        record.addedNodes.forEach(scan);
      }
      queueScrollUpdate();
    });
    mutations.observe(root, { childList: true, subtree: true });

    let scrollFrame = 0;
    function updateScroll() {
      scrollFrame = 0;
      const scrollTop = Math.max(0, window.scrollY);
      const range = document.documentElement.scrollHeight - window.innerHeight;
      if (header) {
        header.classList.toggle("is-scrolled", scrollTop > 16);
        header.style.setProperty(
          "--page-scroll-progress",
          range > 0 ? Math.min(1, scrollTop / range).toFixed(4) : "0",
        );
      }
      if (hero && heroImage) {
        const bounds = hero.getBoundingClientRect();
        const shift =
          reducedMotion.matches || compactScreen.matches
            ? 0
            : Math.max(0, Math.min(22, -bounds.top * 0.065));
        heroImage.style.setProperty("--hero-scroll-shift", `${shift.toFixed(1)}px`);
      }
    }

    function queueScrollUpdate() {
      if (!scrollFrame) scrollFrame = window.requestAnimationFrame(updateScroll);
    }

    if (header) header.classList.add("motion-scroll-tracked");
    window.addEventListener("scroll", queueScrollUpdate, { passive: true });
    window.addEventListener("resize", queueScrollUpdate, { passive: true });
    window.addEventListener("pageshow", queueScrollUpdate);
    const resizeObserver =
      "ResizeObserver" in window ? new ResizeObserver(queueScrollUpdate) : null;
    resizeObserver?.observe(root);
    updateScroll();

    function preferenceChanged() {
      if (reducedMotion.matches) activeAnimations.forEach((_, animation) => animation.cancel());
      queueScrollUpdate();
    }
    // Keyboard navigation always takes priority over decorative entrances.
    function focusChanged(event) {
      activeAnimations.forEach((element, animation) => {
        if (element.contains(event.target)) animation.cancel();
      });
    }
    reducedMotion.addEventListener("change", preferenceChanged);
    document.addEventListener("focusin", focusChanged);
    return () => {
      observer?.disconnect();
      mutations.disconnect();
      resizeObserver?.disconnect();
      cancelAnimationFrame(scrollFrame);
      activeAnimations.forEach((_, animation) => animation.cancel());
      window.removeEventListener("scroll", queueScrollUpdate);
      window.removeEventListener("resize", queueScrollUpdate);
      window.removeEventListener("pageshow", queueScrollUpdate);
      reducedMotion.removeEventListener("change", preferenceChanged);
      document.removeEventListener("focusin", focusChanged);
    };
  }, []);
}
