import { useMemo, useState } from 'react';
import {
  Award,
  MapPin,
  Package,
  Phone,
  Receipt,
  Search,
  ShoppingBag,
  Tag,
  TrendingUp,
} from 'lucide-react';
import { formatBDT } from '../../data/products';
import { updateOrderStatusInFirestore } from '../../lib/storeSync';
import type { OrderStatus, Product, QuizAdminItem, StoredOrder } from '../../types/store';

interface AdminOrdersTabProps {
  orders: StoredOrder[];
  products: Product[];
  quizzes: QuizAdminItem[];
  onOpenMonthlyReport?: () => void;
  onOpenCashMemo?: (orderId?: string) => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

const ORDER_STATUSES: OrderStatus[] = [
  'নতুন অর্ডার',
  'প্রসেসিং',
  'ডেলিভারির পথে',
  'সম্পন্ন',
  'বাতিল',
];

const STATUS_BADGE_STYLE: Record<OrderStatus, string> = {
  'নতুন অর্ডার': 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]',
  প্রসেসিং: 'bg-[#E0F2FE] text-[#075985] border-[#7DD3FC]',
  'ডেলিভারির পথে': 'bg-[#EDE9FE] text-[#5B21B6] border-[#C4B5FD]',
  সম্পন্ন: 'bg-[#DCFCE7] text-[#166534] border-[#86EFAC]',
  বাতিল: 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]',
};

export function AdminOrdersTab({
  orders,
  products,
  quizzes,
  onOpenMonthlyReport,
  onOpenCashMemo,
  onSuccess,
  onError,
}: AdminOrdersTabProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const kpis = useMemo(() => {
    const liveProducts = products.filter((p) => p.published !== false).length;
    const newOrders = orders.filter((o) => o.status === 'নতুন অর্ডার').length;
    const totalRevenue = orders
      .filter((o) => o.status !== 'বাতিল')
      .reduce((sum, o) => sum + o.total, 0);
    const activeQuizzes = quizzes.filter((q) => q.active).length;
    return { liveProducts, newOrders, totalRevenue, activeQuizzes };
  }, [orders, products, quizzes]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== 'all' && order.status !== statusFilter) return false;
      if (!q) return true;
      return (
        order.orderId.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.phone.toLowerCase().includes(q) ||
        order.address.toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, searchQuery]);

  const handleUpdateOrderStatus = async (docId: string, status: OrderStatus) => {
    try {
      await updateOrderStatusInFirestore(docId, status);
      onSuccess(`অর্ডার স্ট্যাটাস "${status}" হিসেবে আপডেট হয়েছে।`);
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : 'অর্ডার স্ট্যাটাস আপডেট করা যায়নি।',
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold text-[#1C1917]">
            দোকানের সারসংক্ষেপ ও ক্রেতার অর্ডারসমূহ
          </h3>
          <p className="text-sm text-[#57534E] mt-1">
            রিয়েল-টাইমে আসা প্রতিটি অর্ডারের বিস্তারিত দেখুন এবং ডেলিভারি স্ট্যাটাস পরিবর্তন করুন।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onOpenCashMemo && (
            <button
              type="button"
              onClick={() => onOpenCashMemo()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#1C1917] bg-[#FAF8F4] hover:bg-[#EFE9DF] border border-[#DED6C8] rounded-xl transition-colors cursor-pointer"
            >
              <Receipt className="w-4 h-4 text-[#7A1C32]" />
              <span>ক্যাশ মেমো তৈরি</span>
            </button>
          )}
          {onOpenMonthlyReport && (
            <button
              type="button"
              onClick={onOpenMonthlyReport}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#7A1C32] hover:bg-[#5E1425] rounded-xl transition-colors cursor-pointer"
            >
              <TrendingUp className="w-4 h-4" />
              <span>মাসিক হিসাব ও PDF সিট দেখুন</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact 4-Metric Summary Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-[#E5DEC9] flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#FAF4EC] border border-[#E5DEC9] text-[#7A1C32] flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-[#78716C] font-medium">লাইভ পণ্য</p>
            <p className="text-lg font-bold text-[#1C1917] tabular-nums">
              {kpis.liveProducts.toLocaleString('bn-BD')} /{' '}
              {products.length.toLocaleString('bn-BD')}
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#E5DEC9] flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] border border-[#FCD34D]/60 text-[#92400E] flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-[#78716C] font-medium">নতুন অর্ডার</p>
            <p className="text-lg font-bold text-[#1C1917] tabular-nums">
              {kpis.newOrders.toLocaleString('bn-BD')}টি পেন্ডিং
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#E5DEC9] flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#DCFCE7] border border-[#86EFAC]/70 text-[#166534] flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-[#78716C] font-medium">মোট বিক্রয়</p>
            <p className="text-lg font-bold text-[#1C1917] tabular-nums truncate">
              {formatBDT(kpis.totalRevenue, 'bn')}
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#E5DEC9] flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#FAF4EC] border border-[#D4AF37]/40 text-[#9A6E1C] flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-[#78716C] font-medium">সক্রিয় কুইজ</p>
            <p className="text-lg font-bold text-[#1C1917] tabular-nums">
              {kpis.activeQuizzes.toLocaleString('bn-BD')}টি চালু
            </p>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-[#171310] text-white border-[#171310]'
                : 'bg-[#FAF8F4] text-[#57534E] border-[#DED6C8] hover:bg-[#EFE9DF]'
            }`}
          >
            সব ({orders.length.toLocaleString('bn-BD')})
          </button>
          {ORDER_STATUSES.map((st) => {
            const count = orders.filter((o) => o.status === st).length;
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#7A1C32] text-white border-[#7A1C32]'
                    : 'bg-[#FAF8F4] text-[#57534E] border-[#DED6C8] hover:bg-[#EFE9DF]'
                }`}
              >
                {st} ({count.toLocaleString('bn-BD')})
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="অর্ডার আইডি, নাম বা ফোন খুঁজুন..."
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl focus:outline-none focus:border-[#7A1C32]"
          />
        </div>
      </div>

      {/* Orders List */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white border border-[#E5DEC9] rounded-2xl p-12 text-center space-y-2">
          <Package className="w-8 h-8 mx-auto text-[#A89E91]" />
          <p className="text-base font-semibold text-[#1C1917]">
            কোনো অর্ডার পাওয়া যায়নি
          </p>
          <p className="text-sm text-[#57534E]">
            {orders.length === 0
              ? 'ক্রেতারা অর্ডার করলে রিয়েল-টাইমে এখানে তালিকা তৈরি হবে।'
              : 'অন্য স্ট্যাটাস ফিল্টার বা সার্চ শব্দ চেষ্টা করুন।'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => (
            <div
              key={order.docId}
              className="bg-white border border-[#E5DEC9] rounded-2xl p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFE9DF]">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-base font-bold text-[#1C1917] tabular-nums">
                    #{order.orderId}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 text-xs font-bold rounded-lg border ${
                      STATUS_BADGE_STYLE[order.status] ||
                      'bg-[#F2F0EC] text-[#57534E] border-[#DED6C8]'
                    }`}
                  >
                    {order.status}
                  </span>
                  <span className="text-xs text-[#78716C]">{order.createdAt}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {onOpenCashMemo && (
                    <button
                      type="button"
                      onClick={() => onOpenCashMemo(order.orderId)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#7A1C32] bg-[#FDF2F4] hover:bg-[#FCE7EB] border border-[#FBCFE8] rounded-xl transition-colors cursor-pointer"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      <span>ক্যাশ মেমো</span>
                    </button>
                  )}

                  <select
                    value={order.status}
                    onChange={(e) =>
                      handleUpdateOrderStatus(
                        order.docId,
                        e.target.value as OrderStatus,
                      )
                    }
                    aria-label={`অর্ডার ${order.orderId} স্ট্যাটাস`}
                    className="px-3.5 py-2 text-sm font-semibold bg-[#FAF8F4] border border-[#DED6C8] rounded-xl focus:outline-none focus:border-[#7A1C32] cursor-pointer"
                  >
                    {ORDER_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-[#57534E]">
                <div className="space-y-2">
                  <p className="font-bold text-[#1C1917] text-base">
                    {order.customerName}
                  </p>
                  <p className="flex items-center gap-2 tabular-nums">
                    <Phone className="w-4 h-4 text-[#7A1C32] shrink-0" />
                    <span>{order.phone}</span>
                  </p>
                  <p className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-[#7A1C32] mt-0.5 shrink-0" />
                    <span>
                      {order.areaLabel}: {order.address}
                    </span>
                  </p>
                  {order.deliveryNote && (
                    <p className="text-xs text-[#57534E] pt-1">
                      নোট: {order.deliveryNote}
                    </p>
                  )}
                </div>

                <div className="pt-3 md:pt-0 md:pl-5 border-t md:border-t-0 md:border-l border-[#EFE9DF] space-y-2">
                  <p className="text-xs font-bold text-[#78716C]">অর্ডারকৃত পণ্য</p>
                  <ul className="space-y-1.5 text-sm text-[#1C1917]">
                    {order.items.map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-center justify-between gap-2"
                      >
                        <span className="truncate">
                          {item.name} ({item.size}, {item.colorName}) × {item.quantity}
                        </span>
                        <span className="font-semibold tabular-nums shrink-0">
                          {formatBDT(
                            item.lineTotal ?? item.unitPrice * item.quantity,
                            'bn',
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {order.discountAmount && order.discountAmount > 0 ? (
                    <div className="pt-2 border-t border-[#EFE9DF] flex items-center justify-between text-xs font-semibold text-[#166534]">
                      <span className="inline-flex items-center gap-1">
                        <Tag className="w-3.5 h-3.5" />
                        <span>কুপন ({order.couponCode})</span>
                      </span>
                      <span className="tabular-nums">
                        -{formatBDT(order.discountAmount, 'bn')}
                      </span>
                    </div>
                  ) : null}

                  <div className="pt-2 border-t border-[#EFE9DF] flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#57534E]">
                      সর্বমোট বিল
                    </span>
                    <span className="text-base font-bold text-[#7A1C32] tabular-nums">
                      {formatBDT(order.total, 'bn')}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
