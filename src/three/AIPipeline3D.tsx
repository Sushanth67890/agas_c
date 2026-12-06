import { Suspense, useMemo, useRef, useState, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, Environment } from '@react-three/drei';
import * as THREE from 'three';

export interface PipelineNodeDef {
  id: string;
  label: string;
  hue: string;
}

interface NodeProps {
  def: PipelineNodeDef;
  position: [number, number, number];
  index: number;
  total: number;
  active: boolean;
  onSelect: (id: string) => void;
  reduced: boolean;
}

function pipeline(count: number, i: number): [number, number, number] {
  // Snake layout: 3 per row, rows go back in z and down slightly.
  const perRow = 3;
  const row = Math.floor(i / perRow);
  const col = i % perRow;
  const x = (col - (Math.min(count - row * perRow, perRow) - 1) / 2) * 3.2;
  const y = -row * 2.2;
  const z = -row * 1.2;
  return [x, y, z];
}

function NodeMesh({ def, position, active, onSelect, reduced }: Omit<NodeProps, 'index' | 'total'>) {
  const mesh = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  useFrame((state) => {
    if (!mesh.current || reduced) return;
    const t = state.clock.elapsedTime;
    mesh.current.rotation.y = Math.sin(t * 0.6 + position[0]) * 0.25;
    const target = active ? 1.25 : hovered ? 1.12 : 1;
    mesh.current.scale.lerp(new THREE.Vector3(target, target, target), 0.12);
  });

  return (
    <Float speed={reduced ? 0 : 1.4} floatIntensity={0.6} rotationIntensity={0.2}>
      <mesh
        ref={mesh}
        position={position}
        onClick={(e) => { e.stopPropagation(); onSelect(def.id); }}
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
        scale={active ? 1.25 : 1}
      >
        <icosahedronGeometry args={[0.75, active ? 2 : 1]} />
        <meshStandardMaterial
          color={def.hue}
          emissive={def.hue}
          emissiveIntensity={active ? 0.9 : hovered ? 0.5 : 0.25}
          metalness={0.35}
          roughness={0.25}
          transparent
          opacity={0.92}
        />
      </mesh>
      {/* Halo ring for the active node */}
      {active && (
        <mesh position={position} rotation={[Math.PI / 2.4, 0, 0.3]}>
          <torusGeometry args={[1.1, 0.035, 12, 48]} />
          <meshBasicMaterial color={def.hue} transparent opacity={0.7} />
        </mesh>
      )}
    </Float>
  );
}

function Connections({ nodes, activeId, reduced }: { nodes: PipelineNodeDef[]; activeId: string | null; reduced: boolean }) {
  const pointsRef = useRef<THREE.Points>(null);
  const segments = useMemo(() => {
    const segs: { a: [number, number, number]; b: [number, number, number]; active: boolean }[] = [];
    for (let i = 0; i < nodes.length - 1; i++) {
      segs.push({
        a: pipeline(nodes.length, i),
        b: pipeline(nodes.length, i + 1),
        active: activeId === nodes[i].id || activeId === nodes[i + 1].id,
      });
    }
    return segs;
  }, [nodes, activeId]);

  // Flowing particles along connections
  const flow = useMemo(() => {
    const arr: number[] = [];
    segments.forEach((seg) => {
      for (let p = 0; p < 6; p++) arr.push(p / 6);
    });
    return arr;
  }, [segments]);

  useFrame((state) => {
    if (!pointsRef.current || reduced) return;
    const t = state.clock.elapsedTime;
    const positions = pointsRef.current.geometry.attributes.position as THREE.BufferAttribute;
    let idx = 0;
    segments.forEach((seg) => {
      for (let p = 0; p < 6; p++) {
        const frac = (flow[idx] + t * 0.14) % 1;
        positions.setXYZ(
          idx,
          seg.a[0] + (seg.b[0] - seg.a[0]) * frac,
          seg.a[1] + (seg.b[1] - seg.a[1]) * frac,
          seg.a[2] + (seg.b[2] - seg.a[2]) * frac,
        );
        idx++;
      }
    });
    positions.needsUpdate = true;
  });

  const count = segments.length * 6;
  const positions = useMemo(
    () => new Float32Array(count * 3),
    [count],
  );

  return (
    <group>
      {/* Connection lines */}
      {segments.map((seg, i) => (
        <line key={i}>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              count={2}
              itemSize={3}
              array={new Float32Array([...seg.a, ...seg.b])}
            />
          </bufferGeometry>
          <lineBasicMaterial
            color={seg.active ? '#8B7CFF' : '#44D9FF'}
            transparent
            opacity={seg.active ? 0.85 : 0.25}
          />
        </line>
      ))}
      {/* Flowing data particles */}
      <points ref={pointsRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" count={count} itemSize={3} array={positions} />
        </bufferGeometry>
        <pointsMaterial size={0.09} color="#44D9FF" transparent opacity={0.9} sizeAttenuation />
      </points>
    </group>
  );
}

function NodeLabels({ nodes, activeId, onSelect }: { nodes: PipelineNodeDef[]; activeId: string | null; onSelect: (id: string) => void }) {
  // 2D labels overlaid via drei Html would add weight; instead render accessible button list outside canvas.
  return null;
}

export function AIPipeline3D({
  nodes,
  activeId,
  onSelect,
  className = '',
}: {
  nodes: PipelineNodeDef[];
  activeId: string | null;
  onSelect: (id: string) => void;
  className?: string;
}) {
  const [webgl, setWebgl] = useState(true);
  const [reduced, setReduced] = useState(false);
  const rows = Math.ceil(nodes.length / 3);

  useEffect(() => {
    try {
      const canvas = document.createElement('canvas');
      setWebgl(!!(canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
    } catch {
      setWebgl(false);
    }
    setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  if (!webgl) return null;

  return (
    <div className={className}>
      <Canvas
        camera={{ position: [0, -(rows - 1) * 1.1, 9.5 + rows * 0.6], fov: 46 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true }}
      >
        <Suspense fallback={null}>
          <ambientLight intensity={0.55} />
          <directionalLight position={[5, 8, 6]} intensity={1.0} color="#cfc8ff" />
          <pointLight position={[-4, -2, 3]} intensity={0.5} color="#44D9FF" />
          {nodes.map((def, i) => (
            <NodeMesh
              key={def.id}
              def={def}
              position={pipeline(nodes.length, i)}
              active={activeId === def.id}
              onSelect={onSelect}
              reduced={reduced}
            />
          ))}
          <Connections nodes={nodes} activeId={activeId} reduced={reduced} />
          <Environment preset="city" />
        </Suspense>
      </Canvas>
    </div>
  );
}

export { NodeLabels };
