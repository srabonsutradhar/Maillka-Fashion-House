import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Clock,
  DollarSign,
  Flame,
  Package,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Truck,
  Users,
} from 'lucide-react';
import { formatBDT } from '../../data/products';
import type {
  IncompleteOrder,
  Product,
  PurchaseEntry,
  StoredOrder,
} from '../../types/store';

interface AdminDashboardTabProps {
  orders: StoredOrder[];
  products: Product[];
  purchaseEntries: PurchaseEntry[];
  incompleteOrders: IncompleteOrder[];
  visitorCount: number;
  isModerator: boolean;
  onNavigate: (section: string) => void;
}

export function AdminDashboardTab({
  orders,
  products,
  purchaseEntries,
  incompleteOrders,
  visitorCount,
  isModerator,
  onNavigate,
}: AdminDashboardTabProps) {
  const activeOrders = useMemo(
    () => orders.filter((o) => !o.deletedAtMs),
    [orders],
  );

  const stats = useMemo(() => {
    const now = new Date();
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const monthKey = todayKey.slice(0, 7);

    const isValidSale = (o: StoredOrder) => o.status !== 'বাতিল' && o.status !== 'রিটার্ন';
    const costById = new Map<string, number>();
    products.forEach((p) => {
      if (typeof p.costPrice === 'number' && p.costPrice >= 0) {
        costById.set(p.id, p.costPrice);
      }
    });

    const getOrderDateKey = (o: StoredOrder) => {
      const d = new Date(o.createdAtMs || 0);
      if (!o.createdAtMs) return '';
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };

    const todayOrders = activeOrders.filter((o) => getOrderDateKey(o) === todayKey);
    const todaySales = todayOrders.filter(isValidSale).reduce((s, o) => s + o.total, 0);

    const monthOrders = activeOrders.filter(
      (o) => (o.monthKey || getOrderDateKey(o).slice(0, 7)) === monthKey,
    );
    const monthSales = monthOrders.filter(isValidSale).reduce((s, o) => s + o.total, 0);

    const pendingConfirm = activeOrders.filter((o) => o.status === 'নতুন অর্ডার').length;
    const readyToShip = activeOrders.filter((o) => o.status === 'রেডি টু শিপ').length;
    const onHold = activeOrders.filter((o) => o.status === 'হোল্ড').length;
    const openIncomplete = incompleteOrders.filter((i) => i.status === 'open').length;

    const lowStockProducts = products.filter((p) => {
      const s = (p.stockStatus || '').toLowerCase();
      return s.includes('ended') || s.includes('limited') || s.includes('out') || s.includes('low');
    });

    let monthCogs = 0;
    let monthOrderExpenses = 0;
    monthOrders.filter(isValidSale).forEach((o) => {
      o.items.forEach((item) => {
        const unitCost =
          typeof item.unitCost === 'number' ? item.unitCost : (costById.get(item.productId) ?? 0);
        monthCogs += unitCost * item.quantity;
      });
      monthOrderExpenses += (o.courierCost || 0) + (o.packagingCost || 0) + (o.codCharge || 0);
    });
    const monthOperatingExpense = purchaseEntries
      .filter((e) => e.monthKey === monthKey && e.category !== 'stock-purchase')
      .reduce((s, e) => s + e.amount, 0);
    const monthNetProfit = monthSales - monthCogs - monthOrderExpenses - monthOperatingExpense;

    const last7Days: { label: string; key: string; sales: number; count: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const dt = new Date();
      dt.setDate(dt.getDate() - i);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      const label = dt.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
      const daySales = activeOrders
        .filter((o) => getOrderDateKey(o) === key && isValidSale(o))
        .reduce((s, o) => s + o.total, 0);
      const dayCount = activeOrders.filter((o) => getOrderDateKey(o) === key).length;
      last7Days.push({ label, key, sales: daySales, count: dayCount });
    }
    const maxDaySales = Math.max(1, ...last7Days.map((d) => d.sales));

    return {
      todayOrdersCount: todayOrders.length,
      todaySales,
      monthSales,
      pendingConfirm,
      readyToShip,
      onHold,
      openIncomplete,
      lowStockCount: lowStockProducts.length,
      lowStockSample: lowStockProducts.slice(0, 4),
      monthNetProfit,
      last7Days,
      maxDaySales,
    };
  }, [activeOrders, products, purchaseEntries, incompleteOrders]);

  return (
    <div className="space-y-6">
      {/* Executive Glossy Glass Hero Header */}
      <div className="glass-3d-card rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 w-48 h-48 rounded-full bg-[radial-gradient(circle,rgba(122,28,50,0.14)_0%,rgba(122,28,50,0)_70%)]"
        />
        <div className="relative space-y-1">
          <h3 className="text-xl sm:text-2xl font-bold text-[#1C1917] tracking-tight">
            Business Dashboard & Live Overview
          </h3>
          <p className="text-sm text-[#57534E]">
            Monitor sales, pending shipments, profit trends, and storefront alerts in real time.
          </p>
        </div>

        <div className="relative flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('lookbook')}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] text-sm font-semibold text-[#1C1917] bg-white/85 hover:bg-white border border-white rounded-xl shadow-[0_8px_18px_-8px_rgba(28,25,23,0.18)] transition-all hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4 text-[#F85606]" />
            <span>Edit Doll Lookbook</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('orders')}
            className="glass-3d-btn-primary inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] text-sm font-semibold text-white rounded-xl cursor-pointer whitespace-nowrap"
          >
            <Package className="w-4 h-4" />
            <span>Manage Orders</span>
          </button>
        </div>
      </div>

      {/* 3D Glossy Glass KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        <div className="glass-3d-card glass-3d-interactive p-5 rounded-2xl space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#57534E]">Today's Orders</span>
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#9F1239] to-[#6E162B] text-white flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_8px_16px_-6px_rgba(122,28,50,0.55)]">
              <ShoppingBag className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-[#1C1917] tabular-nums tracking-tight leading-none">
            {stats.todayOrdersCount.toLocaleString('en-US')}
          </p>
          <p className="text-xs text-[#166534] font-semibold tabular-nums">
            Sales: {formatBDT(stats.todaySales, 'en')}
          </p>
        </div>

        <div className="glass-3d-card glass-3d-interactive p-5 rounded-2xl space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#57534E]">Current Month Sales</span>
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#16A34A] to-[#14532D] text-white flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_8px_16px_-6px_rgba(22,163,74,0.5)]">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-[#1C1917] tabular-nums tracking-tight leading-none">
            {formatBDT(stats.monthSales, 'en')}
          </p>
          <p className="text-xs text-[#57534E] tabular-nums">
            Total Visitors: {visitorCount.toLocaleString('en-US')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('orders')}
          className="text-left p-5 rounded-2xl space-y-2.5 glass-3d-interactive cursor-pointer border border-white/90"
          style={{
            background:
              'linear-gradient(145deg, rgba(255, 251, 235, 0.92) 0%, rgba(254, 243, 199, 0.72) 100%)',
            backdropFilter: 'blur(18px)',
            boxShadow:
              'inset 0 1px 0 rgba(255,255,255,0.95), 0 14px 30px -14px rgba(180,83,9,0.28)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#92400E]">Pending Confirmation</span>
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#F59E0B] to-[#B45309] text-white flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_8px_16px_-6px_rgba(180,83,9,0.5)]">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-[#92400E] tabular-nums tracking-tight leading-none">
            {stats.pendingConfirm.toLocaleString('en-US')}
          </p>
          <p className="text-xs text-[#92400E]/85 tabular-nums">
            On Hold: {stats.onHold.toLocaleString('en-US')}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('orders')}
          className="text-left p-5 rounded-2xl space-y-2.5 glass-3d-interactive cursor-pointer border border-white/90"
          style={{
            background:
              'linear-gradient(145deg, rgba(239, 246, 255, 0.92) 0%, rgba(219, 234, 254, 0.72) 100%)',
            backdropFilter: 'blur(18px)',
            boxShadow:
              'inset 0 1px 0 rgba(255,255,255,0.95), 0 14px 30px -14px rgba(30,64,175,0.26)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#1E40AF]">Ready to Ship</span>
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#3B82F6] to-[#1D4ED8] text-white flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_8px_16px_-6px_rgba(29,78,216,0.5)]">
              <Truck className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-[#1E40AF] tabular-nums tracking-tight leading-none">
            {stats.readyToShip.toLocaleString('en-US')}
          </p>
          <p className="text-xs text-[#1E40AF]/85">Ready for courier dispatch</p>
        </button>

        {!isModerator && (
          <button
            type="button"
            onClick={() => onNavigate('finance')}
            className="text-left glass-3d-card glass-3d-interactive p-5 rounded-2xl space-y-2.5 cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#57534E]">
                Est. Net Profit (Month)
              </span>
              <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#D4AF37] to-[#9A7B1C] text-white flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_8px_16px_-6px_rgba(154,123,28,0.5)]">
                <DollarSign className="w-4 h-4" />
              </span>
            </div>
            <p
              className={`text-2xl sm:text-3xl font-bold tabular-nums tracking-tight leading-none ${
                stats.monthNetProfit >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'
              }`}
            >
              {formatBDT(stats.monthNetProfit, 'en')}
            </p>
            <p className="text-xs text-[#57534E]">After COGS & expenses</p>
          </button>
        )}

        <button
          type="button"
          onClick={() => onNavigate('stock-search')}
          className="text-left glass-3d-card glass-3d-interactive p-5 rounded-2xl space-y-2.5 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#57534E]">Low / Out of Stock</span>
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#F85606] to-[#C2410C] text-white flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_8px_16px_-6px_rgba(248,86,6,0.5)]">
              <AlertTriangle className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-[#B45309] tabular-nums tracking-tight leading-none">
            {stats.lowStockCount.toLocaleString('en-US')}
          </p>
          <p className="text-xs text-[#57534E] tabular-nums">
            Total Products: {products.length.toLocaleString('en-US')}
          </p>
        </button>
      </div>

      {/* 3D Glossy 7-Day Sales Graph */}
      <div className="glass-3d-card rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-[#7A1C32]/10 text-[#7A1C32] flex items-center justify-center">
              <BarChart3 className="w-4 h-4" />
            </span>
            <h4 className="text-base font-bold text-[#1C1917]">
              Sales Performance — Last 7 Days
            </h4>
          </div>
          <span className="text-xs text-[#78716C]">Excluding cancellations and returns</span>
        </div>

        <div className="grid grid-cols-7 gap-2 sm:gap-5 items-end h-48 pt-4 px-1">
          {stats.last7Days.map((day) => {
            const pct = day.sales > 0 ? Math.max(10, Math.round((day.sales / stats.maxDaySales) * 100)) : 4;
            return (
              <div key={day.key} className="flex flex-col items-center gap-2 h-full justify-end group">
                <span className="text-[10px] font-semibold text-[#57534E] tabular-nums truncate max-w-full">
                  {day.sales > 0 ? `৳${Math.round(day.sales).toLocaleString('en-US')}` : '0'}
                </span>
                <div className="w-full max-w-[46px] flex-1 flex items-end bg-gradient-to-b from-[#1C1917]/6 to-[#1C1917]/3 rounded-xl p-0.5 shadow-[inset_0_2px_6px_rgba(28,25,23,0.08)]">
                  <div
                    style={{ height: `${pct}%` }}
                    className={`w-full rounded-lg transition-transform duration-300 group-hover:scale-y-105 origin-bottom ${
                      day.sales > 0
                        ? 'glass-bar-gloss'
                        : 'bg-[#D6CFC2]/70'
                    }`}
                    title={`${day.label}: ${day.count} order(s), ৳${day.sales}`}
                  />
                </div>
                <span className="text-[11px] font-medium text-[#57534E] whitespace-nowrap">
                  {day.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick Action Glass Panels & Stock Alerts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="glass-3d-card rounded-2xl p-5 space-y-3.5">
          <h4 className="text-sm font-bold text-[#1C1917] flex items-center gap-2">
            <Flame className="w-4 h-4 text-[#F85606]" />
            <span>Quick Actions</span>
          </h4>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => onNavigate('lookbook')}
              className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-white/80 hover:bg-white border border-white shadow-[0_6px_14px_-8px_rgba(28,25,23,0.16)] text-sm transition-all hover:-translate-y-0.5 cursor-pointer"
            >
              <span className="font-semibold text-[#1C1917] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#F85606]" />
                <span>Dressed Doll Lookbook Editor</span>
              </span>
              <ArrowRight className="w-4 h-4 text-[#7A1C32]" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('incomplete')}
              className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-white/80 hover:bg-white border border-white shadow-[0_6px_14px_-8px_rgba(28,25,23,0.16)] text-sm transition-all hover:-translate-y-0.5 cursor-pointer"
            >
              <span className="font-medium text-[#1C1917]">
                Incomplete Order Follow-up
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7A1C32] tabular-nums">
                {stats.openIncomplete}
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('customers')}
              className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-white/80 hover:bg-white border border-white shadow-[0_6px_14px_-8px_rgba(28,25,23,0.16)] text-sm transition-all hover:-translate-y-0.5 cursor-pointer"
            >
              <span className="font-medium text-[#1C1917] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#7A1C32]" />
                <span>Customer CRM & Blacklist</span>
              </span>
              <ArrowRight className="w-4 h-4 text-[#78716C]" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('marketing')}
              className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-white/80 hover:bg-white border border-white shadow-[0_6px_14px_-8px_rgba(28,25,23,0.16)] text-sm transition-all hover:-translate-y-0.5 cursor-pointer"
            >
              <span className="font-medium text-[#1C1917]">
                Landing Pages & Pixel Tracking
              </span>
              <ArrowRight className="w-4 h-4 text-[#78716C]" />
            </button>
          </div>
        </div>

        <div className="glass-3d-card rounded-2xl p-5 space-y-3.5">
          <h4 className="text-sm font-bold text-[#1C1917] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#D97706]" />
            <span>Stock Alert</span>
          </h4>
          {stats.lowStockSample.length === 0 ? (
            <p className="text-sm text-[#166534] bg-[#F0FDF4]/90 border border-[#86EFAC] rounded-xl p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
              Stock levels for all products are currently normal.
            </p>
          ) : (
            <div className="space-y-2.5">
              {stats.lowStockSample.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#FFFBEB]/90 border border-[#FDE68A] text-xs shadow-[0_4px_12px_-6px_rgba(180,83,9,0.2)]"
                >
                  <span className="font-semibold text-[#1C1917] truncate">
                    {p.name}
                  </span>
                  <span className="font-bold text-[#92400E] shrink-0">
                    {p.stockStatus}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
