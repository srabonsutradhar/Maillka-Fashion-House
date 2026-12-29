import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Check, ShoppingBag } from 'lucide-react';
import { formatBDT, formatCount } from '../data/products';
import { triggerFlyToCart } from '../lib/flyToCart';
import type { UITranslationKeys } from '../lib/i18n';
import type {
  CardImageRatioOption,
  CardRadiusOption,
  Product,
  ProductColor,
} from '../types/store';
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
  onSelectSeller?: (sellerId: string) => void;
}

export function ProductCard({
  product,
  langCode,
  t,
  onAddToCart,
  onViewDetails,
  onSelectSeller,
}: ProductCardProps) {
  const [justAdded, setJustAdded] = useState(false);
  const [secondaryError, setSecondaryError] = useState(false);
  const imageBtnRef = useRef<HTMLButtonElement | null>(null);
  const secondaryImage = product.galleryImages?.[0];

  useEffect(() => {
    setSecondaryError(false);
  }, [secondaryImage]);

  const savings =
    product.originalPrice && product.originalPrice > product.price
      ? product.originalPrice - product.price
      : 0;
  const discountPct =
    savings > 0 && product.originalPrice
      ? Math.round((savings / product.originalPrice) * 100)
      : 0;

  const handleQuickAdd = () => {
    triggerFlyToCart(imageBtnRef.current, product.image);
    onAddToCart(product, product.sizes[0], product.colors[0], 1);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1100);
  };

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      viewport={{ once: true, amount: 0.05 }}
      transition={{ duration: 0.25 }}
      className="group flex flex-col bg-white rounded border border-[#EFEFEF] hover:border-[#E0E0E0] hover:shadow-lg overflow-hidden transition-all duration-200"
    >
      {/* Square Product Image (Classic Daraz Ratio) */}
      <button
        ref={imageBtnRef}
        type="button"
        onClick={() => onViewDetails(product)}
        className="relative w-full aspect-square overflow-hidden bg-[#F7F7F7] cursor-pointer text-left"
        aria-label={`${product.name} — ${t.viewDetails}`}
      >
        <ResilientImage
          src={product.image}
          alt={product.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />

        {secondaryImage && !secondaryError && (
          <img
            src={secondaryImage}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setSecondaryError(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          />
        )}

        {discountPct > 0 && (
          <span className="absolute top-2 left-2 px-1.5 py-0.5 bg-[#F85606] text-white text-[10px] font-bold tabular-nums rounded-xs leading-none">
            -{formatCount(discountPct, langCode)}%
          </span>
        )}
      </button>

      {/* Compact High-Density Daraz Card Body */}
      <div className="flex flex-col flex-1 p-2.5 sm:p-3">
        <h3 className="text-[13px] sm:text-sm font-medium leading-snug text-[#212121] line-clamp-2 min-h-[2.5em] mb-1.5">
          <button
            type="button"
            onClick={() => onViewDetails(product)}
            className="text-left hover:text-[#F85606] transition-colors cursor-pointer"
          >
            {product.name}
          </button>
        </h3>

        {/* Bold Orange Price Row */}
        <div className="flex items-baseline flex-wrap gap-1.5">
          <span className="text-base sm:text-lg font-semibold text-[#F85606] tabular-nums leading-tight">
            {formatBDT(product.price, langCode)}
          </span>
          {savings > 0 && product.originalPrice && (
            <span className="text-[11px] line-through text-[#9E9E9E] tabular-nums">
              {formatBDT(product.originalPrice, langCode)}
            </span>
          )}
        </div>

        {/* Quiet Inline Metadata: Seller / Category / Age */}
        <div className="flex items-center flex-wrap gap-1 text-[11px] text-[#757575] mt-1 mb-2">
          {product.sellerName ? (
            <button
              type="button"
              onClick={() =>
                onSelectSeller && product.sellerId
                  ? onSelectSeller(product.sellerId)
                  : undefined
              }
              className={
                onSelectSeller && product.sellerId
                  ? 'truncate hover:text-[#F85606] hover:underline cursor-pointer'
                  : 'truncate'
              }
            >
              {product.sellerName}
            </button>
          ) : (
            <span className="truncate">{product.categoryLabel}</span>
          )}
          {product.ageGroup && (
            <>
              <span aria-hidden="true">·</span>
              <span className="shrink-0">{product.ageGroup}</span>
            </>
          )}
        </div>

        {/* Color Swatches + Compact Add to Cart Footer */}
        <div className="mt-auto pt-2 border-t border-[#F5F5F5] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 min-w-0">
            {product.colors.slice(0, 3).map((color) => (
              <span
                key={color.name}
                title={color.name}
                className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                style={{ backgroundColor: color.hex }}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={handleQuickAdd}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[30px] text-[11px] font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              justAdded
                ? 'bg-[#166534] text-white'
                : 'bg-[#FFF5F0] text-[#F85606] hover:bg-[#F85606] hover:text-white'
            }`}
          >
            {justAdded ? (
              <>
                <Check className="w-3 h-3 shrink-0" strokeWidth={2.2} />
                <span>{t.addedToCart}</span>
              </>
            ) : (
              <>
                <ShoppingBag className="w-3 h-3 shrink-0" strokeWidth={2} />
                <span>{t.addToCart}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </motion.article>
  );
}
