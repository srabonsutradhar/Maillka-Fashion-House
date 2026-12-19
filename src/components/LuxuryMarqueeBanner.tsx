import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, Globe, Languages, Loader2 } from 'lucide-react';
import {
  PRESET_LANGUAGES,
  resolveLanguageInput,
  type LanguageOption,
} from '../lib/i18n';
import type { BannerSpeedOption } from '../types/store';
import { LUXURY_EASE } from './MotionPrimitives';

interface LuxuryMarqueeBannerProps {
  bannerEnabled: boolean;
  messages: string[];
  speed: BannerSpeedOption;
  accentColor: string;
  currentLangCode: string;
  currentLangLabel: string;
  isTranslating: boolean;
  translateLabel: string;
  translatingLabel: string;
  translatorHeading: string;
  translatorSubheading: string;
  customPlaceholder: string;
  applyLabel: string;
  sellLabel: string;
  trackOrderLabel: string;
  helpLabel: string;
  onOpenSellerCenter: () => void;
  onTrackOrder: () => void;
  onOpenHelp: () => void;
  onSelectLanguage: (option: LanguageOption) => void;
}

const SPEED_DURATION: Record<BannerSpeedOption, string> = {
  slow: '48s',
  normal: '32s',
  fast: '18s',
};

export function LuxuryMarqueeBanner({
  bannerEnabled,
  messages,
  speed,
  currentLangCode,
  currentLangLabel,
  isTranslating,
  translateLabel,
  translatingLabel,
  translatorHeading,
  translatorSubheading,
  customPlaceholder,
  applyLabel,
  sellLabel,
  trackOrderLabel,
  helpLabel,
  onOpenSellerCenter,
  onTrackOrder,
  onOpenHelp,
  onSelectLanguage,
}: LuxuryMarqueeBannerProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [customLang, setCustomLang] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isMenuOpen]);

  const cleanMessages = messages.map((m) => m.trim()).filter(Boolean);
  const marqueeItems =
    cleanMessages.length > 0
      ? cleanMessages
      : ['Free Nationwide Home Delivery on Orders Over ৳ 2,500'];

  const handleCustomSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = customLang.trim();
    if (!cleaned) return;
    onSelectLanguage(resolveLanguageInput(cleaned));
    setCustomLang('');
    setIsMenuOpen(false);
  };

  return (
    <div
      className="relative z-50 h-9 w-full bg-[#F85606] text-white/95 flex items-center border-b border-black/10"
      role="region"
      aria-label="Marketplace utility bar and language switcher"
    >
      <div className="max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-4 h-full text-xs">
        {/* Left: Compact moving announcement ticker */}
        {bannerEnabled ? (
          <div className="hidden md:flex flex-1 min-w-0 overflow-hidden h-full items-center">
            <div
              className="animate-luxury-marquee items-center whitespace-nowrap text-white/90"
              style={
                {
                  '--marquee-duration': SPEED_DURATION[speed] || '32s',
                } as CSSProperties
              }
            >
              {[0, 1].map((dupIdx) => (
                <div key={dupIdx} className="inline-flex items-center shrink-0">
                  {marqueeItems.map((msg, idx) => (
                    <span key={`${dupIdx}-${idx}`} className="inline-flex items-center">
                      <span className="px-4 font-medium">{msg}</span>
                      <span aria-hidden="true" className="text-white/50">
                        ·
                      </span>
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="hidden md:block flex-1" />
        )}

        {/* Right: Authentic Daraz-style top utility links + language translator */}
        <div className="flex items-center gap-4 ml-auto shrink-0">
          <button
            type="button"
            onClick={onOpenSellerCenter}
            className="font-semibold text-white hover:underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {sellLabel}
          </button>
          <button
            type="button"
            onClick={onTrackOrder}
            className="hidden sm:inline-block text-white/90 hover:text-white hover:underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {trackOrderLabel}
          </button>
          <button
            type="button"
            onClick={onOpenHelp}
            className="hidden sm:inline-block text-white/90 hover:text-white hover:underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {helpLabel}
          </button>

          {/* Language Translator Trigger */}
          <div ref={menuRef} className="relative flex items-center pl-3 border-l border-white/25">
            <button
              type="button"
              onClick={() => setIsMenuOpen((prev) => !prev)}
              aria-expanded={isMenuOpen}
              aria-haspopup="listbox"
              className="inline-flex items-center gap-1 text-white hover:text-white/85 font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isTranslating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Languages className="w-3.5 h-3.5" />
              )}
              <span className="hidden lg:inline opacity-85">{translateLabel}:</span>
              <span className="max-w-[92px] truncate font-semibold">
                {isTranslating ? translatingLabel : currentLangLabel}
              </span>
              <ChevronDown
                className={`w-3 h-3 transition-transform duration-150 ${
                  isMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            <AnimatePresence>
              {isMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.97 }}
                  transition={{ duration: 0.18, ease: LUXURY_EASE }}
                  className="absolute right-0 top-full mt-2 w-80 bg-white text-[#212121] border border-[#E5E7EB] rounded-lg shadow-xl p-3.5 z-50"
                >
                  <div className="mb-2.5 pb-2 border-b border-[#E5E7EB]">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#F85606]">
                      <Globe className="w-3.5 h-3.5" />
                      <span>{translatorHeading}</span>
                    </div>
                    <p className="text-[11px] text-[#666666] mt-0.5">
                      {translatorSubheading}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-1 max-h-60 overflow-y-auto pr-0.5">
                    {PRESET_LANGUAGES.map((lang) => {
                      const isActive = currentLangCode === lang.code;
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          onClick={() => {
                            onSelectLanguage(lang);
                            setIsMenuOpen(false);
                          }}
                          className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded text-xs text-left transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-[#F85606] text-white font-semibold'
                              : 'hover:bg-[#F5F5F5] text-[#212121]'
                          }`}
                        >
                          <span className="truncate">{lang.nativeLabel}</span>
                          {isActive && <Check className="w-3 h-3 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  <form
                    onSubmit={handleCustomSubmit}
                    className="mt-2.5 pt-2.5 border-t border-[#E5E7EB] flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      value={customLang}
                      onChange={(e) => setCustomLang(e.target.value)}
                      placeholder={customPlaceholder}
                      className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-[#F5F5F5] text-[#212121] placeholder:text-[#888888] border border-[#E5E7EB] rounded focus:outline-none focus:border-[#F85606]"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 text-xs font-semibold bg-[#F85606] hover:bg-[#E04A00] text-white rounded whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {applyLabel}
                    </button>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
