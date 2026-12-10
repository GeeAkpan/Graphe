interface GrapheLogoProps {
  variant?: 'dark' | 'light' | 'gold';
  showWordmark?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function GrapheLogo({
  variant = 'dark',
  showWordmark = true,
  size = 'md',
  className = '',
}: GrapheLogoProps) {
  const iconColor =
    variant === 'gold' ? '#C5A46D' : variant === 'light' ? '#F5F0E5' : '#C5A46D';
  const textColor =
    variant === 'light' ? 'text-[#F5F0E5]' : 'text-[#173D2D]';

  const iconSize = size === 'lg' ? 40 : size === 'sm' ? 26 : 32;
  const textSize =
    size === 'lg'
      ? 'text-2xl tracking-[0.22em]'
      : size === 'sm'
        ? 'text-base tracking-[0.18em]'
        : 'text-xl tracking-[0.2em]';

  return (
    <span className={`inline-flex items-center gap-2.5 shrink-0 whitespace-nowrap ${className}`}>
      <svg
        width={iconSize}
        height={Math.round(iconSize * 0.78)}
        viewBox="0 0 64 50"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Left Upper Curved Page */}
        <path
          d="M 31 44 C 28 24, 19 10, 6 6 L 6 12 C 17 16, 26 27, 31 44 Z"
          fill={iconColor}
        />
        {/* Right Upper Curved Page */}
        <path
          d="M 33 44 C 36 24, 45 10, 58 6 L 58 12 C 47 16, 38 27, 33 44 Z"
          fill={iconColor}
        />
        {/* Left Outer Open Frame */}
        <path
          d="M 32 47 C 24 31, 13 22, 3 19 L 3 34 C 14 35, 24 39, 32 47 Z"
          stroke={iconColor}
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        {/* Right Outer Open Frame */}
        <path
          d="M 32 47 C 40 31, 51 22, 61 19 L 61 34 C 50 35, 40 39, 32 47 Z"
          stroke={iconColor}
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
      </svg>

      {showWordmark && (
        <span className={`font-display font-bold leading-none ${textSize} ${textColor}`}>
          GRAPHĒ
        </span>
      )}
    </span>
  );
}
