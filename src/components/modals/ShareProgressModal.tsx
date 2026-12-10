import { useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { UserProgress } from '../../services/progressService';
import {
  BIBLE_BOOK_CATEGORIES,
  computeLevelFromXp,
  getJourneyById,
  JOURNEYS,
} from '../../shared/curriculum';
import { playTapSound } from '../../utils/sound';
import { GrapheLogo } from '../brand/GrapheLogo';
import { ModernShareIcon } from '../icons/GrapheIcons';
import { FolioMascot } from '../mascot/FolioMascot';

interface ShareProgressModalProps {
  open: boolean;
  progress: UserProgress;
  headline?: string;
  onClose: () => void;
}

export function ShareProgressModal({
  open,
  progress,
  headline,
  onClose,
}: ShareProgressModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const [copied, setCopied] = useState(false);
  const [sharedNative, setSharedNative] = useState(false);

  if (!open) return null;

  const levelInfo = computeLevelFromXp(progress.totalXp);
  const activeJourney = getJourneyById(progress.activeJourneyId) ?? JOURNEYS[0];
  const booksReadCount = progress.booksRead?.length ?? 0;
  const totalTrackedBooks = BIBLE_BOOK_CATEGORIES.reduce((s, c) => s + c.books.length, 0);
  const shareUrl = typeof window !== 'undefined' ? window.location.origin : 'https://graphe.app';

  const cardHeadline =
    headline ||
    `Level ${levelInfo.level} ${levelInfo.title} on GRAPHĒ`;

  const shareText = [
    `${cardHeadline} ✨`,
    `🔥 ${progress.currentStreak}-day streak · ⚡ ${progress.totalXp.toLocaleString()} XP · 📖 ${progress.completedLessonIds.length} lessons completed`,
    booksReadCount > 0 ? `📚 ${booksReadCount}/${totalTrackedBooks} Bible books explored` : null,
    progress.bibleGoals && progress.bibleGoals.length > 0
      ? `🎯 Focus: ${progress.bibleGoals[0]}`
      : `🧭 Journey: ${activeJourney.title}`,
    'Know the Word. Live the Word.',
  ]
    .filter(Boolean)
    .join('\n');

  const encodedText = encodeURIComponent(shareText);
  const encodedUrl = encodeURIComponent(shareUrl);

  const xShareHref = `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`;
  const whatsappShareHref = `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`;
  const facebookShareHref = `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`;

  const handleCopyText = async () => {
    playTapSound();
    try {
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handleNativeShare = async () => {
    playTapSound();
    if (typeof navigator !== 'undefined' && 'share' in navigator) {
      try {
        await navigator.share({
          title: 'GRAPHĒ Scripture Progress',
          text: shareText,
          url: shareUrl,
        });
        setSharedNative(true);
        setTimeout(() => setSharedNative(false), 2200);
      } catch {
        // User cancelled native sheet
      }
    } else {
      await handleCopyText();
    }
  };

  const handleDownloadCard = () => {
    playTapSound();
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 675;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Forest Green Canvas
    ctx.fillStyle = '#173D2D';
    ctx.fillRect(0, 0, 1200, 675);

    // Subtle Gold Border Frame
    ctx.strokeStyle = '#C5A46D';
    ctx.lineWidth = 4;
    ctx.strokeRect(32, 32, 1136, 611);

    // Header Wordmark
    ctx.fillStyle = '#C5A46D';
    ctx.font = '700 28px Montserrat, sans-serif';
    ctx.fillText('G R A P H Ē', 72, 98);

    ctx.fillStyle = '#DCE5D9';
    ctx.font = '600 18px Manrope, sans-serif';
    ctx.fillText('KNOW THE WORD. LIVE THE WORD.', 72, 130);

    // Headline
    ctx.fillStyle = '#F5F0E5';
    ctx.font = '800 46px Montserrat, sans-serif';
    ctx.fillText(cardHeadline.slice(0, 42), 72, 235);

    ctx.fillStyle = '#DCE5D9';
    ctx.font = '600 24px Manrope, sans-serif';
    ctx.fillText(
      `${progress.displayName} · Journey: ${activeJourney.title}`,
      72,
      284,
    );

    // 3 Stat Cards
    const stats = [
      { label: 'TOTAL XP', val: `${progress.totalXp.toLocaleString()} XP` },
      { label: 'DAILY STREAK', val: `${progress.currentStreak} Days` },
      { label: 'LESSONS DONE', val: `${progress.completedLessonIds.length}` },
    ];

    stats.forEach((stat, idx) => {
      const x = 72 + idx * 360;
      const y = 350;
      ctx.fillStyle = '#0F2B1F';
      ctx.beginPath();
      ctx.roundRect(x, y, 330, 175, 24);
      ctx.fill();

      ctx.strokeStyle = 'rgba(197, 164, 109, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#C5A46D';
      ctx.font = '700 18px Manrope, sans-serif';
      ctx.fillText(stat.label, x + 30, y + 54);

      ctx.fillStyle = '#F5F0E5';
      ctx.font = '800 44px Montserrat, sans-serif';
      ctx.fillText(stat.val, x + 30, y + 124);
    });

    // Footer Goal
    ctx.fillStyle = '#C5A46D';
    ctx.font = '600 20px Manrope, sans-serif';
    const footerLine =
      progress.bibleGoals && progress.bibleGoals.length > 0
        ? `Goal: ${progress.bibleGoals[0]}`
        : `Books Explored: ${booksReadCount}/${totalTrackedBooks}`;
    ctx.fillText(footerLine, 72, 595);

    const link = document.createElement('a');
    link.download = 'graphe-progress.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#0F2B1F]/65 backdrop-blur-sm overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-progress-title"
      >
        <motion.div
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 18 }}
          transition={{ duration: 0.24 }}
          className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#FCF9F2] border-t-2 sm:border-2 border-[#173D2D]/15 shadow-2xl overflow-hidden sm:my-auto max-h-[92dvh] flex flex-col"
        >
          <div className="px-4 sm:px-6 pt-3 pb-3.5 sm:py-4 border-b border-[#173D2D]/10 shrink-0">
            <div className="sm:hidden w-10 h-1.5 rounded-full bg-[#173D2D]/20 mx-auto mb-2.5" />
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ModernShareIcon size={22} />
                <h2 id="share-progress-title" className="font-display text-base sm:text-lg font-extrabold text-[#173D2D]">
                  Share Your Progress
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close share dialog"
                className="w-11 h-11 rounded-xl hover:bg-[#DCE5D9]/50 flex items-center justify-center text-[#173D2D] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-6 pb-safe space-y-5 overflow-y-auto flex-1">
            {/* Branded Social Card Preview */}
            <div className="rounded-2xl bg-[#173D2D] border-2 border-[#C5A46D]/60 p-5 text-[#F5F0E5] space-y-4 shadow-md">
              <div className="flex items-center justify-between gap-3">
                <GrapheLogo size="sm" variant="light" />
                <span className="text-[11px] font-bold text-[#C5A46D] tracking-wider uppercase">
                  Know the Word
                </span>
              </div>

              <div className="flex items-center gap-4">
                <FolioMascot mood="proud" size="sm" quiet />
                <div className="min-w-0">
                  <p className="font-display text-lg font-extrabold leading-snug">
                    {cardHeadline}
                  </p>
                  <p className="text-xs text-[#DCE5D9] mt-0.5 truncate">
                    {progress.displayName} · {activeJourney.title}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 pt-1">
                <div className="rounded-xl bg-[#0F2B1F] px-3 py-2.5 text-center">
                  <div className="font-display text-base font-extrabold text-[#C5A46D] tabular-nums">
                    {progress.totalXp.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-[#DCE5D9]">Total XP</div>
                </div>
                <div className="rounded-xl bg-[#0F2B1F] px-3 py-2.5 text-center">
                  <div className="font-display text-base font-extrabold text-[#F5F0E5] tabular-nums">
                    {progress.currentStreak}d
                  </div>
                  <div className="text-[10px] text-[#DCE5D9]">Streak</div>
                </div>
                <div className="rounded-xl bg-[#0F2B1F] px-3 py-2.5 text-center">
                  <div className="font-display text-base font-extrabold text-[#F5F0E5] tabular-nums">
                    {progress.completedLessonIds.length}
                  </div>
                  <div className="text-[10px] text-[#DCE5D9]">Lessons</div>
                </div>
              </div>
            </div>

            {/* Primary Share Actions */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleDownloadCard}
                className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#173D2D] hover:bg-[#235741] text-[#F5F0E5] font-display text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Download className="w-4 h-4 text-[#C5A46D]" />
                <span>Download Card</span>
              </button>

              <button
                type="button"
                onClick={handleCopyText}
                className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#F5F0E5] hover:bg-[#DCE5D9]/60 border border-[#173D2D]/20 text-[#173D2D] font-display text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                {copied ? <Check className="w-4 h-4 text-[#1E7F4F]" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Copied!' : 'Copy Caption'}</span>
              </button>
            </div>

            {/* Direct Social Links + Native Share */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#173D2D]/70">Post directly to social media</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <a
                  href={xShareHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-3 rounded-xl bg-[#FCF9F2] border border-[#173D2D]/18 hover:border-[#173D2D] text-xs font-bold text-[#173D2D] flex items-center justify-center transition-colors"
                >
                  Share on X
                </a>
                <a
                  href={whatsappShareHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-3 rounded-xl bg-[#FCF9F2] border border-[#173D2D]/18 hover:border-[#173D2D] text-xs font-bold text-[#173D2D] flex items-center justify-center transition-colors"
                >
                  WhatsApp
                </a>
                <a
                  href={facebookShareHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-3 rounded-xl bg-[#FCF9F2] border border-[#173D2D]/18 hover:border-[#173D2D] text-xs font-bold text-[#173D2D] flex items-center justify-center transition-colors"
                >
                  Facebook
                </a>
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="min-h-[42px] px-3 rounded-xl bg-[#C5A46D] hover:bg-[#D2B37E] text-xs font-extrabold text-[#173D2D] flex items-center justify-center cursor-pointer transition-colors"
                >
                  {sharedNative ? 'Shared!' : 'More Apps'}
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
