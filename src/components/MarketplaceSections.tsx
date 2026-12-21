import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Baby,
  BadgeCheck,
  BedDouble,
  Check,
  Flame,
  Headphones,
  Home,
  Package,
  Scissors,
  Shirt,
  ShoppingBag,
  Sparkles,
  Store,
  Zap,
} from 'lucide-react';
import {
  KIDS_AGE_GROUPS,
  OFFICIAL_SELLER_ID,
  OFFICIAL_SELLER_NAME,
  formatBDT,
  formatCount,
} from '../data/products';
import { formatCountdownParts, formatScheduleWindow } from '../lib/campaigns';
import type { UITranslationKeys } from '../lib/i18n';
import type {
  CategoryKey,
  DiscountCampaign,
  Product,
  ProductColor,
  SellerProfile,
} from '../types/store';
import { ResilientImage } from './ResilientImage';

interface CategoryDirectoryProps {
  products: Product[];
  selectedCategory: CategoryKey;
  langCode: string;
  t: UITranslationKeys;
  onSelectCategory: (category: CategoryKey) => void;
}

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

function useFlashCountdown(): { hh: string; mm: string; ss: string } {
  const [secsLeft, setSecsLeft] = useState<number>(() => {
    const now = new Date();
    const endOfDay = new Date(now);
    endOfDay.setHours(23, 59, 59, 999);
    return Math.max(0, Math.floor((endOfDay.getTime() - now.getTime()) / 1000));
  });

  useEffect(() => {
    const id = window.setInterval(() => {
      setSecsLeft((prev) => (prev > 0 ? prev - 1 : 86399));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const h = Math.floor(secsLeft / 3600);
  const m = Math.floor((secsLeft % 3600) / 60);
  const s = secsLeft % 60;
  return {
    hh: String(h).padStart(2, '0'),
    mm: String(m).padStart(2, '0'),
    ss: String(s).padStart(2, '0'),
  };
}

export function FlashDealsSection({
  products,
  langCode,
  t,
  onAddToCart,
  onViewDetails,
  onShopAll,
}: {
  products: Product[];
  langCode: string;
  t: UITranslationKeys;
  onAddToCart: (product: Product, size: string, color: ProductColor, qty: number) => void;
  onViewDetails: (product: Product) => void;
  onShopAll?: () => void;
}) {
  const [addedId, setAddedId] = useState<string | null>(null);
  const { hh, mm, ss } = useFlashCountdown();

  const deals = useMemo(() => {
    const prioritized = products.filter(
      (p) =>
        p.isFlashDeal ||
        (typeof p.originalPrice === 'number' && p.originalPrice > p.price),
    );
    const fill =
      prioritized.length >= 6
        ? prioritized
        : [
            ...prioritized,
            ...products.filter((p) => !prioritized.some((d) => d.id === p.id)),
          ];
    return fill.slice(0, 6);
  }, [products]);

  if (deals.length === 0) return null;

  return (
    <section
      id="flash-sale"
      aria-labelledby="flash-sale-heading"
      className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-6 pb-3"
    >
      <div className="flex items-center justify-between mb-2.5">
        <h2
          id="flash-sale-heading"
          className="text-lg sm:text-xl font-semibold text-[#424242] flex items-center gap-1.5"
        >
          <Zap className="w-5 h-5 text-[#F85606] fill-[#F85606]" />
          <span>{t.channelFlash}</span>
        </h2>
      </div>

      {/* Classic Daraz Flash Sale White Card Block */}
      <div className="bg-white rounded border border-[#E5E7EB] overflow-hidden shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-[#EFEFEF]">
          <div className="flex flex-wrap items-center gap-4 sm:gap-8">
            <span className="text-sm font-semibold text-[#F85606]">
              {t.onSaleNow}
            </span>
            <div className="flex items-center gap-2 text-xs text-[#212121]">
              <span className="text-[#666666] font-medium">{t.endingIn}</span>
              <span className="inline-flex items-center gap-1 font-bold tabular-nums">
                <span className="w-8 h-7 rounded bg-[#F85606] text-white flex items-center justify-center text-xs">
                  {hh}
                </span>
                <span className="text-[#F85606]">:</span>
                <span className="w-8 h-7 rounded bg-[#F85606] text-white flex items-center justify-center text-xs">
                  {mm}
                </span>
                <span className="text-[#F85606]">:</span>
                <span className="w-8 h-7 rounded bg-[#F85606] text-white flex items-center justify-center text-xs">
                  {ss}
                </span>
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onShopAll}
            className="px-4 py-1.5 text-xs font-semibold text-[#F85606] border border-[#F85606] hover:bg-[#FFF5F0] rounded transition-colors whitespace-nowrap cursor-pointer"
          >
            {t.shopAllProducts}
          </button>
        </div>

        {/* Dense 6-Column Daraz Flash Deal Row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-x divide-y lg:divide-y-0 divide-[#F3F4F6]">
          {deals.map((product) => {
            const savings =
              product.originalPrice && product.originalPrice > product.price
                ? product.originalPrice - product.price
                : 0;
            const discountPct =
              savings > 0 && product.originalPrice
                ? Math.round((savings / product.originalPrice) * 100)
                : 0;
            const isAdded = addedId === product.id;

            return (
              <div
                key={product.id}
                className="flex flex-col p-2.5 sm:p-3 hover:shadow-md transition-shadow bg-white group"
              >
                <button
                  type="button"
                  onClick={() => onViewDetails(product)}
                  className="relative aspect-square w-full overflow-hidden bg-[#F8F8F8] mb-2 cursor-pointer text-left"
                >
                  <ResilientImage
                    src={product.image}
                    alt={product.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => onViewDetails(product)}
                  className="text-[13px] leading-snug text-[#212121] line-clamp-2 min-h-[2.5em] text-left hover:text-[#F85606] mb-1.5 cursor-pointer"
                >
                  {product.name}
                </button>
                <div className="mt-auto">
                  <p className="text-base font-semibold text-[#F85606] tabular-nums leading-tight">
                    {formatBDT(product.price, langCode)}
                  </p>
                  <div className="flex items-center gap-1.5 text-[11px] mt-0.5 min-h-[16px]">
                    {savings > 0 && product.originalPrice ? (
                      <>
                        <span className="line-through text-[#9E9E9E] tabular-nums">
                          {formatBDT(product.originalPrice, langCode)}
                        </span>
                        <span className="text-[#212121] font-medium tabular-nums">
                          -{formatCount(discountPct, langCode)}%
                        </span>
                      </>
                    ) : (
                      <span className="text-[#888888] truncate">
                        {product.categoryLabel}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onAddToCart(product, product.sizes[0], product.colors[0], 1);
                      setAddedId(product.id);
                      window.setTimeout(
                        () => setAddedId((prev) => (prev === product.id ? null : prev)),
                        1100,
                      );
                    }}
                    className={`mt-2 w-full py-1.5 text-[11px] font-semibold rounded transition-colors flex items-center justify-center gap-1 cursor-pointer ${
                      isAdded
                        ? 'bg-[#166534] text-white'
                        : 'bg-[#FFF5F0] text-[#F85606] hover:bg-[#F85606] hover:text-white'
                    }`}
                  >
                    {isAdded ? (
                      <Check className="w-3 h-3" />
                    ) : (
                      <ShoppingBag className="w-3 h-3" />
                    )}
                    <span>{isAdded ? t.addedToCart : t.addToCart}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function CategoryDirectorySection({
  products,
  selectedCategory,
  langCode,
  t,
  onSelectCategory,
}: CategoryDirectoryProps) {
  const categories = useMemo(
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

  const metaByCategory = useMemo(() => {
    const map = new Map<CategoryKey, { count: number; thumb?: string }>();
    for (const p of products) {
      const prev = map.get(p.category) || { count: 0, thumb: undefined };
      map.set(p.category, {
        count: prev.count + 1,
        thumb: prev.thumb || p.image,
      });
    }
    return map;
  }, [products]);

  return (
    <section
      aria-labelledby="marketplace-categories-heading"
      className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-6 pb-3"
    >
      <div className="flex items-center justify-between mb-2.5">
        <h2
          id="marketplace-categories-heading"
          className="text-lg sm:text-xl font-semibold text-[#424242]"
        >
          {t.allCategoriesLabel}
        </h2>
        <button
          type="button"
          onClick={() => onSelectCategory('all')}
          className="text-xs font-semibold text-[#F85606] hover:underline underline-offset-4 cursor-pointer"
        >
          {t.viewAllProducts}
        </button>
      </div>

      {/* Classic Daraz Flat Square Category Grid */}
      <div className="bg-white rounded border border-[#E5E7EB] overflow-hidden grid grid-cols-2 sm:grid-cols-5 shadow-2xs">
        {categories.map((cat) => {
          const Icon = CATEGORY_ICON_MAP[cat.key];
          const meta = metaByCategory.get(cat.key);
          const count = meta?.count || 0;
          const isActive = selectedCategory === cat.key;
          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => onSelectCategory(cat.key)}
              className={`group flex flex-col items-center justify-center p-4 border-r border-b border-[#EFEFEF] text-center transition-all hover:shadow-md hover:z-10 cursor-pointer ${
                isActive ? 'bg-[#FFF5F0]' : 'bg-white'
              }`}
            >
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-md overflow-hidden bg-[#F5F5F5] flex items-center justify-center mb-2.5 border border-[#F0F0F0]">
                {meta?.thumb ? (
                  <ResilientImage
                    src={meta.thumb}
                    alt={cat.label}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <Icon
                    className="w-7 h-7 text-[#F85606]"
                    strokeWidth={1.6}
                  />
                )}
              </div>
              <p
                className={`text-xs sm:text-[13px] font-medium leading-snug line-clamp-1 ${
                  isActive ? 'text-[#F85606] font-semibold' : 'text-[#212121]'
                }`}
              >
                {cat.label}
              </p>
              <p className="text-[11px] text-[#888888] mt-0.5 tabular-nums">
                {formatCount(count, langCode)} {t.shopItemsSuffix}
              </p>
            </button>
          );
        })}
      </div>
    </section>
  );
}

interface KidsCornerProps {
  products: Product[];
  langCode: string;
  t: UITranslationKeys;
  onAddToCart: (product: Product, size: string, color: ProductColor, qty: number) => void;
  onViewDetails: (product: Product) => void;
  onBrowseAllKids: () => void;
}

export function KidsCornerSection({
  products,
  langCode,
  t,
  onAddToCart,
  onViewDetails,
  onBrowseAllKids,
}: KidsCornerProps) {
  const [selectedAge, setSelectedAge] = useState<string>('all');
  const [addedId, setAddedId] = useState<string | null>(null);

  const kidsProducts = useMemo(
    () => products.filter((p) => p.category === 'kids'),
    [products],
  );

  const filteredKids = useMemo(() => {
    if (selectedAge === 'all') return kidsProducts;
    return kidsProducts.filter((p) => !p.ageGroup || p.ageGroup === selectedAge);
  }, [kidsProducts, selectedAge]);

  if (kidsProducts.length === 0) return null;

  return (
    <section
      id="kids-corner"
      aria-labelledby="kids-corner-heading"
      className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-6 pb-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
        <div className="flex items-center gap-2">
          <Baby className="w-5 h-5 text-[#0284C7]" />
          <h2
            id="kids-corner-heading"
            className="text-lg sm:text-xl font-semibold text-[#424242]"
          >
            {t.kidsSectionTitle}
          </h2>
        </div>

        <button
          type="button"
          onClick={onBrowseAllKids}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:underline underline-offset-4 cursor-pointer"
        >
          <span>{t.viewAllProducts}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Dedicated Kids & Baby Step in Crisp Daraz Marketplace Style */}
      <div className="bg-white rounded border border-[#E5E7EB] overflow-hidden shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 bg-[#F0F9FF] border-b border-[#E0F2FE]">
          <p className="text-xs sm:text-sm text-[#0369A1] font-medium">
            {t.kidsSectionSubtitle}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedAge('all')}
              className={`px-3 py-1 text-xs font-semibold rounded border transition-colors cursor-pointer whitespace-nowrap ${
                selectedAge === 'all'
                  ? 'bg-[#0284C7] text-white border-[#0284C7]'
                  : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#0284C7]'
              }`}
            >
              {t.kidsAgeAll}
            </button>
            {KIDS_AGE_GROUPS.map((age) => {
              const active = selectedAge === age;
              return (
                <button
                  key={age}
                  type="button"
                  onClick={() => setSelectedAge(age)}
                  className={`px-3 py-1 text-xs font-semibold rounded border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#0284C7] text-white border-[#0284C7]'
                      : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#0284C7]'
                  }`}
                >
                  {age}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#F3F4F6]">
          {filteredKids.map((item) => {
            const isAdded = addedId === item.id;
            return (
              <article
                key={item.id}
                className="flex items-center gap-3.5 p-4 hover:bg-[#FAFCFF] transition-colors group"
              >
                <button
                  type="button"
                  onClick={() => onViewDetails(item)}
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded overflow-hidden bg-[#F5F5F5] shrink-0 cursor-pointer"
                >
                  <ResilientImage
                    src={item.image}
                    alt={item.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </button>
                <div className="min-w-0 flex-1 flex flex-col">
                  <p className="text-[11px] text-[#0284C7] font-medium mb-0.5">
                    {item.subCategory}
                    {item.ageGroup ? ` · ${item.ageGroup}` : ''}
                  </p>
                  <button
                    type="button"
                    onClick={() => onViewDetails(item)}
                    className="text-sm font-semibold text-[#212121] line-clamp-2 text-left leading-snug hover:text-[#F85606] cursor-pointer"
                  >
                    {item.name}
                  </button>
                  <div className="flex items-baseline gap-1.5 mt-1.5">
                    <span className="text-base font-semibold text-[#F85606] tabular-nums">
                      {formatBDT(item.price, langCode)}
                    </span>
                    {item.originalPrice && item.originalPrice > item.price && (
                      <span className="text-xs line-through text-[#9E9E9E] tabular-nums">
                        {formatBDT(item.originalPrice, langCode)}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onAddToCart(item, item.sizes[0], item.colors[0], 1);
                      setAddedId(item.id);
                      window.setTimeout(
                        () => setAddedId((prev) => (prev === item.id ? null : prev)),
                        1100,
                      );
                    }}
                    className={`mt-2 self-start inline-flex items-center gap-1 px-3 py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer ${
                      isAdded
                        ? 'bg-[#166534] text-white'
                        : 'bg-[#F85606] hover:bg-[#E04A00] text-white'
                    }`}
                  >
                    {isAdded ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <ShoppingBag className="w-3.5 h-3.5" />
                    )}
                    <span>{isAdded ? t.addedToCart : t.addToCart}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

interface SellerShopsDirectoryProps {
  storeName: string;
  products: Product[];
  approvedSellers: SellerProfile[];
  selectedSellerId: string;
  langCode: string;
  t: UITranslationKeys;
  onSelectSeller: (sellerId: string) => void;
  onOpenSellerCenter: () => void;
}

export function SellerShopsDirectory({
  storeName,
  products,
  approvedSellers,
  selectedSellerId,
  langCode,
  t,
  onSelectSeller,
  onOpenSellerCenter,
}: SellerShopsDirectoryProps) {
  const officialProducts = useMemo(
    () =>
      products.filter(
        (p) => !p.sellerId || p.sellerId === OFFICIAL_SELLER_ID,
      ),
    [products],
  );

  const sellerList = useMemo<SellerProfile[]>(() => {
    const official: SellerProfile = {
      id: OFFICIAL_SELLER_ID,
      ownerUid: OFFICIAL_SELLER_ID,
      ownerEmail: '',
      shopName: `${storeName} · ${OFFICIAL_SELLER_NAME}`,
      shopSlug: OFFICIAL_SELLER_ID,
      tagline: t.shopOfficialTag,
      categoryFocus: 'all',
      phone: '',
      address: 'Dhaka, Bangladesh',
      status: 'approved',
      verified: true,
      isOfficial: true,
    };
    return [official, ...approvedSellers];
  }, [storeName, approvedSellers, t.shopOfficialTag]);

  return (
    <section
      id="marketplace-shops"
      aria-labelledby="marketplace-shops-heading"
      className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-6 pb-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
        <div className="flex items-baseline gap-2.5">
          <h2
            id="marketplace-shops-heading"
            className="text-lg sm:text-xl font-semibold text-[#424242]"
          >
            {t.mallTitle}
          </h2>
          <span className="text-xs text-[#757575]">{t.mallSubtitle}</span>
        </div>

        <button
          type="button"
          onClick={onOpenSellerCenter}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#F85606] border border-[#F85606] hover:bg-[#FFF5F0] rounded transition-colors cursor-pointer whitespace-nowrap"
        >
          <Store className="w-3.5 h-3.5" />
          <span>{t.openSellerCenterCta}</span>
        </button>
      </div>

      {/* DarazMall Style Verified Shops Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {sellerList.map((shop) => {
          const shopItems = shop.isOfficial
            ? officialProducts
            : products.filter((p) => p.sellerId === shop.id);
          const previewImage = shop.logoUrl || shopItems[0]?.image;
          const isSelected = selectedSellerId === shop.id;

          return (
            <button
              key={shop.id}
              type="button"
              onClick={() => onSelectSeller(isSelected ? '' : shop.id)}
              className={`bg-white rounded border text-left overflow-hidden hover:shadow-md transition-all cursor-pointer group ${
                isSelected ? 'border-[#F85606] ring-1 ring-[#F85606]' : 'border-[#E5E7EB]'
              }`}
            >
              <div className="h-28 w-full bg-[#F5F5F5] overflow-hidden">
                {previewImage ? (
                  <ResilientImage
                    src={previewImage}
                    alt={shop.shopName}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[#F85606]">
                    <Store className="w-8 h-8 opacity-60" />
                  </div>
                )}
              </div>
              <div className="p-3.5">
                <div className="flex items-center gap-1">
                  <p className="text-sm font-bold text-[#212121] truncate">
                    {shop.shopName}
                  </p>
                  {shop.verified && (
                    <BadgeCheck className="w-4 h-4 text-[#F85606] shrink-0" />
                  )}
                </div>
                <p className="text-xs text-[#757575] truncate mt-0.5">
                  {shop.tagline || shop.address}
                </p>
                <div className="flex items-center justify-between gap-2 text-xs mt-2 pt-2 border-t border-[#F3F4F6]">
                  <span className="text-[#666666] tabular-nums">
                    {formatCount(shopItems.length, langCode)} {t.shopItemsSuffix}
                  </span>
                  <span className="font-semibold text-[#F85606]">
                    {isSelected ? t.clearShopFilter : t.visitShopLabel}
                  </span>
                </div>
              </div>
            </button>
          );
        })}

        {/* Seller Invitation Card */}
        <button
          type="button"
          onClick={onOpenSellerCenter}
          className="bg-white rounded border border-dashed border-[#F85606]/60 hover:bg-[#FFF8F5] p-5 flex flex-col items-center justify-center text-center transition-colors cursor-pointer min-h-[188px]"
        >
          <span className="w-11 h-11 rounded-full bg-[#FFF2EB] text-[#F85606] flex items-center justify-center mb-2.5">
            <Store className="w-5 h-5" />
          </span>
          <p className="text-sm font-bold text-[#212121]">
            {t.openSellerCenterCta}
          </p>
          <p className="text-xs text-[#666666] mt-1 max-w-[220px]">
            {t.sellerCenterDesc}
          </p>
        </button>
      </div>
    </section>
  );
}

export function CampaignOfferBanner({
  campaigns,
  sellers,
  langCode,
  onShopCampaign,
}: {
  campaigns: DiscountCampaign[];
  sellers: SellerProfile[];
  langCode: string;
  onShopCampaign?: () => void;
}) {
  const [tickMs, setTickMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (campaigns.length === 0) return;
    const id = window.setInterval(() => setTickMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [campaigns.length]);

  if (campaigns.length === 0) return null;

  const primary = campaigns[0];
  const secondary = campaigns.slice(1, 4);
  const countdown = formatCountdownParts(primary.endAtMs, tickMs);
  const optedSellerCount = sellers.filter(
    (s) =>
      s.status === 'approved' &&
      Array.isArray(s.optedInCampaignIds) &&
      s.optedInCampaignIds.includes(primary.id),
  ).length;
  const totalParticipating =
    optedSellerCount + (primary.includeOfficialStore ? 1 : 0);

  return (
    <section
      aria-label={primary.title}
      className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-5 pb-1"
    >
      <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-[#7A1C32] via-[#C2301C] to-[#F85606] text-white shadow-md">
        <div className="relative z-10 px-4 sm:px-6 py-4 sm:py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-xs text-[11px] font-bold uppercase tracking-wide">
                <Flame className="w-3.5 h-3.5 fill-amber-300 text-amber-200" />
                {primary.badgeText || (langCode === 'bn' ? 'বিশেষ অফার' : 'Special Offer')}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-300 text-[#450A0A] text-xs font-extrabold tabular-nums">
                -{primary.discountPercent}% {langCode === 'bn' ? 'ছাড়' : 'OFF'}
              </span>
              {totalParticipating > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-white/90">
                  <Store className="w-3 h-3" />
                  {formatCount(totalParticipating, langCode)}{' '}
                  {langCode === 'bn' ? 'টি শপে চলছে' : 'stores participating'}
                </span>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-bold leading-snug tracking-tight">
              {primary.title}
            </h2>
            <p className="text-xs sm:text-sm text-white/90 max-w-2xl">
              {primary.description ||
                formatScheduleWindow(primary.startAtMs, primary.endAtMs, langCode)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4 shrink-0">
            {!countdown.isEnded && (
              <div className="flex items-center gap-1.5 text-xs font-bold tabular-nums">
                <span className="text-[11px] font-medium text-white/85 mr-1">
                  {langCode === 'bn' ? 'শেষ হতে বাকি' : 'Ends in'}
                </span>
                {countdown.days > 0 && (
                  <>
                    <span className="min-w-[34px] h-8 px-1.5 rounded bg-black/35 border border-white/20 flex items-center justify-center text-xs">
                      {countdown.dd}d
                    </span>
                    <span className="text-white/80">:</span>
                  </>
                )}
                <span className="w-8 h-8 rounded bg-black/35 border border-white/20 flex items-center justify-center text-xs">
                  {countdown.hh}
                </span>
                <span className="text-white/80">:</span>
                <span className="w-8 h-8 rounded bg-black/35 border border-white/20 flex items-center justify-center text-xs">
                  {countdown.mm}
                </span>
                <span className="text-white/80">:</span>
                <span className="w-8 h-8 rounded bg-black/35 border border-white/20 flex items-center justify-center text-xs">
                  {countdown.ss}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={onShopCampaign}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white text-[#C2301C] hover:bg-amber-50 text-xs sm:text-sm font-bold shadow-xs transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>{langCode === 'bn' ? 'অফারের পণ্য দেখুন' : 'Shop Offers'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {secondary.length > 0 && (
          <div className="px-4 sm:px-6 pb-3 flex flex-wrap items-center gap-2 border-t border-white/15 pt-2.5">
            <span className="text-[11px] font-medium text-white/80">
              {langCode === 'bn' ? 'আরও চলমান অফার:' : 'More live offers:'}
            </span>
            {secondary.map((camp) => (
              <span
                key={camp.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-white/15 text-[11px] font-semibold"
              >
                <span>{camp.title}</span>
                <span className="text-amber-300 font-bold tabular-nums">
                  -{camp.discountPercent}%
                </span>
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
