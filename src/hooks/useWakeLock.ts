import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Hook to keep the screen awake during breathing sessions
 * Uses the Screen Wake Lock API when available
 */
export function useWakeLock() {
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  // The session wants the lock, whether or not the browser is holding one now
  const wantedRef = useRef(false);
  const [isSupported] = useState(() => "wakeLock" in navigator);
  const [isActive, setIsActive] = useState(false);

  const request = useCallback(async () => {
    if (!isSupported) return false;
    wantedRef.current = true;

    try {
      const lock = await navigator.wakeLock.request("screen");
      if (!wantedRef.current) {
        // The session ended while the request was pending
        await lock.release();
        return false;
      }

      wakeLockRef.current = lock;
      setIsActive(true);

      // The browser also releases the lock by itself, when the page is hidden
      lock.addEventListener("release", () => {
        if (wakeLockRef.current !== lock) return;
        wakeLockRef.current = null;
        setIsActive(false);
      });

      return true;
    } catch (err) {
      console.warn("Wake Lock request failed:", err);
      return false;
    }
  }, [isSupported]);

  const release = useCallback(async () => {
    wantedRef.current = false;
    if (wakeLockRef.current) {
      try {
        await wakeLockRef.current.release();
        wakeLockRef.current = null;
        setIsActive(false);
      } catch (err) {
        console.warn("Wake Lock release failed:", err);
      }
    }
  }, []);

  // Re-acquire wake lock when page becomes visible again
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible" && wantedRef.current && !wakeLockRef.current) {
        void request();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [request]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      void release();
    };
  }, [release]);

  return { isSupported, isActive, request, release };
}
