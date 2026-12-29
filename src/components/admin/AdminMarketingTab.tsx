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
  const [lpBenefits, setLpBenefits] = useState('100% Original Products\nCash on Delivery Nationwide\nEasy Returns if Unsatisfied');
  const [lpCtaText, setLpCtaText] = useState('Order Now');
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
      onSuccess(`Link Copied: ${full}`);
      setTimeout(() => setCopiedSlug(null), 2000);
    } catch {
      onSuccess(full);
    }
  };

  const handleSaveLp = async (e: FormEvent) => {
    e.preventDefault();
    const chosen = products.find((p) => p.id === lpProductId) || products[0];
    if (!lpTitle.trim() || !lpHeadline.trim() || !chosen) {
      onError('Select a title, headline, and a product.');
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
        ctaText: lpCtaText.trim() || 'Order Now',
        published: true,
      });
      setLpTitle('');
      setLpSlug('');
      setLpHeadline('');
      setLpSubheadline('');
      setLpVideoUrl('');
      onSuccess(`Landing page created! Link: /?lp=${slug}`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not create landing page.');
    } finally {
      setSavingLp(false);
    }
  };

  const handleSaveAds = async (e: FormEvent) => {
    e.preventDefault();
    if (!adsTitle.trim() || adsSelectedIds.length === 0) {
      onError('Select a collection name and at least 1 product.');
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
      onSuccess(`Ads collection created! Link: /?ads=${slug}`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setSavingAds(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-xl font-bold text-[#1C1917] flex items-center gap-2">
          <Megaphone className="w-5 h-5 text-[#7A1C32]" />
          <span>Marketing & Landing Page Builder</span>
        </h3>
        <p className="text-sm text-[#57534E] mt-1">
          Create one-page promo landing pages and ads collections without code.
        </p>
      </div>

      {/* Landing Page Builder */}
      <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 space-y-4">
        <h4 className="text-base font-bold text-[#1C1917]">
          No-Code Landing Page Builder (/?lp=slug)
        </h4>
        <form onSubmit={handleSaveLp} className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            type="text"
            required
            value={lpTitle}
            onChange={(e) => setLpTitle(e.target.value)}
            placeholder="Page Name (e.g., Jamdani Eid Offer)) *"
            className="px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl"
          />
          <input
            type="text"
            value={lpSlug}
            onChange={(e) => setLpSlug(e.target.value)}
            placeholder="Link Slug (English, e.g.,): jamdani-eid)"
            className="px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl font-mono"
          />
          <input
            type="text"
            required
            value={lpHeadline}
            onChange={(e) => setLpHeadline(e.target.value)}
            placeholder="Main Headline (e.g., Premium Dhakai Jamdani 30% Off)) *"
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
            placeholder="YouTube Video Link (Optional))"
            className="px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl"
          />
          <textarea
            rows={2}
            value={lpSubheadline}
            onChange={(e) => setLpSubheadline(e.target.value)}
            placeholder="Short Description (Optional))"
            className="px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl md:col-span-2"
          />
          <textarea
            rows={3}
            value={lpBenefits}
            onChange={(e) => setLpBenefits(e.target.value)}
            placeholder="Enter one benefit per line"
            className="px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl md:col-span-2"
          />
          <input
            type="text"
            value={lpCtaText}
            onChange={(e) => setLpCtaText(e.target.value)}
            placeholder="Order Button Text"
            className="px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl"
          />
          <button
            type="submit"
            disabled={savingLp}
            className="py-2 px-4 bg-[#7A1C32] hover:bg-[#5E1425] text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Publish Landing Page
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
                      Copy Link
                    </button>
                    {!isModerator && (
                      <button
                        type="button"
                        onClick={() =>
                          void deleteLandingPageAdmin(lp.slug)
                            .then(() => onSuccess('Landing page deleted.'))
                            .catch((err) => onError(err instanceof Error ? err.message : 'Could not delete'))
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
          Ads Collection Page (/?ads=slug)
        </h4>
        <form onSubmit={handleSaveAds} className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={adsTitle}
              onChange={(e) => setAdsTitle(e.target.value)}
              placeholder="Collection Name (e.g., Best Seller Combo)) *"
              className="px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl"
            />
            <input
              type="text"
              value={adsSlug}
              onChange={(e) => setAdsSlug(e.target.value)}
              placeholder="Slug (e.g.,): best-combo)"
              className="px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl font-mono"
            />
          </div>
          <input
            type="text"
            value={adsSubtitle}
            onChange={(e) => setAdsSubtitle(e.target.value)}
            placeholder="Short Subtitle (Optional))"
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
            Create Collection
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
                      {col.title} ({col.productIds.length} Product)
                    </p>
                    <p className="font-mono text-[#7A1C32]">{relUrl}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void copyLink(relUrl)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#DED6C8] font-semibold cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy Link
                    </button>
                    {!isModerator && (
                      <button
                        type="button"
                        onClick={() =>
                          void deleteAdsCollectionAdmin(col.slug)
                            .then(() => onSuccess('Ads collection deleted.'))
                            .catch((err) => onError(err instanceof Error ? err.message : 'Could not delete'))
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
