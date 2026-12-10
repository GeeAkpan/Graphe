import { useState } from 'react';
import { Check, Copy, Download, Share2, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { playTapSound } from '../../utils/sound';
import { GrapheLogo } from '../brand/GrapheLogo';
import { ModernScrollIcon } from '../icons/GrapheIcons';

export interface VerseBannerPayload {
  text: string;
  reference: string;
  versionCode?: string;
}

interface VerseBannerModalProps {
  open: boolean;
  initialVerse: VerseBannerPayload;
  onClose: () => void;
}

type BannerTemplateId = 'forest' | 'ivory' | 'sapphire' | 'gold';
type BannerFormat = 'wide' | 'square';

interface BannerTemplate {
  id: BannerTemplateId;
  name: string;
  bgHex: string;
  accentHex: string;
  textHex: string;
  mutedHex: string;
  cardBgClass: string;
  cardBorderClass: string;
  textClass: string;
  mutedClass: string;
  logoVariant: 'light' | 'dark';
}

const BANNER_TEMPLATES: BannerTemplate[] = [
  {
    id: 'forest',
    name: 'Forest & Gold',
    bgHex: '#173D2D',
    accentHex: '#C5A46D',
    textHex: '#F5F0E5',
    mutedHex: '#DCE5D9',
    cardBgClass: 'bg-gradient-to-br from-[#173D2D] via-[#1C4A36] to-[#0F2B1F]',
    cardBorderClass: 'border-[#C5A46D]',
    textClass: 'text-[#F5F0E5]',
    mutedClass: 'text-[#C5A46D]',
    logoVariant: 'light',
  },
  {
    id: 'ivory',
    name: 'Sacred Ivory',
    bgHex: '#F5F0E5',
    accentHex: '#173D2D',
    textHex: '#173D2D',
    mutedHex: '#A68449',
    cardBgClass: 'bg-gradient-to-br from-[#FCF9F2] to-[#EFE6D2]',
    cardBorderClass: 'border-[#173D2D]/30',
    textClass: 'text-[#173D2D]',
    mutedClass: 'text-[#A68449]',
    logoVariant: 'dark',
  },
  {
    id: 'sapphire',
    name: 'Deep Sapphire',
    bgHex: '#15343E',
    accentHex: '#E0BE7D',
    textHex: '#F5F0E5',
    mutedHex: '#B9D6DF',
    cardBgClass: 'bg-gradient-to-br from-[#1B424E] via-[#15343E] to-[#0E232A]',
    cardBorderClass: 'border-[#E0BE7D]/80',
    textClass: 'text-[#F5F0E5]',
    mutedClass: 'text-[#E0BE7D]',
    logoVariant: 'light',
  },
  {
    id: 'gold',
    name: 'Ancient Gold',
    bgHex: '#C5A46D',
    accentHex: '#173D2D',
    textHex: '#173D2D',
    mutedHex: '#252A26',
    cardBgClass: 'bg-gradient-to-br from-[#DFC38D] via-[#C5A46D] to-[#B08D54]',
    cardBorderClass: 'border-[#173D2D]',
    textClass: 'text-[#173D2D]',
    mutedClass: 'text-[#0F2B1F]',
    logoVariant: 'dark',
  },
];

const VERSION_BADGES = ['KJV', 'NKJV', 'AMP', 'NLT', 'MESSAGE', 'ESV', 'TPT', 'WEB', 'ASV', 'BBE'];

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function VerseBannerModal({ open, initialVerse, onClose }: VerseBannerModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const [templateId, setTemplateId] = useState<BannerTemplateId>('forest');
  const [format, setFormat] = useState<BannerFormat>('wide');
  const [verseText, setVerseText] = useState(initialVerse.text);
  const [reference, setReference] = useState(initialVerse.reference);
  const [versionCode, setVersionCode] = useState(initialVerse.versionCode || 'KJV');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const template = BANNER_TEMPLATES.find((t) => t.id === templateId) ?? BANNER_TEMPLATES[0];
  const formattedRef = versionCode ? `${reference} (${versionCode})` : reference;
  const shareUrl = typeof window !== 'undefined' ? window.location.origin : 'https://graphe.app';
  const shareCaption = `“${verseText.trim()}”\n— ${formattedRef}\n\nShared via GRAPHĒ · Know the Word. Live the Word.`;

  const xHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareCaption)}&url=${encodeURIComponent(shareUrl)}`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${shareCaption}\n${shareUrl}`)}`;
  const facebookHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(shareCaption)}`;

  const renderBannerCanvas = (): HTMLCanvasElement | null => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = format === 'wide' ? 675 : 1200;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const w = canvas.width;
    const h = canvas.height;

    // Background fill
    ctx.fillStyle = template.bgHex;
    ctx.fillRect(0, 0, w, h);

    // Outer & inner decorative borders
    ctx.strokeStyle = template.accentHex;
    ctx.lineWidth = 4;
    ctx.strokeRect(36, 36, w - 72, h - 72);

    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(52, 52, w - 104, h - 104);
    ctx.globalAlpha = 1;

    // Top-left GRAPHĒ branding
    ctx.fillStyle = template.mutedHex;
    ctx.font = '800 24px Montserrat, sans-serif';
    ctx.fillText('G R A P H Ē', 88, 114);

    // Top-right version label
    if (versionCode.trim()) {
      ctx.textAlign = 'right';
      ctx.fillStyle = template.accentHex;
      ctx.font = '700 20px Manrope, sans-serif';
      ctx.fillText(versionCode.trim().toUpperCase(), w - 88, 114);
      ctx.textAlign = 'left';
    }

    // Center Scripture Quote
    const cleanQuote = `“${verseText.trim()}”`;
    const maxTextWidth = w - 190;
    const fontSize = cleanQuote.length > 210 ? 34 : cleanQuote.length > 130 ? 40 : 48;
    ctx.font = `700 ${fontSize}px Montserrat, sans-serif`;
    const lines = wrapCanvasLines(ctx, cleanQuote, maxTextWidth).slice(0, format === 'wide' ? 6 : 10);
    const lineHeight = Math.round(fontSize * 1.38);
    const totalBlockHeight = lines.length * lineHeight;
    const startY = Math.max(210, Math.round((h - totalBlockHeight) / 2) - 10);

    ctx.fillStyle = template.textHex;
    lines.forEach((line, idx) => {
      ctx.fillText(line, 95, startY + idx * lineHeight);
    });

    // Reference line below quote
    const refY = startY + totalBlockHeight + 48;
    ctx.fillStyle = template.accentHex;
    ctx.font = '800 28px Manrope, sans-serif';
    ctx.fillText(`— ${formattedRef}`, 95, Math.min(h - 140, refY));

    // Bottom tagline
    ctx.fillStyle = template.mutedHex;
    ctx.font = '600 18px Manrope, sans-serif';
    ctx.fillText('KNOW THE WORD. LIVE THE WORD.', 88, h - 82);

    return canvas;
  };

  const handleDownloadPng = () => {
    playTapSound();
    const canvas = renderBannerCanvas();
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `graphe-verse-${reference.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleCopyCaption = async () => {
    playTapSound();
    try {
      await navigator.clipboard.writeText(shareCaption);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handleNativeShare = async () => {
    playTapSound();
    if (typeof navigator === 'undefined' || !('share' in navigator)) {
      await handleCopyCaption();
      return;
    }

    try {
      const canvas = renderBannerCanvas();
      if (canvas && 'canShare' in navigator) {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/png'),
        );
        if (blob) {
          const file = new File([blob], 'graphe-verse-banner.png', { type: 'image/png' });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: `${formattedRef} · GRAPHĒ`,
              text: shareCaption,
              files: [file],
            });
            return;
          }
        }
      }
      await navigator.share({
        title: `${formattedRef} · GRAPHĒ`,
        text: shareCaption,
        url: shareUrl,
      });
    } catch {
      // Cancelled by user
    }
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#0F2B1F]/70 backdrop-blur-sm overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="verse-banner-title"
      >
        <motion.div
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 18 }}
          transition={{ duration: 0.24 }}
          className="w-full sm:max-w-3xl rounded-t-3xl sm:rounded-3xl bg-[#FCF9F2] border-t-2 sm:border-2 border-[#173D2D]/15 shadow-2xl overflow-hidden sm:my-auto max-h-[92dvh] flex flex-col"
        >
          {/* Header */}
          <div className="px-4 sm:px-6 pt-3 pb-3.5 sm:py-4 border-b border-[#173D2D]/10 shrink-0">
            <div className="sm:hidden w-10 h-1.5 rounded-full bg-[#173D2D]/20 mx-auto mb-2.5" />
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <ModernScrollIcon size={22} />
                <h2 id="verse-banner-title" className="font-display text-base sm:text-lg font-extrabold text-[#173D2D] truncate">
                  Bible Verse Banner Studio
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close banner studio"
                className="w-11 h-11 rounded-xl hover:bg-[#DCE5D9]/50 flex items-center justify-center text-[#173D2D] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-6 pb-safe space-y-5 overflow-y-auto flex-1">
            {/* Live Banner Preview */}
            <div className="flex justify-center">
              <div
                className={`w-full rounded-2xl border-2 p-4 sm:p-8 shadow-lg flex flex-col justify-between gap-4 sm:gap-6 transition-all ${
                  template.cardBgClass
                } ${template.cardBorderClass} ${
                  format === 'square' ? 'max-w-md min-h-[260px] sm:aspect-square' : 'min-h-[200px] sm:aspect-[16/9]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <GrapheLogo size="sm" variant={template.logoVariant} />
                  {versionCode && (
                    <span className={`font-display text-xs font-extrabold tracking-widest uppercase ${template.mutedClass}`}>
                      {versionCode}
                    </span>
                  )}
                </div>

                <div className="space-y-2.5 sm:space-y-3 my-auto">
                  <blockquote
                    className={`font-display font-bold leading-snug ${template.textClass} ${
                      verseText.length > 180 ? 'text-sm sm:text-lg' : 'text-base sm:text-2xl'
                    }`}
                  >
                    “{verseText.trim() || 'Enter a Scripture verse below'}”
                  </blockquote>
                  <p className={`font-display text-xs sm:text-sm font-extrabold ${template.mutedClass}`}>
                    — {formattedRef}
                  </p>
                </div>

                <p className={`text-[10px] font-bold tracking-[0.16em] uppercase opacity-80 ${template.mutedClass}`}>
                  Know the Word. Live the Word.
                </p>
              </div>
            </div>

            {/* Template & Aspect Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
              <div className="sm:col-span-8 space-y-1.5">
                <span className="text-xs font-bold text-[#173D2D]/80 block">Banner Style</span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {BANNER_TEMPLATES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        playTapSound();
                        setTemplateId(t.id);
                      }}
                      className={`min-h-[40px] px-3 py-1.5 rounded-xl border-2 text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
                        templateId === t.id
                          ? 'border-[#173D2D] bg-[#DCE5D9]/60 text-[#173D2D]'
                          : 'border-[#173D2D]/15 bg-[#F5F0E5] text-[#252A26]'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: t.bgHex }}
                      />
                      <span className="truncate">{t.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-4 space-y-1.5">
                <span className="text-xs font-bold text-[#173D2D]/80 block">Size</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      setFormat('wide');
                    }}
                    className={`min-h-[40px] rounded-xl text-xs font-bold border-2 cursor-pointer ${
                      format === 'wide'
                        ? 'bg-[#173D2D] border-[#173D2D] text-[#F5F0E5]'
                        : 'bg-[#F5F0E5] border-[#173D2D]/15 text-[#173D2D]'
                    }`}
                  >
                    Wide 16:9
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      setFormat('square');
                    }}
                    className={`min-h-[40px] rounded-xl text-xs font-bold border-2 cursor-pointer ${
                      format === 'square'
                        ? 'bg-[#173D2D] border-[#173D2D] text-[#F5F0E5]'
                        : 'bg-[#F5F0E5] border-[#173D2D]/15 text-[#173D2D]'
                    }`}
                  >
                    Square 1:1
                  </button>
                </div>
              </div>
            </div>

            {/* Verse Text, Reference & Translation Tag */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <label className="sm:col-span-12 block space-y-1">
                <span className="text-xs font-bold text-[#173D2D]/80">Verse Text (customize or paste from your Bible)</span>
                <textarea
                  rows={2}
                  maxLength={360}
                  value={verseText}
                  onChange={(e) => setVerseText(e.target.value)}
                  className="w-full rounded-xl bg-[#F5F0E5] border border-[#173D2D]/20 px-3.5 py-2.5 text-sm text-[#252A26]"
                />
              </label>

              <label className="sm:col-span-7 block space-y-1">
                <span className="text-xs font-bold text-[#173D2D]/80">Reference</span>
                <input
                  type="text"
                  maxLength={60}
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl bg-[#F5F0E5] border border-[#173D2D]/20 px-3.5 text-sm text-[#252A26]"
                />
              </label>

              <label className="sm:col-span-5 block space-y-1">
                <span className="text-xs font-bold text-[#173D2D]/80">Translation Label</span>
                <select
                  value={versionCode}
                  onChange={(e) => setVersionCode(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl bg-[#F5F0E5] border border-[#173D2D]/20 px-3.5 text-sm font-bold text-[#173D2D]"
                >
                  {VERSION_BADGES.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Download & Share Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={handleDownloadPng}
                className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#173D2D] hover:bg-[#235741] text-[#F5F0E5] font-display text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Download className="w-4 h-4 text-[#C5A46D]" />
                <span>Download Banner PNG</span>
              </button>

              <button
                type="button"
                onClick={handleCopyCaption}
                className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#F5F0E5] hover:bg-[#DCE5D9]/60 border border-[#173D2D]/20 text-[#173D2D] font-display text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                {copied ? <Check className="w-4 h-4 text-[#1E7F4F]" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Copied!' : 'Copy Verse'}</span>
              </button>

              <button
                type="button"
                onClick={handleNativeShare}
                className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#C5A46D] hover:bg-[#D2B37E] text-[#173D2D] font-display text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Share2 className="w-4 h-4" />
                <span>Share Banner</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <a
                href={xHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] rounded-xl bg-[#FCF9F2] border border-[#173D2D]/18 hover:border-[#173D2D] text-xs font-bold text-[#173D2D] flex items-center justify-center transition-colors"
              >
                Post on X
              </a>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] rounded-xl bg-[#FCF9F2] border border-[#173D2D]/18 hover:border-[#173D2D] text-xs font-bold text-[#173D2D] flex items-center justify-center transition-colors"
              >
                WhatsApp
              </a>
              <a
                href={facebookHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] rounded-xl bg-[#FCF9F2] border border-[#173D2D]/18 hover:border-[#173D2D] text-xs font-bold text-[#173D2D] flex items-center justify-center transition-colors"
              >
                Facebook
              </a>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
