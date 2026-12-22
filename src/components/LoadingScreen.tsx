import { motion } from 'motion/react';
import type { ThemeDefinition } from '../lib/themes';
import type { ShaderVariant } from '../types/planner';
import { ShaderBackdrop } from './ShaderBackdrop';
import { SlateLogo } from './SlateLogo';

interface LoadingScreenProps {
  theme: ThemeDefinition;
  shaderStyle: ShaderVariant;
  shaderSpeed: number;
  message?: string;
}

export function LoadingScreen({
  theme,
  shaderStyle,
  shaderSpeed,
  message = 'Preparing your workspace...',
}: LoadingScreenProps) {
  return (
    <motion.div
      key="slate-loading-screen"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.015 }}
      transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-bg text-text"
    >
      {/* Subtle Paper Shader wash behind the open drafting canvas */}
      <ShaderBackdrop
        variant={shaderStyle}
        colors={theme.shaderColors}
        speed={Math.max(0.14, shaderSpeed)}
        opacity={0.45}
        className="fixed inset-0 z-0"
      />
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            theme.mode === 'light'
              ? 'radial-gradient(circle at center, rgba(255,255,255,0.45), rgba(248,250,252,0.88))'
              : 'radial-gradient(circle at center, rgba(10,16,30,0.42), rgba(5,9,18,0.92))',
        }}
      />

      {/* Open-canvas blueprint logo drafting centerpiece (no box clipping the datum lines!) */}
      <div className="relative z-10 flex flex-col items-center">
        <div className="flex h-44 w-56 items-center justify-center">
          <SlateLogo size={172} motionMode="loading" />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="mt-1 text-2xl font-semibold tracking-tight text-text"
        >
          Slate
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.7 }}
          transition={{ delay: 0.5, duration: 0.4 }}
          className="mt-2 text-xs font-medium text-muted"
        >
          {message}
        </motion.p>
      </div>
    </motion.div>
  );
}
