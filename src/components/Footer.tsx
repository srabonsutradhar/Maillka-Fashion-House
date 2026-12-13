import { Mail, MapPin, MessageCircle, Phone, RotateCcw, Truck } from 'lucide-react';
import type { UITranslationKeys } from '../lib/i18n';
import type { CategoryKey } from '../types/store';
import { BrandLogo } from './BrandLogo';
import { EditorialReveal } from './MotionPrimitives';

interface FooterProps {
  storeName: string;
  storeAddress: string;
  storePhone: string;
  storeEmail: string;
  whatsappNumber?: string;
  t: UITranslationKeys;
  onSelectCategoryJump: (category: CategoryKey) => void;
}

export function Footer({
  storeName,
  storeAddress,
  storePhone,
  storeEmail,
  whatsappNumber,
  t,
  onSelectCategoryJump,
}: FooterProps) {
  const cleanWhatsappDigits = (whatsappNumber || '').replace(/[^0-9]/g, '');
  const whatsappHref =
    cleanWhatsappDigits.length >= 6
      ? `https://wa.me/${cleanWhatsappDigits}?text=${encodeURIComponent(
          t.whatsappPrefillMsg,
        )}`
      : '';

  return (
    <footer
      className="border-t"
      style={{
        backgroundColor: 'var(--brand-surface, #E7DCC8)',
        borderColor: 'var(--brand-border, #D9CDB8)',
        color: 'var(--brand-ink, #1C1917)',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          {/* Column 1: Store Info */}
          <EditorialReveal delay={0}>
            <div className="flex items-center gap-3.5 mb-4">
              <BrandLogo size="lg" alt={storeName} />
              <h2
                className="text-2xl font-bold"
                style={{ color: 'var(--brand-ink, #1C1917)' }}
              >
                {storeName}
              </h2>
            </div>
            <p
              className="text-[15px] leading-relaxed mb-5 max-w-sm"
              style={{ color: 'var(--brand-muted, #57534E)' }}
            >
              {t.footerTagline}
            </p>
            <ul
              className="space-y-2.5 text-[15px]"
              style={{ color: 'var(--brand-muted, #57534E)' }}
            >
              <li className="flex items-start gap-2.5">
                <MapPin
                  className="w-4 h-4 mt-1 shrink-0"
                  style={{ color: 'var(--brand-accent, #7A1C32)' }}
                />
                <span>{storeAddress || t.footerAddress}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone
                  className="w-4 h-4 shrink-0"
                  style={{ color: 'var(--brand-accent, #7A1C32)' }}
                />
                <span className="tabular-nums">{storePhone || t.footerHours}</span>
              </li>
              {whatsappHref && (
                <li className="flex items-center gap-2.5">
                  <MessageCircle className="w-4 h-4 shrink-0 text-[#15803D]" />
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-medium hover:underline underline-offset-4 transition-colors tabular-nums"
                    style={{ color: 'var(--brand-ink, #1C1917)' }}
                  >
                    <span>
                      {t.whatsappFooterLabel}: {whatsappNumber}
                    </span>
                  </a>
                </li>
              )}
              <li className="flex items-center gap-2.5">
                <Mail
                  className="w-4 h-4 shrink-0"
                  style={{ color: 'var(--brand-accent, #7A1C32)' }}
                />
                <a
                  href={`mailto:${storeEmail || 'concierge@mallikafashion.com'}`}
                  className="hover:underline underline-offset-4 break-all transition-colors"
                >
                  {storeEmail || 'concierge@mallikafashion.com'}
                </a>
              </li>
            </ul>
          </EditorialReveal>

          {/* Column 2: Delivery & Return Notes */}
          <EditorialReveal delay={0.1}>
            <h3
              className="text-base font-bold mb-4"
              style={{ color: 'var(--brand-ink, #1C1917)' }}
            >
              {t.footerDeliveryHeading}
            </h3>
            <ul
              className="space-y-3 text-[15px] leading-relaxed"
              style={{ color: 'var(--brand-muted, #57534E)' }}
            >
              <li className="flex items-start gap-2.5">
                <Truck
                  className="w-4 h-4 mt-1 shrink-0"
                  style={{ color: 'var(--brand-accent, #7A1C32)' }}
                />
                <span>{t.footerDeliveryNote}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <RotateCcw
                  className="w-4 h-4 mt-1 shrink-0"
                  style={{ color: 'var(--brand-accent, #7A1C32)' }}
                />
                <span>{t.footerReturnNote}</span>
              </li>
            </ul>
          </EditorialReveal>

          {/* Column 3: Categories */}
          <EditorialReveal delay={0.18}>
            <h3
              className="text-base font-bold mb-4"
              style={{ color: 'var(--brand-ink, #1C1917)' }}
            >
              {t.footerQuickCategories}
            </h3>
            <div
              className="flex flex-col items-start gap-2.5 text-[15px]"
              style={{ color: 'var(--brand-muted, #57534E)' }}
            >
              <button
                type="button"
                onClick={() => onSelectCategoryJump('saree-threepiece')}
                className="hover:underline underline-offset-4 transition-colors cursor-pointer"
              >
                {t.catSareeThreepiece}
              </button>
              <button
                type="button"
                onClick={() => onSelectCategoryJump('tshirt-pant')}
                className="hover:underline underline-offset-4 transition-colors cursor-pointer"
              >
                {t.catTshirtPant}
              </button>
              <button
                type="button"
                onClick={() => onSelectCategoryJump('apparel-orna')}
                className="hover:underline underline-offset-4 transition-colors cursor-pointer"
              >
                {t.footerCatApparel}
              </button>
              <button
                type="button"
                onClick={() => onSelectCategoryJump('bedsheet')}
                className="hover:underline underline-offset-4 transition-colors cursor-pointer"
              >
                {t.footerCatBedsheet}
              </button>
            </div>
          </EditorialReveal>
        </div>

        <EditorialReveal delay={0.22} className="mt-10">
          <div
            className="pt-6 border-t w-full flex flex-col sm:flex-row items-center justify-between gap-3 text-sm"
            style={{
              borderColor: 'var(--brand-border, #D9CDB8)',
              color: 'var(--brand-muted, #57534E)',
            }}
          >
            <p>
              © 2026 {storeName}. {t.footerCopyrightSuffix}
            </p>
            <span>{t.footerBottomTagline}</span>
          </div>
        </EditorialReveal>
      </div>
    </footer>
  );
}
