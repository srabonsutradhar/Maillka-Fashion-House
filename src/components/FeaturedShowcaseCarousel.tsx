import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
  X,
} from 'lucide-react';
import {
  BUILT_IN_DOLL_PRESETS,
  DEFAULT_LOOKBOOK_ITEMS,
  DEFAULT_LOOKBOOK_SUBTITLE_BN,
  DEFAULT_LOOKBOOK_SUBTITLE_EN,
  DEFAULT_LOOKBOOK_TITLE_BN,
  DEFAULT_LOOKBOOK_TITLE_EN,
  resolveLookbookImage,
} from '../data/lookbook';
import { formatBDT, formatCount } from '../data/products';
import { triggerFlyToCart } from '../lib/flyToCart';
import type { LookbookDollItem, Product, ProductColor } from '../types/store';
import { ResilientImage } from './ResilientImage';

interface FeaturedShowcaseCarouselProps {
  products: Product[];
  langCode: string;
  enabled?: boolean;
  customTitle?: string;
  customSubtitle?: string;
  customItems?: LookbookDollItem[];
  onAddToCart: (
    product: Product,
    size: string,
    color: ProductColor,
    quantity: number,
  ) => void;
  onViewDetails: (product: Product) => void;
}

interface ShowcaseEntry {
  key: string;
  product: Product;
  dollImage: string;
  shortLabel: string;
  accentColor: string;
}

const TAU = Math.PI * 2;
const AUTO_SPEED = 0.00018;
const SIDE_TILT_DEG = 8.5;

function padTwo(n: number): string {
  return String(n).padStart(2, '0');
}

function shortestAngleDiff(from: number, to: number): number {
  let diff = (to - from) % TAU;
  if (diff > Math.PI) diff -= TAU;
  if (diff < -Math.PI) diff += TAU;
  return diff;
}

function buildShowcaseEntries(
  products: Product[],
  isBn: boolean,
  customItems?: LookbookDollItem[],
): ShowcaseEntry[] {
  const source: LookbookDollItem[] =
    Array.isArray(customItems) && customItems.length > 0
      ? customItems
      : DEFAULT_LOOKBOOK_ITEMS;
  const activeSource = source.filter((item) => item.enabled !== false);
  const byId = new Map(products.map((p) => [p.id, p]));
  const presetFallbackMap = new Map(
    BUILT_IN_DOLL_PRESETS.map((p) => [p.id, p.fallbackCategory]),
  );
  const usedIds = new Set<string>();
  const result: ShowcaseEntry[] = [];

  for (const item of activeSource) {
    let matched = item.productId ? byId.get(item.productId) : undefined;
    if (!matched) {
      const cat = presetFallbackMap.get(item.id);
      if (cat) {
        matched = products.find((p) => p.category === cat && !usedIds.has(p.id));
      }
    }
    if (!matched) {
      matched = products.find((p) => !usedIds.has(p.id)) || products[0];
    }
    if (!matched) continue;
    usedIds.add(matched.id);

    result.push({
      key: item.id,
      product: matched,
      dollImage: resolveLookbookImage(item.dollImage, item.id),
      shortLabel: (isBn ? item.labelBn : item.labelEn) || item.labelEn || matched.name,
      accentColor: /^#[0-9A-Fa-f]{6}$/.test(item.accentColor || '')
        ? item.accentColor
        : '#F85606',
    });
  }

  return result;
}

export function FeaturedShowcaseCarousel({
  products,
  langCode,
  enabled = true,
  customTitle,
  customSubtitle,
  customItems,
  onAddToCart,
  onViewDetails,
}: FeaturedShowcaseCarouselProps) {
  const isBn = langCode === 'bn';
  const items = useMemo(
    () => buildShowcaseEntries(products, isBn, customItems),
    [products, isBn, customItems],
  );
  const count = items.length;
  const step = count > 0 ? TAU / count : 0;

  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const focusedImgRef = useRef<HTMLDivElement | null>(null);

  const angleRef = useRef(0);
  const velRef = useRef(0);
  const targetAngleRef = useRef<number | null>(null);
  const draggingRef = useRef(false);
  const dragMovedRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartAngleRef = useRef(0);
  const lastXRef = useRef(0);
  const lastTRef = useRef(0);
  const hoverRef = useRef(false);
  const focusIndexRef = useRef<number | null>(null);
  const reducedMotionRef = useRef(false);
  const lastReportedActiveRef = useRef(0);

  const [activeIndex, setActiveIndex] = useState(0);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState('');
  const [viewMode, setViewMode] = useState<'doll' | 'photo'>('doll');
  const [justAdded, setJustAdded] = useState(false);
  const [swatchPulseKey, setSwatchPulseKey] = useState(0);

  const focusedEntry = focusedIndex !== null ? items[focusedIndex] ?? null : null;
  const focusedProduct = focusedEntry?.product ?? null;

  useEffect(() => {
    focusIndexRef.current = focusedIndex;
    if (focusedIndex !== null && items[focusedIndex]) {
      const prod = items[focusedIndex].product;
      setSelectedColorIdx(0);
      setSelectedSize(prod.sizes[0] || '');
      setViewMode('doll');
      setJustAdded(false);
      const target = -focusedIndex * step;
      const diff = shortestAngleDiff(angleRef.current, target);
      targetAngleRef.current = angleRef.current + diff;
      velRef.current = 0;
    }
  }, [focusedIndex, items, step]);

  useEffect(() => {
    if (focusedIndex !== null && focusedIndex >= count) {
      setFocusedIndex(null);
    }
    if (activeIndex >= count && count > 0) {
      setActiveIndex(0);
      angleRef.current = 0;
      targetAngleRef.current = null;
    }
  }, [count, focusedIndex, activeIndex]);

  useEffect(() => {
    if (focusedIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFocusedIndex(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusedIndex]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = mq.matches;
    const onChange = (e: MediaQueryListEvent) => {
      reducedMotionRef.current = e.matches;
    };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  // Main 60fps compositor-only floating doll ring loop
  useEffect(() => {
    if (!enabled || count < 2) return;
    let rafId = 0;
    let lastTime = performance.now();

    const applyTransforms = (width: number) => {
      const compact = width < 520;
      const isFocused = focusIndexRef.current !== null;
      const radiusX = compact
        ? Math.min(width * 0.36, 155)
        : isFocused
          ? Math.min(width * 0.31, 240)
          : Math.min(width * 0.38, 410);
      const dropY = compact ? 30 : 44;

      let bestIdx = 0;
      let bestCos = -Infinity;

      for (let i = 0; i < count; i++) {
        const el = cardRefs.current[i];
        if (!el) continue;

        const theta = angleRef.current + i * step;
        const sinT = Math.sin(theta);
        const cosT = Math.cos(theta);

        if (cosT > bestCos) {
          bestCos = cosT;
          bestIdx = i;
        }

        const depthNorm = (cosT + 1) * 0.5;
        let x = sinT * radiusX;
        let y = (1 - depthNorm) * -dropY + 12 * depthNorm;
        let scale = (compact ? 0.62 : 0.64) + depthNorm * (compact ? 0.38 : 0.42);
        let opacity = isFocused ? 0.16 : 0.46 + depthNorm * 0.54;
        let rotZ = sinT * (compact ? 5.5 : SIDE_TILT_DEG);

        if (isFocused && i === focusIndexRef.current) {
          x = 0;
          y = -2;
          scale = compact ? 1.06 : 1.12;
          opacity = 1;
          rotZ = 0;
        } else if (isFocused) {
          x *= 1.16;
          scale *= 0.82;
        }

        el.style.transform = `translate3d(-50%, -50%, 0) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rotZ.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
        el.style.opacity = opacity.toFixed(3);
        el.style.zIndex = String(
          isFocused && i === focusIndexRef.current ? 40 : Math.round(depthNorm * 20) + 1,
        );
        el.style.pointerEvents = isFocused && i !== focusIndexRef.current ? 'none' : 'auto';
      }

      if (bestIdx !== lastReportedActiveRef.current) {
        lastReportedActiveRef.current = bestIdx;
        setActiveIndex(bestIdx);
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(now - lastTime, 48);
      lastTime = now;

      const stageWidth = stageRef.current?.clientWidth || 760;

      if (!draggingRef.current) {
        if (targetAngleRef.current !== null) {
          const diff = targetAngleRef.current - angleRef.current;
          if (Math.abs(diff) < 0.002) {
            angleRef.current = targetAngleRef.current;
            targetAngleRef.current = null;
          } else {
            angleRef.current += diff * Math.min(1, dt * 0.011);
          }
        } else if (Math.abs(velRef.current) > 0.00008) {
          angleRef.current += velRef.current * dt;
          velRef.current *= Math.pow(0.92, dt / 16.67);
        } else {
          velRef.current = 0;
          const canAutoOrbit =
            !hoverRef.current &&
            focusIndexRef.current === null &&
            !reducedMotionRef.current &&
            document.visibilityState === 'visible';
          if (canAutoOrbit) {
            angleRef.current -= AUTO_SPEED * dt;
          }
        }
      }

      applyTransforms(stageWidth);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [enabled, count, step]);

  const rotateToIndex = useCallback(
    (index: number) => {
      if (count === 0) return;
      const wrapped = ((index % count) + count) % count;
      const target = -wrapped * step;
      const diff = shortestAngleDiff(angleRef.current, target);
      targetAngleRef.current = angleRef.current + diff;
      velRef.current = 0;
      if (focusedIndex !== null) {
        setFocusedIndex(wrapped);
      }
    },
    [count, step, focusedIndex],
  );

  const handleStep = useCallback(
    (delta: number) => {
      rotateToIndex(activeIndex + delta);
    },
    [rotateToIndex, activeIndex],
  );

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (focusedIndex !== null) return;
    draggingRef.current = true;
    dragMovedRef.current = false;
    dragStartXRef.current = e.clientX;
    dragStartAngleRef.current = angleRef.current;
    lastXRef.current = e.clientX;
    lastTRef.current = performance.now();
    velRef.current = 0;
    targetAngleRef.current = null;
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const dx = e.clientX - dragStartXRef.current;
    if (Math.abs(dx) > 6) {
      dragMovedRef.current = true;
    }
    const now = performance.now();
    const dt = Math.max(now - lastTRef.current, 1);
    const stepX = e.clientX - lastXRef.current;
    const sensitivity = 0.0052;
    angleRef.current = dragStartAngleRef.current + dx * sensitivity;
    velRef.current = (stepX * sensitivity) / dt;
    lastXRef.current = e.clientX;
    lastTRef.current = now;
  };

  const handlePointerUp = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    velRef.current = Math.max(-0.0065, Math.min(0.0065, velRef.current));
  };

  const handleCardClick = (index: number) => {
    if (dragMovedRef.current) {
      dragMovedRef.current = false;
      return;
    }
    if (focusedIndex === index) return;
    setFocusedIndex(index);
  };

  const handleStageKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleStep(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handleStep(-1);
    }
  };

  const handleAddFocusedToCart = () => {
    if (!focusedEntry || !focusedProduct) return;
    const fallbackColor: ProductColor = focusedProduct.colors[0] || {
      name: 'Standard',
      hex: '#212121',
    };
    const chosenColor = focusedProduct.colors[selectedColorIdx] || fallbackColor;
    const chosenSize = selectedSize || focusedProduct.sizes[0] || 'Free Size';

    const flyImage =
      viewMode === 'photo'
        ? focusedProduct.galleryImages?.[selectedColorIdx - 1] || focusedProduct.image
        : focusedEntry.dollImage;
    triggerFlyToCart(focusedImgRef.current, flyImage);

    onAddToCart(focusedProduct, chosenSize, chosenColor, 1);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1200);
  };

  if (!enabled || count < 2) return null;

  const activeEntry = items[activeIndex] || items[0];
  const activeAccent = (focusedEntry || activeEntry)?.accentColor || '#F85606';
  const headingText =
    customTitle?.trim() || (isBn ? DEFAULT_LOOKBOOK_TITLE_BN : DEFAULT_LOOKBOOK_TITLE_EN);
  const subheadingText =
    customSubtitle?.trim() ||
    (isBn ? DEFAULT_LOOKBOOK_SUBTITLE_BN : DEFAULT_LOOKBOOK_SUBTITLE_EN);

  const focusedColor =
    focusedProduct?.colors[selectedColorIdx] ||
    focusedProduct?.colors[0] || { name: 'Standard', hex: '#212121' };
  const focusedSavings =
    focusedProduct?.originalPrice && focusedProduct.originalPrice > focusedProduct.price
      ? focusedProduct.originalPrice - focusedProduct.price
      : 0;
  const focusedDiscountPct =
    focusedSavings > 0 && focusedProduct?.originalPrice
      ? Math.round((focusedSavings / focusedProduct.originalPrice) * 100)
      : 0;
  const focusedPhotoImage =
    focusedProduct && selectedColorIdx > 0 && focusedProduct.galleryImages?.[selectedColorIdx - 1]
      ? focusedProduct.galleryImages[selectedColorIdx - 1]
      : focusedProduct?.image || '';

  return (
    <section
      id="featured-showcase"
      aria-label={headingText}
      className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 mt-5"
    >
      <div className="relative rounded-2xl bg-white border border-[#EBE7DF] shadow-[0_18px_42px_-22px_rgba(28,25,23,0.22),0_2px_6px_rgba(28,25,23,0.04)] overflow-hidden">
        {/* Refined Header Bar with Subtle Glass Sheen */}
        <div
          className="relative flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-[#EFECE6]"
          style={{
            background: `linear-gradient(110deg, #FFFFFF 0%, #FFFFFF 60%, ${activeAccent}10 100%)`,
          }}
        >
          <div className="min-w-0">
            <h2 className="text-[17px] sm:text-[20px] font-bold text-[#1C1917] tracking-tight leading-snug">
              {headingText}
            </h2>
            <p className="text-[12px] text-[#66605A] mt-0.5 truncate">
              {subheadingText}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              aria-live="polite"
              className="text-[12px] font-bold text-[#57534E] tabular-nums mr-1"
            >
              {isBn
                ? `${formatCount(activeIndex + 1, langCode)} / ${formatCount(count, langCode)}`
                : `${padTwo(activeIndex + 1)} / ${padTwo(count)}`}
            </span>
            <button
              type="button"
              onClick={() => handleStep(-1)}
              aria-label={isBn ? 'আগের লুক' : 'Previous look'}
              className="w-9 h-9 sm:w-9 sm:h-9 rounded-full border border-[#E5DFD5] bg-white hover:border-[#212121] text-[#212121] shadow-[0_4px_10px_-4px_rgba(28,25,23,0.16)] flex items-center justify-center transition-all hover:-translate-y-0.5 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={2} />
            </button>
            <button
              type="button"
              onClick={() => handleStep(1)}
              aria-label={isBn ? 'পরবর্তী লুক' : 'Next look'}
              className="w-9 h-9 sm:w-9 sm:h-9 rounded-full border border-[#E5DFD5] bg-white hover:border-[#212121] text-[#212121] shadow-[0_4px_10px_-4px_rgba(28,25,23,0.16)] flex items-center justify-center transition-all hover:-translate-y-0.5 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" strokeWidth={2} />
            </button>
          </div>
        </div>

        {/* Main Stage */}
        <div
          className={`grid transition-all duration-300 ${
            focusedProduct ? 'lg:grid-cols-12' : 'grid-cols-1'
          }`}
        >
          <div
            className={`relative bg-white select-none overflow-hidden ${
              focusedProduct
                ? 'lg:col-span-7 border-b lg:border-b-0 lg:border-r border-[#EFECE6]'
                : ''
            }`}
            onMouseEnter={() => {
              hoverRef.current = true;
            }}
            onMouseLeave={() => {
              hoverRef.current = false;
              handlePointerUp();
            }}
          >
            {/* Dynamic Spotlight Ring Accent (subtle architectural pedestal glow) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 bottom-10 -translate-x-1/2 w-[62%] max-w-[520px] h-14 rounded-full transition-colors duration-500"
              style={{
                background: `radial-gradient(ellipse at center, ${activeAccent}18 0%, rgba(33,33,33,0.06) 45%, rgba(255,255,255,0) 76%)`,
              }}
            />

            {/* Architectural Hairline Elliptical Track */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 bottom-14 -translate-x-1/2 w-[68%] max-w-[600px] h-10 rounded-full border border-[#1C1917]/6"
            />

            <div
              ref={stageRef}
              tabIndex={0}
              onKeyDown={handleStageKeyDown}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{ touchAction: 'pan-y' }}
              className={`relative w-full overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F85606]/40 ${
                focusedProduct
                  ? 'h-[320px] sm:h-[380px] lg:h-[430px] cursor-default'
                  : 'h-[325px] sm:h-[385px] lg:h-[435px] cursor-grab active:cursor-grabbing'
              }`}
              aria-roledescription="carousel"
              aria-label={headingText}
            >
              {items.map((entry, index) => {
                const { product } = entry;
                const isSelected = index === focusedIndex;
                const isFront = index === activeIndex;
                const showPhoto = isSelected && viewMode === 'photo';
                const displaySrc = showPhoto ? focusedPhotoImage : entry.dollImage;
                const hasDiscount =
                  product.originalPrice && product.originalPrice > product.price;
                const discountPct =
                  hasDiscount && product.originalPrice
                    ? Math.round(
                        ((product.originalPrice - product.price) /
                          product.originalPrice) *
                          100,
                      )
                    : 0;

                return (
                  <button
                    key={entry.key}
                    ref={(el) => {
                      cardRefs.current[index] = el;
                    }}
                    type="button"
                    onClick={() => handleCardClick(index)}
                    aria-label={`${entry.shortLabel} — ${formatBDT(product.price, langCode)}`}
                    className="absolute left-1/2 top-[47%] w-[168px] sm:w-[224px] lg:w-[258px] flex flex-col items-center text-center bg-transparent border-0 p-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F85606] rounded-xl cursor-pointer will-change-transform group"
                  >
                    <div
                      ref={isSelected ? focusedImgRef : undefined}
                      className={`relative w-full aspect-square flex items-center justify-center ${
                        showPhoto
                          ? 'rounded-2xl overflow-hidden bg-white shadow-[0_22px_40px_-14px_rgba(28,25,23,0.28)] border border-[#EAE6DD]'
                          : ''
                      }`}
                    >
                      <motion.div
                        key={isSelected ? `${viewMode}-${swatchPulseKey}` : 'doll'}
                        initial={
                          isSelected && (swatchPulseKey > 0 || viewMode === 'photo')
                            ? { scale: 0.94, opacity: 0.85 }
                            : false
                        }
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                        className="w-full h-full flex items-center justify-center"
                      >
                        <ResilientImage
                          src={displaySrc}
                          alt={entry.shortLabel}
                          className={
                            showPhoto
                              ? 'w-full h-full object-cover pointer-events-none'
                              : 'w-full h-full object-contain pointer-events-none'
                          }
                        />
                      </motion.div>

                      {discountPct > 0 && (
                        <span className="absolute top-2 right-2 px-2 py-0.5 bg-[#F85606] text-white text-[10px] font-bold tabular-nums rounded-sm leading-none shadow-sm">
                          -{formatCount(discountPct, langCode)}%
                        </span>
                      )}
                    </div>

                    {/* Refined Glassmorphic Floating Name & Price Plaque */}
                    <div
                      className={`mt-1 px-3 py-1.5 rounded-xl border transition-all duration-200 ${
                        isFront || isSelected
                          ? 'bg-white/90 border-white shadow-[inset_0_1px_0_rgba(255,255,255,1),0_10px_22px_-10px_rgba(28,25,23,0.22)] backdrop-blur-md'
                          : 'bg-white/70 border-white/60 backdrop-blur-xs'
                      }`}
                    >
                      <p className="text-[11px] sm:text-[12px] font-semibold text-[#1C1917] line-clamp-1 leading-tight">
                        {entry.shortLabel}
                      </p>
                      <p className="text-[12px] sm:text-[13px] font-bold text-[#F85606] tabular-nums leading-tight mt-0.5">
                        {formatBDT(product.price, langCode)}
                      </p>
                    </div>
                  </button>
                );
              })}

              {/* Close Focus Button inside Stage */}
              {focusedProduct && (
                <button
                  type="button"
                  onClick={() => setFocusedIndex(null)}
                  aria-label={isBn ? 'প্রিভিউ বন্ধ করুন' : 'Close preview'}
                  className="absolute top-3.5 right-3.5 z-50 w-9 h-9 rounded-full bg-white/90 hover:bg-[#1C1917] hover:text-white text-[#1C1917] border border-[#E5DFD5] shadow-md backdrop-blur-md flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={2} />
                </button>
              )}

              {/* Doll Look / Real Photo Segmented Control */}
              {focusedProduct && (
                <div
                  role="group"
                  aria-label={isBn ? 'ছবির ধরন' : 'Preview mode'}
                  className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-50 inline-flex items-center p-1 bg-white/88 backdrop-blur-md border border-[#E5DFD5] rounded-xl shadow-[0_10px_24px_-10px_rgba(28,25,23,0.24)]"
                >
                  <button
                    type="button"
                    aria-pressed={viewMode === 'doll'}
                    onClick={() => setViewMode('doll')}
                    className={`px-3.5 py-1.5 text-[11px] font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                      viewMode === 'doll'
                        ? 'bg-[#1C1917] text-white shadow-sm'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {isBn ? 'পুতুল লুক' : 'Doll Look'}
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewMode === 'photo'}
                    onClick={() => setViewMode('photo')}
                    className={`px-3.5 py-1.5 text-[11px] font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                      viewMode === 'photo'
                        ? 'bg-[#1C1917] text-white shadow-sm'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {isBn ? 'আসল ছবি' : 'Real Photo'}
                  </button>
                </div>
              )}
            </div>

            {/* Bottom Controls Row */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3 bg-[#FAFAF8] border-t border-[#EFECE6]">
              <div
                className="flex items-center gap-1.5"
                role="tablist"
                aria-label={isBn ? 'পুতুল নির্বাচন' : 'Select outfit figure'}
              >
                {items.map((item, idx) => {
                  const selected = idx === activeIndex;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-label={`${isBn ? 'লুক' : 'Look'} ${idx + 1}: ${item.shortLabel}`}
                      onClick={() => rotateToIndex(idx)}
                      className="h-2 rounded-full transition-all duration-200 cursor-pointer"
                      style={{
                        width: selected ? '26px' : '8px',
                        backgroundColor: selected ? item.accentColor : '#D4D0C8',
                      }}
                    />
                  );
                })}
              </div>

              {!focusedProduct && activeEntry && (
                <button
                  type="button"
                  onClick={() => setFocusedIndex(activeIndex)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[12px] font-bold text-white shadow-sm transition-transform hover:-translate-y-0.5 cursor-pointer"
                  style={{ backgroundColor: activeAccent }}
                >
                  <span>
                    {isBn
                      ? `${activeEntry.shortLabel} দেখুন`
                      : `Shop ${activeEntry.shortLabel}`}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={2.2} />
                </button>
              )}
            </div>
          </div>

          {/* Inline Focus Detail Panel */}
          <AnimatePresence mode="wait">
            {focusedProduct && focusedEntry && (
              <motion.div
                key={focusedEntry.key}
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between bg-gradient-to-b from-[#FFFFFF] to-[#FAF8F4]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[12px] font-medium text-[#757575]">
                      <span>{focusedProduct.categoryLabel}</span>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-[#166534] font-semibold">
                        {focusedProduct.stockStatus || (isBn ? 'স্টকে আছে' : 'In Stock')}
                      </span>
                    </p>
                    <button
                      type="button"
                      onClick={() => setFocusedIndex(null)}
                      aria-label={isBn ? 'প্রিভিউ বন্ধ করুন' : 'Close preview'}
                      className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-full text-[#757575] hover:text-[#1C1917] hover:bg-[#EFECE6] transition-colors cursor-pointer shrink-0 -mt-1 -mr-1"
                    >
                      <X className="w-4 h-4" strokeWidth={2} />
                    </button>
                  </div>

                  <h3 className="text-[19px] sm:text-[21px] font-bold text-[#1C1917] leading-snug mt-1.5">
                    {focusedProduct.name}
                  </h3>

                  <div className="flex items-baseline flex-wrap gap-2 mt-2.5">
                    <span className="text-[24px] sm:text-[26px] font-bold text-[#F85606] tabular-nums leading-none">
                      {formatBDT(focusedProduct.price, langCode)}
                    </span>
                    {focusedSavings > 0 && focusedProduct.originalPrice && (
                      <>
                        <span className="text-[13px] line-through text-[#9E9E9E] tabular-nums">
                          {formatBDT(focusedProduct.originalPrice, langCode)}
                        </span>
                        <span className="text-[12px] font-semibold text-[#166534] tabular-nums">
                          {isBn
                            ? `${formatCount(focusedDiscountPct, langCode)}% ছাড়`
                            : `${focusedDiscountPct}% off`}
                        </span>
                      </>
                    )}
                  </div>

                  {focusedProduct.shortDescription && (
                    <p className="text-[13px] text-[#55504A] leading-relaxed line-clamp-2 mt-2.5">
                      {focusedProduct.shortDescription}
                    </p>
                  )}

                  {/* Color Swatch Selector */}
                  {focusedProduct.colors.length > 0 && (
                    <div className="mt-4 pt-4 border-t border-[#ECE7DE]">
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <span className="text-[11px] font-semibold text-[#757575]">
                          {isBn ? 'রঙ নির্বাচন' : 'Color'}
                        </span>
                        <span className="text-[12px] font-semibold text-[#1C1917]">
                          {focusedColor.name}
                        </span>
                      </div>
                      <div
                        role="radiogroup"
                        aria-label={isBn ? 'রঙ নির্বাচন করুন' : 'Select color'}
                        className="flex flex-wrap items-center gap-2.5"
                      >
                        {focusedProduct.colors.map((color, idx) => {
                          const active = idx === selectedColorIdx;
                          return (
                            <button
                              key={`${color.name}-${idx}`}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              aria-label={color.name}
                              title={color.name}
                              onClick={() => {
                                setSelectedColorIdx(idx);
                                setSwatchPulseKey((k) => k + 1);
                              }}
                              className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F85606] shadow-xs ${
                                active
                                  ? 'ring-2 ring-offset-2 ring-[#1C1917] scale-105'
                                  : 'border border-black/20 hover:scale-105'
                              }`}
                              style={{ backgroundColor: color.hex }}
                            >
                              {active && (
                                <Check
                                  className="w-3.5 h-3.5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] text-white"
                                  strokeWidth={2.5}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Size Selector */}
                  {focusedProduct.sizes.length > 0 && (
                    <div className="mt-4">
                      <span className="block text-[11px] font-semibold text-[#757575] mb-2">
                        {isBn ? 'সাইজ' : 'Size'}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {focusedProduct.sizes.map((size) => {
                          const active = size === selectedSize;
                          return (
                            <button
                              key={size}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setSelectedSize(size)}
                              className={`min-h-[38px] min-w-[44px] px-3 py-1.5 text-[12px] font-semibold rounded-lg border transition-colors cursor-pointer ${
                                active
                                  ? 'border-[#F85606] bg-[#FFF5F0] text-[#F85606] shadow-xs'
                                  : 'border-[#E5DFD5] bg-white text-[#1C1917] hover:border-[#1C1917]'
                              }`}
                            >
                              {size}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Primary & Secondary Actions */}
                <div className="mt-5 pt-4 border-t border-[#ECE7DE] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleAddFocusedToCart}
                    className={`flex-1 min-h-[44px] px-4 py-2.5 rounded-xl text-[13px] font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_8px_20px_-8px_rgba(248,86,6,0.65)] ${
                      justAdded
                        ? 'bg-[#166534] text-white'
                        : 'bg-gradient-to-b from-[#FF6A1A] to-[#E84D00] hover:from-[#F85606] hover:to-[#CC4200] text-white'
                    }`}
                  >
                    {justAdded ? (
                      <>
                        <Check className="w-4 h-4 shrink-0" strokeWidth={2.4} />
                        <span>{isBn ? 'কার্টে যোগ হয়েছে' : 'Added to Cart'}</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="w-4 h-4 shrink-0" strokeWidth={2} />
                        <span>{isBn ? 'কার্টে যোগ করুন' : 'Add to Cart'}</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onViewDetails(focusedProduct)}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#DED6C8] hover:border-[#1C1917] bg-white text-[#1C1917] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>{isBn ? 'বিস্তারিত দেখুন' : 'View Full Details'}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
