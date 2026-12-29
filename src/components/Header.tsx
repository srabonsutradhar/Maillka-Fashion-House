import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import { Search, ShoppingCart, User, X } from 'lucide-react';
import { formatBDT, formatCount } from '../data/products';
import type { UITranslationKeys } from '../lib/i18n';
import { smartFilterProducts } from '../lib/smartSearch';
import type { CategoryKey, Product, SearchSynonymEntry } from '../types/store';
import { BrandLogo } from './BrandLogo';
import { ResilientImage } from './ResilientImage';

interface HeaderProps {
  storeName: string;
  cartCount: number;
  unusedCouponCount: number;
  isLoggedIn: boolean;
  langCode: string;
  t: UITranslationKeys;
  searchQuery: string;
  products: Product[];
  customSynonyms?: SearchSynonymEntry[];
  onSearchChange: (q: string) => void;
  onSearchSubmit: (q: string) => void;
  onViewProduct: (product: Product) => void;
  onOpenCart: () => void;
  onOpenProfile: () => void;
  onOpenSellerCenter: () => void;
  onSelectCategoryJump: (category: CategoryKey) => void;
}

export function Header({
  storeName,
  cartCount,
  unusedCouponCount,
  isLoggedIn,
  langCode,
  t,
  searchQuery,
  products,
  customSynonyms = [],
  onSearchChange,
  onSearchSubmit,
  onViewProduct,
  onOpenCart,
  onOpenProfile,
  onSelectCategoryJump,
}: HeaderProps) {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showSuggestions) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        searchWrapRef.current &&
        !searchWrapRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showSuggestions]);

  const suggestions = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return [];
    return smartFilterProducts(products, q, customSynonyms).slice(0, 6);
  }, [searchQuery, products, customSynonyms]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setShowSuggestions(false);
    onSearchSubmit(searchQuery);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#F85606] shadow-sm">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-[70px] flex items-center justify-between gap-3 sm:gap-6">
        {/* Zone 1: Brand Wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectCategoryJump('all');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="inline-flex items-center gap-2 text-sm sm:text-base lg:text-lg font-bold text-white whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
        >
          <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-white flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
            <BrandLogo size="xs" alt={storeName} />
          </span>
          <span className="hidden sm:inline tracking-tight leading-none">{storeName}</span>
        </a>

        {/* Zone 2: Daraz-style prominent central Search Bar with live autocomplete */}
        <div ref={searchWrapRef} className="relative flex-1 max-w-2xl">
          <form
            onSubmit={handleSubmit}
            className="flex items-stretch bg-white rounded overflow-hidden shadow-xs h-10 sm:h-11"
          >
            <input
              type="search"
              value={searchQuery}
              onFocus={() => setShowSuggestions(true)}
              onChange={(e) => {
                onSearchChange(e.target.value);
                setShowSuggestions(true);
              }}
              placeholder={t.searchInStore}
              aria-label={t.searchInStore}
              className="flex-1 min-w-0 px-3.5 sm:px-4 text-sm text-[#212121] placeholder:text-[#888888] bg-white focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="px-2 text-[#888888] hover:text-[#212121] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              aria-label={t.searchBtn}
              className="px-4 sm:px-5 bg-[#FFE1D2] hover:bg-[#FFD0B8] text-[#F85606] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.2} />
            </button>
          </form>

          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-[#E5E7EB] rounded shadow-xl overflow-hidden z-50">
              {suggestions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setShowSuggestions(false);
                    onViewProduct(item);
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-[#FFF6F2] transition-colors border-b last:border-b-0 border-[#F3F4F6] cursor-pointer"
                >
                  <div className="w-10 h-10 rounded overflow-hidden bg-[#F5F5F5] shrink-0">
                    <ResilientImage
                      src={item.image}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#212121] truncate">
                      {item.name}
                    </p>
                    <p className="text-xs text-[#757575] truncate">
                      {item.categoryLabel}
                      {item.sellerName ? ` · ${item.sellerName}` : ''}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-[#F85606] tabular-nums shrink-0">
                    {formatBDT(item.price, langCode)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Zone 3: Cart & Account Actions */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={onOpenProfile}
            aria-label={t.profileBtn}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 min-h-[40px] rounded text-white hover:bg-white/15 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <User className="w-5 h-5 shrink-0" strokeWidth={2} />
            <span className="hidden lg:inline">
              {isLoggedIn ? t.profileShort : t.accountLoginLabel}
            </span>
            {unusedCouponCount > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#FACA51] text-[#212121] rounded-full tabular-nums leading-none">
                {formatCount(unusedCouponCount, langCode)}
              </span>
            )}
          </motion.button>

          <motion.button
            id="header-cart-btn"
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={onOpenCart}
            aria-label={`${t.cart} (${cartCount})`}
            className="relative inline-flex items-center justify-center p-2 sm:px-3 sm:py-2 min-h-[40px] min-w-[40px] rounded text-white hover:bg-white/15 transition-colors cursor-pointer"
          >
            <ShoppingCart className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" strokeWidth={2} />
            <motion.span
              key={cartCount}
              initial={{ scale: 1.25 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 18 }}
              className="absolute -top-0.5 -right-0.5 sm:static sm:ml-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-white text-[#F85606] text-[11px] font-bold flex items-center justify-center tabular-nums leading-none"
            >
              {formatCount(cartCount, langCode)}
            </motion.span>
          </motion.button>
        </div>
      </div>
    </header>
  );
}
