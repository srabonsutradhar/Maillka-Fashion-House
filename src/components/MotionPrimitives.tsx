import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AnimatePresence,
  motion,
  useInView,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import { Award, Sparkles } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export const LUXURY_EASE = [0.16, 1, 0.3, 1] as const;

export function ScrollProgressLine() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 34,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{
        scaleX,
        backgroundColor: 'var(--brand-gold, #A67C33)',
      }}
      className="fixed top-0 left-0 right-0 h-[3px] origin-left z-[55] pointer-events-none"
    />
  );
}

interface CoutureHeadlineProps {
  text: string;
  className?: string;
}

export function CoutureHeadline({ text, className = '' }: CoutureHeadlineProps) {
  const words = text.trim().split(/\s+/).filter(Boolean);

  return (
    <h1
      className={className}
      style={{ color: 'var(--brand-ink, #1C1917)' }}
    >
      {words.map((word, idx) => {
        const isHighlighted = idx >= Math.max(1, words.length - 2);
        return (
          <span
            key={`${idx}-${word}`}
            className="inline-block overflow-hidden align-bottom mr-[0.26em] pb-[0.06em]"
          >
            <motion.span
              initial={{ y: '115%', opacity: 0 }}
              animate={{ y: '0%', opacity: 1 }}
              transition={{
                duration: 0.78,
                delay: 0.07 + idx * 0.05,
                ease: LUXURY_EASE,
              }}
              style={
                isHighlighted
                  ? { color: 'var(--brand-accent, #7A1C32)' }
                  : undefined
              }
              className="inline-block font-bold"
            >
              {word}
            </motion.span>
          </span>
        );
      })}
    </h1>
  );
}

interface EditorialWordCycleProps {
  label: string;
  phrases: string[];
}

export function EditorialWordCycle({ label, phrases }: EditorialWordCycleProps) {
  const [index, setIndex] = useState(0);
  const validPhrases = phrases.filter(Boolean);

  useEffect(() => {
    if (validPhrases.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % validPhrases.length);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [validPhrases.length]);

  const current = validPhrases[index % Math.max(1, validPhrases.length)] || '';

  return (
    <div className="flex items-center gap-3 mb-5 min-h-[30px]">
      <span
        className="text-sm font-semibold shrink-0"
        style={{ color: 'var(--brand-muted, #57534E)' }}
      >
        {label}:
      </span>
      <div className="relative overflow-hidden h-7 flex items-center flex-1 min-w-0">
        <AnimatePresence mode="wait">
          <motion.span
            key={current}
            initial={{ y: 18, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -18, opacity: 0 }}
            transition={{ duration: 0.5, ease: LUXURY_EASE }}
            className="text-base sm:text-lg font-bold truncate"
            style={{ color: 'var(--brand-accent, #7A1C32)' }}
          >
            {current}
          </motion.span>
        </AnimatePresence>
      </div>
    </div>
  );
}

interface EditorialRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  direction?: 'up' | 'left' | 'right' | 'none';
  distance?: number;
  amount?: number | 'some' | 'all';
}

export function EditorialReveal({
  children,
  className = '',
  delay = 0,
  direction = 'up',
  distance = 32,
  amount = 0.12,
}: EditorialRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, {
    once: true,
    amount,
    margin: '0px 0px -48px 0px',
  });

  const initialOffset =
    direction === 'up'
      ? { y: distance, x: 0 }
      : direction === 'left'
        ? { x: -distance, y: 0 }
        : direction === 'right'
          ? { x: distance, y: 0 }
          : { x: 0, y: 0 };

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, scale: 0.985, ...initialOffset }}
      animate={
        isInView
          ? { opacity: 1, scale: 1, x: 0, y: 0 }
          : { opacity: 0, scale: 0.985, ...initialOffset }
      }
      transition={{ duration: 0.72, delay, ease: LUXURY_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface AtelierParallaxImageProps {
  src: string;
  alt: string;
  captionTitle: string;
  captionSub: string;
}

export function AtelierParallaxImage({
  src,
  alt,
  captionTitle,
  captionSub,
}: AtelierParallaxImageProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: frameRef,
    offset: ['start end', 'end start'],
  });

  const parallaxY = useTransform(scrollYProgress, [0, 1], [-18, 22]);
  const parallaxScale = useTransform(scrollYProgress, [0, 0.5, 1], [1.08, 1.03, 1.09]);

  return (
    <motion.div
      ref={frameRef}
      initial={{ clipPath: 'inset(0 0 100% 0)', opacity: 0.6 }}
      animate={{ clipPath: 'inset(0 0 0% 0)', opacity: 1 }}
      transition={{ duration: 1.05, delay: 0.12, ease: LUXURY_EASE }}
      style={{
        backgroundColor: 'var(--brand-card-alt, #EFE6D8)',
        borderColor: 'var(--brand-gold, #A67C33)',
      }}
      className="relative aspect-[16/9] lg:h-full w-full rounded-xl overflow-hidden border shadow-md group"
    >
      <motion.img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        style={{ y: parallaxY, scale: parallaxScale }}
        className="w-full h-full object-cover will-change-transform"
      />

      {/* Contrast scrim at bottom */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent pointer-events-none"
      />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.75, delay: 0.55, ease: LUXURY_EASE }}
        className="absolute bottom-4 left-4 right-4 sm:bottom-6 sm:left-6 sm:right-6 flex items-end justify-between gap-4 text-white pointer-events-none"
      >
        <div>
          <p className="text-lg sm:text-xl font-bold">
            {captionTitle}
          </p>
          <p className="text-sm text-white/90 mt-0.5">
            {captionSub}
          </p>
        </div>
        <BrandLogo size="md" alt={alt} className="shadow-md" />
      </motion.div>
    </motion.div>
  );
}

interface InteractiveAtelierPassProps {
  storeName: string;
  quizCount: number;
  passBadge?: string;
  quizSummaryText?: string;
  unlockLabel?: string;
  onOpenQuizzes: () => void;
}

export function InteractiveAtelierPass({
  storeName,
  quizCount,
  passBadge = 'Member Reward Pass',
  quizSummaryText,
  unlockLabel = 'Unlock Now',
  onOpenQuizzes,
}: InteractiveAtelierPassProps) {
  const rotateX = useMotionValue(0);
  const rotateY = useMotionValue(0);
  const springX = useSpring(rotateX, { stiffness: 180, damping: 20 });
  const springY = useSpring(rotateY, { stiffness: 180, damping: 20 });

  const resolvedSummary =
    quizSummaryText ||
    (quizCount > 0
      ? `${quizCount} boutique quizzes ready to unlock discounts`
      : 'Play boutique quizzes & unlock instant discounts');

  return (
    <motion.button
      type="button"
      onClick={onOpenQuizzes}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        rotateX.set(-py * 10);
        rotateY.set(px * 12);
      }}
      onMouseLeave={() => {
        rotateX.set(0);
        rotateY.set(0);
      }}
      style={{
        rotateX: springX,
        rotateY: springY,
        transformPerspective: 900,
      }}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.99 }}
      className="w-full max-w-sm text-left rounded-2xl p-6 bg-[#171310] text-[#F5EFE6] border border-[#D4AF37]/45 shadow-xl relative overflow-hidden cursor-pointer group"
    >
      {/* Animated gold light sweep */}
      <div
        aria-hidden="true"
        className="absolute -inset-full bg-gradient-to-r from-transparent via-[#D4AF37]/15 to-transparent rotate-12 translate-x-[-100%] group-hover:translate-x-[120%] transition-transform duration-1000 ease-out pointer-events-none"
      />

      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <BrandLogo size="sm" alt={storeName} />
          <span className="text-xs text-[#D4AF37] font-semibold">
            {passBadge}
          </span>
        </div>
        <Award className="w-5 h-5 text-[#D4AF37]" />
      </div>

      <p className="text-2xl font-bold mb-1.5">
        {storeName}
      </p>
      <p className="text-sm text-[#D6CEC2] mb-6">
        {resolvedSummary}
      </p>

      <div className="pt-4 border-t border-white/10 flex items-center justify-between text-sm">
        <span className="font-mono font-semibold text-[#D4AF37]">
          JAMDANI150 · COTTON10
        </span>
        <span className="inline-flex items-center gap-1 font-semibold text-white group-hover:text-[#D4AF37] transition-colors">
          <Sparkles className="w-4 h-4" />
          <span>{unlockLabel}</span>
        </span>
      </div>
    </motion.button>
  );
}
