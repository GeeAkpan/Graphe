interface IconProps {
  className?: string;
  size?: number;
}

export function ModernStreakIcon({ className = '', size = 24 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M16.8 3.2C17.4 7.8 23 10.6 24.4 16.4C25.6 21.8 21.8 27.6 16 28.4C10.2 27.6 6.4 22.4 7.6 16.8C8.3 13.4 10.5 11.2 11.4 9.5C12.2 11.2 13.6 12.1 14.4 12.1C13.6 8.4 15.2 5.1 16.8 3.2Z"
        fill="#D96B27"
      />
      <path
        d="M16.2 13.4C18.6 15.6 20.4 18.4 19.6 22.1C19 24.7 17.5 26.2 16 26.6C13.8 26 12.2 24 12.2 21.2C12.2 18.2 14.3 15.7 16.2 13.4Z"
        fill="#F4B840"
      />
      <ellipse cx="16" cy="22.8" rx="2.1" ry="2.6" fill="#FCF9F2" fillOpacity="0.85" />
    </svg>
  );
}

export function ModernXpIcon({ className = '', size = 24 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M17.8 3.4L7.4 16.8C6.9 17.5 7.4 18.5 8.2 18.5H15.2L13.6 28.2C13.4 29.2 14.7 29.7 15.3 28.9L24.8 15.6C25.3 14.9 24.8 13.9 24 13.9H17.2L19.4 4.2C19.6 3.2 18.4 2.7 17.8 3.4Z"
        fill="#C5A46D"
      />
      <path
        d="M17.8 5.2L9.8 16.5H15.6L14.4 25.4L22.2 15.6H16.3L17.8 5.2Z"
        fill="#F2D48F"
      />
    </svg>
  );
}

export function ModernTargetIcon({ className = '', size = 24 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="12.5" fill="#1E7F4F" fillOpacity="0.18" />
      <circle cx="16" cy="16" r="10.5" stroke="#1E7F4F" strokeWidth="3.2" />
      <circle cx="16" cy="16" r="5.5" fill="#1E7F4F" />
      <circle cx="16" cy="16" r="2.3" fill="#FCF9F2" />
      <path d="M21 11L26.5 5.5" stroke="#C5A46D" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M23.5 5H27V8.5" stroke="#C5A46D" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ModernTrophyIcon({ className = '', size = 24 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M8.5 6.5H23.5V13.8C23.5 18 20.1 21.4 16 21.4C11.9 21.4 8.5 18 8.5 13.8V6.5Z"
        fill="#C5A46D"
      />
      <path
        d="M8.5 8.5H5.2C4.5 8.5 4 9.1 4.1 9.8C4.5 12.9 6.3 15.1 8.8 15.7"
        stroke="#A68449"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M23.5 8.5H26.8C27.5 8.5 28 9.1 27.9 9.8C27.5 12.9 25.7 15.1 23.2 15.7"
        stroke="#A68449"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <rect x="14" y="21" width="4" height="4.5" fill="#A68449" />
      <rect x="10.5" y="25" width="11" height="3.2" rx="1.6" fill="#173D2D" />
      <path d="M12.2 10.2H15.5V16.8C13.6 16.2 12.2 14.5 12.2 12.4V10.2Z" fill="#F2D48F" fillOpacity="0.65" />
    </svg>
  );
}

export function ModernScrollIcon({ className = '', size = 24 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <rect x="6.5" y="5.5" width="19" height="21" rx="4" fill="#173D2D" />
      <rect x="9" y="8" width="14" height="16" rx="2.5" fill="#FCF9F2" />
      <path d="M12 12H20M12 15.8H20M12 19.6H17" stroke="#C5A46D" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="24" cy="23.5" r="4.5" fill="#C5A46D" />
      <path d="M22.2 23.5L23.5 24.8L25.9 22.3" stroke="#173D2D" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ModernCompassIcon({ className = '', size = 24 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="12" fill="#173D2D" />
      <circle cx="16" cy="16" r="9.2" fill="#FCF9F2" />
      <path d="M19.8 12.2L17.4 17.4L12.2 19.8L14.6 14.6L19.8 12.2Z" fill="#C5A46D" />
      <path d="M19.8 12.2L17.4 17.4L14.6 14.6L19.8 12.2Z" fill="#D96B27" />
      <circle cx="16" cy="16" r="1.5" fill="#173D2D" />
    </svg>
  );
}

export function ModernHomeIcon({ className = '', size = 24 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M5.2 14.6L16 5.4L26.8 14.6V25.2C26.8 26.5 25.7 27.6 24.4 27.6H7.6C6.3 27.6 5.2 26.5 5.2 25.2V14.6Z"
        fill="#173D2D"
      />
      <path
        d="M3.6 14.4L16 4L28.4 14.4"
        stroke="#C5A46D"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="12.8" y="17.2" width="6.4" height="10.4" rx="2" fill="#FCF9F2" />
    </svg>
  );
}

export function ModernCrownIcon({ className = '', size = 24 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M4.8 10.6L10.6 16.4L16 7.4L21.4 16.4L27.2 10.6L24.8 24.4H7.2L4.8 10.6Z"
        fill="#C5A46D"
      />
      <rect x="7" y="23.5" width="18" height="3.2" rx="1.6" fill="#A68449" />
      <circle cx="16" cy="6.6" r="2" fill="#F2D48F" />
      <circle cx="4.8" cy="9.8" r="1.8" fill="#F2D48F" />
      <circle cx="27.2" cy="9.8" r="1.8" fill="#F2D48F" />
    </svg>
  );
}

export function ModernShieldCheckIcon({ className = '', size = 24 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M16 4L26 8.2V15.4C26 21.8 21.7 26.6 16 28.4C10.3 26.6 6 21.8 6 15.4V8.2L16 4Z"
        fill="#266473"
      />
      <path
        d="M11.6 16.2L14.6 19.2L20.8 12.8"
        stroke="#FCF9F2"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ModernShareIcon({ className = '', size = 22 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <circle cx="23" cy="7.5" r="4" fill="#C5A46D" />
      <circle cx="8.5" cy="16" r="4.2" fill="#173D2D" />
      <circle cx="23" cy="24.5" r="4" fill="#1E7F4F" />
      <path d="M12.2 14L19.4 9.5M12.2 18L19.4 22.5" stroke="#173D2D" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export function ModernBookIcon({ className = '', size = 24 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 7.2C5 6.1 5.9 5.2 7 5.2H14.5C15.3 5.2 16 5.9 16 6.7V25.5C16 25.5 12.8 23.6 7 23.6C5.9 23.6 5 22.7 5 21.6V7.2Z"
        fill="#FCF9F2"
        stroke="#C5A46D"
        strokeWidth="2"
      />
      <path
        d="M27 7.2C27 6.1 26.1 5.2 25 5.2H17.5C16.7 5.2 16 5.9 16 6.7V25.5C16 25.5 19.2 23.6 25 23.6C26.1 23.6 27 22.7 27 21.6V7.2Z"
        fill="#DCE5D9"
        stroke="#C5A46D"
        strokeWidth="2"
      />
    </svg>
  );
}

export function ModernAwardIcon({ className = '', size = 24 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path d="M11.5 19L9.2 28.2L16 25L22.8 28.2L20.5 19" fill="#1E7F4F" />
      <circle cx="16" cy="13" r="8.5" fill="#C5A46D" />
      <circle cx="16" cy="13" r="5.5" fill="#F2D48F" />
      <path
        d="M16 9.2L17.1 11.6L19.7 11.9L17.8 13.7L18.3 16.3L16 15L13.7 16.3L14.2 13.7L12.3 11.9L14.9 11.6L16 9.2Z"
        fill="#173D2D"
      />
    </svg>
  );
}

export function ModernStarIcon({ className = '', size = 24 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M16 3.8L19.6 11.2L27.8 12.4L21.9 18.1L23.3 26.2L16 22.4L8.7 26.2L10.1 18.1L4.2 12.4L12.4 11.2L16 3.8Z"
        fill="#C5A46D"
      />
      <path
        d="M16 7.4L18.3 12.2L23.5 13L19.7 16.6L20.6 21.8L16 19.3L11.4 21.8L12.3 16.6L8.5 13L13.7 12.2L16 7.4Z"
        fill="#F2D48F"
      />
    </svg>
  );
}

export function ModernUsersIcon({ className = '', size = 24 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <circle cx="12.5" cy="11.5" r="4.2" fill="#173D2D" />
      <path
        d="M4.8 25.4C4.8 21.2 8.2 18.2 12.5 18.2C16.8 18.2 20.2 21.2 20.2 25.4V26.4H4.8V25.4Z"
        fill="#173D2D"
      />
      <circle cx="21.5" cy="12.8" r="3.4" fill="#C5A46D" />
      <path
        d="M18.6 19.2C22.4 19.4 26.8 21.6 26.8 25.4V26.4H21.2"
        fill="#C5A46D"
      />
    </svg>
  );
}

export function ModernSparklesIcon({ className = '', size = 20 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M16.5 4L18.8 11.2L26 13.5L18.8 15.8L16.5 23L14.2 15.8L7 13.5L14.2 11.2L16.5 4Z"
        fill="#C5A46D"
      />
      <path
        d="M24.5 19L25.6 22.4L29 23.5L25.6 24.6L24.5 28L23.4 24.6L20 23.5L23.4 22.4L24.5 19Z"
        fill="#1E7F4F"
      />
      <circle cx="8" cy="7.5" r="2" fill="#F2D48F" />
    </svg>
  );
}

export function ModernAlarmIcon({ className = '', size = 24 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path d="M7.5 6.2L4.2 9.4M24.5 6.2L27.8 9.4" stroke="#C5A46D" strokeWidth="2.8" strokeLinecap="round" />
      <circle cx="16" cy="17" r="10.5" fill="#173D2D" />
      <circle cx="16" cy="17" r="7.8" fill="#FCF9F2" />
      <path d="M16 12.2V17L19.4 19.2" stroke="#D96B27" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="16" cy="17" r="1.4" fill="#173D2D" />
      <path d="M9.5 26.2L8 28.4M22.5 26.2L24 28.4" stroke="#173D2D" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function ModernAudioIcon({ className = '', size = 22 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M5.5 12.6H10.5L17.4 6.8C18.1 6.2 19.2 6.7 19.2 7.6V24.4C19.2 25.3 18.1 25.8 17.4 25.2L10.5 19.4H5.5C4.7 19.4 4 18.7 4 17.9V14.1C4 13.3 4.7 12.6 5.5 12.6Z"
        fill="#173D2D"
      />
      <path
        d="M22.8 11.4C24.2 12.7 25 14.3 25 16C25 17.7 24.2 19.3 22.8 20.6"
        stroke="#C5A46D"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M25.8 8.4C27.9 10.4 29 13.1 29 16C29 18.9 27.9 21.6 25.8 23.6"
        stroke="#1E7F4F"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ModernBookmarkIcon({ className = '', size = 22 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M8.5 5.5C8.5 4.4 9.4 3.5 10.5 3.5H21.5C22.6 3.5 23.5 4.4 23.5 5.5V27.4C23.5 28.2 22.6 28.7 21.9 28.2L16 23.8L10.1 28.2C9.4 28.7 8.5 28.2 8.5 27.4V5.5Z"
        fill="#173D2D"
      />
      <path
        d="M12 8.5H20V14.5L16 12L12 14.5V8.5Z"
        fill="#C5A46D"
      />
    </svg>
  );
}

export function ModernHighlightIcon({ className = '', size = 22 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M19.8 5.2L26.8 12.2L14.4 24.6L7.4 17.6L19.8 5.2Z"
        fill="#173D2D"
      />
      <path
        d="M17.2 7.8L24.2 14.8L21.5 17.5L14.5 10.5L17.2 7.8Z"
        fill="#C5A46D"
      />
      <path
        d="M7.4 17.6L14.4 24.6L9.4 26.8L5.2 22.6L7.4 17.6Z"
        fill="#F2D48F"
      />
      <rect x="4.5" y="27.2" width="23" height="2.4" rx="1.2" fill="#1E7F4F" />
    </svg>
  );
}
