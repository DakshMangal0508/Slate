import { motion } from 'motion/react';
import { useState, type ReactNode } from 'react';

interface SpotlightCardProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  spotlightColor?: string;
  onClick?: () => void;
}

/**
 * hover.dev + BoardUI inspired bento card with cursor-tracking radial spotlight glow
 * and crisp spring entrance animation.
 */
export function SpotlightCard({
  children,
  className = '',
  delay = 0,
  spotlightColor = 'rgba(var(--glow-rgb), 0.14)',
  onClick,
}: SpotlightCardProps) {
  const [pos, setPos] = useState({ x: 0, y: 0, active: false });

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.38, delay, ease: [0.22, 1, 0.36, 1] }}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setPos({ x: e.clientX - rect.left, y: e.clientY - rect.top, active: true });
      }}
      onMouseLeave={() => setPos((p) => ({ ...p, active: false }))}
      onClick={onClick}
      className={`bento-card overflow-hidden ${className}`}
    >
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: pos.active ? 1 : 0,
          background: `radial-gradient(320px circle at ${pos.x}px ${pos.y}px, ${spotlightColor}, transparent 68%)`,
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </motion.div>
  );
}
