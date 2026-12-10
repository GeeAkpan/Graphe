import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 md:bottom-5 left-4 right-4 sm:right-auto z-50 inline-flex items-center justify-center sm:justify-start gap-2 rounded-2xl bg-[#173D2D] border border-[#C5A46D]/60 px-4 py-2.5 text-xs font-bold text-[#F5F0E5] shadow-lg"
    >
      <WifiOff className="w-4 h-4 text-[#C5A46D] shrink-0" />
      <span>Offline Mode — Cached journeys &amp; downloaded Bibles ready</span>
    </div>
  );
}
