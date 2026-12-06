const RECOVERY_KEY = "temarinet:preload-recovery";
const RECOVERY_WINDOW_MS = 30_000;

export function installPreloadErrorRecovery(targetWindow) {
  if (!targetWindow?.addEventListener) return;

  targetWindow.addEventListener("vite:preloadError", (event) => {
    event.preventDefault();
    const goHome = () => {
      if (targetWindow.location.pathname !== "/") {
        targetWindow.location.replace("/");
      }
    };

    try {
      const storage = targetWindow.sessionStorage;
      const previousAttempt = Number(storage.getItem(RECOVERY_KEY));
      const now = Date.now();

      if (
        previousAttempt &&
        now >= previousAttempt &&
        now - previousAttempt < RECOVERY_WINDOW_MS
      ) {
        goHome();
        return;
      }

      storage.setItem(RECOVERY_KEY, String(now));
      targetWindow.location.reload();
    } catch {
      goHome();
    }
  });
}
