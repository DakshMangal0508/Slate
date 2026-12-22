import {
  GodRays,
  GrainGradient,
  MeshGradient,
  SmokeRing,
  StaticMeshGradient,
  Swirl,
  Warp,
} from '@paper-design/shaders-react';
import { Component, useEffect, useState, type ReactNode } from 'react';
import type { ShaderVariant } from '../types/planner';

export const SHADER_OPTIONS: Array<{
  id: ShaderVariant;
  name: string;
  vibe: string;
}> = [
  { id: 'mesh', name: 'Mesh Flow', vibe: 'Organic fluid ribbons' },
  { id: 'grain', name: 'Grain Gradient', vibe: 'Soft tactile film aura' },
  { id: 'swirl', name: 'Liquid Swirl', vibe: 'Hypnotic velvet drift' },
  { id: 'warp', name: 'Silk Warp', vibe: 'Deep folded silk waves' },
  { id: 'smoke-ring', name: 'Smoke Ring', vibe: 'Ambient glowing halo' },
  { id: 'god-rays', name: 'God Rays', vibe: 'Radiant sunlit beams' },
  { id: 'static-mesh', name: 'Static Mesh', vibe: 'Zero-motion calm print' },
];

export const USER_STATIC_MESH_PRESET = {
  colors: ['#ffad0a', '#6200ff', '#e2a3ff', '#ff99fd'] as [string, string, string, string],
  scale: 1,
  positions: 2,
  waveX: 1,
  waveXShift: 0.6,
  waveY: 1,
  waveYShift: 0.21,
  mixing: 0.69,
  grainMixer: 0,
  grainOverlay: 0,
  rotation: 270,
  offsetX: 0,
  offsetY: 0,
};

interface ShaderBackdropProps {
  colors: [string, string, string, string];
  variant?: ShaderVariant;
  speed?: number;
  distortion?: number;
  swirl?: number;
  opacity?: number;
  className?: string;
}

class ShaderErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

function useIsMobileOrReducedMotion() {
  const [lowPower, setLowPower] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(max-width: 767px)').matches ||
      window.matchMedia('(hover: none) and (pointer: coarse)').matches ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const queries = [
      window.matchMedia('(max-width: 767px)'),
      window.matchMedia('(hover: none) and (pointer: coarse)'),
      window.matchMedia('(prefers-reduced-motion: reduce)'),
    ];
    const update = () => setLowPower(queries.some((q) => q.matches));
    update();
    queries.forEach((q) => q.addEventListener?.('change', update));
    return () => queries.forEach((q) => q.removeEventListener?.('change', update));
  }, []);

  return lowPower;
}

export function ShaderBackdrop({
  colors,
  variant = 'mesh',
  speed = 0.26,
  distortion = 0.85,
  swirl = 0.6,
  opacity = 1,
  className = '',
}: ShaderBackdropProps) {
  const lowPower = useIsMobileOrReducedMotion();
  const fill = { width: '100%', height: '100%' };
  const isAnimated = variant !== 'static-mesh' && speed > 0;
  const animDuration = `${Math.max(9, Math.round(18 / Math.max(0.18, speed)))}s`;

  const mobileCssBackdrop = (
    <div
      className="relative h-full w-full overflow-hidden"
      style={{ backgroundColor: colors[0], contain: 'strict' }}
    >
      <div
        className={`absolute -left-1/4 -top-1/4 h-[85%] w-[85%] rounded-full ${
          isAnimated ? 'slate-mobile-blob-a' : ''
        }`}
        style={{
          background: `radial-gradient(circle, ${colors[2]}cc 0%, ${colors[1]}55 48%, transparent 74%)`,
          animationDuration: animDuration,
        }}
      />
      <div
        className={`absolute -bottom-1/4 -right-1/4 h-[90%] w-[90%] rounded-full ${
          isAnimated ? 'slate-mobile-blob-b' : ''
        }`}
        style={{
          background: `radial-gradient(circle, ${colors[3]}aa 0%, ${colors[1]}66 46%, transparent 75%)`,
          animationDuration: animDuration,
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 45%, ${colors[1]}33 0%, transparent 65%)`,
        }}
      />
    </div>
  );

  const cssFallback = mobileCssBackdrop;

  const renderShader = () => {
    switch (variant) {
      case 'static-mesh':
        return (
          <StaticMeshGradient
            colors={colors}
            scale={USER_STATIC_MESH_PRESET.scale}
            positions={USER_STATIC_MESH_PRESET.positions}
            waveX={USER_STATIC_MESH_PRESET.waveX}
            waveXShift={USER_STATIC_MESH_PRESET.waveXShift}
            waveY={USER_STATIC_MESH_PRESET.waveY}
            waveYShift={USER_STATIC_MESH_PRESET.waveYShift}
            mixing={USER_STATIC_MESH_PRESET.mixing}
            grainMixer={USER_STATIC_MESH_PRESET.grainMixer}
            grainOverlay={USER_STATIC_MESH_PRESET.grainOverlay}
            rotation={USER_STATIC_MESH_PRESET.rotation}
            offsetX={USER_STATIC_MESH_PRESET.offsetX}
            offsetY={USER_STATIC_MESH_PRESET.offsetY}
            style={fill}
          />
        );
      case 'grain':
        return (
          <GrainGradient
            colors={colors}
            colorBack={colors[0]}
            speed={speed}
            softness={0.65}
            intensity={0.45}
            noise={0.3}
            shape="corners"
            style={fill}
          />
        );
      case 'swirl':
        return (
          <Swirl
            colors={colors}
            colorBack={colors[0]}
            speed={speed}
            bandCount={3}
            twist={0.35}
            softness={0.5}
            noise={0.25}
            style={fill}
          />
        );
      case 'warp':
        return (
          <Warp
            colors={colors}
            speed={speed}
            proportion={0.45}
            softness={0.85}
            distortion={0.25}
            swirl={0.75}
            swirlIterations={8}
            shape="checks"
            shapeScale={0.18}
            style={fill}
          />
        );
      case 'smoke-ring':
        return (
          <SmokeRing
            colors={[colors[1], colors[2], colors[3]]}
            colorBack={colors[0]}
            speed={speed}
            radius={0.5}
            thickness={0.55}
            noiseScale={2.2}
            noiseIterations={6}
            style={fill}
          />
        );
      case 'god-rays':
        return (
          <GodRays
            colors={[colors[2], colors[3], colors[1]]}
            colorBack={colors[0]}
            colorBloom={colors[3]}
            speed={speed}
            bloom={0.35}
            intensity={0.65}
            density={0.32}
            spotty={0.4}
            midSize={0.35}
            midIntensity={0.45}
            style={fill}
          />
        );
      case 'mesh':
      default:
        return (
          <MeshGradient
            colors={colors}
            speed={speed}
            distortion={distortion}
            swirl={swirl}
            style={fill}
          />
        );
    }
  };

  return (
    <div
      className={`pointer-events-none overflow-hidden ${className}`}
      style={{ opacity, contain: 'layout paint' }}
      aria-hidden="true"
    >
      {lowPower ? (
        mobileCssBackdrop
      ) : (
        <ShaderErrorBoundary fallback={cssFallback}>{renderShader()}</ShaderErrorBoundary>
      )}
    </div>
  );
}
