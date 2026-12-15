import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Eye, ShoppingBag } from 'lucide-react';
import { formatBDT, formatCount } from '../data/products';
import type { UITranslationKeys } from '../lib/i18n';
import type {
  CardImageRatioOption,
  CardRadiusOption,
  Product,
  ProductColor,
} from '../types/store';
import { BrandLogo } from './BrandLogo';
import { LUXURY_EASE } from './MotionPrimitives';
import { ResilientImage } from './ResilientImage';

interface ProductCardProps {
  product: Product;
  index?: number;
  cardRadius: CardRadiusOption;
  imageRatio: CardImageRatioOption;
  langCode: string;
  t: UITranslationKeys;
  onAddToCart: (product: Product, size: string, color: ProductColor, quantity: number) => void;
  onViewDetails: (product: Product) => void;
}

const RADIUS_CLASS: Record<CardRadiusOption, string> = {
  sharp: 'rounded-sm',
  balanced: 'rounded-xl',
  soft: 'rounded-2xl',
};

const RATIO_CLASS: Record<CardImageRatioOption, string> = {
  '4:3': 'aspect-[4/3]',
  '1:1': 'aspect-square',
  '3:4': 'aspect-[3/4]',
};

export function ProductCard({
  product,
  index = 0,
  cardRadius,
  imageRatio,
  langCode,
  t,
  onAddToCart,
  onViewDetails,
}: ProductCardProps) {
  const [justAdded, setJustAdded] = useState(false);
  const [secondaryError, setSecondaryError] = useState(false);
  const secondaryImage = product.galleryImages?.[0];

  useEffect(() => {
    setSecondaryError(false);
  }, [secondaryImage]);

  const handleQuickAdd = () => {
    onAddToCart(product, product.sizes[0], product.colors[0], 1);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      viewport={{ once: true, amount: 0.1, margin: '0px 0px -32px 0px' }}
      transition={{
        duration: 0.62,
        delay: Math.min((index % 3) * 0.075, 0.25),
        ease: LUXURY_EASE,
      }}
      style={{
        backgroundColor: 'var(--brand-card, #FAF6EE)',
        borderColor: 'var(--brand-border, #D9CDB8)',
      }}
      className={`group flex flex-col border overflow-hidden transition-shadow duration-300 hover:-translate-y-1 hover:shadow-xl ${RADIUS_CLASS[cardRadius]}`}
    >
      {/* Product Media with Editorial Zoom + Scrim Quick-View Reveal */}
      <button
        type="button"
        onClick={() => onViewDetails(product)}
        style={{ backgroundColor: 'var(--brand-card-alt, #EFE6D8)' }}
        className={`relative w-full overflow-hidden cursor-pointer text-left ${RATIO_CLASS[imageRatio]}`}
        aria-label={`${product.name} — ${t.viewDetails}`}
      >
        <ResilientImage
          src={product.image}
          alt={product.name}
          className="w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.07]"
        />

        {secondaryImage && !secondaryError && (
          <img
            src={secondaryImage}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setSecondaryError(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-0 group-hover:opacity-100 transition-opacity duration-500 ease-out"
          />
        )}

        {/* Subtle Brand Watermark Crest */}
        <span
          aria-hidden="true"
          className="absolute top-2.5 right-2.5 pointer-events-none opacity-80 transition-opacity duration-300 group-hover:opacity-95"
        >
          <BrandLogo size="xs" alt="" />
        </span>

        {/* Couture Hover Scrim Overlay */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-4 bottom-3 flex items-center justify-between text-white text-xs font-medium opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 ease-out pointer-events-none"
        >
          <span className="tracking-wide">{t.viewDetails}</span>
          <Eye className="w-4 h-4" strokeWidth={1.75} />
        </div>
      </button>

      {/* Card Body */}
      <div className="flex flex-col flex-1 p-5">
        {/* Clear metadata line */}
        <div
          className="flex items-center gap-2 text-sm mb-1.5"
          style={{ color: 'var(--brand-muted, #57534E)' }}
        >
          <span>{product.categoryLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{product.featuredTag || product.subCategory}</span>
        </div>

        {/* Title */}
        <h3
          className="text-xl font-bold leading-snug mb-1.5"
          style={{ color: 'var(--brand-ink, #1C1917)' }}
        >
          <button
            type="button"
            onClick={() => onViewDetails(product)}
            className="text-left group-hover:opacity-80 transition-opacity cursor-pointer"
          >
            {product.name}
          </button>
        </h3>

        {/* Short description */}
        <p
          className="text-[15px] leading-relaxed line-clamp-2 mb-4"
          style={{ color: 'var(--brand-muted, #57534E)' }}
        >
          {product.shortDescription}
        </p>

        {/* Price & Color/Size preview */}
        <div
          className="mt-auto pt-3 border-t"
          style={{ borderColor: 'var(--brand-border, #D9CDB8)' }}
        >
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-baseline gap-2">
              <span
                className="text-xl font-bold tabular-nums"
                style={{ color: 'var(--brand-ink, #1C1917)' }}
              >
                {formatBDT(product.price, langCode)}
              </span>
              {product.originalPrice && product.originalPrice > product.price && (
                <span
                  className="text-xs line-through tabular-nums"
                  style={{ color: 'var(--brand-muted, #57534E)' }}
                >
                  {formatBDT(product.originalPrice, langCode)}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1">
                {product.colors.map((color) => (
                  <span
                    key={color.name}
                    className="w-3.5 h-3.5 rounded-full border border-black/20 transition-transform duration-150 group-hover:scale-110"
                    style={{ backgroundColor: color.hex }}
                    aria-label={color.name}
                  />
                ))}
              </div>
              <span
                className="text-xs tabular-nums"
                style={{ color: 'var(--brand-muted, #57534E)' }}
              >
                {product.sizes.length > 1
                  ? `${formatCount(product.sizes.length, langCode)} ${t.sizesWord}`
                  : t.standardSize}
              </span>
            </div>
          </div>

          {/* Actions */}
          <div className="grid grid-cols-2 gap-2.5">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={handleQuickAdd}
              style={
                justAdded
                  ? undefined
                  : {
                      backgroundColor: 'var(--brand-accent, #7A1C32)',
                      color: 'var(--brand-accent-ink, #FFFFFF)',
                    }
              }
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[42px] text-sm font-medium rounded-lg transition-opacity duration-150 whitespace-nowrap cursor-pointer ${
                justAdded ? 'bg-[#166534] text-white' : 'hover:opacity-90'
              }`}
            >
              {justAdded ? (
                <>
                  <Check className="w-4 h-4 shrink-0" strokeWidth={2} />
                  <span>{t.addedToCart}</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span>{t.addToCart}</span>
                </>
              )}
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onViewDetails(product)}
              style={{
                backgroundColor: 'var(--brand-card-alt, #EFE6D8)',
                color: 'var(--brand-ink, #1C1917)',
                borderColor: 'var(--brand-border, #D9CDB8)',
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[42px] text-sm font-medium border hover:opacity-85 rounded-lg transition-opacity duration-150 whitespace-nowrap cursor-pointer"
            >
              <Eye className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>{t.viewDetails}</span>
            </motion.button>
          </div>
        </div>
      </div>
    </motion.article>
  );
}
