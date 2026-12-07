import { Check, RotateCcw } from 'lucide-react';
import { THEME_PRESETS } from '../../data/products';
import type { StoreDesignSettings } from '../../types/store';

interface AdminThemeTabProps {
  designForm: StoreDesignSettings;
  onDesignChange: (patch: Partial<StoreDesignSettings>) => void;
  onResetThemeDefaults: () => void;
}

export function AdminThemeTab({
  designForm,
  onDesignChange,
  onResetThemeDefaults,
}: AdminThemeTabProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold text-[#1C1917]">
            কালার থিম ও প্যালেট কাস্টমাইজেশন
          </h3>
          <p className="text-sm text-[#57534E] mt-1">
            রেডিমেড লাক্সারি থিম বেছে নিন অথবা নিজস্ব পছন্দমতো অ্যাকসেন্ট ও ব্যাকগ্রাউন্ড রঙ সেট করুন।
          </p>
        </div>

        <button
          type="button"
          onClick={onResetThemeDefaults}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#57534E] hover:text-[#1C1917] bg-white border border-[#DED6C8] hover:bg-[#FAF7F2] rounded-xl transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>কালার রিসেট</span>
        </button>
      </div>

      {/* Curated Presets */}
      <div className="bg-white border border-[#E5DEC9] rounded-2xl p-6 space-y-4">
        <h4 className="text-base font-bold text-[#1C1917]">
          রেডিমেড কালার থিম সমূহ
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {THEME_PRESETS.map((preset) => {
            const isSelected =
              designForm.accentColor.toUpperCase() ===
                preset.accentColor.toUpperCase() &&
              designForm.canvasColor.toUpperCase() ===
                preset.canvasColor.toUpperCase() &&
              designForm.surfaceColor.toUpperCase() ===
                preset.surfaceColor.toUpperCase();

            return (
              <button
                key={preset.name}
                type="button"
                onClick={() =>
                  onDesignChange({
                    accentColor: preset.accentColor,
                    canvasColor: preset.canvasColor,
                    surfaceColor: preset.surfaceColor,
                  })
                }
                className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'border-[#7A1C32] bg-[#FDF8F5] ring-2 ring-[#7A1C32]/15'
                    : 'border-[#DED6C8] bg-[#FAF8F4] hover:border-[#B9AA95]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-6 h-6 rounded-lg border border-black/15"
                      style={{ backgroundColor: preset.canvasColor }}
                    />
                    <span
                      className="w-6 h-6 rounded-lg border border-black/15"
                      style={{ backgroundColor: preset.surfaceColor }}
                    />
                    <span
                      className="w-6 h-6 rounded-lg border border-black/15"
                      style={{ backgroundColor: preset.accentColor }}
                    />
                  </div>
                  {isSelected && (
                    <span className="w-6 h-6 rounded-full bg-[#7A1C32] text-white flex items-center justify-center">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>
                <p className="text-sm font-bold text-[#1C1917] leading-snug">
                  {preset.name}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Pickers */}
      <div className="bg-white border border-[#E5DEC9] rounded-2xl p-6 space-y-4">
        <h4 className="text-base font-bold text-[#1C1917]">
          নিজস্ব কাস্টম রঙ নির্ধারণ করুন
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="flex items-center justify-between gap-4 p-4 rounded-xl bg-[#FAF8F4] border border-[#DED6C8] cursor-pointer hover:border-[#B9AA95]">
            <div>
              <p className="text-sm font-bold text-[#1C1917]">প্রাইমারি অ্যাকসেন্ট (বাটন)</p>
              <p className="text-xs font-mono text-[#78716C] mt-1 uppercase">
                {designForm.accentColor}
              </p>
            </div>
            <input
              type="color"
              value={designForm.accentColor}
              onChange={(e) => onDesignChange({ accentColor: e.target.value })}
              className="w-12 h-10 rounded-lg border border-[#DED6C8] cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-4 p-4 rounded-xl bg-[#FAF8F4] border border-[#DED6C8] cursor-pointer hover:border-[#B9AA95]">
            <div>
              <p className="text-sm font-bold text-[#1C1917]">পৃষ্ঠার মূল ব্যাকগ্রাউন্ড</p>
              <p className="text-xs font-mono text-[#78716C] mt-1 uppercase">
                {designForm.canvasColor}
              </p>
            </div>
            <input
              type="color"
              value={designForm.canvasColor}
              onChange={(e) => onDesignChange({ canvasColor: e.target.value })}
              className="w-12 h-10 rounded-lg border border-[#DED6C8] cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-4 p-4 rounded-xl bg-[#FAF8F4] border border-[#DED6C8] cursor-pointer hover:border-[#B9AA95]">
            <div>
              <p className="text-sm font-bold text-[#1C1917]">সেকশন ও ফুটার সারফেস</p>
              <p className="text-xs font-mono text-[#78716C] mt-1 uppercase">
                {designForm.surfaceColor}
              </p>
            </div>
            <input
              type="color"
              value={designForm.surfaceColor}
              onChange={(e) => onDesignChange({ surfaceColor: e.target.value })}
              className="w-12 h-10 rounded-lg border border-[#DED6C8] cursor-pointer"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
