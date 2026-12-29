import { useMemo, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  DollarSign,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { formatBDT } from '../../data/products';
import {
  addPurchaseEntryToFirestore,
  deletePurchaseEntryFromFirestore,
} from '../../lib/storeSync';
import type { Product, PurchaseEntry, StoredOrder } from '../../types/store';

interface AdminFinanceTabProps {
  user: User;
  orders: StoredOrder[];
  products: Product[];
  purchaseEntries: PurchaseEntry[];
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

const EXPENSE_LABELS: Record<PurchaseEntry['category'], string> = {
  'ad-spend': 'Advertising / Ads Cost',
  packaging: 'Packaging Cost',
  'courier-subsidy': 'Courier Subsidy',
  rent: 'Shop / Warehouse Rent',
  salary: 'Staff Salary',
  'stock-purchase': 'Product Purchase (Stock))',
  'other-expense': 'Other Expenses',
};

type RangeKey = 'today' | '7d' | 'month' | 'all';

export function AdminFinanceTab({
  user,
  orders,
  products,
  purchaseEntries,
  onSuccess,
  onError,
}: AdminFinanceTabProps) {
  const [range, setRange] = useState<RangeKey>('month');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<PurchaseEntry['category']>('ad-spend');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);

  const inRange = (ms: number, dateStr?: string) => {
    if (range === 'all') return true;
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    if (range === 'today') {
      if (dateStr) return dateStr === new Date().toISOString().slice(0, 10);
      return ms >= todayStart;
    }
    if (range === '7d') {
      return ms >= Date.now() - 7 * 86400_000;
    }
    if (dateStr) return dateStr.startsWith(monthPrefix);
    const d = new Date(ms);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` === monthPrefix;
  };

  const summary = useMemo(() => {
    const costById = new Map<string, number>();
    products.forEach((p) => {
      if (typeof p.costPrice === 'number') costById.set(p.id, p.costPrice);
    });

    const filteredOrders = orders.filter(
      (o) => !o.deletedAtMs && o.status !== 'বাতিল' && o.status !== 'রিটার্ন' && inRange(o.createdAtMs || 0),
    );
    const revenue = filteredOrders.reduce((s, o) => s + o.total, 0);
    let cogs = 0;
    let courierPkgCod = 0;

    const productPerf = new Map<
      string,
      { productId: string; name: string; qty: number; revenue: number; cost: number; profit: number }
    >();

    filteredOrders.forEach((o) => {
      courierPkgCod += (o.courierCost || 0) + (o.packagingCost || 0) + (o.codCharge || 0);
      o.items.forEach((item) => {
        const unitCost =
          typeof item.unitCost === 'number' ? item.unitCost : (costById.get(item.productId) ?? 0);
        const lineRev = item.lineTotal ?? item.unitPrice * item.quantity;
        const lineCost = unitCost * item.quantity;
        cogs += lineCost;

        const prev = productPerf.get(item.productId) || {
          productId: item.productId,
          name: item.name,
          qty: 0,
          revenue: 0,
          cost: 0,
          profit: 0,
        };
        prev.qty += item.quantity;
        prev.revenue += lineRev;
        prev.cost += lineCost;
        prev.profit = prev.revenue - prev.cost;
        productPerf.set(item.productId, prev);
      });
    });

    const filteredExpenses = purchaseEntries.filter((e) =>
      inRange(new Date(`${e.date}T12:00:00`).getTime(), e.date),
    );
    const operatingExpense = filteredExpenses
      .filter((e) => e.category !== 'stock-purchase')
      .reduce((s, e) => s + e.amount, 0);
    const stockPurchase = filteredExpenses
      .filter((e) => e.category === 'stock-purchase')
      .reduce((s, e) => s + e.amount, 0);

    const netProfit = revenue - cogs - courierPkgCod - operatingExpense;
    const rankedProducts = Array.from(productPerf.values()).sort((a, b) => b.profit - a.profit);

    return {
      orderCount: filteredOrders.length,
      revenue,
      cogs,
      courierPkgCod,
      operatingExpense,
      stockPurchase,
      netProfit,
      filteredExpenses,
      rankedProducts,
    };
  }, [orders, products, purchaseEntries, range]);

  const handleAddExpense = async (e: FormEvent) => {
    e.preventDefault();
    const numAmt = Number(amount);
    if (!title.trim() || !Number.isFinite(numAmt) || numAmt <= 0) {
      onError('Please provide expense details and the exact amount.');
      return;
    }
    setSaving(true);
    try {
      await addPurchaseEntryToFirestore(
        {
          date,
          title: title.trim(),
          category,
          quantity: 1,
          amount: Math.round(numAmt),
        },
        user.uid,
      );
      setTitle('');
      setAmount('');
      onSuccess('Expense successfully added to the ledger.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not save expense.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold text-[#1C1917] flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-[#7A1C32]" />
            <span>Expenses and Net Profit/Loss (True P&L)</span>
          </h3>
          <p className="text-sm text-[#57534E] mt-1">
            View actual profit and loss after deducting all costs including product purchase price, courier/packaging, and advertising.
          </p>
        </div>

        <div className="flex gap-1.5 bg-white border border-[#E5DEC9] rounded-xl p-1">
          {(
            [
              ['today', 'Today'],
              ['7d', '7 Days'],
              ['month', 'Current Month'],
              ['all', 'All Time'],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setRange(k)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                range === k ? 'bg-[#7A1C32] text-white' : 'text-[#57534E] hover:bg-[#FAF8F4]'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* P&L Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-[#E5DEC9]">
          <p className="text-xs text-[#78716C]">Total Sales ({summary.orderCount}Orders)</p>
          <p className="text-xl font-bold text-[#1C1917] tabular-nums mt-1">
            {formatBDT(summary.revenue, 'bn')}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-[#E5DEC9]">
          <p className="text-xs text-[#78716C]">Product Cost (COGS)</p>
          <p className="text-xl font-bold text-[#57534E] tabular-nums mt-1">
            {formatBDT(summary.cogs, 'bn')}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-[#E5DEC9]">
          <p className="text-xs text-[#78716C]">Other Expenses + Courier</p>
          <p className="text-xl font-bold text-[#B45309] tabular-nums mt-1">
            {formatBDT(summary.operatingExpense + summary.courierPkgCod, 'bn')}
          </p>
        </div>
        <div
          className={`p-4 rounded-2xl border ${
            summary.netProfit >= 0
              ? 'bg-[#F0FDF4] border-[#86EFAC]'
              : 'bg-[#FEF2F2] border-[#FECACA]'
          }`}
        >
          <p className="text-xs font-semibold text-[#57534E] flex items-center gap-1">
            {summary.netProfit >= 0 ? (
              <TrendingUp className="w-3.5 h-3.5 text-[#166534]" />
            ) : (
              <TrendingDown className="w-3.5 h-3.5 text-[#B91C1C]" />
            )}
            <span>Actual Net Profit</span>
          </p>
          <p
            className={`text-xl font-bold tabular-nums mt-1 ${
              summary.netProfit >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'
            }`}
          >
            {formatBDT(summary.netProfit, 'bn')}
          </p>
        </div>
      </div>

      {/* Add Expense Form */}
      <form
        onSubmit={handleAddExpense}
        className="bg-white border border-[#E5DEC9] rounded-2xl p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-4">
          <label className="block text-xs font-semibold text-[#57534E] mb-1">
            Expense Details *
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g.: Facebook Boost / Polythene Bag"
            className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl"
          />
        </div>
        <div className="md:col-span-3">
          <label className="block text-xs font-semibold text-[#57534E] mb-1">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as PurchaseEntry['category'])}
            className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl"
          >
            {Object.entries(EXPENSE_LABELS).map(([k, lbl]) => (
              <option key={k} value={k}>
                {lbl}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-[#57534E] mb-1">BDT (৳) *</label>
          <input
            type="number"
            required
            min={1}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="500"
            className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl tabular-nums"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-[#57534E] mb-1">Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="md:col-span-1 py-2 px-3 bg-[#7A1C32] hover:bg-[#5E1425] text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-1 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Product Profit/Loss Ranking */}
        <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 space-y-3">
          <h4 className="text-base font-bold text-[#1C1917]">
            Product-wise Profit & Loss List
          </h4>
          {summary.rankedProducts.length === 0 ? (
            <p className="text-sm text-[#78716C]">No sales data for this period.</p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {summary.rankedProducts.map((p) => (
                <div
                  key={p.productId}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF8F4] border border-[#EFE9DF] text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[#1C1917] truncate">{p.name}</p>
                    <p className="text-[#78716C] tabular-nums">
                      Sales: {p.qty} pcs • Revenue: {formatBDT(p.revenue, 'bn')}
                    </p>
                  </div>
                  <span
                    className={`font-bold tabular-nums shrink-0 ${
                      p.profit >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {p.profit >= 0 ? '+' : ''}
                    {formatBDT(p.profit, 'bn')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Expense Entries */}
        <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 space-y-3">
          <h4 className="text-base font-bold text-[#1C1917]">
            Expense List ({summary.filteredExpenses.length})
          </h4>
          {summary.filteredExpenses.length === 0 ? (
            <p className="text-sm text-[#78716C]">No expenses added for this period.</p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {summary.filteredExpenses.map((e) => (
                <div
                  key={e.id}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF8F4] border border-[#EFE9DF] text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[#1C1917] truncate">{e.title}</p>
                    <p className="text-[#78716C]">
                      {EXPENSE_LABELS[e.category]} • {e.date}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-bold text-[#B45309] tabular-nums">
                      {formatBDT(e.amount, 'bn')}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void deletePurchaseEntryFromFirestore(e.id)
                          .then(() => onSuccess('Expense has been deleted.'))
                          .catch((err) => onError(err instanceof Error ? err.message : 'Could not delete'))
                      }
                      className="p-1.5 text-[#78716C] hover:text-[#B91C1C] rounded-lg cursor-pointer"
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
  );
}
