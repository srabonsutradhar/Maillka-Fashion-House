import { Mail, MapPin, MessageCircle, Phone, RotateCcw, Truck } from 'lucide-react';
import type { UITranslationKeys } from '../lib/i18n';
import type { CategoryKey } from '../types/store';
import { sanitizeSafeMailto } from '../lib/urlSafety';
import { BrandLogo } from './BrandLogo';

interface FooterProps {
  storeName: string;
  storeAddress: string;
  storePhone: string;
  storeEmail: string;
  whatsappNumber?: string;
  t: UITranslationKeys;
  onSelectCategoryJump: (category: CategoryKey) => void;
  onOpenSellerCenter: () => void;
  onTrackOrder?: () => void;
}

export function Footer({
  storeName,
  storeAddress,
  storePhone,
  storeEmail,
  whatsappNumber,
  t,
  onSelectCategoryJump,
  onOpenSellerCenter,
  onTrackOrder,
}: FooterProps) {
  const cleanWhatsappDigits = (whatsappNumber || '').replace(/[^0-9]/g, '');
  const whatsappHref =
    cleanWhatsappDigits.length >= 6
      ? `https://wa.me/${cleanWhatsappDigits}?text=${encodeURIComponent(
          t.whatsappPrefillMsg,
        )}`
      : '';

  return (
    <footer className="bg-[#F4F4F6] text-[#212121] border-t border-[#E5E7EB] mt-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Column 1: Customer Care */}
          <div>
            <h3 className="text-sm font-bold text-[#0F136D] mb-3">
              {t.footerCustomerCare}
            </h3>
            <ul className="space-y-2 text-xs text-[#555555] leading-relaxed">
              <li className="flex items-start gap-2">
                <Truck className="w-3.5 h-3.5 mt-0.5 text-[#F85606] shrink-0" />
                <span>{t.footerDeliveryNote}</span>
              </li>
              <li className="flex items-start gap-2">
                <RotateCcw className="w-3.5 h-3.5 mt-0.5 text-[#F85606] shrink-0" />
                <span>{t.footerReturnNote}</span>
              </li>
              {onTrackOrder && (
                <li className="pt-0.5">
                  <button
                    type="button"
                    onClick={onTrackOrder}
                    className="font-semibold text-[#F85606] hover:underline underline-offset-2 cursor-pointer"
                  >
                    {t.trackOrder}
                  </button>
                </li>
              )}
              <li className="flex items-center gap-2 pt-1">
                <Phone className="w-3.5 h-3.5 text-[#F85606] shrink-0" />
                <span className="tabular-nums">{storePhone || t.footerHours}</span>
              </li>
              {whatsappHref && (
                <li className="flex items-center gap-2">
                  <MessageCircle className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#15803D] hover:underline underline-offset-2"
                  >
                    {t.footerHelpWhatsApp}: {whatsappNumber}
                  </a>
                </li>
              )}
            </ul>
          </div>

          {/* Column 2: Mallika Marketplace */}
          <div>
            <h3 className="text-sm font-bold text-[#0F136D] mb-3">
              {t.footerAboutMarketplace}
            </h3>
            <ul className="space-y-2 text-xs text-[#555555]">
              <li>
                <button
                  type="button"
                  onClick={onOpenSellerCenter}
                  className="font-semibold text-[#F85606] hover:underline underline-offset-2 cursor-pointer"
                >
                  {t.openSellerCenterCta}
                </button>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="w-3.5 h-3.5 mt-0.5 text-[#666666] shrink-0" />
                <span>{storeAddress || t.footerAddress}</span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-[#666666] shrink-0" />
                <a
                  href={
                    sanitizeSafeMailto(storeEmail) ||
                    'mailto:concierge@mallikafashion.com'
                  }
                  className="hover:underline underline-offset-2 break-all"
                >
                  {storeEmail || 'concierge@mallikafashion.com'}
                </a>
              </li>
              <li className="pt-1 text-[#666666] leading-relaxed">
                {t.footerTagline}
              </li>
            </ul>
          </div>

          {/* Column 3: Quick Categories */}
          <div>
            <h3 className="text-sm font-bold text-[#0F136D] mb-3">
              {t.footerQuickCategories}
            </h3>
            <div className="grid grid-cols-1 gap-1.5 text-xs text-[#555555] justify-items-start">
              <button
                type="button"
                onClick={() => onSelectCategoryJump('saree-threepiece')}
                className="hover:text-[#F85606] hover:underline underline-offset-2 cursor-pointer"
              >
                {t.catSareeThreepiece}
              </button>
              <button
                type="button"
                onClick={() => onSelectCategoryJump('tshirt-pant')}
                className="hover:text-[#F85606] hover:underline underline-offset-2 cursor-pointer"
              >
                {t.catTshirtPant}
              </button>
              <button
                type="button"
                onClick={() => onSelectCategoryJump('apparel-orna')}
                className="hover:text-[#F85606] hover:underline underline-offset-2 cursor-pointer"
              >
                {t.catApparelOrna}
              </button>
              <button
                type="button"
                onClick={() => onSelectCategoryJump('kids')}
                className="hover:text-[#F85606] hover:underline underline-offset-2 cursor-pointer"
              >
                {t.catKids}
              </button>
              <button
                type="button"
                onClick={() => onSelectCategoryJump('bedsheet')}
                className="hover:text-[#F85606] hover:underline underline-offset-2 cursor-pointer"
              >
                {t.catBedsheet}
              </button>
              <button
                type="button"
                onClick={() => onSelectCategoryJump('electronics')}
                className="hover:text-[#F85606] hover:underline underline-offset-2 cursor-pointer"
              >
                {t.catElectronics}
              </button>
              <button
                type="button"
                onClick={() => onSelectCategoryJump('accessories')}
                className="hover:text-[#F85606] hover:underline underline-offset-2 cursor-pointer"
              >
                {t.catAccessories}
              </button>
            </div>
          </div>

          {/* Column 4: Payment & Delivery Methods */}
          <div>
            <h3 className="text-sm font-bold text-[#0F136D] mb-3">
              {t.footerPayments}
            </h3>
            <div className="flex flex-wrap gap-2 mb-3">
              {[t.footerCodBadge, 'bKash', 'Nagad', 'Rocket', 'VISA / Card'].map(
                (method) => (
                  <span
                    key={method}
                    className="px-2.5 py-1 bg-white border border-[#E5E7EB] rounded text-[11px] font-semibold text-[#333333]"
                  >
                    {method}
                  </span>
                ),
              )}
            </div>
            <p className="text-xs text-[#666666] leading-relaxed">
              {t.footerNationwideTag}
            </p>
          </div>
        </div>
      </div>

      {/* Bottom White Copyright Bar */}
      <div className="bg-white border-t border-[#E5E7EB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#666666]">
          <div className="flex items-center gap-2">
            <BrandLogo size="xs" alt={storeName} />
            <span>
              © 2026 {storeName}. {t.footerCopyrightSuffix}
            </span>
          </div>
          <span>{t.footerBottomTagline}</span>
        </div>
      </div>
    </footer>
  );
}
