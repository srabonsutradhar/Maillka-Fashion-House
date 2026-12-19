import { Megaphone, Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { DEFAULT_DESIGN_SETTINGS } from '../../data/products';
import type { BannerSpeedOption, StoreDesignSettings } from '../../types/store';

interface AdminBannerTabProps {
  designForm: StoreDesignSettings;
  onDesignChange: (patch: Partial<StoreDesignSettings>) => void;
  onResetBannerDefaults: () => void;
  onResetRunwayDefaults: () => void;
}

const SPEED_OPTIONS: { value: BannerSpeedOption; label: string; desc: string }[] = [
  { value: 'slow', label: 'ধীর গতি', desc: 'শান্তভাবে স্ক্রল হবে' },
  { value: 'normal', label: 'মাঝারি গতি', desc: 'স্ট্যান্ডার্ড স্পিড' },
  { value: 'fast', label: 'দ্রুত গতি', desc: 'চটজলদি স্ক্রল' },
];

export function AdminBannerTab({
  designForm,
  onDesignChange,
  onResetBannerDefaults,
  onResetRunwayDefaults,
}: AdminBannerTabProps) {
  const runwayMessages =
    designForm.runwayMessages && designForm.runwayMessages.length > 0
      ? designForm.runwayMessages
      : DEFAULT_DESIGN_SETTINGS.runwayMessages || [];
  const runwayEnabled = designForm.runwayEnabled !== false;
  const runwaySpeed = designForm.runwaySpeed || 'normal';

  return (
    <div className="space-y-8">
      {/* Section 1: Top Marquee Announcement Banner */}
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-xl font-bold text-[#1C1917]">
              ১. ওপরের চলমান ঘোষণা ব্যানার (Top Marquee)
            </h3>
            <p className="text-sm text-[#57534E] mt-1">
              ওয়েবসাইটের একদম ওপরের কালো বারটিতে যে অফার ও ঘোষণাগুলো চলতে থাকে সেগুলো এখান থেকে কাস্টমাইজ করুন।
            </p>
          </div>

          <button
            type="button"
            onClick={onResetBannerDefaults}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#57534E] hover:text-[#1C1917] bg-white border border-[#DED6C8] hover:bg-[#FAF7F2] rounded-xl transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>ওপরের ব্যানার রিসেট</span>
          </button>
        </div>

        {/* Live Preview of the Top Dark Bar */}
        <div className="bg-[#171310] text-[#F5EFE6] border border-[#2F2721] rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#BEB4A5]">
            <span className="font-semibold text-[#D4AF37]">লাইভ ওপরের ব্যানার প্রিভিউ</span>
            <span>{designForm.bannerEnabled ? 'ব্যানার চালু আছে' : 'ব্যানার বন্ধ আছে'}</span>
          </div>
          {designForm.bannerEnabled ? (
            <div className="py-2 px-3 rounded-xl bg-white/5 border border-white/10 text-sm text-[#F5EFE6] overflow-x-auto whitespace-nowrap">
              {designForm.bannerMessages
                .map((m) => m.trim())
                .filter(Boolean)
                .join('   ◆   ') || 'কোনো বার্তা লেখা হয়নি'}
            </div>
          ) : (
            <div className="py-2 px-3 rounded-xl bg-white/5 text-sm text-[#A89E91]">
              ব্যানার বর্তমানে বন্ধ রাখা হয়েছে — চালু করতে নিচের সুইচ অন করুন।
            </div>
          )}
        </div>

        {/* Visibility & Speed Settings */}
        <div className="bg-white border border-[#E5DEC9] rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#EFE9DF]">
            <div className="flex items-center gap-3">
              <Megaphone className="w-5 h-5 text-[#7A1C32]" />
              <div>
                <h4 className="text-base font-bold text-[#1C1917]">
                  ওপরের ব্যানার চালু / বন্ধ অবস্থা
                </h4>
                <p className="text-sm text-[#57534E]">
                  চাইলে যেকোনো সময় ওপরের চলমান বারটি হাইড করতে পারবেন
                </p>
              </div>
            </div>

            <label className="inline-flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#DED6C8] text-sm font-semibold text-[#1C1917] cursor-pointer">
              <input
                type="checkbox"
                checked={designForm.bannerEnabled}
                onChange={(e) => onDesignChange({ bannerEnabled: e.target.checked })}
                className="w-4 h-4 accent-[#7A1C32] cursor-pointer"
              />
              <span>ব্যানার প্রদর্শন চালু রাখুন</span>
            </label>
          </div>

          {/* Speed Selector */}
          <div>
            <p className="text-sm font-semibold text-[#1C1917] mb-3">
              লেখা চলার গতি বেছে নিন
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {SPEED_OPTIONS.map((opt) => {
                const active = designForm.bannerSpeed === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onDesignChange({ bannerSpeed: opt.value })}
                    className={`px-4 py-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#7A1C32] text-white border-[#7A1C32]'
                        : 'bg-[#FAF8F4] text-[#1C1917] border-[#DED6C8] hover:bg-[#EFE9DF]'
                    }`}
                  >
                    <p className="text-sm font-bold">{opt.label}</p>
                    <p
                      className={`text-xs mt-0.5 ${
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

          {/* Announcement Lines */}
          <div className="pt-2 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-semibold text-[#1C1917]">
                ঘোষণা বার্তাসমূহ ({designForm.bannerMessages.length}/8)
              </p>
              <button
                type="button"
                disabled={designForm.bannerMessages.length >= 8}
                onClick={() =>
                  onDesignChange({
                    bannerMessages: [
                      ...designForm.bannerMessages,
                      'New Festive Offer & Exclusive Heritage Arrivals Live Now',
                    ],
                  })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-[#FAF4EC] hover:bg-[#EFE6D8] border border-[#DED6C8] text-[#7A1C32] rounded-xl disabled:opacity-50 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>নতুন লাইন যোগ করুন</span>
              </button>
            </div>

            <div className="space-y-3">
              {designForm.bannerMessages.map((msg, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <span className="w-8 h-11 rounded-xl bg-[#FAF8F4] border border-[#DED6C8] text-sm font-bold text-[#7A1C32] flex items-center justify-center shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                  <input
                    type="text"
                    maxLength={160}
                    value={msg}
                    onChange={(e) => {
                      const next = [...designForm.bannerMessages];
                      next[idx] = e.target.value;
                      onDesignChange({ bannerMessages: next });
                    }}
                    placeholder={`ঘোষণা বার্তা #${idx + 1}`}
                    className="flex-1 px-4 py-3 text-base text-[#1C1917] bg-[#FAF8F4] border border-[#DED6C8] rounded-xl focus:outline-none focus:border-[#7A1C32]"
                  />
                  {designForm.bannerMessages.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        onDesignChange({
                          bannerMessages: designForm.bannerMessages.filter(
                            (_, i) => i !== idx,
                          ),
                        })
                      }
                      aria-label="বার্তা সরান"
                      className="p-3 rounded-xl text-[#78716C] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Middle Dual-Track Runway Strip */}
      <div className="space-y-5 pt-4 border-t border-[#E5DEC9]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-xl font-bold text-[#1C1917]">
              ২. মাঝের চলমান ক্রাফট ও ফ্যাশন স্ট্রিপ (Middle Runway Ticker)
            </h3>
            <p className="text-sm text-[#57534E] mt-1">
              হিরো সেকশন ও পণ্য ক্যাটালগের মাঝখানে যে দুই লাইনের চলমান ছোট ছোট লেখাগুলো দেখা যায় সেগুলো এখান থেকে এডিট করুন।
            </p>
          </div>

          <button
            type="button"
            onClick={onResetRunwayDefaults}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#57534E] hover:text-[#1C1917] bg-white border border-[#DED6C8] hover:bg-[#FAF7F2] rounded-xl transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>মাঝের স্ট্রিপ রিসেট</span>
          </button>
        </div>

        {/* Live Preview of Middle Strip */}
        <div className="bg-[#171310] text-[#F5EFE6] border border-[#D4AF37]/30 rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#BEB4A5]">
            <span className="font-semibold text-[#D4AF37]">লাইভ মাঝের স্ট্রিপ প্রিভিউ</span>
            <span>{runwayEnabled ? 'মিডল স্ট্রিপ চালু আছে' : 'মিডল স্ট্রিপ বন্ধ আছে'}</span>
          </div>
          {runwayEnabled ? (
            <div className="space-y-1.5 py-2 px-3 rounded-xl bg-white/5 border border-white/10 overflow-x-auto whitespace-nowrap">
              <p className="text-sm text-[#F5EFE6]">
                {runwayMessages
                  .map((m) => m.trim())
                  .filter(Boolean)
                  .join('   ◆   ') || 'কোনো শব্দ লেখা হয়নি'}
              </p>
              <p className="text-xs text-[#D4AF37]">
                {[
                  designForm.storeName || 'Mallika Fashion House A to Z',
                  ...runwayMessages.map((m) => m.trim()).filter(Boolean).slice().reverse(),
                ].join('   ✦   ')}
              </p>
            </div>
          ) : (
            <div className="py-2 px-3 rounded-xl bg-white/5 text-sm text-[#A89E91]">
              মাঝের চলমান স্ট্রিপটি বর্তমানে বন্ধ রাখা হয়েছে — চালু করতে নিচের সুইচ অন করুন।
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E5DEC9] rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#EFE9DF]">
            <div className="flex items-center gap-3">
              <Sparkles className="w-5 h-5 text-[#A67C33]" />
              <div>
                <h4 className="text-base font-bold text-[#1C1917]">
                  মাঝের স্ট্রিপ চালু / বন্ধ অবস্থা
                </h4>
                <p className="text-sm text-[#57534E]">
                  হিরো অংশের স্বয়ংক্রিয় ওয়ার্ড-সাইকেল এবং মাঝের ডুয়াল-ট্র্যাক টিকার এখান থেকেই নিয়ন্ত্রিত হবে
                </p>
              </div>
            </div>

            <label className="inline-flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#DED6C8] text-sm font-semibold text-[#1C1917] cursor-pointer">
              <input
                type="checkbox"
                checked={runwayEnabled}
                onChange={(e) => onDesignChange({ runwayEnabled: e.target.checked })}
                className="w-4 h-4 accent-[#7A1C32] cursor-pointer"
              />
              <span>মাঝের চলমান স্ট্রিপ চালু রাখুন</span>
            </label>
          </div>

          <div>
            <p className="text-sm font-semibold text-[#1C1917] mb-3">
              মাঝের স্ট্রিপ চলার গতি
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {SPEED_OPTIONS.map((opt) => {
                const active = runwaySpeed === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onDesignChange({ runwaySpeed: opt.value })}
                    className={`px-4 py-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#7A1C32] text-white border-[#7A1C32]'
                        : 'bg-[#FAF8F4] text-[#1C1917] border-[#DED6C8] hover:bg-[#EFE9DF]'
                    }`}
                  >
                    <p className="text-sm font-bold">{opt.label}</p>
                    <p
                      className={`text-xs mt-0.5 ${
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

          <div className="pt-2 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-semibold text-[#1C1917]">
                চলমান ছোট ছোট বার্তাসমূহ ({runwayMessages.length}/10)
              </p>
              <button
                type="button"
                disabled={runwayMessages.length >= 10}
                onClick={() =>
                  onDesignChange({
                    runwayMessages: [
                      ...runwayMessages,
                      'Authentic Handloom & Pure Cotton',
                    ],
                  })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-[#FAF4EC] hover:bg-[#EFE6D8] border border-[#DED6C8] text-[#7A1C32] rounded-xl disabled:opacity-50 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>নতুন ট্যাগ যোগ করুন</span>
              </button>
            </div>

            <div className="space-y-3">
              {runwayMessages.map((msg, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <span className="w-8 h-11 rounded-xl bg-[#FAF8F4] border border-[#DED6C8] text-sm font-bold text-[#9A6E1C] flex items-center justify-center shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                  <input
                    type="text"
                    maxLength={120}
                    value={msg}
                    onChange={(e) => {
                      const next = [...runwayMessages];
                      next[idx] = e.target.value;
                      onDesignChange({ runwayMessages: next });
                    }}
                    placeholder={`মাঝের চলমান বার্তা #${idx + 1}`}
                    className="flex-1 px-4 py-3 text-base text-[#1C1917] bg-[#FAF8F4] border border-[#DED6C8] rounded-xl focus:outline-none focus:border-[#7A1C32]"
                  />
                  {runwayMessages.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        onDesignChange({
                          runwayMessages: runwayMessages.filter((_, i) => i !== idx),
                        })
                      }
                      aria-label="ট্যাগ সরান"
                      className="p-3 rounded-xl text-[#78716C] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
