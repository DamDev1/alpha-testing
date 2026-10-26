'use client';

import { useEffect, useRef } from 'react';

/**
 * Runs `callback` immediately, then every `intervalMs` while `enabled` is true.
 *
 * - Skips ticks while the browser tab is hidden (no wasted network / renders in background tabs).
 * - Fires once right away when the tab becomes visible again so data is fresh on return.
 * - Never overlaps requests: if a previous call is still in flight, the tick is skipped.
 * - Always calls the latest `callback` without restarting the timer.
 */
export function usePolling(
  callback: () => void | Promise<void>,
  intervalMs: number,
  enabled: boolean = true
) {
  const savedCallback = useRef(callback);
  const inFlight = useRef(false);

  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!enabled) return;

    const tick = async () => {
      if (inFlight.current) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      inFlight.current = true;
      try {
        await savedCallback.current();
      } finally {
        inFlight.current = false;
      }
    };

    tick();
    const id = setInterval(tick, intervalMs);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [intervalMs, enabled]);
}

export default usePolling;
