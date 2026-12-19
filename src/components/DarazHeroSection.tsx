import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  Baby,
  BadgeCheck,
  BedDouble,
  Check,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Home,
  Package,
  Scissors,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Sparkles,
  Store,
  Truck,
  Zap,
} from 'lucide-react';
import { KIDS_AGE_GROUPS, formatBDT } from '../data/products';
import type { UITranslationKeys } from '../lib/i18n';
import type { CategoryKey, Product } from '../types/store';
import { ResilientImage } from './ResilientImage';

interface DarazHeroSectionProps {
  products: Product[];
  langCode: string;
  t: UITranslationKeys;
  onSelectCategory: (cat: CategoryKey) => void;
  onViewProduct: (product: Product) => void;
  onJumpToSection: (sectionId: string) => void;
  onOpenSellerCenter: () => void;
  onOpenQuizzes: () => void;
}

const BANNER_IMAGES = {
  fashion: '/src/assets/images/banner_fashion_mega_sale_1797650083706.jpg',
  kids: '/src/assets/images/banner_kids_baby_zone_1797650084167.jpg',
  lifestyle: '/src/assets/images/banner_electronics_lifestyle_1797650085225.jpg',
};

const CATEGORY_ICON_MAP: Record<Exclude<CategoryKey, 'all'>, typeof Shirt> = {
  'saree-threepiece': Sparkles,
  'tshirt-pant': Shirt,
  'apparel-orna': Scissors,
  kids: Baby,
  bedsheet: BedDouble,
  electronics: Headphones,
  accessories: ShoppingBag,
  'beauty-care': Sparkles,
  'home-living': Home,
  other: Package,
};

export function DarazHeroSection({
  products,
  langCode,
  t,
  onSelectCategory,
  onViewProduct,
  onJumpToSection,
  onOpenSellerCenter,
  onOpenQuizzes,
}: DarazHeroSectionProps) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [hoveredCat, setHoveredCat] = useState<Exclude<CategoryKey, 'all'> | null>(null);

  const sidebarCategories = useMemo(
    () => [
      { key: 'saree-threepiece' as const, label: t.catSareeThreepiece },
      { key: 'tshirt-pant' as const, label: t.catTshirtPant },
      { key: 'apparel-orna' as const, label: t.catApparelOrna },
      { key: 'kids' as const, label: t.catKids },
      { key: 'bedsheet' as const, label: t.catBedsheet },
      { key: 'electronics' as const, label: t.catElectronics },
      { key: 'accessories' as const, label: t.catAccessories },
      { key: 'beauty-care' as const, label: t.catBeautyCare },
      { key: 'home-living' as const, label: t.catHomeLiving },
      { key: 'other' as const, label: t.catOther },
    ],
    [t],
  );

  const slides = useMemo(
    () => [
      {
        id: 'fashion',
        image: BANNER_IMAGES.fashion,
        eyebrow: t.bannerSlide1Eyebrow,
        title: t.bannerSlide1Title,
        subtitle: t.bannerSlide1Sub,
        cta: t.bannerSlide1Cta,
        onAction: () => onSelectCategory('saree-threepiece'),
      },
      {
        id: 'kids',
        image: BANNER_IMAGES.kids,
        eyebrow: t.bannerSlide2Eyebrow,
        title: t.bannerSlide2Title,
        subtitle: t.bannerSlide2Sub,
        cta: t.bannerSlide2Cta,
        onAction: () => onJumpToSection('kids-corner'),
      },
      {
        id: 'lifestyle',
        image: BANNER_IMAGES.lifestyle,
        eyebrow: t.bannerSlide3Eyebrow,
        title: t.bannerSlide3Title,
        subtitle: t.bannerSlide3Sub,
        cta: t.bannerSlide3Cta,
        onAction: () => onJumpToSection('flash-sale'),
      },
    ],
    [t, onSelectCategory, onJumpToSection],
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % slides.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  const hoveredProducts = useMemo(() => {
    if (!hoveredCat) return [];
    return products.filter((p) => p.category === hoveredCat).slice(0, 4);
  }, [hoveredCat, products]);

  const hoveredSubCats = useMemo(() => {
    if (!hoveredCat) return [];
    if (hoveredCat === 'kids') return [...KIDS_AGE_GROUPS];
    const set = new Set<string>();
    for (const p of products) {
      if (p.category === hoveredCat && p.subCategory) set.add(p.subCategory);
    }
    return Array.from(set).slice(0, 6);
  }, [hoveredCat, products]);

  const quickChannels = [
    {
      label: t.channelFlash,
      icon: Zap,
      color: '#F85606',
      bg: '#FFF2EB',
      onClick: () => onJumpToSection('flash-sale'),
    },
    {
      label: t.channelMall,
      icon: BadgeCheck,
      color: '#B91C1C',
      bg: '#FEF2F2',
      onClick: () => onJumpToSection('marketplace-shops'),
    },
    {
      label: t.channelKids,
      icon: Baby,
      color: '#0284C7',
      bg: '#F0F9FF',
      onClick: () => onJumpToSection('kids-corner'),
    },
    {
      label: t.channelFreeDelivery,
      icon: Truck,
      color: '#16A34A',
      bg: '#F0FDF4',
      onClick: () => onJumpToSection('catalog'),
    },
    {
      label: t.channelVoucher,
      icon: Award,
      color: '#D97706',
      bg: '#FFFBEB',
      onClick: onOpenQuizzes,
    },
    {
      label: t.channelSeller,
      icon: Store,
      color: '#7C3AED',
      bg: '#F5F3FF',
      onClick: onOpenSellerCenter,
    },
  ];

  const currentSlide = slides[activeSlide];

  return (
    <section className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-3 sm:pt-4 pb-2">
      {/* Main Daraz 3-Column Hero: Left Category Sidebar + Mega-Menu | Center Slider | Right Seller Card */}
      <div
        className="relative flex gap-3 items-stretch"
        onMouseLeave={() => setHoveredCat(null)}
      >
        {/* Left Vertical Category Sidebar */}
        <aside
          aria-label={t.allCategoriesLabel}
          className="hidden lg:flex flex-col w-[224px] shrink-0 bg-white rounded border border-[#E5E7EB] py-1.5 shadow-2xs"
        >
          {sidebarCategories.map((cat) => {
            const Icon = CATEGORY_ICON_MAP[cat.key];
            const isHovered = hoveredCat === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onMouseEnter={() => setHoveredCat(cat.key)}
                onClick={() => {
                  setHoveredCat(null);
                  if (cat.key === 'kids') {
                    onJumpToSection('kids-corner');
                  } else {
                    onSelectCategory(cat.key);
                  }
                }}
                className={`flex items-center justify-between gap-2 px-3 py-[7px] text-[13px] transition-colors cursor-pointer text-left ${
                  isHovered
                    ? 'bg-[#FFF5F0] text-[#F85606] font-semibold'
                    : 'text-[#444444] hover:text-[#F85606]'
                }`}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <Icon
                    className="w-3.5 h-3.5 shrink-0 opacity-75"
                    strokeWidth={1.8}
                  />
                  <span className="truncate">{cat.label}</span>
                </span>
                <ChevronRight
                  className={`w-3.5 h-3.5 shrink-0 transition-opacity ${
                    isHovered ? 'opacity-100 text-[#F85606]' : 'opacity-30'
                  }`}
                />
              </button>
            );
          })}
        </aside>

        {/* Mega-Menu Flyout overlaying hero slider on category hover */}
        <AnimatePresence>
          {hoveredCat && (
            <motion.div
              key="mega-menu"
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -6 }}
              transition={{ duration: 0.14 }}
              className="hidden lg:grid grid-cols-12 gap-5 absolute left-[224px] top-0 bottom-0 w-[560px] bg-white border border-[#E5E7EB] shadow-xl rounded-r z-30 p-5 overflow-y-auto"
            >
              <div className="col-span-5 space-y-3 border-r border-[#F0F0F0] pr-4">
                <p className="text-xs font-bold uppercase tracking-wide text-[#F85606]">
                  {sidebarCategories.find((c) => c.key === hoveredCat)?.label}
                </p>
                <p className="text-[11px] text-[#888888] font-medium">
                  {t.megaQuickLinks}
                </p>
                <ul className="space-y-1.5">
                  {hoveredSubCats.map((sub) => (
                    <li key={sub}>
                      <button
                        type="button"
                        onClick={() => {
                          setHoveredCat(null);
                          if (hoveredCat === 'kids') {
                            onJumpToSection('kids-corner');
                          } else {
                            onSelectCategory(hoveredCat);
                          }
                        }}
                        className="text-sm text-[#333333] hover:text-[#F85606] hover:underline underline-offset-2 text-left cursor-pointer"
                      >
                        {sub}
                      </button>
                    </li>
                  ))}
                  {hoveredSubCats.length === 0 && (
                    <li>
                      <button
                        type="button"
                        onClick={() => {
                          const target = hoveredCat;
                          setHoveredCat(null);
                          onSelectCategory(target);
                        }}
                        className="text-sm text-[#333333] hover:text-[#F85606] cursor-pointer"
                      >
                        {t.viewAllProducts}
                      </button>
                    </li>
                  )}
                </ul>
              </div>

              <div className="col-span-7 space-y-3">
                <p className="text-[11px] text-[#888888] font-medium">
                  {t.megaTopProducts}
                </p>
                {hoveredProducts.length > 0 ? (
                  <div className="grid grid-cols-2 gap-3">
                    {hoveredProducts.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setHoveredCat(null);
                          onViewProduct(item);
                        }}
                        className="flex flex-col text-left group cursor-pointer"
                      >
                        <div className="aspect-square rounded overflow-hidden bg-[#F5F5F5] border border-[#EFEFEF] mb-1.5">
                          <ResilientImage
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        </div>
                        <p className="text-xs text-[#212121] line-clamp-2 leading-snug group-hover:text-[#F85606]">
                          {item.name}
                        </p>
                        <p className="text-xs font-semibold text-[#F85606] tabular-nums mt-0.5">
                          {formatBDT(item.price, langCode)}
                        </p>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#757575]">{t.emptyTitle}</p>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Center Auto-Playing Campaign Banner Slider */}
        <div className="relative flex-1 min-w-0 min-h-[240px] sm:min-h-[320px] lg:min-h-[350px] rounded overflow-hidden bg-[#1F2937] shadow-2xs group">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentSlide.id}
              initial={{ opacity: 0.25 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0.25 }}
              transition={{ duration: 0.35 }}
              className="absolute inset-0"
            >
              <ResilientImage
                src={currentSlide.image}
                alt={currentSlide.title}
                className="w-full h-full object-cover object-center"
              />
              {/* Measured dark scrim on the left so banner typography is crisp & WCAG AA */}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/45 to-transparent"
              />
              <div className="absolute inset-0 flex flex-col justify-center px-6 sm:px-10 max-w-lg text-white">
                <p className="text-xs font-semibold text-[#FACA51] mb-1.5 tracking-wide">
                  {currentSlide.eyebrow}
                </p>
                <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-bold leading-tight mb-2.5 text-balance">
                  {currentSlide.title}
                </h1>
                <p className="text-xs sm:text-sm text-white/85 leading-relaxed mb-5 max-w-sm">
                  {currentSlide.subtitle}
                </p>
                <div>
                  <button
                    type="button"
                    onClick={currentSlide.onAction}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 min-h-[40px] bg-[#F85606] hover:bg-[#E04A00] text-white text-sm font-semibold rounded shadow-sm transition-colors cursor-pointer"
                  >
                    <span>{currentSlide.cta}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Left / Right Carousel Arrows */}
          <button
            type="button"
            aria-label="Previous slide"
            onClick={() =>
              setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length)
            }
            className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/35 hover:bg-black/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            aria-label="Next slide"
            onClick={() => setActiveSlide((prev) => (prev + 1) % slides.length)}
            className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/35 hover:bg-black/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          {/* Slide Dots */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
            {slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Slide ${idx + 1}`}
                onClick={() => setActiveSlide(idx)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  activeSlide === idx
                    ? 'w-5 bg-[#F85606]'
                    : 'w-2 bg-white/60 hover:bg-white'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Right Side Seller & Buyer Hub Promo Card (Desktop XL) */}
        <aside className="hidden xl:flex flex-col w-[212px] shrink-0 bg-white rounded border border-[#E5E7EB] p-4 shadow-2xs justify-between">
          <div>
            <div className="flex items-center gap-2 text-[#F85606] mb-2">
              <Store className="w-4 h-4 shrink-0" />
              <span className="text-[11px] font-bold uppercase tracking-wide">
                {t.heroSideTag}
              </span>
            </div>
            <h2 className="text-base font-bold text-[#212121] leading-snug mb-3">
              {t.heroSideTitle}
            </h2>
            <ul className="space-y-2 text-xs text-[#555555]">
              <li className="flex items-start gap-1.5">
                <Check className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                <span>{t.heroSideBullet1}</span>
              </li>
              <li className="flex items-start gap-1.5">
                <Truck className="w-3.5 h-3.5 text-[#F85606] shrink-0 mt-0.5" />
                <span>{t.heroSideBullet2}</span>
              </li>
              <li className="flex items-start gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0284C7] shrink-0 mt-0.5" />
                <span>{t.heroSideBullet3}</span>
              </li>
            </ul>
          </div>

          <div className="space-y-2 pt-3 border-t border-[#F0F0F0] mt-3">
            <button
              type="button"
              onClick={onOpenSellerCenter}
              className="w-full py-2 px-3 bg-[#F85606] hover:bg-[#E04A00] text-white text-xs font-semibold rounded transition-colors cursor-pointer"
            >
              {t.heroSideCta}
            </button>
            <button
              type="button"
              onClick={onOpenQuizzes}
              className="w-full py-2 px-3 bg-[#FFF5F0] hover:bg-[#FFE8DC] text-[#F85606] border border-[#F85606]/30 text-xs font-semibold rounded transition-colors cursor-pointer"
            >
              {t.heroSideQuizCta}
            </button>
          </div>
        </aside>
      </div>

      {/* Quick Channels / Service Shortcuts Row right below Hero (Classic Daraz Strip) */}
      <div className="mt-3 grid grid-cols-3 sm:grid-cols-6 gap-2 sm:gap-3">
        {quickChannels.map((ch) => {
          const Icon = ch.icon;
          return (
            <button
              key={ch.label}
              type="button"
              onClick={ch.onClick}
              className="flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1.5 sm:gap-2.5 bg-white hover:shadow-md border border-[#E5E7EB] rounded px-2.5 py-2.5 sm:py-3 transition-shadow cursor-pointer"
            >
              <span
                className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                style={{ backgroundColor: ch.bg, color: ch.color }}
              >
                <Icon className="w-4 h-4" strokeWidth={2} />
              </span>
              <span className="text-[11px] sm:text-xs font-semibold text-[#212121] truncate max-w-full">
                {ch.label}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
