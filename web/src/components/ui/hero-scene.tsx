"use client";

/** Ambient WebGL scene for the landing hero: a liquid-glass blob, an orbiting
 *  wireframe ring, floating glass shards and a particle field. Pointer parallax,
 *  pauses for prefers-reduced-motion. Loaded via next/dynamic with ssr:false. */

import { Canvas, useFrame } from "@react-three/fiber";
import { Float, MeshDistortMaterial, Stars } from "@react-three/drei";
import { useRef } from "react";
import { useReducedMotion } from "framer-motion";
import type { Group, Mesh } from "three";

export type SceneColors = { accent: string; accent2: string; accent3: string };

/** Whole-scene parallax: the group leans toward the pointer. */
function Rig({ children, animate }: { children: React.ReactNode; animate: boolean }) {
  const ref = useRef<Group>(null);
  useFrame((state) => {
    if (!ref.current) return;
    const targetY = state.pointer.x * 0.25;
    const targetX = -state.pointer.y * 0.18;
    ref.current.rotation.y += (targetY - ref.current.rotation.y) * 0.04;
    ref.current.rotation.x += (targetX - ref.current.rotation.x) * 0.04;
  });
  return <group ref={ref}>{children}</group>;
}

/** The hero blob: distorted sphere with a glassy, semi-transparent material. */
function Blob({ animate, c }: { animate: boolean; c: SceneColors }) {
  const ref = useRef<Mesh>(null);
  useFrame((_, delta) => {
    if (ref.current && animate) ref.current.rotation.y += delta * 0.12;
  });
  return (
    <mesh ref={ref}>
      <icosahedronGeometry args={[1.6, 24]} />
      <MeshDistortMaterial
        color={c.accent}
        distort={0.42}
        speed={1.6}
        transparent
        opacity={0.32}
        roughness={0.12}
        metalness={0.1}
        emissive={c.accent2}
        emissiveIntensity={0.12}
      />
    </mesh>
  );
}

/** Wireframe shell slightly larger than the blob, counter-rotating. */
function Shell({ animate, c }: { animate: boolean; c: SceneColors }) {
  const ref = useRef<Mesh>(null);
  useFrame((_, delta) => {
    if (!ref.current) return;
    if (animate) {
      ref.current.rotation.y -= delta * 0.08;
      ref.current.rotation.x += delta * 0.03;
    }
  });
  return (
    <mesh ref={ref}>
      <icosahedronGeometry args={[2.15, 1]} />
      <meshBasicMaterial color={c.accent2} wireframe transparent opacity={0.22} />
    </mesh>
  );
}

/** Thin golden orbit ring, tilted. */
function Orbit({ animate, c }: { animate: boolean; c: SceneColors }) {
  const ref = useRef<Mesh>(null);
  useFrame((_, delta) => {
    if (ref.current && animate) ref.current.rotation.z += delta * 0.2;
  });
  return (
    <mesh ref={ref} rotation={[Math.PI / 2.4, 0.3, 0]}>
      <torusGeometry args={[3.1, 0.012, 8, 128]} />
      <meshBasicMaterial color={c.accent3} transparent opacity={0.5} />
    </mesh>
  );
}

/** Small floating glass shards scattered around the blob. */
function Shard({
  position,
  color,
  speed,
  scale = 1,
}: {
  position: [number, number, number];
  color: string;
  speed: number;
  scale?: number;
}) {
  return (
    <Float speed={speed} rotationIntensity={1.4} floatIntensity={1.6}>
      <mesh position={position} scale={scale}>
        <octahedronGeometry args={[0.22, 0]} />
        <meshStandardMaterial
          color={color}
          transparent
          opacity={0.55}
          roughness={0.15}
          metalness={0.35}
        />
      </mesh>
    </Float>
  );
}

export default function HeroScene({ colors }: { colors?: SceneColors }) {
  const reduce = useReducedMotion();
  const animate = !reduce;
  const ACCENT = colors?.accent ?? "#ffb020";
  const AMBER = colors?.accent2 ?? "#f59e0b";
  const GOLD_INK = colors?.accent3 ?? "#ffc24b";
  const C: SceneColors = { accent: ACCENT, accent2: AMBER, accent3: GOLD_INK };

  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [0, 0, 7.5], fov: 42 }}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      style={{ background: "transparent" }}
    >
      <ambientLight intensity={0.5} />
      <pointLight position={[6, 4, 6]} intensity={40} color={C.accent} />
      <pointLight position={[-6, -3, 4]} intensity={26} color={C.accent2} />
      <pointLight position={[0, 5, -6]} intensity={18} color={C.accent3} />

      <Rig animate={animate}>
        <Blob animate={animate} c={C} />
        <Shell animate={animate} c={C} />
        <Orbit animate={animate} c={C} />
        <Shard position={[3.2, 1.1, -1]} color={C.accent} speed={1.6} />
        <Shard position={[-3.4, -0.8, 0.5]} color={C.accent2} speed={1.2} />
        <Shard position={[2.6, -1.8, 1]} color={C.accent3} speed={2} scale={0.7} />
        <Shard position={[-2.4, 1.9, -1.5]} color={C.accent} speed={1.4} scale={0.8} />
        <Shard position={[0.4, 2.6, -2]} color={C.accent2} speed={1.8} scale={0.6} />
      </Rig>

      <Stars radius={42} depth={28} count={900} factor={2.2} saturation={0.4} fade speed={animate ? 0.6 : 0} />
    </Canvas>
  );
}
