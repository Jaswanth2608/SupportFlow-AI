import { lazy, Suspense, useEffect, useRef, useState } from 'react';

const HeroCanvas = lazy(() => import('./HeroCanvas'));

function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

export default function HeroUniverse({
  reducedMotion = false,
  isMobile = false,
  mouse = { x: 0.5, y: 0.5 },
  scrollRef,
  onUnavailable,
  onReady,
}) {
  const [use3d, setUse3d] = useState(false);
  const [failed, setFailed] = useState(false);
  const [paused, setPaused] = useState(false);
  const mouseRef = useRef(mouse);
  const localScroll = useRef(0);
  const activeScroll = scrollRef || localScroll;

  mouseRef.current = mouse;

  useEffect(() => {
    if (reducedMotion || !hasWebGL()) {
      setUse3d(false);
      onUnavailable?.();
      return;
    }
    setUse3d(true);
  }, [reducedMotion, onUnavailable]);

  useEffect(() => {
    const sync = () => setPaused(document.hidden);
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);

  if (!use3d || failed) return null;

  return (
    <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
      <Suspense fallback={null}>
        <HeroCanvas
          mouseRef={mouseRef}
          scrollRef={activeScroll}
          isMobile={isMobile}
          reducedMotion={false}
          paused={paused}
          onReady={onReady}
          onError={() => {
            setFailed(true);
            onUnavailable?.();
          }}
          fallback={null}
        />
      </Suspense>
    </div>
  );
}
