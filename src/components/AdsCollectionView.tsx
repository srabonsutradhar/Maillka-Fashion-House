import { ArrowLeft, ShoppingCart } from 'lucide-react';
import type { UITranslationKeys } from '../lib/i18n';
import type {
  AdsCollectionConfig,
  CardImageRatioOption,
  CardRadiusOption,
  Product,
  ProductColor,
} from '../types/store';
import { BrandLogo } from './BrandLogo';
import { ProductCard } from './ProductCard';
import { ResilientImage } from './ResilientImage';

interface AdsCollectionViewProps {
  collection: AdsCollectionConfig;
  products: Product[];
  storeName: string;
  cartCount: number;
  langCode: string;
  t: UITranslationKeys;
  cardRadius?: CardRadiusOption;
  imageRatio?: CardImageRatioOption;
  onBackToStore: () => void;
  onOpenCart: () => void;
  onAddToCart: (
    product: Product,
    size: string,
    color: ProductColor,
    quantity: number,
  ) => void;
  onViewDetails: (product: Product) => void;
}

export function AdsCollectionView({
  collection,
  products,
  storeName,
  cartCount,
  langCode,
  t,
  cardRadius = 'balanced',
  imageRatio = '1:1',
  onBackToStore,
  onOpenCart,
  onAddToCart,
  onViewDetails,
}: AdsCollectionViewProps) {
  const isBn = langCode === 'bn';

  return (
    <div className="min-h-screen bg-[#F5F5F5] text-[#212121] font-sans">
      <header className="sticky top-0 z-40 bg-[#F85606] text-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToStore}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold hover:opacity-90 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isBn ? 'মূল দোকানে ফিরুন' : 'Back to Store'}</span>
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded bg-white flex items-center justify-center overflow-hidden shrink-0">
              <BrandLogo size="xs" alt={storeName} />
            </span>
            <span className="text-sm font-bold truncate hidden sm:inline">
              {storeName}
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-white/15 hover:bg-white/25 text-xs font-semibold cursor-pointer"
          >
            <ShoppingCart className="w-4 h-4" />
            <span className="tabular-nums">{cartCount}</span>
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 space-y-6">
        <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
          {collection.bannerImage && (
            <div className="h-40 sm:h-60 w-full overflow-hidden">
              <ResilientImage
                src={collection.bannerImage}
                alt={collection.title}
                className="w-full h-full object-cover"
              />
            </div>
          )}
          <div className="p-5 sm:p-6">
            <h1 className="text-xl sm:text-2xl font-bold text-[#1C1917]">
              {collection.title}
            </h1>
            {collection.subtitle && (
              <p className="text-sm text-[#57534E] mt-1">{collection.subtitle}</p>
            )}
            <p className="text-xs text-[#757575] mt-2 tabular-nums">
              {isBn
                ? `${products.length.toLocaleString('bn-BD')}টি নির্বাচিত পণ্য`
                : `${products.length} curated items`}
            </p>
          </div>
        </div>

        {products.length === 0 ? (
          <div className="bg-white border border-[#E5E7EB] rounded-xl p-12 text-center space-y-3">
            <p className="text-sm text-[#57534E]">
              {isBn
                ? 'এই কালেকশনে বর্তমানে কোনো পণ্য নেই।'
                : 'No products are currently available in this collection.'}
            </p>
            <button
              type="button"
              onClick={onBackToStore}
              className="px-5 py-2 rounded-lg bg-[#F85606] text-white text-sm font-semibold cursor-pointer"
            >
              {isBn ? 'সব পণ্য দেখুন' : 'Browse All Products'}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5 sm:gap-3">
            {products.map((product, idx) => (
              <ProductCard
                key={product.id}
                product={product}
                index={idx}
                cardRadius={cardRadius}
                imageRatio={imageRatio}
                langCode={langCode}
                t={t}
                onAddToCart={onAddToCart}
                onViewDetails={onViewDetails}
                onSelectSeller={() => onBackToStore()}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
