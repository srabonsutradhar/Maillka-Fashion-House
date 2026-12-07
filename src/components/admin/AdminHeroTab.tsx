import { Camera, Loader2, RotateCcw, Upload } from 'lucide-react';
import { AVAILABLE_STUDIO_IMAGES } from '../../data/products';
import type { StoreDesignSettings } from '../../types/store';
import { ResilientImage } from '../ResilientImage';

interface AdminHeroTabProps {
  designForm: StoreDesignSettings;
  uploadingTarget: string | null;
  onDesignChange: (patch: Partial<StoreDesignSettings>) => void;
  onHeroImageUpload: (files: FileList | null) => void;
  onResetHeroDefaults: () => void;
}

export function AdminHeroTab({
  designForm,
  uploadingTarget,
  onDesignChange,
  onHeroImageUpload,
  onResetHeroDefaults,
}: AdminHeroTabProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold text-[#1C1917]">
            হিরো সেকশন শিরোনাম, বিবরণ ও ব্যানার ছবি
          </h3>
          <p className="text-sm text-[#57534E] mt-1">
            ওয়েবসাইটের হোমপেজের প্রথম অংশে থাকা বড় শিরোনাম, সাব-টাইটেল এবং মূল ছবি এখান থেকে আলাদাভাবে পরিবর্তন করুন।
          </p>
        </div>

        <button
          type="button"
          onClick={onResetHeroDefaults}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#57534E] hover:text-[#1C1917] bg-white border border-[#DED6C8] hover:bg-[#FAF7F2] rounded-xl transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>হিরো রিসেট</span>
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Hero Copy Editor */}
        <div className="xl:col-span-7 bg-white border border-[#E5DEC9] rounded-2xl p-6 space-y-5">
          <div>
            <label className="block text-sm font-semibold text-[#1C1917] mb-2">
              ওপরের ছোট ট্যাগ লাইন (Eyebrow)
            </label>
            <input
              type="text"
              maxLength={80}
              value={designForm.heroEyebrow}
              onChange={(e) => onDesignChange({ heroEyebrow: e.target.value })}
              className="w-full px-4 py-3 text-base text-[#1C1917] bg-[#FAF8F4] border border-[#DED6C8] rounded-xl focus:outline-none focus:border-[#7A1C32]"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#1C1917] mb-2">
              প্রধান হিরো শিরোনাম (Hero Title)
            </label>
            <input
              type="text"
              maxLength={140}
              value={designForm.heroTitle}
              onChange={(e) => onDesignChange({ heroTitle: e.target.value })}
              className="w-full px-4 py-3 text-base font-semibold text-[#1C1917] bg-[#FAF8F4] border border-[#DED6C8] rounded-xl focus:outline-none focus:border-[#7A1C32]"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#1C1917] mb-2">
              হিরো বিবরণ (Hero Subtitle)
            </label>
            <textarea
              rows={4}
              maxLength={360}
              value={designForm.heroSubtitle}
              onChange={(e) => onDesignChange({ heroSubtitle: e.target.value })}
              className="w-full px-4 py-3 text-base text-[#1C1917] bg-[#FAF8F4] border border-[#DED6C8] rounded-xl focus:outline-none focus:border-[#7A1C32]"
            />
          </div>
        </div>

        {/* Hero Photo Upload & Studio Gallery */}
        <div className="xl:col-span-5 bg-white border border-[#E5DEC9] rounded-2xl p-6 space-y-5">
          <div>
            <h4 className="text-base font-bold text-[#1C1917]">
              হিরো ব্যানার ছবি
            </h4>
            <p className="text-sm text-[#57534E] mt-0.5">
              মোবাইল গ্যালারি, ক্যামেরা বা স্টুডিওর ছবি থেকে বাছাই করুন
            </p>
          </div>

          <div className="aspect-4/3 w-full rounded-xl overflow-hidden border border-[#DED6C8] bg-[#EFE9DF]">
            <ResilientImage
              src={designForm.heroImage}
              alt="হিরো ব্যানার প্রিভিউ"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="flex flex-wrap gap-2.5">
            <label className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] bg-[#171310] hover:bg-[#7A1C32] text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer">
              {uploadingTarget === 'hero' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
              <span>গ্যালারি থেকে আপলোড</span>
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  onHeroImageUpload(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>

            <label className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] bg-[#FAF8F4] hover:bg-[#EFE9DF] text-[#1C1917] border border-[#DED6C8] text-sm font-semibold rounded-xl transition-colors cursor-pointer">
              <Camera className="w-4 h-4" />
              <span>ক্যামেরা</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                onChange={(e) => {
                  onHeroImageUpload(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#78716C] mb-2">
              অথবা স্টুডিও কালেকশন থেকে নির্বাচন করুন:
            </p>
            <div className="grid grid-cols-5 gap-2">
              {AVAILABLE_STUDIO_IMAGES.slice(0, 5).map((img) => {
                const selected = designForm.heroImage === img.url;
                return (
                  <button
                    key={img.url}
                    type="button"
                    onClick={() => onDesignChange({ heroImage: img.url })}
                    title={img.label}
                    className={`aspect-4/3 rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                      selected
                        ? 'border-[#7A1C32] ring-2 ring-[#7A1C32]/20'
                        : 'border-[#E6DFD3] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={img.url}
                      alt={img.label}
                      className="w-full h-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
