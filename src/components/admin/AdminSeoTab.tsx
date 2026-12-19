import { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { DEFAULT_DESIGN_SETTINGS } from '../../data/products';
import type { StoreDesignSettings } from '../../types/store';

interface AdminSeoTabProps {
  designForm: StoreDesignSettings;
  onDesignChange: (patch: Partial<StoreDesignSettings>) => void;
  onResetSeoDefaults: () => void;
}

function extractVerificationToken(raw: string): string {
  const trimmed = raw.trim();
  const match = /content\s*=\s*["']([^"']+)["']/i.exec(trimmed);
  return (match ? match[1] : trimmed).trim();
}

export function AdminSeoTab({
  designForm,
  onDesignChange,
  onResetSeoDefaults,
}: AdminSeoTabProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://mallikafashion.com';

  const siteUrl = `${origin}/`;
  const sitemapUrl = `${origin}/sitemap.xml`;
  const robotsUrl = `${origin}/robots.txt`;

  const seoTitle = designForm.seoTitle ?? DEFAULT_DESIGN_SETTINGS.seoTitle ?? '';
  const seoDescription =
    designForm.seoDescription ?? DEFAULT_DESIGN_SETTINGS.seoDescription ?? '';
  const seoKeywords =
    designForm.seoKeywords ?? DEFAULT_DESIGN_SETTINGS.seoKeywords ?? '';
  const googleToken = extractVerificationToken(
    designForm.googleSiteVerification || '',
  );
  const googleFile = (designForm.googleVerificationFile || '').trim();

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="bg-white border border-[#E5DEC9] rounded-2xl p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFE9DF] pb-4">
          <div>
            <h3 className="text-lg font-bold text-[#1C1917] flex items-center gap-2">
              <Search className="w-5 h-5 text-[#7A1C32]" />
              <span>গুগল সার্চ কনসোল ও SEO সেটআপ</span>
            </h3>
            <p className="text-sm text-[#57534E] mt-1">
              গুগল সার্চে আপনার দোকানের নাম ও পণ্যগুলো খুঁজে পেতে Google Search Console ভেরিফিকেশন, টাইটেল এবং সাইটম্যাপ এখান থেকে নিয়ন্ত্রণ করুন।
            </p>
          </div>
          <button
            type="button"
            onClick={onResetSeoDefaults}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#57534E] bg-[#FAF8F4] hover:bg-[#EFE9DF] border border-[#DED6C8] rounded-xl cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>ডিফল্ট রিসেট</span>
          </button>
        </div>

        {/* Live Google Search Snippet Preview */}
        <div className="rounded-xl border border-[#E5DEC9] bg-[#FAF8F4] p-4 sm:p-5 space-y-1.5">
          <p className="text-[11px] font-bold uppercase text-[#78716C] mb-2">
            গুগল সার্চ রেজাল্ট প্রিভিউ (Google Preview)
          </p>
          <p className="text-xs text-[#166534] truncate">{siteUrl}</p>
          <p className="text-base sm:text-lg font-semibold text-[#1A0DAB] leading-snug">
            {seoTitle.trim() || DEFAULT_DESIGN_SETTINGS.seoTitle}
          </p>
          <p className="text-xs sm:text-sm text-[#4D5156] leading-relaxed line-clamp-2">
            {seoDescription.trim() || DEFAULT_DESIGN_SETTINGS.seoDescription}
          </p>
        </div>

        {/* Google Search Console Verification Inputs */}
        <div className="rounded-xl border border-[#E5DEC9] bg-[#FFFDF9] p-4 sm:p-5 space-y-4">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#7A1C32] shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-bold text-[#1C1917]">
                Google Search Console ভেরিফিকেশন
              </h4>
              <p className="text-xs text-[#57534E] mt-0.5">
                Search Console থেকে পাওয়া HTML tag (অথবা কোড) পেস্ট করে উপরে <strong>লাইভ পাবলিশ করুন</strong> চাপুন। সাথে সাথেই মূল পেজের {'<head>'} অংশে যুক্ত হয়ে যাবে।
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="seo-google-verification-tag"
                className="block text-xs font-semibold text-[#57534E]"
              >
                ১. HTML Tag ভেরিফিকেশন কোড (google-site-verification)
              </label>
              <input
                id="seo-google-verification-tag"
                type="text"
                maxLength={220}
                value={designForm.googleSiteVerification || ''}
                onChange={(e) =>
                  onDesignChange({
                    googleSiteVerification: extractVerificationToken(
                      e.target.value,
                    ).slice(0, 120),
                  })
                }
                placeholder='যেমন: AbCdEf123456... অথবা সম্পূর্ণ <meta name="google-site-verification" ...> ট্যাগ'
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DED6C8] rounded-xl text-[#1C1917] focus:outline-none focus:border-[#7A1C32]"
              />
              {googleToken && (
                <p className="text-xs text-[#166534] font-medium break-all">
                  সক্রিয় কোড: {googleToken}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="seo-google-verification-file"
                className="block text-xs font-semibold text-[#57534E]"
              >
                ২. অথবা HTML ফাইলের নাম (ঐচ্ছিক)
              </label>
              <input
                id="seo-google-verification-file"
                type="text"
                maxLength={80}
                value={designForm.googleVerificationFile || ''}
                onChange={(e) =>
                  onDesignChange({
                    googleVerificationFile: e.target.value.trim().replace(/^\/+/, ''),
                  })
                }
                placeholder="যেমন: google1234567890abcdef.html"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DED6C8] rounded-xl text-[#1C1917] focus:outline-none focus:border-[#7A1C32]"
              />
              {googleFile &&
                !/^google[a-zA-Z0-9_-]{1,64}\.html$/.test(googleFile) && (
                  <p className="text-xs text-[#B91C1C]">
                    সঠিক ফরম্যাট লিখুন (যেমন: google1234abcd.html)
                  </p>
                )}
            </div>
          </div>
        </div>

        {/* Page Title, Meta Description & Keywords */}
        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="seo-page-title"
                className="text-xs font-semibold text-[#57534E]"
              >
                সার্চ টাইটেল (SEO Page Title — ৩০ থেকে ৬০ অক্ষর উত্তম)
              </label>
              <span className="text-xs text-[#78716C] tabular-nums">
                {seoTitle.length}/90
              </span>
            </div>
            <input
              id="seo-page-title"
              type="text"
              maxLength={90}
              value={seoTitle}
              onChange={(e) => onDesignChange({ seoTitle: e.target.value })}
              placeholder="Mallika Fashion House A to Z – Online Marketplace Bangladesh"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl text-[#1C1917] focus:outline-none focus:border-[#7A1C32]"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="seo-meta-description"
                className="text-xs font-semibold text-[#57534E]"
              >
                সার্চ বিবরণ (Meta Description — ১২০ থেকে ১৬০ অক্ষর উত্তম)
              </label>
              <span className="text-xs text-[#78716C] tabular-nums">
                {seoDescription.length}/220
              </span>
            </div>
            <textarea
              id="seo-meta-description"
              rows={3}
              maxLength={220}
              value={seoDescription}
              onChange={(e) => onDesignChange({ seoDescription: e.target.value })}
              placeholder="Shop handwoven Dhakai Jamdani sarees, embroidered 3-piece sets, Panjabis, cotton tees..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl text-[#1C1917] focus:outline-none focus:border-[#7A1C32]"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="seo-keywords"
                className="text-xs font-semibold text-[#57534E]"
              >
                কীওয়ার্ড (বাংলা ও ইংরেজি নাম — কমা দিয়ে আলাদা করুন)
              </label>
              <span className="text-xs text-[#78716C] tabular-nums">
                {seoKeywords.length}/300
              </span>
            </div>
            <textarea
              id="seo-keywords"
              rows={2}
              maxLength={300}
              value={seoKeywords}
              onChange={(e) => onDesignChange({ seoKeywords: e.target.value })}
              placeholder="Mallika Fashion House A to Z, মল্লিকা ফ্যাশন হাউস A to Z, Jamdani..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl text-[#1C1917] focus:outline-none focus:border-[#7A1C32]"
            />
          </div>
        </div>
      </div>

      {/* Sitemap, Robots.txt & Step-by-Step Google Search Console Instructions */}
      <div className="bg-white border border-[#E5DEC9] rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#7A1C32]" />
              <span>সাইটম্যাপ, রোবটস ও গুগলে সাবমিট করার ধাপ</span>
            </h4>
            <p className="text-xs text-[#57534E] mt-0.5">
              অটোমেটিক <code className="px-1 py-0.5 rounded bg-[#FAF8F4]">sitemap.xml</code>,{' '}
              <code className="px-1 py-0.5 rounded bg-[#FAF8F4]">robots.txt</code> এবং Schema.org JSON-LD সার্ভার থেকে তৈরি করা আছে।
            </p>
          </div>
          <a
            href="https://search.google.com/search-console"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#7A1C32] hover:bg-[#5E1425] rounded-xl transition-colors"
          >
            <span>Google Search Console খুলুন</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            { key: 'site', label: 'ওয়েবসাইট URL (Property)', url: siteUrl, href: siteUrl },
            { key: 'sitemap', label: 'XML সাইটম্যাপ (Sitemap)', url: sitemapUrl, href: '/sitemap.xml' },
            { key: 'robots', label: 'Robots.txt ফাইল', url: robotsUrl, href: '/robots.txt' },
          ].map((item) => (
            <div
              key={item.key}
              className="p-3.5 rounded-xl bg-[#FAF8F4] border border-[#E5DEC9] space-y-2"
            >
              <p className="text-xs font-semibold text-[#57534E]">{item.label}</p>
              <p className="text-xs font-mono text-[#1C1917] truncate" title={item.url}>
                {item.url}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopy(item.key, item.url)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-white border border-[#DED6C8] hover:bg-[#EFE9DF] rounded-lg cursor-pointer"
                >
                  {copiedKey === item.key ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#166534]" />
                      <span className="text-[#166534]">কপি হয়েছে</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>কপি</span>
                    </>
                  )}
                </button>
                <a
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#7A1C32] hover:underline"
                >
                  <span>দেখুন</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ))}
        </div>

        <ol className="list-decimal list-inside space-y-1.5 text-xs sm:text-sm text-[#57534E] bg-[#FAF8F4] border border-[#E5DEC9] rounded-xl p-4 leading-relaxed">
          <li>
            উপরের <strong>Google Search Console খুলুন</strong> বাটনে ক্লিক করে{' '}
            <strong>URL prefix</strong> ঘরে আপনার লাইভ ওয়েবসাইট URL পেস্ট করুন (বিশেষ করে পাবলিশড/শেয়ারড ডোমেইন)।
          </li>
          <li>
            ভেরিফিকেশন মেথড হিসেবে <strong>HTML tag</strong> সিলেক্ট করে{' '}
            <code className="px-1 py-0.5 rounded bg-white">content=&quot;...&quot;</code> কোডটি উপরের{' '}
            <strong>HTML Tag ভেরিফিকেশন কোড</strong> ঘরে বসান।
          </li>
          <li>
            অ্যাডমিন প্যানেলের উপরের <strong>লাইভ পাবলিশ করুন</strong> বাটনে ক্লিক করে সেভ করুন, তারপর Search Console-এ গিয়ে{' '}
            <strong>Verify</strong> চাপুন।
          </li>
          <li>
            ভেরিফাই সম্পন্ন হলে Search Console-এর বাম পাশের <strong>Sitemaps</strong> অপশনে গিয়ে{' '}
            <code className="px-1 py-0.5 rounded bg-white">sitemap.xml</code> লিখে সাবমিট করুন যাতে সব পণ্য গুগলে ইনডেক্স হয়।
          </li>
        </ol>
      </div>
    </div>
  );
}
