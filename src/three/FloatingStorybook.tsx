import { Suspense, useRef, useState, useEffect, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, Environment, ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { useReducedMotion } from '@/hooks/useIdleSession';

function Storybook() {
  const group = useRef<THREE.Group>(null);
  const reduced = useReducedMotion();

  useFrame((state) => {
    if (!group.current || reduced) return;
    group.current.rotation.y =
      Math.sin(state.clock.elapsedTime * 0.3) * 0.35 + Math.PI / 12;
  });

  return (
    <group ref={group} rotation={[0.35, Math.PI / 12, 0]}>
      {/* Book cover */}
      <mesh position={[0, 0, 0.06]}>
        <boxGeometry args={[2.4, 3.1, 0.12]} />
        <meshStandardMaterial color="#2a2450" metalness={0.3} roughness={0.4} />
      </mesh>
      {/* Pages */}
      <mesh position={[0, 0, -0.05]}>
        <boxGeometry args={[2.3, 3.0, 0.08]} />
        <meshStandardMaterial color="#f0e9dc" roughness={0.9} />
      </mesh>
      {/* Spine */}
      <mesh position={[-1.22, 0, 0]}>
        <boxGeometry args={[0.08, 3.14, 0.14]} />
        <meshStandardMaterial color="#8B7CFF" metalness={0.5} roughness={0.3} />
      </mesh>
      {/* Magical glow rising from pages */}
      <mesh position={[0, 0.2, 0.1]} rotation={[-0.4, 0, 0]}>
        <planeGeometry args={[2.0, 1.4]} />
        <meshBasicMaterial color="#44D9FF" transparent opacity={0.25} />
      </mesh>
      {/* Floating sparkles */}
      {[...Array(8)].map((_, i) => (
        <mesh
          key={i}
          position={[
            Math.sin(i * 2.1) * 1.3,
            Math.cos(i * 1.7) * 1.5 + 0.5,
            Math.sin(i * 1.3) * 0.8 + 0.3,
          ]}
        >
          <sphereGeometry args={[0.035, 8, 8]} />
          <meshBasicMaterial color={i % 2 ? '#8B7CFF' : '#44D9FF'} />
        </mesh>
      ))}
    </group>
  );
}

function Particles() {
  const ref = useRef<THREE.Points>(null);
  const positions = useMemo(
    () =>
      new Float32Array(
        [...Array(120)].flatMap(() => [
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 6,
          (Math.random() - 0.5) * 5 - 2,
        ]),
      ),
    [],
  );
  useFrame((state) => {
    if (ref.current) ref.current.rotation.y = state.clock.elapsedTime * 0.05;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={120}
          itemSize={3}
          array={positions}
        />
      </bufferGeometry>
      <pointsMaterial size={0.04} color="#44D9FF" transparent opacity={0.5} />
    </points>
  );
}

function WebGLFallback() {
  return (
    <div className="animate-float relative flex h-full w-full items-center justify-center">
      <div className="absolute inset-0 rounded-full bg-primary/20 blur-3xl" />
      <div className="relative flex h-64 w-48 flex-col items-center justify-center rounded-xl border-2 border-primary/40 bg-gradient-to-br from-[#2a2450] to-surface shadow-2xl shadow-primary/30">
        <div className="absolute -left-1 top-0 h-full w-2 rounded-l bg-gradient-to-b from-primary to-primary-dim" />
        <span className="bg-gradient-to-r from-primary-bright to-cyan-accent bg-clip-text text-4xl font-black text-transparent">
          C
        </span>
        <div className="mt-3 h-px w-24 bg-cyan-accent/40" />
        <p className="mt-3 px-4 text-center text-[10px] uppercase tracking-widest text-ink-muted">
          Your story awaits
        </p>
      </div>
    </div>
  );
}

export function FloatingStorybook({ className = '' }: { className?: string }) {
  const [webgl, setWebgl] = useState(true);

  useEffect(() => {
    try {
      const canvas = document.createElement('canvas');
      setWebgl(!!(canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
    } catch {
      setWebgl(false);
    }
  }, []);

  if (!webgl) {
    return (
      <div className={className}>
        <WebGLFallback />
      </div>
    );
  }

  return (
    <div className={className}>
      <Canvas
        camera={{ position: [0, 0.4, 5.2], fov: 42 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true }}
      >
        <Suspense fallback={null}>
          <ambientLight intensity={0.5} />
          <directionalLight position={[4, 6, 4]} intensity={1.1} color="#cfc8ff" />
          <pointLight position={[-3, 2, 2]} intensity={0.6} color="#44D9FF" />
          <Float speed={1.6} rotationIntensity={0.4} floatIntensity={1.1}>
            <Storybook />
          </Float>
          <Particles />
          <ContactShadows position={[0, -2.2, 0]} opacity={0.4} blur={2.5} />
          <Environment preset="city" />
        </Suspense>
      </Canvas>
    </div>
  );
}
