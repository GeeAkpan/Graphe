import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

export type FolioMood =
  | 'idle'
  | 'waving'
  | 'happy'
  | 'celebrating'
  | 'encouraging'
  | 'thinking'
  | 'streak'
  | 'proud';

interface FolioMascotProps {
  mood?: FolioMood;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  message?: string;
  className?: string;
  onClick?: () => void;
  quiet?: boolean;
}

const SIZE_MAP = {
  xs: 52,
  sm: 76,
  md: 108,
  lg: 144,
  xl: 184,
};

export function FolioMascot({
  mood = 'idle',
  size = 'md',
  message,
  className = '',
  onClick,
  quiet = false,
}: FolioMascotProps) {
  const prefersReducedMotion = useReducedMotion();
  const [isBlinking, setIsBlinking] = useState(false);
  const [booped, setBooped] = useState(false);

  useEffect(() => {
    if (quiet || prefersReducedMotion) return;
    const interval = setInterval(() => {
      setIsBlinking(true);
      setTimeout(() => setIsBlinking(false), 140);
    }, 3600);
    return () => clearInterval(interval);
  }, [quiet, prefersReducedMotion]);

  const px = SIZE_MAP[size];

  const handleTap = () => {
    if (!prefersReducedMotion) {
      setBooped(true);
      setTimeout(() => setBooped(false), 450);
    }
    onClick?.();
  };

  const bodyAnimation =
    prefersReducedMotion || quiet
      ? {}
      : mood === 'celebrating'
        ? { y: [0, -9, 0, -5, 0], rotate: [0, -3, 3, -2, 0] }
        : mood === 'happy'
          ? { y: [0, -5, 0], scale: [1, 1.03, 1] }
          : mood === 'encouraging'
            ? { rotate: [0, -3, 0] }
            : mood === 'streak'
              ? { y: [0, -4, 0] }
              : { y: [0, -3, 0] };

  const bodyTransition =
    prefersReducedMotion || quiet
      ? { duration: 0 }
      : mood === 'celebrating'
        ? { duration: 1.4, repeat: Infinity, repeatDelay: 1.1, ease: 'easeInOut' as const }
        : { duration: 3.1, repeat: Infinity, ease: 'easeInOut' as const };

  const bulbLit = mood === 'celebrating' || mood === 'happy' || mood === 'thinking' || mood === 'proud';

  return (
    <div className={`inline-flex items-center gap-3.5 ${className}`}>
      <motion.button
        type="button"
        onClick={handleTap}
        aria-label={`GRAPHĒ mascot (${mood})`}
        whileHover={prefersReducedMotion ? undefined : { scale: 1.05 }}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
        animate={booped ? { rotate: [0, -8, 8, 0], scale: [1, 1.08, 1] } : undefined}
        transition={{ duration: 0.3 }}
        className="relative shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173D2D] rounded-2xl"
        style={{ width: px, height: px }}
      >
        <motion.svg
          viewBox="0 0 160 165"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full overflow-visible drop-shadow-sm"
          animate={bodyAnimation}
          transition={bodyTransition}
        >
          <defs>
            <linearGradient id="grapheBodyFront" x1="36" y1="48" x2="120" y2="140" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#35D04B" />
              <stop offset="65%" stopColor="#1DB038" />
              <stop offset="100%" stopColor="#128728" />
            </linearGradient>
            <linearGradient id="grapheBodySide" x1="20" y1="54" x2="48" y2="140" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1D9F35" />
              <stop offset="100%" stopColor="#0E6B20" />
            </linearGradient>
            <radialGradient id="grapheBulbGlow" cx="50%" cy="40%" r="55%">
              <stop offset="0%" stopColor="#FFF799" />
              <stop offset="55%" stopColor="#F4DE3B" />
              <stop offset="100%" stopColor="#DFB620" />
            </radialGradient>
            <linearGradient id="grapheTileGrad" x1="94" y1="100" x2="132" y2="140" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FAF0BE" />
              <stop offset="100%" stopColor="#DFCA88" />
            </linearGradient>
          </defs>

          {/* Ground Shadow */}
          <ellipse cx="78" cy="150" rx="40" ry="7" fill="#173D2D" fillOpacity="0.16" />

          {/* Lightbulb Rays */}
          <motion.g
            animate={
              prefersReducedMotion
                ? undefined
                : bulbLit
                  ? { opacity: [0.65, 1, 0.65], scale: [0.95, 1.07, 0.95] }
                  : { opacity: [0.7, 0.9, 0.7] }
            }
            style={{ originX: '79px', originY: '28px' }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
          >
            <line x1="79" y1="5" x2="79" y2="13" stroke="#F4DE3B" strokeWidth="4.5" strokeLinecap="round" />
            <line x1="59" y1="13" x2="64" y2="19" stroke="#F4DE3B" strokeWidth="4.5" strokeLinecap="round" />
            <line x1="99" y1="13" x2="94" y2="19" stroke="#F4DE3B" strokeWidth="4.5" strokeLinecap="round" />
          </motion.g>

          {/* Soft Bulb Halo */}
          {(bulbLit || mood === 'streak') && (
            <circle
              cx="79"
              cy="31"
              r="21"
              fill={mood === 'streak' ? '#D96B27' : '#F4DE3B'}
              fillOpacity="0.28"
            />
          )}

          {/* Left Arm */}
          <motion.path
            d={
              mood === 'waving' || mood === 'celebrating'
                ? 'M 33 98 C 14 86, 12 64, 24 54'
                : 'M 33 96 C 14 102, 16 125, 36 129'
            }
            stroke="#128728"
            strokeWidth="15"
            strokeLinecap="round"
            animate={
              prefersReducedMotion
                ? undefined
                : mood === 'waving'
                  ? { rotate: [0, -14, 8, -12, 0] }
                  : mood === 'celebrating'
                    ? { y: [0, -5, 0] }
                    : undefined
            }
            style={{ originX: '33px', originY: '98px' }}
            transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.path
            d={
              mood === 'waving' || mood === 'celebrating'
                ? 'M 33 98 C 14 86, 12 64, 24 54'
                : 'M 33 96 C 14 102, 16 125, 36 129'
            }
            stroke="#27BD43"
            strokeWidth="10"
            strokeLinecap="round"
          />

          {/* Rounded 3D Square Body - Side Bevel */}
          <rect
            x="27"
            y="50"
            width="95"
            height="92"
            rx="22"
            transform="rotate(-5 75 96)"
            fill="url(#grapheBodySide)"
          />
          {/* Rounded 3D Square Body - Main Face */}
          <rect
            x="33"
            y="48"
            width="92"
            height="92"
            rx="21"
            transform="rotate(-5 79 94)"
            fill="url(#grapheBodyFront)"
          />
          {/* Top Rim Highlight */}
          <path
            d="M 42 53 Q 77 45 113 49"
            stroke="#73EE84"
            strokeOpacity="0.55"
            strokeWidth="3.5"
            strokeLinecap="round"
          />

          {/* Lightbulb Socket & Glass */}
          <ellipse cx="79" cy="51" rx="10.5" ry="4.5" fill="#4E2B14" />
          <rect x="71" y="42" width="16" height="8" rx="3.5" fill="#6F3E1D" />
          <path
            d="M 64 31 C 64 21.5 70.5 16 79 16 C 87.5 16 94 21.5 94 31 C 94 37 89.5 41 86 44 L 72 44 C 68.5 41 64 37 64 31 Z"
            fill="url(#grapheBulbGlow)"
          />
          {/* Lightbulb Filament */}
          <path
            d="M 75 40 L 75 33 C 73 30 76 28 78 31 M 83 40 L 83 33 C 85 30 82 28 80 31"
            stroke="#C99A14"
            strokeOpacity="0.65"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {/* Specular Shine on Bulb */}
          <ellipse cx="72" cy="25" rx="3.5" ry="5.5" transform="rotate(-22 72 25)" fill="#FFFFFF" fillOpacity="0.55" />

          {/* Eyebrows */}
          {mood === 'encouraging' ? (
            <>
              <path d="M 52 72 Q 60 68 67 73" stroke="#173D2D" strokeWidth="4.2" strokeLinecap="round" />
              <path d="M 88 70 Q 95 65 102 69" stroke="#173D2D" strokeWidth="4.2" strokeLinecap="round" />
            </>
          ) : mood === 'thinking' ? (
            <>
              <path d="M 52 71 Q 60 67 67 70" stroke="#173D2D" strokeWidth="4.2" strokeLinecap="round" />
              <path d="M 88 64 Q 95 59 102 63" stroke="#173D2D" strokeWidth="4.2" strokeLinecap="round" />
            </>
          ) : (
            <>
              <path d="M 52 70 Q 60 64 68 68" stroke="#125224" strokeWidth="4.5" strokeLinecap="round" />
              <path d="M 87 67 Q 95 61 103 66" stroke="#125224" strokeWidth="4.5" strokeLinecap="round" />
            </>
          )}

          {/* Expressive Eyes */}
          {isBlinking ? (
            <>
              <path d="M 53 84 L 68 83" stroke="#173D2D" strokeWidth="4" strokeLinecap="round" />
              <path d="M 88 81 L 103 80" stroke="#173D2D" strokeWidth="4" strokeLinecap="round" />
            </>
          ) : mood === 'happy' || mood === 'celebrating' ? (
            <>
              <path d="M 52 86 Q 60 75 68 85" stroke="#173D2D" strokeWidth="4.2" strokeLinecap="round" fill="none" />
              <path d="M 87 83 Q 95 72 103 82" stroke="#173D2D" strokeWidth="4.2" strokeLinecap="round" fill="none" />
            </>
          ) : (
            <>
              {/* Left Eye */}
              <circle cx="60.5" cy="83.5" r="9.5" fill="#FFFFFF" />
              <circle cx={mood === 'thinking' ? 62 : 61} cy={mood === 'thinking' ? 81 : 83.5} r="6.2" fill="#173D2D" />
              <circle cx={mood === 'thinking' ? 60 : 58.5} cy={mood === 'thinking' ? 79 : 81} r="2.2" fill="#FFFFFF" />
              {/* Right Eye */}
              <circle cx="95.5" cy="80.5" r="9.5" fill="#FFFFFF" />
              <circle cx={mood === 'thinking' ? 97 : 95.5} cy={mood === 'thinking' ? 78 : 80.5} r="6.2" fill="#173D2D" />
              <circle cx={mood === 'thinking' ? 95 : 93} cy={mood === 'thinking' ? 76 : 78} r="2.2" fill="#FFFFFF" />
            </>
          )}

          {/* Warm Golden Cheeks */}
          <ellipse cx="48" cy="98" rx="6.5" ry="4.5" fill="#C5A46D" fillOpacity="0.65" />
          <ellipse cx="109" cy="93" rx="6.5" ry="4.5" fill="#C5A46D" fillOpacity="0.65" />

          {/* Expressive Mouth */}
          {mood === 'encouraging' ? (
            <path d="M 68 103 Q 79 107 90 101" stroke="#5A1412" strokeWidth="3.5" strokeLinecap="round" fill="none" />
          ) : mood === 'thinking' ? (
            <circle cx="80" cy="104" r="3.8" fill="#5A1412" />
          ) : (
            <g>
              <path
                d="M 62 98 Q 80 95 97 95 C 97 112 87 118 79 118 C 70 118 62 111 62 98 Z"
                fill="#5E1513"
              />
              <path
                d="M 68 111 Q 79 105 90 110 C 87 116 82 117.5 79 117.5 C 74 117.5 70 115 68 111 Z"
                fill="#E0523D"
              />
            </g>
          )}

          {/* Right Arm + Warm Ivory "A" Tile */}
          <motion.g
            animate={
              prefersReducedMotion
                ? undefined
                : mood === 'celebrating' || mood === 'proud'
                  ? { y: [0, -6, 0], rotate: [0, 4, 0] }
                  : undefined
            }
            style={{ originX: '122px', originY: '108px' }}
            transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
          >
            <path
              d="M 118 102 C 135 104, 138 122, 126 129"
              stroke="#128728"
              strokeWidth="14"
              strokeLinecap="round"
            />
            <path
              d="M 118 102 C 135 104, 138 122, 126 129"
              stroke="#27BD43"
              strokeWidth="9"
              strokeLinecap="round"
            />
            {/* Warm Ivory "A" Tile */}
            <g transform="rotate(14 114 121)">
              <rect
                x="96"
                y="102"
                width="36"
                height="37"
                rx="9"
                fill="url(#grapheTileGrad)"
                stroke="#C9B26D"
                strokeWidth="2"
              />
              <text
                x="114"
                y="128"
                textAnchor="middle"
                fill="#FCF9F2"
                fontFamily="Montserrat, sans-serif"
                fontWeight="800"
                fontSize="21"
              >
                A
              </text>
            </g>
          </motion.g>
        </motion.svg>
      </motion.button>

      {message && (
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative rounded-2xl bg-[#FCF9F2] border border-[#173D2D]/12 px-4 py-3 text-sm leading-relaxed text-[#252A26] shadow-sm max-w-md"
        >
          <p className="font-medium">{message}</p>
        </motion.div>
      )}
    </div>
  );
}
