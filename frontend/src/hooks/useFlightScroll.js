import { useEffect, useRef } from 'react';

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

function getScrollProgress() {
  const scrollTop =
    window.scrollY ||
    document.documentElement.scrollTop ||
    document.body.scrollTop ||
    0;
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  if (maxScroll <= 0) return 0.0;
  return clamp(scrollTop / maxScroll, 0.0, 1.0);
}

/**
 * Shared scroll-locked progress & velocity driver for both the WebGL flight
 * background and the 3D flipping iOS glassmorphism profile card.
 * Stays completely idle when scrolling stops.
 */
export function useFlightScroll(onFrame) {
  const callbackRef = useRef(onFrame);
  callbackRef.current = onFrame;

  const stateRef = useRef({
    targetProgress: 0,
    renderProgress: 0,
    smoothVelocity: 0,
    manualFlipCount: 0,
    manualDeg: 0,
  });

  useEffect(() => {
    let rafId = null;
    let lastTs = null;

    const invoke = () => {
      const s = stateRef.current;
      callbackRef.current?.({
        progress: s.renderProgress,
        velocity: s.smoothVelocity,
        manualDeg: s.manualDeg,
      });
    };

    const step = (now) => {
      rafId = null;
      if (lastTs === null) lastTs = now;
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;

      const s = stateRef.current;
      const prevProgress = s.renderProgress;
      const diff = s.targetProgress - s.renderProgress;
      const hasProgressDelta = Math.abs(diff) > 0.00008;

      if (hasProgressDelta) {
        s.renderProgress += diff * (1.0 - Math.exp(-6.5 * dt));
      } else {
        s.renderProgress = s.targetProgress;
      }

      const targetManualDeg = s.manualFlipCount * 180;
      const manualDiff = targetManualDeg - s.manualDeg;
      const hasManualDelta = Math.abs(manualDiff) > 0.05;
      if (hasManualDelta) {
        s.manualDeg += manualDiff * (1.0 - Math.exp(-9.0 * dt));
      } else {
        s.manualDeg = targetManualDeg;
      }

      const instantVel = dt > 0.0001 ? (s.renderProgress - prevProgress) / dt : 0;
      s.smoothVelocity += (instantVel - s.smoothVelocity) * (1.0 - Math.exp(-10.0 * dt));

      invoke();

      if (!hasProgressDelta && !hasManualDelta && Math.abs(s.smoothVelocity) < 0.002) {
        s.smoothVelocity = 0;
        lastTs = null;
        invoke();
        return;
      }

      rafId = requestAnimationFrame(step);
    };

    const schedule = () => {
      if (rafId === null) {
        lastTs = null;
        rafId = requestAnimationFrame(step);
      }
    };

    const onScroll = () => {
      stateRef.current.targetProgress = getScrollProgress();
      schedule();
    };

    const onResize = () => {
      const p = getScrollProgress();
      stateRef.current.targetProgress = p;
      stateRef.current.renderProgress = p;
      stateRef.current.smoothVelocity = 0;
      invoke();
    };

    stateRef.current.targetProgress = getScrollProgress();
    stateRef.current.renderProgress = stateRef.current.targetProgress;
    invoke();

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);

    // Expose trigger for manual card flip
    stateRef.current.schedule = schedule;

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  const triggerManualFlip = () => {
    stateRef.current.manualFlipCount += 1;
    stateRef.current.schedule?.();
  };

  return { stateRef, triggerManualFlip };
}
