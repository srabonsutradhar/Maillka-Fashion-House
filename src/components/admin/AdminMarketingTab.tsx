import { useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Megaphone,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  deleteAdsCollectionAdmin,
  deleteLandingPageAdmin,
  sanitizeSlug,
  saveAdsCollectionAdmin,
  saveLandingPageAdmin,
} from '../../lib/storeSync';
import type {
  AdsCollectionConfig,
  LandingPageConfig,
  Product,
} from '../../types/store';

interface AdminMarketingTabProps {
  products: Product[];
  landingPages: LandingPageConfig[];
  adsCollections: AdsCollectionConfig[];
  isModerator: boolean;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AdminMarketingTab({
  products,
  landingPages,
  adsCollections,
  isModerator,
  onSuccess,
  onError,
}: AdminMarketingTabProps) {

  // Landing Page Form
  const [lpTitle, setLpTitle] = useState('');
  const [lpSlug, setLpSlug] = useState('');
  const [lpHeadline, setLpHeadline] = useState('');
  const [lpSubheadline, setLpSubheadline] = useState('');
  const [lpProductId, setLpProductId] = useState(products[0]?.id || '');
  const [lpVideoUrl, setLpVideoUrl] = useState('');
  const [lpBenefits, setLpBenefits] = useState('১০০% অরিজিনাল পণ্য\nসারাদেশে ক্যাশ অন ডেলিভারি\nপছন্দ না হলে রিটার্ন সুবিধা');
  const [lpCtaText, setLpCtaText] = useState('এখনই অর্ডার করুন');
  const [savingLp, setSavingLp] = useState(false);

  // Ads Collection Form
  const [adsTitle, setAdsTitle] = useState('');
  const [adsSlug, setAdsSlug] = useState('');
  const [adsSubtitle, setAdsSubtitle] = useState('');
  const [adsSelectedIds, setAdsSelectedIds] = useState<string[]>([]);
  const [savingAds, setSavingAds] = useState(false);

  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const copyLink = async (path: string) => {
    const full = `${window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(full);
      setCopiedSlug(path);
      onSuccess(`লিংক কপি হয়েছে: ${full}`);
      setTimeout(() => setCopiedSlug(null), 2000);
    } catch {
      onSuccess(full);
    }
  };

  const handleSaveLp = async (e: FormEvent) => {
    e.preventDefault();
    const chosen = products.find((p) => p.id === lpProductId) || products[0];
    if (!lpTitle.trim() || !lpHeadline.trim() || !chosen) {
      onError('শিরোনাম, হেডলাইন এবং একটি পণ্য নির্বাচন করুন।');
      return;
    }
    setSavingLp(true);
    try {
      const slug = await saveLandingPageAdmin({
        slug: sanitizeSlug(lpSlug || lpTitle),
        title: lpTitle.trim(),
        headline: lpHeadline.trim(),
        subheadline: lpSubheadline.trim(),
        productId: chosen.id,
        heroImage: chosen.image,
        videoUrl: lpVideoUrl.trim() || undefined,
        benefits: lpBenefits.split('\n').map((s) => s.trim()).filter(Boolean),
        faqs: [],
        showReviews: true,
        ctaText: lpCtaText.trim() || 'এখনই অর্ডার করুন',
        published: true,
      });
      setLpTitle('');
      setLpSlug('');
      setLpHeadline('');
      setLpSubheadline('');
      setLpVideoUrl('');
      onSuccess(`ল্যান্ডিং পেজ তৈরি হয়েছে! লিংক: /?lp=${slug}`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ল্যান্ডিং পেজ তৈরি করা যায়নি।');
    } finally {
      setSavingLp(false);
    }
  };

  const handleSaveAds = async (e: FormEvent) => {
    e.preventDefault();
    if (!adsTitle.trim() || adsSelectedIds.length === 0) {
      onError('কালেকশনের নাম এবং অন্তত ১টি পণ্য নির্বাচন করুন।');
      return;
    }
    setSavingAds(true);
    try {
      const slug = await saveAdsCollectionAdmin({
        slug: sanitizeSlug(adsSlug || adsTitle),
        title: adsTitle.trim(),
        subtitle: adsSubtitle.trim() || undefined,
        productIds: adsSelectedIds,
        published: true,
      });
      setAdsTitle('');
      setAdsSlug('');
      setAdsSubtitle('');
      setAdsSelectedIds([]);
      onSuccess(`অ্যাডস কালেকশন তৈরি হয়েছে! লিংক: /?ads=${slug}`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'সংরক্ষণ করা যায়নি।');
    } finally {
      setSavingAds(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-xl font-bold text-[#1C1917] flex items-center gap-2">
          <Megaphone className="w-5 h-5 text-[#7A1C32]" />
          <span>মার্কেটিং ও ল্যান্ডিং পেজ বিল্ডার</span>
        </h3>
        <p className="text-sm text-[#57534E] mt-1">
          কোড ছাড়াই এক-পেজ প্রোমো ল্যান্ডিং পেজ ও অ্যাডস কালেকশন তৈরি করুন।
        </p>
      </div>

      {/* Landing Page Builder */}
      <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 space-y-4">
        <h4 className="text-base font-bold text-[#1C1917]">
          নো-কোড ল্যান্ডিং পেজ বিল্ডার (/?lp=slug)
        </h4>
        <form onSubmit={handleSaveLp} className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            type="text"
            required
            value={lpTitle}
            onChange={(e) => setLpTitle(e.target.value)}
            placeholder="পেজের নাম (যেমন: জামদানি ঈদ অফার) *"
            className="px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl"
          />
          <input
            type="text"
            value={lpSlug}
            onChange={(e) => setLpSlug(e.target.value)}
            placeholder="লিংক স্লাগ (ইংরেজি, যেমন: jamdani-eid)"
            className="px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl font-mono"
          />
          <input
            type="text"
            required
            value={lpHeadline}
            onChange={(e) => setLpHeadline(e.target.value)}
            placeholder="বড় হেডলাইন (যেমন: প্রিমিয়াম ঢাকাই জামদানি ৩০% ছাড়) *"
            className="px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl md:col-span-2"
          />
          <select
            value={lpProductId}
            onChange={(e) => setLpProductId(e.target.value)}
            className="px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} (৳{p.price})
              </option>
            ))}
          </select>
          <input
            type="text"
            value={lpVideoUrl}
            onChange={(e) => setLpVideoUrl(e.target.value)}
            placeholder="YouTube ভিডিও লিংক (ঐচ্ছিক)"
            className="px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl"
          />
          <textarea
            rows={2}
            value={lpSubheadline}
            onChange={(e) => setLpSubheadline(e.target.value)}
            placeholder="সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)"
            className="px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl md:col-span-2"
          />
          <textarea
            rows={3}
            value={lpBenefits}
            onChange={(e) => setLpBenefits(e.target.value)}
            placeholder="প্রতি লাইনে ১টি করে সুবিধা লিখুন"
            className="px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl md:col-span-2"
          />
          <input
            type="text"
            value={lpCtaText}
            onChange={(e) => setLpCtaText(e.target.value)}
            placeholder="অর্ডার বাটনের লেখা"
            className="px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl"
          />
          <button
            type="submit"
            disabled={savingLp}
            className="py-2 px-4 bg-[#7A1C32] hover:bg-[#5E1425] text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> ল্যান্ডিং পেজ পাবলিশ করুন
          </button>
        </form>

        {landingPages.length > 0 && (
          <div className="space-y-2 pt-3 border-t border-[#EFE9DF]">
            {landingPages.map((lp) => {
              const relUrl = `/?lp=${lp.slug}`;
              return (
                <div
                  key={lp.slug}
                  className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF8F4] border border-[#EFE9DF] text-xs"
                >
                  <div>
                    <p className="font-bold text-[#1C1917]">{lp.title}</p>
                    <p className="font-mono text-[#7A1C32]">{relUrl}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void copyLink(relUrl)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#DED6C8] font-semibold cursor-pointer"
                    >
                      {copiedSlug === relUrl ? <Check className="w-3.5 h-3.5 text-[#166534]" /> : <Copy className="w-3.5 h-3.5" />}
                      লিংক কপি
                    </button>
                    {!isModerator && (
                      <button
                        type="button"
                        onClick={() =>
                          void deleteLandingPageAdmin(lp.slug)
                            .then(() => onSuccess('ল্যান্ডিং পেজ মুছে ফেলা হয়েছে।'))
                            .catch((err) => onError(err instanceof Error ? err.message : 'মুছা যায়নি'))
                        }
                        className="p-1.5 text-[#78716C] hover:text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Ads Collection Builder */}
      <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 space-y-4">
        <h4 className="text-base font-bold text-[#1C1917]">
          অ্যাডস কালেকশন পেজ (/?ads=slug)
        </h4>
        <form onSubmit={handleSaveAds} className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={adsTitle}
              onChange={(e) => setAdsTitle(e.target.value)}
              placeholder="কালেকশনের নাম (যেমন: বেস্ট সেলার কম্বো) *"
              className="px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl"
            />
            <input
              type="text"
              value={adsSlug}
              onChange={(e) => setAdsSlug(e.target.value)}
              placeholder="স্লাগ (যেমন: best-combo)"
              className="px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl font-mono"
            />
          </div>
          <input
            type="text"
            value={adsSubtitle}
            onChange={(e) => setAdsSubtitle(e.target.value)}
            placeholder="সংক্ষিপ্ত সাবটাইটেল (ঐচ্ছিক)"
            className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl"
          />
          <div className="max-h-40 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-2 rounded-xl bg-[#FAF8F4] border border-[#EFE9DF]">
            {products.map((p) => {
              const checked = adsSelectedIds.includes(p.id);
              return (
                <label
                  key={p.id}
                  className="flex items-center gap-2 text-xs px-2 py-1 rounded hover:bg-white cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setAdsSelectedIds((prev) =>
                        checked ? prev.filter((id) => id !== p.id) : [...prev, p.id],
                      )
                    }
                  />
                  <span className="truncate">{p.name}</span>
                </label>
              );
            })}
          </div>
          <button
            type="submit"
            disabled={savingAds}
            className="px-5 py-2.5 bg-[#171310] hover:bg-[#7A1C32] text-white text-sm font-semibold rounded-xl cursor-pointer"
          >
            কালেকশন তৈরি করুন
          </button>
        </form>

        {adsCollections.length > 0 && (
          <div className="space-y-2 pt-3 border-t border-[#EFE9DF]">
            {adsCollections.map((col) => {
              const relUrl = `/?ads=${col.slug}`;
              return (
                <div
                  key={col.slug}
                  className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF8F4] border border-[#EFE9DF] text-xs"
                >
                  <div>
                    <p className="font-bold text-[#1C1917]">
                      {col.title} ({col.productIds.length} পণ্য)
                    </p>
                    <p className="font-mono text-[#7A1C32]">{relUrl}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void copyLink(relUrl)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#DED6C8] font-semibold cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" /> লিংক কপি
                    </button>
                    {!isModerator && (
                      <button
                        type="button"
                        onClick={() =>
                          void deleteAdsCollectionAdmin(col.slug)
                            .then(() => onSuccess('অ্যাডস কালেকশন মুছে ফেলা হয়েছে।'))
                            .catch((err) => onError(err instanceof Error ? err.message : 'মুছা যায়নি'))
                        }
                        className="p-1.5 text-[#78716C] hover:text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
