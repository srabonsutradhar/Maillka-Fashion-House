import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  PackageX,
  Plus,
  Search,
  Sparkles,
  Trash2,
  TrendingDown,
} from 'lucide-react';
import { formatBDT } from '../../data/products';
import { DEFAULT_SYNONYM_GROUPS } from '../../lib/smartSearch';
import {
  deleteMissingSearchAdmin,
  deleteSearchSynonymAdmin,
  saveSearchSynonymAdmin,
} from '../../lib/storeSync';
import type {
  MissingSearchLog,
  Product,
  SearchSynonymEntry,
  StoredOrder,
} from '../../types/store';

interface AdminSmartStockSearchTabProps {
  products: Product[];
  orders: StoredOrder[];
  synonyms: SearchSynonymEntry[];
  missingSearches: MissingSearchLog[];
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AdminSmartStockSearchTab({
  products,
  orders,
  synonyms,
  missingSearches,
  onSuccess,
  onError,
}: AdminSmartStockSearchTabProps) {
  const [subTab, setSubTab] = useState<'stock' | 'search'>('stock');
  const [keyword, setKeyword] = useState('');
  const [matchesText, setMatchesText] = useState('');
  const [saving, setSaving] = useState(false);

  const stockInsights = useMemo(() => {
    const thirtyDaysAgo = Date.now() - 30 * 86400_000;
    const qtyMap = new Map<string, number>();

    orders
      .filter(
        (o) =>
          !o.deletedAtMs &&
          o.status !== 'বাতিল' &&
          o.status !== 'রিটার্ন' &&
          (o.createdAtMs || 0) >= thirtyDaysAgo,
      )
      .forEach((o) => {
        o.items.forEach((i) => {
          qtyMap.set(i.productId, (qtyMap.get(i.productId) || 0) + i.quantity);
        });
      });

    const outOfStock = products.filter((p) =>
      (p.stockStatus || '').toLowerCase().includes('শেষ'),
    );
    const lowStock = products.filter((p) =>
      (p.stockStatus || '').toLowerCase().includes('সীমিত'),
    );
    const fastMoving = products
      .map((p) => ({
        product: p,
        sold30d: qtyMap.get(p.id) || 0,
        dailyVelocity: (qtyMap.get(p.id) || 0) / 30,
        suggestedRestock: Math.max(5, Math.ceil(((qtyMap.get(p.id) || 0) / 30) * 14)),
      }))
      .filter((x) => x.sold30d > 0)
      .sort((a, b) => b.sold30d - a.sold30d);

    const deadStock = products.filter((p) => (qtyMap.get(p.id) || 0) === 0 && p.published !== false);

    return { outOfStock, lowStock, fastMoving, deadStock };
  }, [products, orders]);

  const handleAddSynonym = async (e: FormEvent) => {
    e.preventDefault();
    const matches = matchesText
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean);
    if (!keyword.trim() || matches.length === 0) {
      onError('মূল শব্দ এবং কমা দিয়ে সমার্থক শব্দ লিখুন।');
      return;
    }
    setSaving(true);
    try {
      await saveSearchSynonymAdmin({ keyword: keyword.trim(), matches });
      setKeyword('');
      setMatchesText('');
      onSuccess('নতুন সার্চ সমার্থক শব্দ যুক্ত হয়েছে!');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'সংরক্ষণ করা যায়নি।');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold text-[#1C1917] flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#7A1C32]" />
            <span>স্মার্ট স্টক ও সার্চ ডিকশনারি</span>
          </h3>
          <p className="text-sm text-[#57534E] mt-1">
            রিস্টক সাজেশন, ডেড স্টক, Banglish সার্চ সমার্থক শব্দ এবং ক্রেতাদের না-পাওয়া সার্চ দেখুন।
          </p>
        </div>

        <div className="flex gap-1.5 bg-white border border-[#E5DEC9] rounded-xl p-1">
          <button
            type="button"
            onClick={() => setSubTab('stock')}
            className={`px-4 py-2 text-xs font-bold rounded-lg cursor-pointer ${
              subTab === 'stock' ? 'bg-[#7A1C32] text-white' : 'text-[#57534E]'
            }`}
          >
            স্মার্ট স্টক রিপোর্ট
          </button>
          <button
            type="button"
            onClick={() => setSubTab('search')}
            className={`px-4 py-2 text-xs font-bold rounded-lg cursor-pointer ${
              subTab === 'search' ? 'bg-[#7A1C32] text-white' : 'text-[#57534E]'
            }`}
          >
            সার্চ সমার্থক ও মিসিং সার্চ
          </button>
        </div>
      </div>

      {subTab === 'stock' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA]">
              <p className="text-xs font-semibold text-[#991B1B] flex items-center gap-1">
                <PackageX className="w-4 h-4" /> স্টক শেষ
              </p>
              <p className="text-2xl font-bold text-[#991B1B] tabular-nums mt-1">
                {stockInsights.outOfStock.length}টি
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A]">
              <p className="text-xs font-semibold text-[#92400E] flex items-center gap-1">
                <AlertTriangle className="w-4 h-4" /> সীমিত স্টক
              </p>
              <p className="text-2xl font-bold text-[#92400E] tabular-nums mt-1">
                {stockInsights.lowStock.length}টি
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-[#F0FDF4] border border-[#86EFAC]">
              <p className="text-xs font-semibold text-[#166534]">দ্রুত বিক্রিত (৩০ দিন)</p>
              <p className="text-2xl font-bold text-[#166534] tabular-nums mt-1">
                {stockInsights.fastMoving.length}টি
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-[#E5DEC9]">
              <p className="text-xs font-semibold text-[#57534E] flex items-center gap-1">
                <TrendingDown className="w-4 h-4" /> ধীর / ডেড স্টক
              </p>
              <p className="text-2xl font-bold text-[#1C1917] tabular-nums mt-1">
                {stockInsights.deadStock.length}টি
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 space-y-3">
              <h4 className="text-base font-bold text-[#1C1917]">
                ৩০ দিনের বিক্রির গতি ও রিস্টক সাজেশন
              </h4>
              {stockInsights.fastMoving.length === 0 ? (
                <p className="text-sm text-[#78716C]">গত ৩০ দিনে কোনো বিক্রয় ডেটা নেই।</p>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {stockInsights.fastMoving.map(({ product, sold30d, dailyVelocity, suggestedRestock }) => (
                    <div
                      key={product.id}
                      className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF8F4] border border-[#EFE9DF] text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-[#1C1917] truncate">{product.name}</p>
                        <p className="text-[#78716C] tabular-nums">
                          বিক্রি: {sold30d} পিস • দৈনিক ~{dailyVelocity.toFixed(1)} পিস
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-[#DCFCE7] text-[#166534] font-bold shrink-0 tabular-nums">
                        রিস্টক: {suggestedRestock} পিস
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 space-y-3">
              <h4 className="text-base font-bold text-[#1C1917]">
                ধীর / ডেড স্টক (৩০ দিনে বিক্রি নেই)
              </h4>
              {stockInsights.deadStock.length === 0 ? (
                <p className="text-sm text-[#166534]">চমৎকার! কোনো ডেড স্টক নেই।</p>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {stockInsights.deadStock.slice(0, 20).map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF8F4] border border-[#EFE9DF] text-xs"
                    >
                      <span className="font-semibold text-[#1C1917] truncate">{p.name}</span>
                      <span className="text-[#78716C] font-semibold tabular-nums shrink-0">
                        {formatBDT(p.price, 'bn')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <form
            onSubmit={handleAddSynonym}
            className="bg-white border border-[#E5DEC9] rounded-2xl p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
          >
            <div className="md:col-span-4">
              <label className="block text-xs font-semibold text-[#57534E] mb-1">
                মূল শব্দ (Bangla / English) *
              </label>
              <input
                type="text"
                required
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="যেমন: sharee বা পাঞ্জাবি"
                className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl"
              />
            </div>
            <div className="md:col-span-6">
              <label className="block text-xs font-semibold text-[#57534E] mb-1">
                সমার্থক শব্দসমূহ (কমা দিয়ে আলাদা করুন) *
              </label>
              <input
                type="text"
                required
                value={matchesText}
                onChange={(e) => setMatchesText(e.target.value)}
                placeholder="যেমন: saree, শাড়ি, sari, jamdani"
                className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="md:col-span-2 py-2 px-4 bg-[#7A1C32] hover:bg-[#5E1425] text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> যুক্ত করুন
            </button>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 space-y-3">
              <h4 className="text-base font-bold text-[#1C1917]">
                কাস্টম সমার্থক শব্দ ({synonyms.length})
              </h4>
              <p className="text-xs text-[#78716C]">
                সিস্টেমে আগে থেকেই {DEFAULT_SYNONYM_GROUPS.length}টি বাংলা/Banglish গ্রুপ চালু আছে। এখানে অতিরিক্ত শব্দ যোগ করতে পারবেন।
              </p>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {synonyms.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF8F4] border border-[#EFE9DF] text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-[#7A1C32]">{s.keyword}</span>
                      <span className="text-[#78716C]"> → {s.matches.join(', ')}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void deleteSearchSynonymAdmin(s.id)
                          .then(() => onSuccess('সমার্থক শব্দটি মুছে ফেলা হয়েছে।'))
                          .catch((err) => onError(err instanceof Error ? err.message : 'মুছা যায়নি'))
                      }
                      className="p-1.5 text-[#78716C] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 space-y-3">
              <h4 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
                <Search className="w-4 h-4 text-[#7A1C32]" />
                ক্রেতারা খুঁজে পাননি ({missingSearches.length})
              </h4>
              {missingSearches.length === 0 ? (
                <p className="text-sm text-[#78716C]">এখনো কোনো মিসিং সার্চ রেকর্ড হয়নি।</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {missingSearches.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF8F4] border border-[#EFE9DF] text-xs"
                    >
                      <span className="font-semibold text-[#1C1917] truncate">“{m.query}”</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] font-bold tabular-nums">
                          {m.count} বার
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void deleteMissingSearchAdmin(m.id).catch(() => {})
                          }
                          className="p-1 text-[#78716C] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
