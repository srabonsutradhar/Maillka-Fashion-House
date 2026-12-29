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
      (p.stockStatus || '').toLowerCase().includes('Ended'),
    );
    const lowStock = products.filter((p) =>
      (p.stockStatus || '').toLowerCase().includes('Limited'),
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
      onError('Enter the main keyword and synonyms separated by commas.');
      return;
    }
    setSaving(true);
    try {
      await saveSearchSynonymAdmin({ keyword: keyword.trim(), matches });
      setKeyword('');
      setMatchesText('');
      onSuccess('New search synonym added!');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not save.');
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
            <span>Smart Stock & Search Dictionary</span>
          </h3>
          <p className="text-sm text-[#57534E] mt-1">
            Restock suggestions, dead stock, Banglish View search synonyms and customer missed searches.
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
            Smart Stock Report
          </button>
          <button
            type="button"
            onClick={() => setSubTab('search')}
            className={`px-4 py-2 text-xs font-bold rounded-lg cursor-pointer ${
              subTab === 'search' ? 'bg-[#7A1C32] text-white' : 'text-[#57534E]'
            }`}
          >
            Search Synonyms & Missing Searches
          </button>
        </div>
      </div>

      {subTab === 'stock' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA]">
              <p className="text-xs font-semibold text-[#991B1B] flex items-center gap-1">
                <PackageX className="w-4 h-4" /> Out of Stock
              </p>
              <p className="text-2xl font-bold text-[#991B1B] tabular-nums mt-1">
                {stockInsights.outOfStock.length}items
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A]">
              <p className="text-xs font-semibold text-[#92400E] flex items-center gap-1">
                <AlertTriangle className="w-4 h-4" /> Low Stock
              </p>
              <p className="text-2xl font-bold text-[#92400E] tabular-nums mt-1">
                {stockInsights.lowStock.length}items
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-[#F0FDF4] border border-[#86EFAC]">
              <p className="text-xs font-semibold text-[#166534]">Fast selling (30 days)</p>
              <p className="text-2xl font-bold text-[#166534] tabular-nums mt-1">
                {stockInsights.fastMoving.length}items
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-[#E5DEC9]">
              <p className="text-xs font-semibold text-[#57534E] flex items-center gap-1">
                <TrendingDown className="w-4 h-4" /> Slow / Dead Stock
              </p>
              <p className="text-2xl font-bold text-[#1C1917] tabular-nums mt-1">
                {stockInsights.deadStock.length}items
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 space-y-3">
              <h4 className="text-base font-bold text-[#1C1917]">
                30-day sales velocity and restock suggestions
              </h4>
              {stockInsights.fastMoving.length === 0 ? (
                <p className="text-sm text-[#78716C]">No sales data for the last 30 days.</p>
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
                          Sales: {sold30d} pcs • Daily ~{dailyVelocity.toFixed(1)} pcs
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-[#DCFCE7] text-[#166534] font-bold shrink-0 tabular-nums">
                        Restock: {suggestedRestock} pcs
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 space-y-3">
              <h4 className="text-base font-bold text-[#1C1917]">
                Slow / Dead Stock (no sales in 30 days)
              </h4>
              {stockInsights.deadStock.length === 0 ? (
                <p className="text-sm text-[#166534]">Wonderful! No dead stock.</p>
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
                Main keyword (Bangla / English) *
              </label>
              <input
                type="text"
                required
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="e.g.: sharee or Panjabi"
                className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl"
              />
            </div>
            <div className="md:col-span-6">
              <label className="block text-xs font-semibold text-[#57534E] mb-1">
                Synonyms (separated by commas) *
              </label>
              <input
                type="text"
                required
                value={matchesText}
                onChange={(e) => setMatchesText(e.target.value)}
                placeholder="e.g.: saree, Saree, sari, jamdani"
                className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="md:col-span-2 py-2 px-4 bg-[#7A1C32] hover:bg-[#5E1425] text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add
            </button>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 space-y-3">
              <h4 className="text-base font-bold text-[#1C1917]">
                Custom Synonyms ({synonyms.length})
              </h4>
              <p className="text-xs text-[#78716C]">
                Already pre-set in the system {DEFAULT_SYNONYM_GROUPS.length}Bangla groups active./Banglish group is active. You can add extra words here.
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
                          .then(() => onSuccess('The synonym has been deleted.'))
                          .catch((err) => onError(err instanceof Error ? err.message : 'Could not delete'))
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
                Not found by customers ({missingSearches.length})
              </h4>
              {missingSearches.length === 0 ? (
                <p className="text-sm text-[#78716C]">No missing search records yet.</p>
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
                          {m.count} Bar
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
