import { motion } from 'motion/react';
import { ShoppingBag, User } from 'lucide-react';
import { formatCount } from '../data/products';
import type { UITranslationKeys } from '../lib/i18n';
import type { CategoryKey } from '../types/store';
import { BrandLogo } from './BrandLogo';
import { LUXURY_EASE } from './MotionPrimitives';

interface HeaderProps {
  storeName: string;
  cartCount: number;
  unusedCouponCount: number;
  isLoggedIn: boolean;
  langCode: string;
  t: UITranslationKeys;
  onOpenCart: () => void;
  onOpenProfile: () => void;
  onSelectCategoryJump: (category: CategoryKey) => void;
  onJumpToAdvisor: () => void;
}

export function Header({
  storeName,
  cartCount,
  unusedCouponCount,
  isLoggedIn,
  langCode,
  t,
  onOpenCart,
  onOpenProfile,
  onSelectCategoryJump,
  onJumpToAdvisor,
}: HeaderProps) {
  return (
    <header
      className="sticky top-0 z-40 backdrop-blur-md border-b transition-colors duration-200"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--brand-canvas, #F3ECE1) 92%, transparent)',
        borderColor: 'var(--brand-border, #D9CDB8)',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <motion.a
          href="#top"
          initial={{ opacity: 0, x: -12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, ease: LUXURY_EASE }}
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="inline-flex items-center gap-2.5 text-xl sm:text-2xl font-bold whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 hover:opacity-85 transition-opacity"
          style={{ color: 'var(--brand-ink, #1C1917)' }}
        >
          <BrandLogo size="sm" alt={storeName} />
          <span>{storeName}</span>
        </motion.a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-base font-medium"
          style={{ color: 'var(--brand-muted, #57534E)' }}
        >
          <button
            type="button"
            onClick={() => onSelectCategoryJump('all')}
            className="relative py-1 hover:text-[var(--brand-ink,#1C1917)] transition-colors whitespace-nowrap shrink-0 cursor-pointer after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[1.5px] after:w-full after:bg-[var(--brand-accent,#7A1C32)] after:scale-x-0 hover:after:scale-x-100 after:origin-left after:transition-transform after:duration-200"
          >
            {t.navAll}
          </button>
          <button
            type="button"
            onClick={() => onSelectCategoryJump('saree-threepiece')}
            className="relative py-1 hover:text-[var(--brand-ink,#1C1917)] transition-colors whitespace-nowrap shrink-0 cursor-pointer after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[1.5px] after:w-full after:bg-[var(--brand-accent,#7A1C32)] after:scale-x-0 hover:after:scale-x-100 after:origin-left after:transition-transform after:duration-200"
          >
            {t.navSaree}
          </button>
          <button
            type="button"
            onClick={() => onSelectCategoryJump('tshirt-pant')}
            className="relative py-1 hover:text-[var(--brand-ink,#1C1917)] transition-colors whitespace-nowrap shrink-0 cursor-pointer after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[1.5px] after:w-full after:bg-[var(--brand-accent,#7A1C32)] after:scale-x-0 hover:after:scale-x-100 after:origin-left after:transition-transform after:duration-200"
          >
            {t.navTshirt}
          </button>
          <button
            type="button"
            onClick={onJumpToAdvisor}
            className="relative py-1 hover:text-[var(--brand-ink,#1C1917)] transition-colors whitespace-nowrap shrink-0 cursor-pointer after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[1.5px] after:w-full after:bg-[var(--brand-accent,#7A1C32)] after:scale-x-0 hover:after:scale-x-100 after:origin-left after:transition-transform after:duration-200"
          >
            {t.navAdvisor}
          </button>
        </nav>

        {/* Zone 3: Member Profile & Bag Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            onClick={onOpenProfile}
            aria-label={t.profileBtn}
            style={{
              backgroundColor: 'var(--brand-card, #FAF6EE)',
              color: 'var(--brand-ink, #1C1917)',
              borderColor: isLoggedIn
                ? 'var(--brand-gold, #A67C33)'
                : 'var(--brand-border, #D9CDB8)',
            }}
            className="inline-flex items-center gap-2 px-3 py-2 min-h-[42px] border hover:opacity-90 text-sm font-medium rounded-lg transition-opacity duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <User className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span className="hidden sm:inline">{t.profileShort}</span>
            {unusedCouponCount > 0 && (
              <span
                className="px-1.5 py-0.5 text-[11px] font-bold rounded tabular-nums leading-none"
                style={{
                  backgroundColor: 'var(--brand-gold, #A67C33)',
                  color: '#FFFFFF',
                }}
              >
                {formatCount(unusedCouponCount, langCode)}
              </span>
            )}
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            onClick={onOpenCart}
            aria-label={`${t.cart} (${cartCount})`}
            style={{
              backgroundColor: 'var(--brand-accent, #7A1C32)',
              color: 'var(--brand-accent-ink, #FFFFFF)',
            }}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 min-h-[42px] hover:opacity-90 text-sm font-medium rounded-lg transition-opacity duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>{t.cart}</span>
            <motion.span
              key={cartCount}
              initial={{ scale: 1.25 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 18 }}
              className="tabular-nums font-semibold"
            >
              ({formatCount(cartCount, langCode)})
            </motion.span>
          </motion.button>
        </div>
      </div>
    </header>
  );
}
