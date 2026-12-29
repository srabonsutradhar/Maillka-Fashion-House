import { Mail, MapPin, MessageCircle, Phone, RotateCcw, Store } from 'lucide-react';
import type { StoreDesignSettings } from '../../types/store';

interface AdminContactTabProps {
  designForm: StoreDesignSettings;
  onDesignChange: (patch: Partial<StoreDesignSettings>) => void;
  onResetContactDefaults: () => void;
}

export function AdminContactTab({
  designForm,
  onDesignChange,
  onResetContactDefaults,
}: AdminContactTabProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold text-[#1C1917]">
            Shop name, address, mobile, WhatsApp and email
          </h3>
          <p className="text-sm text-[#57534E] mt-1">
            This information will be displayed in the website header, footer, floating WhatsApp button, and order confirmation screen.
          </p>
        </div>
        <button
          type="button"
          onClick={onResetContactDefaults}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#57534E] hover:text-[#1C1917] bg-white border border-[#DED6C8] hover:bg-[#FAF7F2] rounded-xl transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Reset Address</span>
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Clean Form Surface */}
        <div className="xl:col-span-7 bg-white border border-[#E5DEC9] rounded-2xl p-6 space-y-5">
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-[#1C1917] mb-2">
              <Store className="w-4 h-4 text-[#7A1C32]" />
              <span>Website / Shop Name</span>
            </label>
            <input
              type="text"
              maxLength={80}
              value={designForm.storeName}
              onChange={(e) => onDesignChange({ storeName: e.target.value })}
              placeholder="e.g.: Mallika Fashion House A to Z"
              className="w-full px-4 py-3 text-base text-[#1C1917] bg-[#FAF8F4] border border-[#DED6C8] rounded-xl focus:outline-none focus:border-[#7A1C32]"
            />
          </div>

          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-[#1C1917] mb-2">
              <MapPin className="w-4 h-4 text-[#7A1C32]" />
              <span>Full Showroom / Shop Address</span>
            </label>
            <textarea
              rows={2}
              maxLength={240}
              value={designForm.storeAddress}
              onChange={(e) => onDesignChange({ storeAddress: e.target.value })}
              placeholder="e.g.: House 24, Road 11, Banani, Dhaka-1213"
              className="w-full px-4 py-3 text-base text-[#1C1917] bg-[#FAF8F4] border border-[#DED6C8] rounded-xl focus:outline-none focus:border-[#7A1C32] resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="flex items-center gap-2 text-sm font-semibold text-[#1C1917] mb-2">
                <Phone className="w-4 h-4 text-[#7A1C32]" />
                <span>Mobile Number and Hours</span>
              </label>
              <input
                type="text"
                maxLength={100}
                value={designForm.storePhone}
                onChange={(e) => onDesignChange({ storePhone: e.target.value })}
                placeholder="+880 1711-004455 (10 AM – 9 PM)"
                className="w-full px-4 py-3 text-base tabular-nums text-[#1C1917] bg-[#FAF8F4] border border-[#DED6C8] rounded-xl focus:outline-none focus:border-[#7A1C32]"
              />
            </div>

            <div>
              <label className="flex items-center gap-2 text-sm font-semibold text-[#1C1917] mb-2">
                <Mail className="w-4 h-4 text-[#7A1C32]" />
                <span>Contact Email Address</span>
              </label>
              <input
                type="email"
                maxLength={120}
                value={designForm.storeEmail}
                onChange={(e) => onDesignChange({ storeEmail: e.target.value })}
                placeholder="concierge@mallikafashion.com"
                className="w-full px-4 py-3 text-base text-[#1C1917] bg-[#FAF8F4] border border-[#DED6C8] rounded-xl focus:outline-none focus:border-[#7A1C32]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="flex items-center gap-2 text-sm font-semibold text-[#1C1917] mb-2">
                <MessageCircle className="w-4 h-4 text-[#16A34A]" />
                <span>WhatsApp Direct Contact Number (with country code, e.g.: +8801711004455)</span>
              </label>
              <input
                type="tel"
                maxLength={30}
                value={designForm.whatsappNumber || ''}
                onChange={(e) => onDesignChange({ whatsappNumber: e.target.value })}
                placeholder="+880 1711-004455"
                className="w-full px-4 py-3 text-base tabular-nums text-[#1C1917] bg-[#FAF8F4] border border-[#DED6C8] rounded-xl focus:outline-none focus:border-[#16A34A]"
              />
              <p className="text-xs text-[#78716C] mt-1.5">
                Customers can chat directly at this number by clicking the WhatsApp button and footer on the bottom left of the website.
              </p>
            </div>
          </div>
        </div>

        {/* Live Storefront Contact Preview */}
        <div className="xl:col-span-5 bg-[#171310] text-[#F5EFE6] border border-[#2F2721] rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <span className="text-sm font-semibold text-[#D4AF37]">
              How it will appear in the footer
            </span>
            <span className="text-xs text-[#A89E91]">Instant Preview</span>
          </div>

          <div>
            <p className="text-xs text-[#A89E91] mb-1">Shop Name</p>
            <h4 className="text-2xl font-bold text-white leading-snug">
              {designForm.storeName || 'Mallika Fashion House A to Z'}
            </h4>
          </div>

          <div className="divide-y divide-white/10 text-sm">
            <div className="py-3 flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#D4AF37] mt-1 shrink-0" />
              <div>
                <p className="text-xs text-[#A89E91]">Address</p>
                <p className="text-base font-medium text-white mt-0.5 leading-snug">
                  {designForm.storeAddress || 'House 24, Road 11, Banani, Dhaka-1213'}
                </p>
              </div>
            </div>

            <div className="py-3 flex items-start gap-3">
              <Phone className="w-4 h-4 text-[#D4AF37] mt-1 shrink-0" />
              <div>
                <p className="text-xs text-[#A89E91]">Mobile Number</p>
                <p className="text-base font-medium text-white mt-0.5 tabular-nums">
                  {designForm.storePhone || '+880 1711-004455'}
                </p>
              </div>
            </div>

            <div className="py-3 flex items-start gap-3">
              <MessageCircle className="w-4 h-4 text-[#4ADE80] mt-1 shrink-0" />
              <div>
                <p className="text-xs text-[#A89E91]">WhatsApp Direct</p>
                <p className="text-base font-medium text-[#86EFAC] mt-0.5 tabular-nums">
                  {designForm.whatsappNumber || '+880 1711-004455'}
                </p>
              </div>
            </div>

            <div className="py-3 flex items-start gap-3">
              <Mail className="w-4 h-4 text-[#D4AF37] mt-1 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs text-[#A89E91]">Email</p>
                <p className="text-base font-medium text-white mt-0.5 break-all">
                  {designForm.storeEmail || 'concierge@mallikafashion.com'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
