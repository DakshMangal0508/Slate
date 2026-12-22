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
      exit={{ opacity: 0, scale: 1.02 }}
      transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-bg text-text"
    >
      {/* Living Paper Shader backdrop */}
      <ShaderBackdrop
        variant={shaderStyle}
        colors={theme.shaderColors}
        speed={Math.max(0.18, shaderSpeed)}
        opacity={1}
        className="fixed inset-0 z-0"
      />
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            theme.mode === 'light'
              ? 'radial-gradient(circle at center, rgba(255,255,255,0.22), rgba(248,250,252,0.56))'
              : 'radial-gradient(circle at center, rgba(8,12,24,0.22), rgba(6,10,20,0.68))',
        }}
      />
      <div className="canvas-grid pointer-events-none fixed inset-0 z-0 opacity-50" />

      {/* Center brand mark + minimal progress sweep */}
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        className="relative z-10 flex flex-col items-center"
      >
        <div
          className="mb-5 flex h-24 w-24 items-center justify-center rounded-[28px] border border-white/15 bg-surface/75 backdrop-blur-xl"
          style={{
            boxShadow:
              'inset 0 1px 0 rgba(255,255,255,0.28), 0 28px 60px -20px rgb(var(--glow-rgb) / 0.45)',
          }}
        >
          <SlateLogo size={60} motionMode="loading" />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12, duration: 0.35 }}
          className="text-2xl font-semibold tracking-tight text-text"
        >
          Slate
        </motion.div>

        {/* Precision horizontal progress shimmer */}
        <div className="mt-5 h-[3px] w-44 overflow-hidden rounded-full bg-text/15">
          <motion.div
            initial={{ x: '-65%' }}
            animate={{ x: '165%' }}
            transition={{ duration: 1.35, repeat: Infinity, ease: [0.4, 0, 0.2, 1] }}
            className="h-full w-2/5 rounded-full"
            style={{
              background:
                'linear-gradient(90deg, transparent, rgb(var(--color-accent)), rgb(var(--color-accent-2)), transparent)',
            }}
          />
        </div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.22 }}
          className="mt-3 text-xs font-medium text-muted"
        >
          {message}
        </motion.p>
      </motion.div>
    </motion.div>
  );
}
