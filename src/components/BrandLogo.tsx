import { AnimatePresence, motion } from 'motion/react';
import { LUXURY_EASE } from './MotionPrimitives';

export const BRAND_LOGO_URL = '/assets/aistudio/FB_IMG_1796660949185_70f0e639.jpg';

type LogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE_CLASSES: Record<LogoSize, string> = {
  xs: 'w-7 h-7',
  sm: 'w-9 h-9 sm:w-10 sm:h-10',
  md: 'w-12 h-12',
  lg: 'w-14 h-14',
  xl: 'w-24 h-24',
};

interface BrandLogoProps {
  size?: LogoSize;
  alt?: string;
  className?: string;
}

export function BrandLogo({
  size = 'sm',
  alt = 'Mallika Fashion House A to Z Logo',
  className = '',
}: BrandLogoProps) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full bg-white border border-[#F85606]/35 shadow-xs overflow-hidden shrink-0 p-[2px] ${SIZE_CLASSES[size]} ${className}`}
    >
      <img
        src={BRAND_LOGO_URL}
        alt={alt}
        className="w-full h-full object-contain rounded-full"
      />
    </span>
  );
}

interface BrandWatermarkProps {
  isDark?: boolean;
}

export function BrandWatermark({ isDark = false }: BrandWatermarkProps) {
  const blendClass = isDark
    ? 'invert mix-blend-screen opacity-[0.045]'
    : 'mix-blend-multiply opacity-[0.04]';

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[15] pointer-events-none select-none overflow-hidden flex items-center justify-center"
    >
      {/* Centerpiece subtle crest watermark */}
      <img
        src={BRAND_LOGO_URL}
        alt=""
        className={`w-[260px] sm:w-[360px] md:w-[440px] max-w-[78vw] aspect-square object-contain ${blendClass}`}
      />
    </div>
  );
}

interface BrandLoadingScreenProps {
  isVisible: boolean;
  storeName?: string;
}

export function BrandLoadingScreen({
  isVisible,
  storeName = 'Mallika Fashion House A to Z',
}: BrandLoadingScreenProps) {
  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          key="brand-loading-splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none', transition: { duration: 0.35, ease: LUXURY_EASE } }}
          className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-[#F5F5F5] px-6 text-center"
          role="status"
          aria-live="polite"
          aria-label="Loading storefront"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55, ease: LUXURY_EASE }}
            className="relative flex flex-col items-center"
          >
            {/* Breathing Marketplace Halo */}
            <div className="relative flex items-center justify-center mb-5">
              <motion.span
                aria-hidden="true"
                animate={{ scale: [1, 1.09, 1], opacity: [0.35, 0.75, 0.35] }}
                transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute -inset-3 rounded-full border-2 border-[#F85606]/40"
              />
              <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-full bg-white border-2 border-[#F85606] shadow-xl overflow-hidden p-1.5 flex items-center justify-center">
                <img
                  src={BRAND_LOGO_URL}
                  alt={storeName}
                  className="w-full h-full object-contain rounded-full"
                />
              </div>
            </div>

            <p className="text-lg sm:text-xl font-bold tracking-wide text-[#212121] mb-3">
              {storeName}
            </p>

            {/* Sleek Shimmer Progress Bar */}
            <div className="w-44 h-1 rounded-full bg-[#FFE1D2] overflow-hidden">
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: '100%' }}
                transition={{ duration: 1.05, repeat: Infinity, ease: 'easeInOut' }}
                className="w-2/3 h-full rounded-full bg-gradient-to-r from-[#FF8A4C] via-[#F85606] to-[#FF8A4C]"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
