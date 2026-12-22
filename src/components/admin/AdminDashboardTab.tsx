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
      return s.includes('শেষ') || s.includes('সীমিত') || s.includes('out') || s.includes('low');
    });

    // Month True Profit estimate (delivered + processing valid orders minus COGS, courier/pkg, expenses)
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

    // 7-day sales bar chart data
    const last7Days: { label: string; key: string; sales: number; count: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const dt = new Date();
      dt.setDate(dt.getDate() - i);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      const label = dt.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' });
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-xl font-bold text-[#1C1917]">
            বিজনেস ড্যাশবোর্ড ও লাইভ ওভারভিউ
          </h3>
          <p className="text-sm text-[#57534E] mt-1">
            আজকের বিক্রি, পেন্ডিং অর্ডার, ৭ দিনের গ্রাফ এবং জরুরি অ্যালার্ট এক নজরে দেখুন।
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('orders')}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#7A1C32] hover:bg-[#5E1425] rounded-xl cursor-pointer"
        >
          <Package className="w-4 h-4" />
          <span>অর্ডার পরিচালনা করুন</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-[#E5DEC9] space-y-1">
          <div className="flex items-center justify-between text-xs text-[#78716C] font-medium">
            <span>আজকের অর্ডার</span>
            <ShoppingBag className="w-4 h-4 text-[#7A1C32]" />
          </div>
          <p className="text-2xl font-bold text-[#1C1917] tabular-nums">
            {stats.todayOrdersCount.toLocaleString('bn-BD')}টি
          </p>
          <p className="text-xs text-[#166534] font-semibold tabular-nums">
            বিক্রি: {formatBDT(stats.todaySales, 'bn')}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#E5DEC9] space-y-1">
          <div className="flex items-center justify-between text-xs text-[#78716C] font-medium">
            <span>চলতি মাসের বিক্রি</span>
            <TrendingUp className="w-4 h-4 text-[#166534]" />
          </div>
          <p className="text-2xl font-bold text-[#1C1917] tabular-nums">
            {formatBDT(stats.monthSales, 'bn')}
          </p>
          <p className="text-xs text-[#78716C] tabular-nums">
            মোট ভিজিটর: {visitorCount.toLocaleString('bn-BD')} জন
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('orders')}
          className="text-left p-4 rounded-2xl bg-[#FFFBEB] border border-[#FCD34D] space-y-1 hover:bg-[#FEF3C7] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#92400E] font-semibold">
            <span>পেন্ডিং কনফার্ম</span>
            <Clock className="w-4 h-4" />
          </div>
          <p className="text-2xl font-bold text-[#92400E] tabular-nums">
            {stats.pendingConfirm.toLocaleString('bn-BD')}টি
          </p>
          <p className="text-xs text-[#92400E]/80">
            হোল্ডে: {stats.onHold.toLocaleString('bn-BD')}টি
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('orders')}
          className="text-left p-4 rounded-2xl bg-[#EFF6FF] border border-[#93C5FD] space-y-1 hover:bg-[#DBEAFE] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#1E40AF] font-semibold">
            <span>রেডি টু শিপ</span>
            <Truck className="w-4 h-4" />
          </div>
          <p className="text-2xl font-bold text-[#1E40AF] tabular-nums">
            {stats.readyToShip.toLocaleString('bn-BD')}টি
          </p>
          <p className="text-xs text-[#1E40AF]/80">কুরিয়ারে পাঠাতে প্রস্তুত</p>
        </button>

        {!isModerator && (
          <button
            type="button"
            onClick={() => onNavigate('finance')}
            className="text-left p-4 rounded-2xl bg-white border border-[#E5DEC9] space-y-1 hover:border-[#7A1C32] transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs text-[#78716C] font-medium">
              <span>চলতি মাসের আনুমানিক নেট লাভ</span>
              <DollarSign className="w-4 h-4 text-[#7A1C32]" />
            </div>
            <p
              className={`text-2xl font-bold tabular-nums ${
                stats.monthNetProfit >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'
              }`}
            >
              {formatBDT(stats.monthNetProfit, 'bn')}
            </p>
            <p className="text-xs text-[#78716C]">কেনা দাম ও খরচ বাদে</p>
          </button>
        )}

        <button
          type="button"
          onClick={() => onNavigate('stock-search')}
          className="text-left p-4 rounded-2xl bg-white border border-[#E5DEC9] space-y-1 hover:border-[#7A1C32] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#78716C] font-medium">
            <span>লো / আউট অব স্টক পণ্য</span>
            <AlertTriangle className="w-4 h-4 text-[#D97706]" />
          </div>
          <p className="text-2xl font-bold text-[#B45309] tabular-nums">
            {stats.lowStockCount.toLocaleString('bn-BD')}টি
          </p>
          <p className="text-xs text-[#78716C]">মোট পণ্য: {products.length.toLocaleString('bn-BD')}টি</p>
        </button>
      </div>

      {/* 7-Day Sales Bar Chart */}
      <div className="bg-white border border-[#E5DEC9] rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#7A1C32]" />
            <h4 className="text-base font-bold text-[#1C1917]">
              গত ৭ দিনের বিক্রির গ্রাফ
            </h4>
          </div>
          <span className="text-xs text-[#78716C]">বাতিল ও রিটার্ন বাদে</span>
        </div>

        <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end h-44 pt-4">
          {stats.last7Days.map((day) => {
            const pct = day.sales > 0 ? Math.max(8, Math.round((day.sales / stats.maxDaySales) * 100)) : 3;
            return (
              <div key={day.key} className="flex flex-col items-center gap-2 h-full justify-end">
                <span className="text-[10px] font-semibold text-[#57534E] tabular-nums truncate max-w-full">
                  {day.sales > 0 ? `৳${Math.round(day.sales).toLocaleString('en-US')}` : '০'}
                </span>
                <div className="w-full max-w-[44px] flex-1 flex items-end bg-[#F6F4EF] rounded-t-lg overflow-hidden">
                  <div
                    style={{ height: `${pct}%` }}
                    className={`w-full rounded-t-lg transition-all ${
                      day.sales > 0 ? 'bg-[#7A1C32]' : 'bg-[#DED6C8]'
                    }`}
                    title={`${day.label}: ${day.count} অর্ডার, ৳${day.sales}`}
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

      {/* Quick Action Cards & Alerts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 space-y-3">
          <h4 className="text-sm font-bold text-[#1C1917] flex items-center gap-2">
            <Flame className="w-4 h-4 text-[#F85606]" />
            <span>জরুরি অ্যাকশন সমূহ</span>
          </h4>
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => onNavigate('incomplete')}
              className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[#FAF8F4] hover:bg-[#EFE9DF] border border-[#E5DEC9] text-sm cursor-pointer"
            >
              <span className="font-medium text-[#1C1917]">
                ইনকমপ্লিট অর্ডার ফলো-আপ
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7A1C32] tabular-nums">
                {stats.openIncomplete} টি
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('customers')}
              className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[#FAF8F4] hover:bg-[#EFE9DF] border border-[#E5DEC9] text-sm cursor-pointer"
            >
              <span className="font-medium text-[#1C1917] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#7A1C32]" />
                কাস্টমার CRM ও ব্লকলিস্ট
              </span>
              <ArrowRight className="w-4 h-4 text-[#78716C]" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('marketing')}
              className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[#FAF8F4] hover:bg-[#EFE9DF] border border-[#E5DEC9] text-sm cursor-pointer"
            >
              <span className="font-medium text-[#1C1917]">
                ল্যান্ডিং পেজ ও Facebook Pixel
              </span>
              <ArrowRight className="w-4 h-4 text-[#78716C]" />
            </button>
          </div>
        </div>

        <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 space-y-3">
          <h4 className="text-sm font-bold text-[#1C1917] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#D97706]" />
            <span>স্টক সতর্কতা</span>
          </h4>
          {stats.lowStockSample.length === 0 ? (
            <p className="text-sm text-[#166534] bg-[#F0FDF4] border border-[#86EFAC] rounded-xl p-3">
              সব পণ্যের স্টক বর্তমানে স্বাভাবিক আছে।
            </p>
          ) : (
            <div className="space-y-2">
              {stats.lowStockSample.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs"
                >
                  <span className="font-semibold text-[#1C1917] truncate">
                    {p.name}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] font-bold shrink-0">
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
