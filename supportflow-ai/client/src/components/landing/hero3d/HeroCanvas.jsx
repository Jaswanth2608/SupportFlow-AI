import { Component, Suspense, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, Html, Line } from '@react-three/drei';
import * as THREE from 'three';

class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError?.();
  }

  render() {
    if (this.state.failed) return this.props.fallback ?? null;
    return this.props.children;
  }
}

function AiCore({ appear, reduced }) {
  const inner = useRef();
  const glow = useRef();
  const shell = useRef();
  const mat = useRef();
  useFrame((state) => {
    if (document.hidden) return;
    const t = state.clock.elapsedTime;
    const pulse = reduced ? 1 : 0.94 + Math.sin(t * 1.35) * 0.055;
    const breathe = reduced ? 1.3 : 1.15 + Math.sin(t * 1.15) * 0.4;
    if (inner.current) inner.current.scale.setScalar(appear.current * pulse);
    if (glow.current) glow.current.scale.setScalar(appear.current * (1.05 + Math.sin(t * 0.9) * 0.06));
    if (mat.current) mat.current.emissiveIntensity = breathe;
    if (shell.current && !reduced) {
      shell.current.rotation.y = t * 0.22;
      shell.current.rotation.x = t * 0.09;
    }
  });
  return (
    <group>
      <mesh ref={inner}>
        <sphereGeometry args={[0.42, 32, 32]} />
        <meshStandardMaterial
          ref={mat}
          color="#748ffc"
          emissive="#5c7cfa"
          emissiveIntensity={1.3}
          roughness={0.25}
          metalness={0.2}
        />
      </mesh>
      <mesh ref={glow}>
        <sphereGeometry args={[0.62, 24, 24]} />
        <meshStandardMaterial color="#7c5cfc" transparent opacity={0.16} roughness={0.12} metalness={0.35} />
      </mesh>
      <mesh ref={shell}>
        <icosahedronGeometry args={[0.8, 1]} />
        <meshBasicMaterial color="#91a7ff" wireframe transparent opacity={0.38} />
      </mesh>
      <pointLight color="#5c7cfa" intensity={2.4} distance={6.5} />
    </group>
  );
}

function Rings({ appear, reduced }) {
  const g1 = useRef();
  const g2 = useRef();
  const g3 = useRef();
  useFrame((state) => {
    if (document.hidden) return;
    const t = state.clock.elapsedTime;
    const s = appear.current;
    if (g1.current) {
      if (!reduced) g1.current.rotation.z = t * 0.28;
      g1.current.scale.setScalar(s);
    }
    if (g2.current) {
      if (!reduced) g2.current.rotation.x = -t * 0.17;
      g2.current.scale.setScalar(s);
    }
    if (g3.current) {
      if (!reduced) g3.current.rotation.y = t * 0.11;
      g3.current.scale.setScalar(s);
    }
  });
  return (
    <>
      <mesh ref={g1} rotation={[Math.PI / 2.4, 0.3, 0]}>
        <torusGeometry args={[1.35, 0.012, 8, 96]} />
        <meshBasicMaterial color="#5c7cfa" transparent opacity={0.5} />
      </mesh>
      <mesh ref={g2} rotation={[0.6, 0.9, 0.2]}>
        <torusGeometry args={[1.72, 0.01, 8, 80]} />
        <meshBasicMaterial color="#7c5cfc" transparent opacity={0.34} />
      </mesh>
      <mesh ref={g3} rotation={[-0.4, 0.2, 0.8]}>
        <torusGeometry args={[2.08, 0.008, 8, 72]} />
        <meshBasicMaterial color="#22b8cf" transparent opacity={0.24} />
      </mesh>
    </>
  );
}

const LABELS = [
  { text: 'NEW TICKET', pos: [1.55, 1.28, 0.55], color: '#c5d0ff', orbit: 0.07, bob: 1.1, phase: 0.2 },
  { text: 'AI ANALYSIS', pos: [2.35, 0.42, -0.35], color: '#a78bfa', orbit: -0.05, bob: 0.85, phase: 1.1 },
  { text: 'KNOWLEDGE', pos: [1.15, -1.15, 0.7], color: '#91a7ff', orbit: 0.045, bob: 1.25, phase: 0.6 },
  { text: 'SIMILAR CASES', pos: [2.2, -0.72, 0.15], color: '#67e8f9', orbit: -0.06, bob: 0.95, phase: 1.7 },
  { text: 'RECOMMENDATION', pos: [1.85, 0.95, -0.85], color: '#86efac', orbit: 0.035, bob: 0.7, phase: 0.9 },
  { text: 'AGENT RESOLUTION', pos: [2.55, -0.08, 0.45], color: '#34d399', orbit: -0.04, bob: 1.05, phase: 1.4 },
];

function OrbitLabel({ item, reduced, spread }) {
  const pivot = useRef();
  const bob = useRef();
  useFrame((state) => {
    if (document.hidden) return;
    const t = state.clock.elapsedTime;
    const s = 1 + (spread.current || 0) * 0.2;
    if (pivot.current && !reduced) {
      pivot.current.rotation.y = t * item.orbit;
    }
    if (bob.current) {
      if (!reduced) bob.current.position.y = item.pos[1] + Math.sin(t * item.bob + item.phase) * 0.08;
      bob.current.scale.setScalar(s);
    }
  });
  return (
    <group ref={pivot}>
      <group ref={bob} position={item.pos}>
        <Html
          center
          pointerEvents="none"
          distanceFactor={7.4}
          zIndexRange={[2, 0]}
          style={{
            pointerEvents: 'none',
            color: item.color,
            fontSize: '11px',
            fontWeight: 650,
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            whiteSpace: 'nowrap',
            fontFamily: 'Inter, system-ui, sans-serif',
            textShadow: `0 0 18px ${item.color}88`,
            animationDelay: `${item.phase}s`,
          }}
          className="hero-orbit-label"
        >
          {item.text}
        </Html>
      </group>
    </group>
  );
}

const CARDS = [
  { pos: [1.7, 1.55, 0.2], color: '#5c7cfa', speed: 1.05 },
  { pos: [2.4, -1.15, 0.35], color: '#34d399', speed: 1.35 },
];

function GlassCard({ card, reduced }) {
  return (
    <Float speed={reduced ? 0 : card.speed} rotationIntensity={reduced ? 0 : 0.18} floatIntensity={reduced ? 0 : 0.32}>
      <mesh position={card.pos}>
        <boxGeometry args={[0.72, 0.28, 0.035]} />
        <meshStandardMaterial
          color="#0d1117"
          transparent
          opacity={0.72}
          metalness={0.3}
          roughness={0.28}
          emissive={card.color}
          emissiveIntensity={0.14}
        />
      </mesh>
    </Float>
  );
}

function EnergyLine({ from, to, color, active, speed = 0.18 }) {
  const dot = useRef();
  const mid = useMemo(
    () => [(from[0] + to[0]) * 0.5, (from[1] + to[1]) * 0.5 + 0.22, (from[2] + to[2]) * 0.5],
    [from, to]
  );
  const curve = useMemo(
    () => new THREE.CatmullRomCurve3([
      new THREE.Vector3(...from),
      new THREE.Vector3(...mid),
      new THREE.Vector3(...to),
    ]),
    [from, mid, to]
  );
  const linePoints = useMemo(() => curve.getPoints(18), [curve]);

  useFrame((state) => {
    if (!dot.current || !active.current || document.hidden) return;
    const u = (state.clock.elapsedTime * speed) % 1;
    dot.current.position.copy(curve.getPointAt(u));
    const pulse = 0.7 + Math.sin(state.clock.elapsedTime * 6 + speed) * 0.3;
    dot.current.scale.setScalar(pulse);
  });

  return (
    <group>
      <Line points={linePoints} color={color} transparent opacity={0.2} lineWidth={1} />
      <mesh ref={dot}>
        <sphereGeometry args={[0.03, 8, 8]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </group>
  );
}

function Particles({ count, reduced }) {
  const ref = useRef();
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      arr[i * 3] = (Math.random() - 0.5) * 10;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 6;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 6;
    }
    return arr;
  }, [count]);

  useFrame((state) => {
    if (!ref.current || document.hidden || reduced) return;
    const t = state.clock.elapsedTime;
    ref.current.rotation.y = t * 0.028;
    ref.current.position.y = Math.sin(t * 0.15) * 0.08;
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.016} color="#91a7ff" transparent opacity={0.4} sizeAttenuation />
    </points>
  );
}

function Scene({ mouseRef, scrollRef, isMobile, reduced }) {
  const root = useRef();
  const appear = useRef(0);
  const ringsOn = useRef(0);
  const energyOn = useRef(0);
  const spread = useRef(0);
  const started = useRef(null);
  const labels = isMobile ? LABELS.slice(0, 4) : LABELS;
  const particleCount = isMobile ? 22 : 72;

  useFrame((state) => {
    if (document.hidden) return;
    if (started.current == null) started.current = state.clock.elapsedTime;
    const elapsed = state.clock.elapsedTime - started.current;
    appear.current = THREE.MathUtils.smoothstep(elapsed, 0.08, 0.35);
    ringsOn.current = THREE.MathUtils.smoothstep(elapsed, 0.18, 0.55);
    energyOn.current = elapsed > 0.7 ? 1 : 0;

    const mx = mouseRef.current?.x ?? 0.5;
    const my = mouseRef.current?.y ?? 0.5;
    const scroll = scrollRef.current ?? 0;
    spread.current = scroll;
    if (root.current) {
      const targetX = isMobile ? 0.15 : 1.25;
      root.current.position.x = THREE.MathUtils.lerp(root.current.position.x, targetX, 0.08);
      if (!reduced) {
        root.current.rotation.y = THREE.MathUtils.lerp(root.current.rotation.y, (mx - 0.5) * 0.32, 0.045);
        root.current.rotation.x = THREE.MathUtils.lerp(root.current.rotation.x, (my - 0.5) * 0.16, 0.045);
        root.current.position.z = THREE.MathUtils.lerp(root.current.position.z, -scroll * 1.5, 0.06);
      }
    }
    if (!reduced) {
      state.camera.position.z = THREE.MathUtils.lerp(state.camera.position.z, 5.4 + scroll * 2.4, 0.05);
    }
  });

  return (
    <>
      <fog attach="fog" args={['#07090e', 7, 15]} />
      <ambientLight intensity={0.38} />
      <directionalLight position={[3, 4, 5]} intensity={0.55} color="#dbe4ff" />
      {!reduced && <Particles count={particleCount} reduced={reduced} />}
      <group ref={root} position={[isMobile ? 0.15 : 1.22, 0, 0]}>
        <AiCore appear={appear} reduced={reduced} />
        <Rings appear={ringsOn} reduced={reduced} />
        {labels.map((item) => (
          <OrbitLabel key={item.text} item={item} reduced={reduced} spread={spread} />
        ))}
        {!isMobile && CARDS.map((card) => (
          <GlassCard key={card.pos.join()} card={card} reduced={reduced} />
        ))}
        {!reduced && !isMobile && (
          <>
            <EnergyLine from={[1.55, 1.28, 0.55]} to={[0, 0, 0]} color="#5c7cfa" active={energyOn} speed={0.19} />
            <EnergyLine from={[1.15, -1.15, 0.7]} to={[0, 0, 0]} color="#7c5cfc" active={energyOn} speed={0.14} />
            <EnergyLine from={[0, 0, 0]} to={[2.55, -0.08, 0.45]} color="#34d399" active={energyOn} speed={0.16} />
          </>
        )}
      </group>
    </>
  );
}

export default function HeroCanvas({
  mouseRef,
  scrollRef,
  isMobile = false,
  reducedMotion = false,
  paused = false,
  onError,
  onReady,
  fallback = null,
}) {
  const dpr = isMobile ? 1 : [1, 1.4];

  return (
    <WebGLErrorBoundary fallback={fallback} onError={onError}>
      <Suspense fallback={fallback}>
        <Canvas
          gl={{ antialias: !isMobile, alpha: true, powerPreference: 'high-performance' }}
          dpr={dpr}
          camera={{ position: [0, 0, 5.4], fov: 42 }}
          style={{ width: '100%', height: '100%', pointerEvents: 'none', background: 'transparent' }}
          frameloop={paused || reducedMotion ? 'never' : 'always'}
          onCreated={() => onReady?.()}
        >
          <Scene
            mouseRef={mouseRef}
            scrollRef={scrollRef}
            isMobile={isMobile}
            reduced={reducedMotion}
          />
        </Canvas>
      </Suspense>
    </WebGLErrorBoundary>
  );
}
