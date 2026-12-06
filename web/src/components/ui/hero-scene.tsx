"use client";

/** Ambient WebGL scene for the landing hero: a liquid-glass blob, an orbiting
 *  wireframe ring, floating glass shards and a particle field. Pointer parallax,
 *  pauses for prefers-reduced-motion. Loaded via next/dynamic with ssr:false. */

import { Canvas, useFrame } from "@react-three/fiber";
import { Float, MeshDistortMaterial, Stars } from "@react-three/drei";
import { useRef } from "react";
import { useReducedMotion } from "framer-motion";
import type { Group, Mesh } from "three";

const ACCENT = "#a3e635";
const VIOLET = "#5eead4";
const TEAL = "#38bdf8";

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
function Blob({ animate }: { animate: boolean }) {
  const ref = useRef<Mesh>(null);
  useFrame((_, delta) => {
    if (ref.current && animate) ref.current.rotation.y += delta * 0.12;
  });
  return (
    <mesh ref={ref}>
      <icosahedronGeometry args={[1.6, 24]} />
      <MeshDistortMaterial
        color={ACCENT}
        distort={0.42}
        speed={1.6}
        transparent
        opacity={0.32}
        roughness={0.12}
        metalness={0.1}
        emissive={VIOLET}
        emissiveIntensity={0.12}
      />
    </mesh>
  );
}

/** Wireframe shell slightly larger than the blob, counter-rotating. */
function Shell({ animate }: { animate: boolean }) {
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
      <meshBasicMaterial color={VIOLET} wireframe transparent opacity={0.22} />
    </mesh>
  );
}

/** Thin teal orbit ring, tilted. */
function Orbit({ animate }: { animate: boolean }) {
  const ref = useRef<Mesh>(null);
  useFrame((_, delta) => {
    if (ref.current && animate) ref.current.rotation.z += delta * 0.2;
  });
  return (
    <mesh ref={ref} rotation={[Math.PI / 2.4, 0.3, 0]}>
      <torusGeometry args={[3.1, 0.012, 8, 128]} />
      <meshBasicMaterial color={TEAL} transparent opacity={0.5} />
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

export default function HeroScene() {
  const reduce = useReducedMotion();
  const animate = !reduce;

  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [0, 0, 7.5], fov: 42 }}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      style={{ background: "transparent" }}
    >
      <ambientLight intensity={0.5} />
      <pointLight position={[6, 4, 6]} intensity={40} color={ACCENT} />
      <pointLight position={[-6, -3, 4]} intensity={26} color={VIOLET} />
      <pointLight position={[0, 5, -6]} intensity={18} color={TEAL} />

      <Rig animate={animate}>
        <Blob animate={animate} />
        <Shell animate={animate} />
        <Orbit animate={animate} />
        <Shard position={[3.2, 1.1, -1]} color={ACCENT} speed={1.6} />
        <Shard position={[-3.4, -0.8, 0.5]} color={VIOLET} speed={1.2} />
        <Shard position={[2.6, -1.8, 1]} color={TEAL} speed={2} scale={0.7} />
        <Shard position={[-2.4, 1.9, -1.5]} color={ACCENT} speed={1.4} scale={0.8} />
        <Shard position={[0.4, 2.6, -2]} color={VIOLET} speed={1.8} scale={0.6} />
      </Rig>

      <Stars radius={42} depth={28} count={900} factor={2.2} saturation={0.4} fade speed={animate ? 0.6 : 0} />
    </Canvas>
  );
}
