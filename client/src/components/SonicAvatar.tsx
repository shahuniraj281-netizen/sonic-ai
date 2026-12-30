import { motion } from 'framer-motion';

interface SonicAvatarProps {
  mode: 'idle' | 'listening' | 'thinking' | 'speaking';
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Animated dual red/blue neon emblem featuring the user's Niraj crest.
 */
export function SonicAvatar({ mode, size = 'md' }: SonicAvatarProps) {
  const dims = size === 'sm' ? 'w-11 h-11' : size === 'lg' ? 'w-40 h-40' : 'w-16 h-16';
  const ringScale = mode === 'speaking' ? [1, 1.14, 1] : mode === 'listening' ? [1, 1.18, 1] : [1, 1.05, 1];
  const ringDuration = mode === 'listening' ? 0.85 : mode === 'speaking' ? 0.65 : 2.6;

  return (
    <div className={`relative flex items-center justify-center ${dims} select-none`}>
      {/* Dual Red/Blue Neon Glow Halo */}
      <motion.div
        animate={{ scale: ringScale, opacity: mode === 'idle' ? [0.45, 0.75, 0.45] : [0.65, 1, 0.65] }}
        transition={{ repeat: Infinity, duration: ringDuration, ease: 'easeInOut' }}
        className="absolute inset-0 rounded-full blur-lg"
        style={{
          background: 'linear-gradient(135deg, #ff1744 0%, #7c3aed 50%, #00e5ff 100%)',
        }}
      />

      {/* Rotating Neon Ring */}
      <motion.div
        animate={{ rotate: 360 }}
        transition={{
          repeat: Infinity,
          duration: mode === 'thinking' ? 1.4 : mode === 'speaking' ? 2.5 : 8,
          ease: 'linear',
        }}
        className="absolute inset-[-2px] rounded-full p-[2px]"
        style={{
          background: 'conic-gradient(from 0deg, #ff1744, #ff5252, #00e5ff, #00a6ff, #ff1744)',
        }}
      >
        <div className="w-full h-full rounded-full bg-[#03040a]" />
      </motion.div>

      {/* Emblem Image */}
      <div className="relative w-full h-full rounded-full overflow-hidden border border-white/15 bg-black flex items-center justify-center">
        <img
          src="/niraj-emblem.jpg"
          alt="NIRAJ SONIC AI Emblem"
          className="w-full h-full object-cover scale-105"
        />
      </div>
    </div>
  );
}
