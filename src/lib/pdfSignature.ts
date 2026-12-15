export type SignatureFontStyle = 'classic' | 'brush' | 'modern';
export type SignatureInkColor = 'navy' | 'black' | 'crimson';

export interface PdfSignatureSettings {
  enabled: boolean;
  nameText: string;
  designation: string;
  fontStyle: SignatureFontStyle;
  inkColor: SignatureInkColor;
  showDate: boolean;
}

export const PDF_SIGNATURE_STORAGE_KEY = 'mfh_pdf_signature_v1';

export const DEFAULT_PDF_SIGNATURE: PdfSignatureSettings = {
  enabled: true,
  nameText: '',
  designation: 'স্বত্বাধিকারী / অনুমোদিত স্বাক্ষরকারী',
  fontStyle: 'classic',
  inkColor: 'navy',
  showDate: true,
};

export function loadPdfSignatureSettings(): PdfSignatureSettings {
  if (typeof window === 'undefined') return DEFAULT_PDF_SIGNATURE;
  try {
    const raw = window.localStorage.getItem(PDF_SIGNATURE_STORAGE_KEY);
    if (!raw) return DEFAULT_PDF_SIGNATURE;
    const parsed = JSON.parse(raw) as Partial<PdfSignatureSettings>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
      nameText: typeof parsed.nameText === 'string' ? parsed.nameText : '',
      designation:
        typeof parsed.designation === 'string' && parsed.designation.trim()
          ? parsed.designation
          : DEFAULT_PDF_SIGNATURE.designation,
      fontStyle:
        parsed.fontStyle === 'classic' || parsed.fontStyle === 'brush' || parsed.fontStyle === 'modern'
          ? parsed.fontStyle
          : 'classic',
      inkColor:
        parsed.inkColor === 'navy' || parsed.inkColor === 'black' || parsed.inkColor === 'crimson'
          ? parsed.inkColor
          : 'navy',
      showDate: typeof parsed.showDate === 'boolean' ? parsed.showDate : true,
    };
  } catch {
    return DEFAULT_PDF_SIGNATURE;
  }
}

export function savePdfSignatureSettings(settings: PdfSignatureSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PDF_SIGNATURE_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function getSignatureFontClass(style: SignatureFontStyle): string {
  if (style === 'brush') return 'font-signature-brush';
  if (style === 'modern') return 'font-signature-modern';
  return 'font-signature-classic';
}

export function getSignatureInkClass(ink: SignatureInkColor): string {
  if (ink === 'black') return 'sig-ink-black';
  if (ink === 'crimson') return 'sig-ink-crimson';
  return 'sig-ink-navy';
}
