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
import dollJamdaniSaree from '../assets/images/doll_jamdani_saree_1798536780637.jpg';
import dollSageThreePiece from '../assets/images/doll_sage_threepiece_v2_1798536797357.jpg';
import dollCottonTee from '../assets/images/doll_cotton_tee_1798536782441.jpg';
import dollMensPanjabi from '../assets/images/doll_mens_panjabi_v2_1798536797442.jpg';
import dollKidsPanjabi from '../assets/images/doll_kids_panjabi_v2_1798536798976.jpg';
import dollKidsFrock from '../assets/images/doll_kids_frock_1798536784153.jpg';
import { formatBDT, formatCount } from '../data/products';
import { triggerFlyToCart } from '../lib/flyToCart';
import type { CategoryKey, Product, ProductColor } from '../types/store';
import { ResilientImage } from './ResilientImage';

interface FeaturedShowcaseCarouselProps {
  products: Product[];
  langCode: string;
  onAddToCart: (
    product: Product,
    size: string,
    color: ProductColor,
    quantity: number,
  ) => void;
  onViewDetails: (product: Product) => void;
}

interface DollPreset {
  key: string;
  productId: string;
  fallbackCategory: Exclude<CategoryKey, 'all'>;
  dollImage: string;
  shortLabelEn: string;
  shortLabelBn: string;
}

interface ShowcaseEntry {
  key: string;
  product: Product;
  dollImage: string;
  shortLabel: string;
}

const DOLL_PRESETS: DollPreset[] = [
  {
    key: 'jamdani',
    productId: 'mfh-jamdani-01',
    fallbackCategory: 'saree-threepiece',
    dollImage: dollJamdaniSaree,
    shortLabelEn: 'Jamdani Saree',
    shortLabelBn: 'জামদানি শাড়ি',
  },
  {
    key: 'threepiece',
    productId: 'mfh-threepiece-01',
    fallbackCategory: 'saree-threepiece',
    dollImage: dollSageThreePiece,
    shortLabelEn: 'Embroidered 3-Piece',
    shortLabelBn: 'এমব্রয়ডারি থ্রি-পিস',
  },
  {
    key: 'tshirt',
    productId: 'mfh-tshirt-01',
    fallbackCategory: 'tshirt-pant',
    dollImage: dollCottonTee,
    shortLabelEn: 'Cotton Tee & Pant',
    shortLabelBn: 'কটন টি-শার্ট ও প্যান্ট',
  },
  {
    key: 'panjabi',
    productId: 'mfh-panjabi-01',
    fallbackCategory: 'apparel-orna',
    dollImage: dollMensPanjabi,
    shortLabelEn: "Men's Panjabi",
    shortLabelBn: 'ছেলেদের পাঞ্জাবি',
  },
  {
    key: 'kids-panjabi',
    productId: 'mfh-kids-panjabi-01',
    fallbackCategory: 'kids',
    dollImage: dollKidsPanjabi,
    shortLabelEn: 'Kids Panjabi',
    shortLabelBn: 'শিশুদের পাঞ্জাবি',
  },
  {
    key: 'kids-frock',
    productId: 'mfh-kids-frock-01',
    fallbackCategory: 'kids',
    dollImage: dollKidsFrock,
    shortLabelEn: 'Baby Floral Frock',
    shortLabelBn: 'বেবি ফ্লোরাল ফ্রক',
  },
];

const TAU = Math.PI * 2;
const AUTO_SPEED = 0.00019; // rad/ms — gentle showroom orbit
const SIDE_TILT_DEG = 8.5; // outward lean matching the floating doll carousel

function padTwo(n: number): string {
  return String(n).padStart(2, '0');
}

function shortestAngleDiff(from: number, to: number): number {
  let diff = (to - from) % TAU;
  if (diff > Math.PI) diff -= TAU;
  if (diff < -Math.PI) diff += TAU;
  return diff;
}

function buildShowcaseEntries(products: Product[], isBn: boolean): ShowcaseEntry[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const usedIds = new Set<string>();
  const result: ShowcaseEntry[] = [];

  for (const preset of DOLL_PRESETS) {
    let matched = byId.get(preset.productId);
    if (!matched) {
      matched = products.find(
        (p) => p.category === preset.fallbackCategory && !usedIds.has(p.id),
      );
    }
    if (!matched) {
      matched = products.find((p) => !usedIds.has(p.id));
    }
    if (!matched) continue;
    usedIds.add(matched.id);
    result.push({
      key: preset.key,
      product: matched,
      dollImage: preset.dollImage,
      shortLabel: isBn ? preset.shortLabelBn : preset.shortLabelEn,
    });
  }

  return result;
}

export function FeaturedShowcaseCarousel({
  products,
  langCode,
  onAddToCart,
  onViewDetails,
}: FeaturedShowcaseCarouselProps) {
  const isBn = langCode === 'bn';
  const items = useMemo(() => buildShowcaseEntries(products, isBn), [products, isBn]);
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
    if (count < 2) return;
    let rafId = 0;
    let lastTime = performance.now();

    const applyTransforms = (width: number) => {
      const compact = width < 520;
      const isFocused = focusIndexRef.current !== null;
      const radiusX = compact
        ? Math.min(width * 0.36, 155)
        : isFocused
          ? Math.min(width * 0.32, 240)
          : Math.min(width * 0.37, 390);
      const dropY = compact ? 30 : 42;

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
        let scale = (compact ? 0.64 : 0.66) + depthNorm * (compact ? 0.36 : 0.38);
        let opacity = isFocused ? 0.2 : 0.5 + depthNorm * 0.5;
        let rotZ = sinT * (compact ? 5.5 : SIDE_TILT_DEG);

        if (isFocused && i === focusIndexRef.current) {
          x = 0;
          y = 2;
          scale = compact ? 1.05 : 1.1;
          opacity = 1;
          rotZ = 0;
        } else if (isFocused) {
          x *= 1.15;
          scale *= 0.84;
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
  }, [count, step]);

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

  if (count < 2) return null;

  const activeEntry = items[activeIndex] || items[0];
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
      aria-label={isBn ? 'মডেল লুকবুক ও নির্বাচিত সংগ্রহ' : 'Lookbook & Featured Collection'}
      className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 mt-5"
    >
      <div className="bg-white rounded-md border border-[#EFEFEF] shadow-xs overflow-hidden">
        {/* Clean Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[#F2F2F2]">
          <div className="min-w-0">
            <h2 className="text-[16px] sm:text-[18px] font-bold text-[#212121] tracking-tight leading-snug">
              {isBn ? 'পোশাক পরা পুতুল লুকবুক' : 'Outfit Lookbook Showcase'}
            </h2>
            <p className="text-[12px] text-[#757575] mt-0.5 truncate">
              {isBn
                ? 'ড্র্যাগ করে ঘোরান · যেকোনো পুতুলে ক্লিক করে রঙ, সাইজ ও আসল পোশাক দেখুন'
                : 'Drag to rotate · Click any dressed figure to view colors, sizes, and add to cart'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              aria-live="polite"
              className="text-[12px] font-semibold text-[#757575] tabular-nums mr-1"
            >
              {isBn
                ? `${formatCount(activeIndex + 1, langCode)} / ${formatCount(count, langCode)}`
                : `${padTwo(activeIndex + 1)} / ${padTwo(count)}`}
            </span>
            <button
              type="button"
              onClick={() => handleStep(-1)}
              aria-label={isBn ? 'আগের লুক' : 'Previous look'}
              className="w-9 h-9 sm:w-8 sm:h-8 rounded-full border border-[#E5E7EB] bg-white hover:border-[#F85606] hover:text-[#F85606] text-[#212121] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={2} />
            </button>
            <button
              type="button"
              onClick={() => handleStep(1)}
              aria-label={isBn ? 'পরবর্তী লুক' : 'Next look'}
              className="w-9 h-9 sm:w-8 sm:h-8 rounded-full border border-[#E5E7EB] bg-white hover:border-[#F85606] hover:text-[#F85606] text-[#212121] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" strokeWidth={2} />
            </button>
          </div>
        </div>

        {/* Main Stage: Floating Cutout Dolls or Focused Split Preview */}
        <div
          className={`grid transition-all duration-300 ${
            focusedProduct ? 'lg:grid-cols-12' : 'grid-cols-1'
          }`}
        >
          <div
            className={`relative bg-white select-none ${
              focusedProduct
                ? 'lg:col-span-7 border-b lg:border-b-0 lg:border-r border-[#F0F0F0]'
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
            {/* Soft Studio Ground Shadow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 bottom-9 -translate-x-1/2 w-[56%] max-w-[460px] h-7 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(33,33,33,0.08)_0%,rgba(33,33,33,0)_72%)]"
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
                  ? 'h-[300px] sm:h-[360px] lg:h-[400px] cursor-default'
                  : 'h-[310px] sm:h-[370px] lg:h-[410px] cursor-grab active:cursor-grabbing'
              }`}
              aria-roledescription="carousel"
              aria-label={isBn ? 'পোশাক পরা পুতুলের ক্যারোসেল' : 'Dressed doll outfit showcase'}
            >
              {items.map((entry, index) => {
                const { product } = entry;
                const isSelected = index === focusedIndex;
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
                    className="absolute left-1/2 top-[48%] w-[168px] sm:w-[220px] lg:w-[250px] flex flex-col items-center text-center bg-transparent border-0 p-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F85606] rounded-lg cursor-pointer will-change-transform group"
                  >
                    <div
                      ref={isSelected ? focusedImgRef : undefined}
                      className={`relative w-full aspect-square flex items-center justify-center ${
                        showPhoto
                          ? 'rounded-lg overflow-hidden bg-white shadow-lg border border-[#EAEAEA]'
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
                        <span className="absolute top-2 right-2 px-1.5 py-0.5 bg-[#F85606] text-white text-[10px] font-bold tabular-nums rounded-xs leading-none shadow-xs">
                          -{formatCount(discountPct, langCode)}%
                        </span>
                      )}
                    </div>

                    {/* Minimal Floating Label Below Each Doll */}
                    <div className="mt-1 px-2 py-0.5 rounded bg-white/85 backdrop-blur-xs">
                      <p className="text-[11px] sm:text-[12px] font-semibold text-[#212121] line-clamp-1 leading-tight">
                        {entry.shortLabel}
                      </p>
                      <p className="text-[12px] sm:text-[13px] font-bold text-[#F85606] tabular-nums leading-tight mt-0.5">
                        {formatBDT(product.price, langCode)}
                      </p>
                    </div>
                  </button>
                );
              })}

              {/* Close Focus Shortcut inside Stage on Mobile/Tablet */}
              {focusedProduct && (
                <button
                  type="button"
                  onClick={() => setFocusedIndex(null)}
                  aria-label={isBn ? 'প্রিভিউ বন্ধ করুন' : 'Close preview'}
                  className="absolute top-3 right-3 z-50 w-9 h-9 rounded-full bg-white/95 hover:bg-[#212121] hover:text-white text-[#212121] border border-[#E5E7EB] shadow-sm flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={2} />
                </button>
              )}

              {/* View Toggle (Doll Figure vs Real Product Photo) while Focused */}
              {focusedProduct && (
                <div
                  role="group"
                  aria-label={isBn ? 'ছবির ধরন' : 'Preview mode'}
                  className="absolute bottom-3 left-1/2 -translate-x-1/2 z-50 inline-flex items-center p-0.5 bg-white/95 border border-[#E5E7EB] rounded-md shadow-sm"
                >
                  <button
                    type="button"
                    aria-pressed={viewMode === 'doll'}
                    onClick={() => setViewMode('doll')}
                    className={`px-3 py-1.5 text-[11px] font-semibold rounded-xs transition-colors cursor-pointer whitespace-nowrap ${
                      viewMode === 'doll'
                        ? 'bg-[#212121] text-white'
                        : 'text-[#555555] hover:text-[#212121]'
                    }`}
                  >
                    {isBn ? 'পুতুল লুক' : 'Doll Look'}
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewMode === 'photo'}
                    onClick={() => setViewMode('photo')}
                    className={`px-3 py-1.5 text-[11px] font-semibold rounded-xs transition-colors cursor-pointer whitespace-nowrap ${
                      viewMode === 'photo'
                        ? 'bg-[#212121] text-white'
                        : 'text-[#555555] hover:text-[#212121]'
                    }`}
                  >
                    {isBn ? 'আসল ছবি' : 'Real Photo'}
                  </button>
                </div>
              )}
            </div>

            {/* Bottom Pagination Dots + Active Quick Action */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-2.5 bg-white border-t border-[#F2F2F2]">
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
                      className={`h-2 rounded-full transition-all duration-200 cursor-pointer ${
                        selected
                          ? 'w-6 bg-[#F85606]'
                          : 'w-2 bg-[#D4D4D8] hover:bg-[#9CA3AF]'
                      }`}
                    />
                  );
                })}
              </div>

              {!focusedProduct && activeEntry && (
                <button
                  type="button"
                  onClick={() => setFocusedIndex(activeIndex)}
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#F85606] hover:text-[#D94804] transition-colors cursor-pointer"
                >
                  <span>
                    {isBn ? `${activeEntry.shortLabel} — দেখুন` : `Inspect ${activeEntry.shortLabel}`}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
                </button>
              )}
            </div>
          </div>

          {/* Inline Focus Detail Panel (Color, Size, Price, Add to Cart) */}
          <AnimatePresence mode="wait">
            {focusedProduct && focusedEntry && (
              <motion.div
                key={focusedEntry.key}
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-5 p-4 sm:p-6 flex flex-col justify-between bg-white"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[12px] font-medium text-[#757575]">
                      <span>{focusedProduct.categoryLabel}</span>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-[#166534]">
                        {focusedProduct.stockStatus || (isBn ? 'স্টকে আছে' : 'In Stock')}
                      </span>
                    </p>
                    <button
                      type="button"
                      onClick={() => setFocusedIndex(null)}
                      aria-label={isBn ? 'প্রিভিউ বন্ধ করুন' : 'Close preview'}
                      className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-full text-[#757575] hover:text-[#212121] hover:bg-[#F5F5F5] transition-colors cursor-pointer shrink-0 -mt-1 -mr-1"
                    >
                      <X className="w-4 h-4" strokeWidth={2} />
                    </button>
                  </div>

                  <h3 className="text-[18px] sm:text-[20px] font-bold text-[#212121] leading-snug mt-1.5">
                    {focusedProduct.name}
                  </h3>

                  <div className="flex items-baseline flex-wrap gap-2 mt-2">
                    <span className="text-[22px] sm:text-[24px] font-bold text-[#F85606] tabular-nums leading-none">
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
                    <p className="text-[13px] text-[#555555] leading-relaxed line-clamp-2 mt-2.5">
                      {focusedProduct.shortDescription}
                    </p>
                  )}

                  {/* Color Swatch Selector */}
                  {focusedProduct.colors.length > 0 && (
                    <div className="mt-4 pt-3.5 border-t border-[#F2F2F2]">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-[#757575]">
                          {isBn ? 'রঙ নির্বাচন' : 'Color'}
                        </span>
                        <span className="text-[12px] font-medium text-[#212121]">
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
                              className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F85606] ${
                                active
                                  ? 'ring-2 ring-offset-2 ring-[#212121] scale-105'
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
                      <span className="block text-[11px] font-semibold uppercase tracking-wide text-[#757575] mb-2">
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
                              className={`min-h-[38px] min-w-[44px] px-3 py-1.5 text-[12px] font-semibold rounded border transition-colors cursor-pointer ${
                                active
                                  ? 'border-[#F85606] bg-[#FFF5F0] text-[#F85606]'
                                  : 'border-[#E5E7EB] bg-white text-[#212121] hover:border-[#212121]'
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
                <div className="mt-5 pt-4 border-t border-[#F2F2F2] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleAddFocusedToCart}
                    className={`flex-1 min-h-[44px] px-4 py-2.5 rounded text-[13px] font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      justAdded
                        ? 'bg-[#166534] text-white'
                        : 'bg-[#F85606] hover:bg-[#E04A00] text-white'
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
                    className="min-h-[44px] px-4 py-2.5 rounded border border-[#E5E7EB] hover:border-[#212121] bg-white text-[#212121] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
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
