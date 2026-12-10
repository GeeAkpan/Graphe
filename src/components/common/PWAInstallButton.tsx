import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { playTapSound } from '../../utils/sound';
import { GrapheLogo } from '../brand/GrapheLogo';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          playTapSound();
          install();
        }}
        className={`min-h-[40px] rounded-xl bg-[#C5A46D] hover:bg-[#D2B37E] text-[#173D2D] font-display font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
          compact ? 'px-3 py-1.5' : 'px-4 py-2'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => {
            playTapSound();
            setShowIOSGuide(true);
          }}
          className={`min-h-[40px] rounded-xl bg-[#FCF9F2] border border-[#173D2D]/20 hover:border-[#173D2D]/45 text-[#173D2D] font-display font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
            compact ? 'px-3 py-1.5' : 'px-3.5 py-2'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5 text-[#A68449] shrink-0" />
          <span>Add App</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-4 bg-[#0F2B1F]/70 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl bg-[#FCF9F2] border-t-2 sm:border-2 border-[#173D2D]/15 p-6 pb-safe shadow-2xl space-y-4">
              <div className="sm:hidden w-10 h-1.5 rounded-full bg-[#173D2D]/20 mx-auto -mt-2 mb-2" />
              <div className="flex items-center justify-between gap-3">
                <GrapheLogo size="sm" variant="dark" />
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="w-10 h-10 rounded-xl hover:bg-[#DCE5D9]/50 flex items-center justify-center text-[#173D2D] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <h3 id="ios-install-title" className="font-display text-lg font-extrabold text-[#173D2D]">
                Install GRAPHĒ on iPhone / iPad
              </h3>
              <ol className="space-y-2.5 text-sm text-[#252A26]/85 leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#173D2D] text-[#F5F0E5] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    Tap the <strong className="inline-flex items-center gap-1 text-[#173D2D]">Share <Share className="w-3.5 h-3.5" /></strong> button in Safari&apos;s toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#173D2D] text-[#F5F0E5] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    Scroll down and tap <strong className="text-[#173D2D]">Add to Home Screen</strong> for full-screen app access.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[46px] rounded-2xl bg-[#173D2D] hover:bg-[#235741] text-[#F5F0E5] font-display font-bold text-sm cursor-pointer transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
