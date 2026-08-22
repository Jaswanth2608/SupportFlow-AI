import { useRef, useCallback, useMemo } from 'react';

/**
 * Returns ref, transform style, and event handlers for cursor-based 3D tilt.
 * Disabled on touch devices and when prefers-reduced-motion is active.
 *
 * @param {Object} opts
 * @param {number} opts.maxTilt - max rotation in degrees (default 6)
 * @param {number} opts.perspective - CSS perspective value (default 1000)
 * @param {number} opts.scale - scale on hover (default 1.02)
 * @param {number} opts.speed - spring interpolation speed (default 400ms)
 */
export function useTilt({
  maxTilt = 6,
  perspective = 1000,
  scale = 1.02,
  speed = 400,
} = {}) {
  const ref = useRef(null);
  const frameRef = useRef(null);
  const targetRef = useRef({ rotateX: 0, rotateY: 0, scale: 1 });
  const currentRef = useRef({ rotateX: 0, rotateY: 0, scale: 1 });

  const lerp = useCallback((a, b, t) => a + (b - a) * t, []);

  const animate = useCallback(() => {
    const cur = currentRef.current;
    const tgt = targetRef.current;
    const t = 0.12; // interpolation factor per frame (~60fps spring)

    cur.rotateX = lerp(cur.rotateX, tgt.rotateX, t);
    cur.rotateY = lerp(cur.rotateY, tgt.rotateY, t);
    cur.scale = lerp(cur.scale, tgt.scale, t);

    if (ref.current) {
      ref.current.style.transform =
        `perspective(${perspective}px) rotateX(${cur.rotateX}deg) rotateY(${cur.rotateY}deg) scale(${cur.scale})`;
    }

    // Keep animating until close enough to target
    if (
      Math.abs(cur.rotateX - tgt.rotateX) > 0.01 ||
      Math.abs(cur.rotateY - tgt.rotateY) > 0.01 ||
      Math.abs(cur.scale - tgt.scale) > 0.001
    ) {
      frameRef.current = requestAnimationFrame(animate);
    }
  }, [perspective, lerp]);

  const handleMouseMove = useCallback(
    (e) => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if ('ontouchstart' in window) return;

      const el = ref.current;
      if (!el) return;

      const rect = el.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;

      const rotateX = ((y - centerY) / centerY) * -maxTilt;
      const rotateY = ((x - centerX) / centerX) * maxTilt;

      targetRef.current = { rotateX, rotateY, scale };

      if (frameRef.current) cancelAnimationFrame(frameRef.current);
      frameRef.current = requestAnimationFrame(animate);
    },
    [maxTilt, scale, animate]
  );

  const handleMouseLeave = useCallback(() => {
    targetRef.current = { rotateX: 0, rotateY: 0, scale: 1 };
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(animate);
  }, [animate]);

  const style = useMemo(
    () => ({
      transformStyle: 'preserve-3d',
      willChange: 'transform',
    }),
    []
  );

  return { ref, style, onMouseMove: handleMouseMove, onMouseLeave: handleMouseLeave };
}
