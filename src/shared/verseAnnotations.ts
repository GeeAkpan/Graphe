import type { BibleVersionId } from './bibleVersions';

export type HighlightColor = 'none' | 'gold' | 'sage' | 'sky' | 'rose' | 'lavender';

export interface HighlightColorOption {
  id: Exclude<HighlightColor, 'none'>;
  label: string;
  swatchHex: string;
  surfaceClass: string;
  borderClass: string;
  badgeClass: string;
}

export const HIGHLIGHT_COLOR_OPTIONS: HighlightColorOption[] = [
  {
    id: 'gold',
    label: 'Gold',
    swatchHex: '#E9C97B',
    surfaceClass: 'bg-[#F7E9BC]/85',
    borderClass: 'border-[#C5A46D]',
    badgeClass: 'bg-[#F7E9BC] text-[#6B4E1B]',
  },
  {
    id: 'sage',
    label: 'Olive Sage',
    swatchHex: '#8CCAA6',
    surfaceClass: 'bg-[#D7EFE0]/85',
    borderClass: 'border-[#1E7F4F]/55',
    badgeClass: 'bg-[#D7EFE0] text-[#173D2D]',
  },
  {
    id: 'sky',
    label: 'Sapphire',
    swatchHex: '#8CC4D8',
    surfaceClass: 'bg-[#D6ECF3]/85',
    borderClass: 'border-[#266473]/55',
    badgeClass: 'bg-[#D6ECF3] text-[#194550]',
  },
  {
    id: 'rose',
    label: 'Terracotta',
    swatchHex: '#E9A78B',
    surfaceClass: 'bg-[#FCE3D6]/85',
    borderClass: 'border-[#D96B27]/55',
    badgeClass: 'bg-[#FCE3D6] text-[#8F4012]',
  },
  {
    id: 'lavender',
    label: 'Violet',
    swatchHex: '#BCA8E0',
    surfaceClass: 'bg-[#EAE2F8]/85',
    borderClass: 'border-[#6E529E]/50',
    badgeClass: 'bg-[#EAE2F8] text-[#453168]',
  },
];

export const VALID_HIGHLIGHT_COLORS: HighlightColor[] = [
  'none',
  'gold',
  'sage',
  'sky',
  'rose',
  'lavender',
];

export interface VerseAnnotation {
  id: string;
  uid: string;
  versionId: BibleVersionId;
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  reference: string;
  text: string;
  highlightColor: HighlightColor;
  bookmarked: boolean;
  updatedAtMs: number;
}

export function buildVerseAnnotationId(
  versionId: BibleVersionId,
  bookId: string,
  chapter: number,
  verse: number,
): string {
  return `${versionId}__${bookId}__${chapter}__${verse}`;
}

export function getHighlightStyle(color: HighlightColor): HighlightColorOption | null {
  if (color === 'none') return null;
  return HIGHLIGHT_COLOR_OPTIONS.find((c) => c.id === color) ?? null;
}
