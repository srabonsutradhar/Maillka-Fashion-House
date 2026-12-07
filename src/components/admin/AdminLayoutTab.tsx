import { RotateCcw } from 'lucide-react';
import type {
  CardImageRatioOption,
  CardRadiusOption,
  StoreDesignSettings,
} from '../../types/store';

interface AdminLayoutTabProps {
  designForm: StoreDesignSettings;
  onDesignChange: (patch: Partial<StoreDesignSettings>) => void;
  onResetLayoutDefaults: () => void;
}

const COLUMN_OPTIONS: { value: number; label: string; desc: string }[] = [
  { value: 2, label: '২ কলাম গ্রিড', desc: 'প্রতি সারিতে ২টি বড় প্রশস্ত কার্ড' },
  { value: 3, label: '৩ কলাম গ্রিড', desc: 'প্রতি সারিতে ৩টি স্ট্যান্ডার্ড কার্ড' },
  { value: 4, label: '৪ কলাম গ্রিড', desc: 'প্রতি সারিতে ৪টি কম্প্যাক্ট কার্ড' },
];

const RADIUS_OPTIONS: { value: CardRadiusOption; label: string; desc: string }[] = [
  { value: 'sharp', label: 'তীক্ষ্ণ (Sharp)', desc: '৪px তীক্ষ্ণ কোণা' },
  { value: 'balanced', label: 'পরিমিত (Balanced)', desc: '১০px পরিমিত কোণা' },
  { value: 'soft', label: 'মসৃণ (Soft)', desc: '১৬px গোল কোণা' },
];

const RATIO_OPTIONS: { value: CardImageRatioOption; label: string; desc: string }[] = [
  { value: '4:3', label: '৪:৩ ল্যান্ডস্কেপ', desc: 'প্রশস্ত স্টুডিও ফ্রেম' },
  { value: '1:1', label: '১:১ বর্গাকার', desc: 'সমান চতুর্ভুজ ফ্রেম' },
  { value: '3:4', label: '৩:৪ পোর্ট্রেট', desc: 'লম্বা ফ্যাশন লুকবুক' },
];

export function AdminLayoutTab({
  designForm,
  onDesignChange,
  onResetLayoutDefaults,
}: AdminLayoutTabProps) {
  const previewRadiusClass =
    designForm.cardRadius === 'sharp'
      ? 'rounded'
      : designForm.cardRadius === 'soft'
        ? 'rounded-2xl'
        : 'rounded-xl';

  const previewRatioClass =
    designForm.cardImageRatio === '1:1'
      ? 'aspect-square'
      : designForm.cardImageRatio === '3:4'
        ? 'aspect-3/4'
        : 'aspect-4/3';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold text-[#1C1917]">
            কার্ড ও প্রোডাক্ট গ্রিড লেআউট
          </h3>
          <p className="text-sm text-[#57534E] mt-1">
            ক্যাটালগে পণ্যের কার্ডগুলো কত কলামে, কোন ছবির অনুপাতে এবং কেমন কোণায় দেখাবে তা আলাদাভাবে ঠিক করুন।
          </p>
        </div>

        <button
          type="button"
          onClick={onResetLayoutDefaults}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#57534E] hover:text-[#1C1917] bg-white border border-[#DED6C8] hover:bg-[#FAF7F2] rounded-xl transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>লেআউট রিসেট</span>
        </button>
      </div>

      {/* Controls */}
      <div className="bg-white border border-[#E5DEC9] rounded-2xl p-6 space-y-6">
        {/* Columns */}
        <div>
          <p className="text-sm font-bold text-[#1C1917] mb-3">
            ১. ডেস্কটপ প্রোডাক্ট কলাম সংখ্যা
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {COLUMN_OPTIONS.map((opt) => {
              const active = designForm.gridColumns === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onDesignChange({ gridColumns: opt.value })}
                  className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#7A1C32] text-white border-[#7A1C32]'
                      : 'bg-[#FAF8F4] text-[#1C1917] border-[#DED6C8] hover:bg-[#EFE9DF]'
                  }`}
                >
                  <p className="text-sm font-bold">{opt.label}</p>
                  <p
                    className={`text-xs mt-1 ${
                      active ? 'text-white/85' : 'text-[#78716C]'
                    }`}
                  >
                    {opt.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Radius */}
        <div className="pt-4 border-t border-[#EFE9DF]">
          <p className="text-sm font-bold text-[#1C1917] mb-3">
            ২. কার্ডের কর্নার স্টাইল
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {RADIUS_OPTIONS.map((opt) => {
              const active = designForm.cardRadius === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onDesignChange({ cardRadius: opt.value })}
                  className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#7A1C32] text-white border-[#7A1C32]'
                      : 'bg-[#FAF8F4] text-[#1C1917] border-[#DED6C8] hover:bg-[#EFE9DF]'
                  }`}
                >
                  <p className="text-sm font-bold">{opt.label}</p>
                  <p
                    className={`text-xs mt-1 ${
                      active ? 'text-white/85' : 'text-[#78716C]'
                    }`}
                  >
                    {opt.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Image Ratio */}
        <div className="pt-4 border-t border-[#EFE9DF]">
          <p className="text-sm font-bold text-[#1C1917] mb-3">
            ৩. প্রোডাক্ট ছবির অনুপাত
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {RATIO_OPTIONS.map((opt) => {
              const active = designForm.cardImageRatio === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onDesignChange({ cardImageRatio: opt.value })}
                  className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#7A1C32] text-white border-[#7A1C32]'
                      : 'bg-[#FAF8F4] text-[#1C1917] border-[#DED6C8] hover:bg-[#EFE9DF]'
                  }`}
                >
                  <p className="text-sm font-bold">{opt.label}</p>
                  <p
                    className={`text-xs mt-1 ${
                      active ? 'text-white/85' : 'text-[#78716C]'
                    }`}
                  >
                    {opt.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Visual Mini-Grid Preview */}
      <div className="bg-white border border-[#E5DEC9] rounded-2xl p-6 space-y-4">
        <p className="text-sm font-bold text-[#1C1917]">
          গ্রিড ও কার্ড স্টাইলের লাইভ নমুনা ({designForm.gridColumns} কলাম · {designForm.cardImageRatio})
        </p>
        <div
          className={`grid gap-4 ${
            designForm.gridColumns === 2
              ? 'grid-cols-2'
              : designForm.gridColumns === 4
                ? 'grid-cols-4'
                : 'grid-cols-3'
          }`}
        >
          {Array.from({ length: designForm.gridColumns }).map((_, idx) => (
            <div
              key={idx}
              className={`border border-[#DED6C8] bg-[#FAF8F4] p-2.5 ${previewRadiusClass}`}
            >
              <div
                className={`w-full bg-[#E8DFD0] mb-2.5 ${previewRatioClass} ${previewRadiusClass}`}
              />
              <div className="h-3 w-3/4 bg-[#D8CFC0] rounded mb-1.5" />
              <div className="h-2.5 w-1/2 bg-[#E5DEC9] rounded" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
