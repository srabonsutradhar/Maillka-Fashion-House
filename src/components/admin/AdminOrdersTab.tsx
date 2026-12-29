import { useMemo, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Plus,
  Printer,
  Receipt,
  RotateCcw,
  Search,
  ShieldAlert,
  ShoppingBag,
  Tag,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { formatBDT } from '../../data/products';
import { getOrderStatusLabel } from '../../lib/orderStatus';
import { normalizePhoneKey } from '../../lib/orderTracking';
import {
  createManualOrderAdmin,
  deleteOrderPermanentlyAdmin,
  updateOrderDetailsAdmin,
  updateOrderStatusInFirestore,
} from '../../lib/storeSync';
import type {
  BlockedPhoneEntry,
  OpsAdminConfig,
  OpsPublicConfig,
  OrderStatus,
  Product,
  QuizAdminItem,
  StoredOrder,
} from '../../types/store';

interface AdminOrdersTabProps {
  user?: User | null;
  orders: StoredOrder[];
  products: Product[];
  quizzes: QuizAdminItem[];
  blockedPhones?: BlockedPhoneEntry[];
  opsPublic?: OpsPublicConfig;
  opsAdmin?: OpsAdminConfig;
  storeName?: string;
  storePhone?: string;
  isModerator?: boolean;
  onOpenMonthlyReport?: () => void;
  onOpenCashMemo?: (orderId?: string) => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

const ORDER_STATUSES: OrderStatus[] = [
  'নতুন অর্ডার',
  'প্রসেসিং',
  'রেডি টু শিপ',
  'হোল্ড',
  'ডেলিভারির পথে',
  'সম্পন্ন',
  'বাতিল',
  'রিটার্ন',
];

const STATUS_BADGE_STYLE: Record<OrderStatus, string> = {
  'নতুন অর্ডার': 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]',
  প্রসেসিং: 'bg-[#E0F2FE] text-[#075985] border-[#7DD3FC]',
  'রেডি টু শিপ': 'bg-[#DBEAFE] text-[#1E40AF] border-[#93C5FD]',
  হোল্ড: 'bg-[#FFEDD5] text-[#9A3412] border-[#FDBA74]',
  'ডেলিভারির পথে': 'bg-[#EDE9FE] text-[#5B21B6] border-[#C4B5FD]',
  সম্পন্ন: 'bg-[#DCFCE7] text-[#166534] border-[#86EFAC]',
  বাতিল: 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]',
  রিটার্ন: 'bg-[#FFE4E6] text-[#9F1239] border-[#FDA4AF]',
};

function buildWhatsappUrl(phone: string, text: string): string {
  const digits = phone.replace(/\D/g, '');
  const intl = digits.startsWith('880')
    ? digits
    : digits.startsWith('0')
      ? `88${digits}`
      : `880${digits}`;
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}

function escapePrintHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function printHtmlViaIframe(html: string) {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (!doc) {
    iframe.remove();
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();
  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => iframe.remove(), 1200);
    }
  }, 250);
}

export function AdminOrdersTab({
  user,
  orders,
  products,
  quizzes,
  blockedPhones = [],
  opsPublic,
  opsAdmin,
  storeName = 'Mallika Fashion House A to Z',
  storePhone = '+880 1711-004455',
  isModerator = false,
  onOpenMonthlyReport,
  onOpenCashMemo,
  onSuccess,
  onError,
}: AdminOrdersTabProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'trash' | OrderStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedDocId, setExpandedDocId] = useState<string | null>(null);
  const [showManualModal, setShowManualModal] = useState(false);

  // Per-order draft edits inside expanded panel
  const [draftEdits, setDraftEdits] = useState<
    Record<
      string,
      {
        courierName: string;
        trackingCode: string;
        parcelWeightKg: string;
        internalNote: string;
        courierCost: string;
        packagingCost: string;
        codCharge: string;
        address: string;
        deliveryNote: string;
      }
    >
  >({});

  // Manual order form state
  const [mName, setMName] = useState('');
  const [mPhone, setMPhone] = useState('');
  const [mArea, setMArea] = useState<'dhaka' | 'outside'>('dhaka');
  const [mAddress, setMAddress] = useState('');
  const [mProductId, setMProductId] = useState(products[0]?.id || '');
  const [mQty, setMQty] = useState(1);
  const [mNote, setMNote] = useState('');
  const [creatingManual, setCreatingManual] = useState(false);

  const costById = useMemo(() => {
    const m = new Map<string, number>();
    products.forEach((p) => {
      if (typeof p.costPrice === 'number') m.set(p.id, p.costPrice);
    });
    return m;
  }, [products]);

  const blockedSet = useMemo(
    () => new Set(blockedPhones.map((b) => b.phoneKey)),
    [blockedPhones],
  );

  // Fraud check: compute delivery success % per normalized phone across all orders
  const phoneHistory = useMemo(() => {
    const map = new Map<string, { total: number; delivered: number; failed: number }>();
    orders.forEach((o) => {
      const k = normalizePhoneKey(o.phone);
      if (!k) return;
      const prev = map.get(k) || { total: 0, delivered: 0, failed: 0 };
      prev.total += 1;
      if (o.status === 'সম্পন্ন') prev.delivered += 1;
      else if (o.status === 'বাতিল' || o.status === 'রিটার্ন') prev.failed += 1;
      map.set(k, prev);
    });
    return map;
  }, [orders]);

  const getFraudBadge = (phone: string) => {
    const k = normalizePhoneKey(phone);
    if (blockedSet.has(k)) {
      return { label: 'Blocked Numbers', cls: 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]' };
    }
    const stat = phoneHistory.get(k);
    if (!stat || stat.delivered + stat.failed === 0) {
      return { label: 'New Customer', cls: 'bg-[#F3F4F6] text-[#4B5563] border-[#D1D5DB]' };
    }
    const pct = Math.round((stat.delivered / (stat.delivered + stat.failed)) * 100);
    if (pct >= 80) {
      return { label: `Secure (${pct}%)`, cls: 'bg-[#DCFCE7] text-[#166534] border-[#86EFAC]' };
    }
    if (pct >= 50) {
      return { label: `Caution (${pct}%)`, cls: 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]' };
    }
    return { label: `High risk (${pct}%)`, cls: 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]' };
  };

  const activeOrders = useMemo(() => orders.filter((o) => !o.deletedAtMs), [orders]);
  const trashOrders = useMemo(() => orders.filter((o) => Boolean(o.deletedAtMs)), [orders]);

  const kpis = useMemo(() => {
    const liveProducts = products.filter((p) => p.published !== false).length;
    const newOrders = activeOrders.filter((o) => o.status === 'নতুন অর্ডার').length;
    const totalRevenue = activeOrders
      .filter((o) => o.status !== 'বাতিল' && o.status !== 'রিটার্ন')
      .reduce((sum, o) => sum + o.total, 0);
    const activeQuizzes = quizzes.filter((q) => q.active).length;
    return { liveProducts, newOrders, totalRevenue, activeQuizzes };
  }, [activeOrders, products, quizzes]);

  const filteredOrders = useMemo(() => {
    const base = statusFilter === 'trash' ? trashOrders : activeOrders;
    const q = searchQuery.trim().toLowerCase();
    return base.filter((order) => {
      if (statusFilter !== 'all' && statusFilter !== 'trash' && order.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        order.orderId.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.phone.toLowerCase().includes(q) ||
        order.address.toLowerCase().includes(q) ||
        (order.trackingCode || '').toLowerCase().includes(q)
      );
    });
  }, [activeOrders, trashOrders, statusFilter, searchQuery]);

  const getDraft = (order: StoredOrder) => {
    const existing = draftEdits[order.docId];
    if (existing) return existing;
    const defaultCod = Math.round((order.total * (opsAdmin?.defaultCodPercent ?? 1)) / 100);
    return {
      courierName: order.courierName || opsAdmin?.defaultCourierName || 'Steadfast',
      trackingCode: order.trackingCode || '',
      parcelWeightKg: String(order.parcelWeightKg ?? 0.5),
      internalNote: order.internalNote || '',
      courierCost: String(order.courierCost ?? opsAdmin?.defaultCourierCost ?? 65),
      packagingCost: String(order.packagingCost ?? opsAdmin?.defaultPackagingCost ?? 20),
      codCharge: String(order.codCharge ?? defaultCod),
      address: order.address,
      deliveryNote: order.deliveryNote || '',
    };
  };

  const setDraftField = (
    order: StoredOrder,
    field: keyof ReturnType<typeof getDraft>,
    val: string,
  ) => {
    const base = getDraft(order);
    setDraftEdits((prev) => ({
      ...prev,
      [order.docId]: { ...base, [field]: val },
    }));
  };

  const handleUpdateOrderStatus = async (order: StoredOrder, status: OrderStatus) => {
    try {
      await updateOrderStatusInFirestore(order.docId, status, order.trackingHash, order.timeline);
      onSuccess(`Order #${order.orderId} → "${status}" Updated as.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to update order status.');
    }
  };

  const handleSaveOrderDetails = async (order: StoredOrder) => {
    const d = getDraft(order);
    try {
      await updateOrderDetailsAdmin(
        order.docId,
        {
          courierName: d.courierName,
          trackingCode: d.trackingCode,
          parcelWeightKg: Number(d.parcelWeightKg) || 0,
          internalNote: d.internalNote,
          courierCost: Number(d.courierCost) || 0,
          packagingCost: Number(d.packagingCost) || 0,
          codCharge: Number(d.codCharge) || 0,
          address: d.address,
          deliveryNote: d.deliveryNote,
          timeline: [
            { atMs: Date.now(), label: 'Order details updated' },
            ...(order.timeline || []),
          ],
        },
        order.trackingHash,
      );
      onSuccess(`Order #${order.orderId}-Details saved.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save information.');
    }
  };

  const handlePrintParcelLabel = (order: StoredOrder) => {
    const itemsHtml = order.items
      .map(
        (it) =>
          `<div style="display:flex;justify-content:space-between;font-size:11px;margin:2px 0;"><span>${escapePrintHtml(it.name)} (${escapePrintHtml(it.size)}) ×${it.quantity}</span><span>৳${it.lineTotal ?? it.unitPrice * it.quantity}</span></div>`,
      )
      .join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Label ${escapePrintHtml(order.orderId)}</title>
      <style>@page{size:4in 6in;margin:8mm;}body{font-family:Arial,sans-serif;color:#111;margin:0;padding:10px;border:2px solid #111;}</style></head>
      <body>
        <div style="border-bottom:2px solid #111;padding-bottom:6px;margin-bottom:8px;">
          <div style="font-size:16px;font-weight:bold;">${escapePrintHtml(storeName)}</div>
          <div style="font-size:11px;">Hotline: ${escapePrintHtml(storePhone)}</div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <div>
            <div style="font-size:11px;color:#555;">INVOICE</div>
            <div style="font-size:18px;font-weight:bold;">#${escapePrintHtml(order.orderId)}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:11px;color:#555;">COD AMOUNT</div>
            <div style="font-size:20px;font-weight:bold;">৳${order.total.toLocaleString('en-US')}</div>
          </div>
        </div>
        <div style="padding:8px;background:#f4f4f4;border:1px solid #ccc;margin-bottom:8px;">
          <div style="font-size:11px;font-weight:bold;">Customer (RECIPIENT):</div>
          <div style="font-size:14px;font-weight:bold;margin-top:2px;">${escapePrintHtml(order.customerName)}</div>
          <div style="font-size:13px;font-weight:bold;">${escapePrintHtml(order.phone)}</div>
          <div style="font-size:12px;margin-top:3px;">${escapePrintHtml(order.areaLabel)}: ${escapePrintHtml(order.address)}</div>
        </div>
        ${order.courierName || order.trackingCode ? `<div style="font-size:11px;margin-bottom:6px;"><strong>Courier:</strong> ${escapePrintHtml(order.courierName || '-')} | <strong>Tracking:</strong> ${escapePrintHtml(order.trackingCode || '-')}</div>` : ''}
        <div style="border-top:1px dashed #666;padding-top:6px;">
          <div style="font-size:11px;font-weight:bold;margin-bottom:4px;">Products:</div>
          ${itemsHtml}
        </div>
      </body></html>`;
    printHtmlViaIframe(html);
  };

  const handleMoveToTrash = async (order: StoredOrder) => {
    try {
      await updateOrderDetailsAdmin(order.docId, { deletedAtMs: Date.now() }, order.trackingHash);
      onSuccess(`Order #${order.orderId} Moved to trash (restorable up to 30 days).`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to move to trash.');
    }
  };

  const handleRestoreOrder = async (order: StoredOrder) => {
    try {
      await updateOrderDetailsAdmin(order.docId, { deletedAtMs: null }, order.trackingHash);
      onSuccess(`Order #${order.orderId} Restored successfully.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to restore.');
    }
  };

  const handleDeletePermanent = async (order: StoredOrder) => {
    try {
      await deleteOrderPermanentlyAdmin(order.docId, order.trackingHash);
      onSuccess(`Order #${order.orderId} Permanently deleted.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not delete.');
    }
  };

  const handleExportCsv = () => {
    const headers = ['OrderID', 'Date', 'Status', 'Customer', 'Phone', 'Area', 'Address', 'Total', 'Courier', 'Tracking'];
    const rows = filteredOrders.map((o) => [
      o.orderId,
      o.createdAt,
      o.status,
      o.customerName,
      o.phone,
      o.areaLabel,
      o.address,
      String(o.total),
      o.courierName || '',
      o.trackingCode || '',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mallika-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onSuccess('Order list CSV Downloaded in format.');
  };

  const handleCreateManualOrder = async (e: FormEvent) => {
    e.preventDefault();
    const chosen = products.find((p) => p.id === mProductId) || products[0];
    if (!mName.trim() || !mPhone.trim() || !mAddress.trim() || !chosen) {
      onError('Select name, phone, address, and product.');
      return;
    }
    setCreatingManual(true);
    try {
      const qty = Math.max(1, Math.min(50, Math.floor(mQty)));
      const subtotal = chosen.price * qty;
      const baseFee =
        mArea === 'outside'
          ? (opsPublic?.outsideDhakaDelivery ?? 130)
          : (opsPublic?.insideDhakaDelivery ?? 70);
      const freeLimit = opsPublic?.freeDeliveryThreshold ?? 2500;
      const deliveryFee = freeLimit > 0 && subtotal >= freeLimit ? 0 : baseFee;

      const created = await createManualOrderAdmin({
        customerName: mName.trim(),
        phone: mPhone.trim(),
        area: mArea,
        address: mAddress.trim(),
        deliveryNote: mNote.trim(),
        deliveryFee,
        source: 'manual',
        items: [
          {
            productId: chosen.id,
            name: chosen.name,
            size: chosen.sizes[0] || 'Standard',
            colorName: chosen.colors[0]?.name || 'Default',
            quantity: qty,
            unitPrice: chosen.price,
            unitCost: chosen.costPrice,
            lineTotal: subtotal,
          },
        ],
      });
      setMName('');
      setMPhone('');
      setMAddress('');
      setMNote('');
      setMQty(1);
      setShowManualModal(false);
      onSuccess(`Manual order #${created.orderId} Successfully created!`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to create manual order.');
    } finally {
      setCreatingManual(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold text-[#1C1917]">
            Order management and courier booking
          </h3>
          <p className="text-sm text-[#57534E] mt-1">
            8 statuses, fraud check score, courier booking, 4x6 label printing, and per-order profit calculation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowManualModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#171310] hover:bg-[#7A1C32] rounded-xl cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New Order
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1C1917] bg-white border border-[#DED6C8] hover:bg-[#FAF8F4] rounded-xl cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          {onOpenCashMemo && (
            <button
              type="button"
              onClick={() => onOpenCashMemo()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1C1917] bg-[#FAF8F4] hover:bg-[#EFE9DF] border border-[#DED6C8] rounded-xl cursor-pointer"
            >
              <Receipt className="w-3.5 h-3.5 text-[#7A1C32]" /> Cash memo
            </button>
          )}
          {onOpenMonthlyReport && !isModerator && (
            <button
              type="button"
              onClick={onOpenMonthlyReport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#7A1C32] hover:bg-[#5E1425] rounded-xl cursor-pointer"
            >
              <TrendingUp className="w-3.5 h-3.5" /> Monthly statement
            </button>
          )}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-[#E5DEC9] flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FAF4EC] text-[#7A1C32] flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-[#78716C]">Live Products</p>
            <p className="text-lg font-bold text-[#1C1917] tabular-nums">
              {kpis.liveProducts} / {products.length}
            </p>
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-[#E5DEC9] flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#92400E] flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-[#78716C]">New Order</p>
            <p className="text-lg font-bold text-[#1C1917] tabular-nums">{kpis.newOrders}items</p>
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-[#E5DEC9] flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#DCFCE7] text-[#166534] flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-[#78716C]">Total sales</p>
            <p className="text-lg font-bold text-[#1C1917] tabular-nums truncate">
              {formatBDT(kpis.totalRevenue, 'bn')}
            </p>
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-[#E5DEC9] flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FAF4EC] text-[#9A6E1C] flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-[#78716C]">Active quiz</p>
            <p className="text-lg font-bold text-[#1C1917] tabular-nums">{kpis.activeQuizzes}items</p>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white border border-[#E5DEC9] rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl border cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-[#171310] text-white border-[#171310]'
                : 'bg-[#FAF8F4] text-[#57534E] border-[#DED6C8]'
            }`}
          >
            All ({activeOrders.length})
          </button>
          {ORDER_STATUSES.map((st) => {
            const count = activeOrders.filter((o) => o.status === st).length;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-xl border cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#7A1C32] text-white border-[#7A1C32]'
                    : 'bg-[#FAF8F4] text-[#57534E] border-[#DED6C8]'
                }`}
              >
                {getOrderStatusLabel(st)} ({count})
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setStatusFilter('trash')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl border inline-flex items-center gap-1 cursor-pointer ${
              statusFilter === 'trash'
                ? 'bg-[#991B1B] text-white border-[#991B1B]'
                : 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
            }`}
          >
            <Trash2 className="w-3 h-3" /> Trash ({trashOrders.length})
          </button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by order ID, name, phone, or tracking code..."
            className="w-full pl-10 pr-4 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl focus:outline-none focus:border-[#7A1C32]"
          />
        </div>
      </div>

      {/* Orders List */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white border border-[#E5DEC9] rounded-2xl p-12 text-center space-y-2">
          <Package className="w-8 h-8 mx-auto text-[#A89E91]" />
          <p className="text-base font-semibold text-[#1C1917]">No orders found</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const fraud = getFraudBadge(order.phone);
            const isExpanded = expandedDocId === order.docId;
            const d = getDraft(order);
            const orderCogs = order.items.reduce((s, it) => {
              const uc = typeof it.unitCost === 'number' ? it.unitCost : (costById.get(it.productId) ?? 0);
              return s + uc * it.quantity;
            }, 0);
            const orderProfit =
              order.total -
              orderCogs -
              (Number(d.courierCost) || 0) -
              (Number(d.packagingCost) || 0) -
              (Number(d.codCharge) || 0);

            return (
              <div
                key={order.docId}
                className="bg-white border border-[#E5DEC9] rounded-2xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFE9DF]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold text-[#1C1917] tabular-nums">
                      #{order.orderId}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 text-xs font-bold rounded-lg border ${
                        STATUS_BADGE_STYLE[order.status] || 'bg-[#F2F0EC] text-[#57534E]'
                      }`}
                    >
                      {getOrderStatusLabel(order.status)}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold rounded-lg border ${fraud.cls}`}
                    >
                      {fraud.label.includes('Risk') || fraud.label.includes('Block') ? (
                        <ShieldAlert className="w-3 h-3" />
                      ) : (
                        <CheckCircle2 className="w-3 h-3" />
                      )}
                      {fraud.label}
                    </span>
                    <span className="text-xs text-[#78716C]">{order.createdAt}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={`tel:${order.phone}`}
                      className="p-2 rounded-xl bg-[#FAF8F4] border border-[#DED6C8] text-[#1C1917] hover:bg-[#EFE9DF]"
                      title="Call"
                    >
                      <Phone className="w-3.5 h-3.5" />
                    </a>
                    <a
                      href={buildWhatsappUrl(
                        order.phone,
                        `Assalamu Alaikum ${order.customerName}, we are reaching out from Mallika Fashion House regarding your order #${order.orderId} (${getOrderStatusLabel(order.status)}).`,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-xl bg-[#DCFCE7] text-[#166534] hover:bg-[#BBF7D0]"
                      title="WhatsApp"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => handlePrintParcelLabel(order)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#1C1917] bg-[#FAF8F4] border border-[#DED6C8] rounded-xl cursor-pointer"
                      title="4x6 parcel label print"
                    >
                      <Printer className="w-3.5 h-3.5" /> Label
                    </button>
                    {onOpenCashMemo && (
                      <button
                        type="button"
                        onClick={() => onOpenCashMemo(order.orderId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#7A1C32] bg-[#FDF2F4] border border-[#FBCFE8] rounded-xl cursor-pointer"
                      >
                        <Receipt className="w-3.5 h-3.5" /> Invoice
                      </button>
                    )}

                    {statusFilter === 'trash' ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleRestoreOrder(order)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-[#166534] text-white rounded-xl cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Restore
                        </button>
                        {!isModerator && (
                          <button
                            type="button"
                            onClick={() => void handleDeletePermanent(order)}
                            className="px-2.5 py-1.5 text-xs font-bold bg-[#991B1B] text-white rounded-xl cursor-pointer"
                          >
                            Delete permanently
                          </button>
                        )}
                      </div>
                    ) : (
                      <select
                        value={order.status}
                        onChange={(e) =>
                          void handleUpdateOrderStatus(order, e.target.value as OrderStatus)
                        }
                        className="px-3 py-1.5 text-xs font-semibold bg-[#FAF8F4] border border-[#DED6C8] rounded-xl cursor-pointer"
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {getOrderStatusLabel(st)}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>

                {/* Main summary row */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-[#57534E]">
                  <div className="space-y-1.5">
                    <p className="font-bold text-[#1C1917]">{order.customerName}</p>
                    <p className="tabular-nums text-xs">{order.phone}</p>
                    <p className="flex items-start gap-1.5 text-xs">
                      <MapPin className="w-3.5 h-3.5 text-[#7A1C32] mt-0.5 shrink-0" />
                      <span>
                        {order.areaLabel}: {order.address}
                      </span>
                    </p>
                    {order.trackingCode && (
                      <p className="text-xs font-mono font-bold text-[#0F766E]">
                        {order.courierName || 'Courier'}: {order.trackingCode}
                      </p>
                    )}
                  </div>

                  <div className="md:pl-5 md:border-l border-[#EFE9DF] space-y-1.5 text-xs">
                    {order.items.map((item, idx) => (
                      <div key={idx} className="flex justify-between gap-2 text-[#1C1917]">
                        <span className="truncate">
                          {item.name} ({item.size}) × {item.quantity}
                        </span>
                        <span className="font-semibold tabular-nums shrink-0">
                          {formatBDT(item.lineTotal ?? item.unitPrice * item.quantity, 'bn')}
                        </span>
                      </div>
                    ))}
                    {order.discountAmount && order.discountAmount > 0 ? (
                      <div className="flex justify-between text-[#166534] font-semibold">
                        <span className="inline-flex items-center gap-1">
                          <Tag className="w-3 h-3" /> Coupon ({order.couponCode})
                        </span>
                        <span className="tabular-nums">-{formatBDT(order.discountAmount, 'bn')}</span>
                      </div>
                    ) : null}
                    <div className="pt-1.5 border-t border-[#EFE9DF] flex justify-between text-sm font-bold text-[#7A1C32]">
                      <span>Total Bill</span>
                      <span className="tabular-nums">{formatBDT(order.total, 'bn')}</span>
                    </div>
                  </div>
                </div>

                {/* Expand toggle */}
                <div className="flex items-center justify-between pt-2 border-t border-[#EFE9DF]">
                  <button
                    type="button"
                    onClick={() => setExpandedDocId(isExpanded ? null : order.docId)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7A1C32] cursor-pointer"
                  >
                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    <span>{isExpanded ? 'Hide details' : 'Courier, profit, notes, and timeline'}</span>
                  </button>

                  {statusFilter !== 'trash' && (
                    <button
                      type="button"
                      onClick={() => void handleMoveToTrash(order)}
                      className="inline-flex items-center gap-1 text-xs text-[#991B1B] hover:underline cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Move to trash
                    </button>
                  )}
                </div>

                {/* Expanded Operational Panel */}
                {isExpanded && (
                  <div className="p-4 rounded-xl bg-[#FAF8F4] border border-[#E5DEC9] space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                      <div>
                        <label className="block font-semibold text-[#57534E] mb-1">Courier name</label>
                        <input
                          type="text"
                          value={d.courierName}
                          onChange={(e) => setDraftField(order, 'courierName', e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-[#DED6C8] rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#57534E] mb-1">Tracking code</label>
                        <input
                          type="text"
                          value={d.trackingCode}
                          onChange={(e) => setDraftField(order, 'trackingCode', e.target.value)}
                          placeholder="e.g.: SF-123456"
                          className="w-full px-3 py-2 bg-white border border-[#DED6C8] rounded-lg font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#57534E] mb-1">Weight (kg)</label>
                        <input
                          type="number"
                          step="0.1"
                          value={d.parcelWeightKg}
                          onChange={(e) => setDraftField(order, 'parcelWeightKg', e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-[#DED6C8] rounded-lg tabular-nums"
                        />
                      </div>
                    </div>

                    {!isModerator && (
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs items-end">
                        <div>
                          <label className="block font-semibold text-[#57534E] mb-1">Courier charge (৳)</label>
                          <input
                            type="number"
                            value={d.courierCost}
                            onChange={(e) => setDraftField(order, 'courierCost', e.target.value)}
                            className="w-full px-3 py-2 bg-white border border-[#DED6C8] rounded-lg tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-[#57534E] mb-1">Packaging Cost (৳)</label>
                          <input
                            type="number"
                            value={d.packagingCost}
                            onChange={(e) => setDraftField(order, 'packagingCost', e.target.value)}
                            className="w-full px-3 py-2 bg-white border border-[#DED6C8] rounded-lg tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-[#57534E] mb-1">COD Charge (৳)</label>
                          <input
                            type="number"
                            value={d.codCharge}
                            onChange={(e) => setDraftField(order, 'codCharge', e.target.value)}
                            className="w-full px-3 py-2 bg-white border border-[#DED6C8] rounded-lg tabular-nums"
                          />
                        </div>
                        <div className={`p-2 rounded-lg border text-center ${orderProfit >= 0 ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#166534]' : 'bg-[#FEE2E2] border-[#FCA5A5] text-[#991B1B]'}`}>
                          <span className="block text-[10px] font-semibold">Estimated profit</span>
                          <span className="text-sm font-bold tabular-nums">
                            {formatBDT(orderProfit, 'bn')}
                          </span>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block font-semibold text-[#57534E] mb-1">Address (editable)</label>
                        <input
                          type="text"
                          value={d.address}
                          onChange={(e) => setDraftField(order, 'address', e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-[#DED6C8] rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#57534E] mb-1">Internal team note</label>
                        <input
                          type="text"
                          value={d.internalNote}
                          onChange={(e) => setDraftField(order, 'internalNote', e.target.value)}
                          placeholder="e.g., Confirmed via phone"
                          className="w-full px-3 py-2 bg-white border border-[#DED6C8] rounded-lg"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleSaveOrderDetails(order)}
                        className="px-4 py-2 bg-[#7A1C32] text-white text-xs font-bold rounded-xl cursor-pointer"
                      >
                        Save updates
                      </button>
                    </div>

                    {order.timeline && order.timeline.length > 0 && (
                      <div className="pt-2 border-t border-[#E5DEC9] space-y-1">
                        <p className="text-[11px] font-bold text-[#78716C] flex items-center gap-1">
                          <Clock className="w-3 h-3" /> Activity timeline
                        </p>
                        {order.timeline.slice(0, 6).map((ev, i) => (
                          <div key={i} className="flex justify-between text-[11px] text-[#57534E]">
                            <span>• {ev.label}</span>
                            <span className="tabular-nums text-[#78716C]">
                              {new Date(ev.atMs).toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'short' })}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Manual Order Modal */}
      {showManualModal && (
        <div
          className="fixed inset-0 z-[80] bg-black/60 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowManualModal(false);
          }}
        >
          <form
            onSubmit={handleCreateManualOrder}
            className="w-full max-w-md bg-white rounded-2xl p-5 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#E5DEC9]">
              <h4 className="text-base font-bold text-[#1C1917]">Manual order entry</h4>
              <button type="button" onClick={() => setShowManualModal(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              required
              value={mName}
              onChange={(e) => setMName(e.target.value)}
              placeholder="Customer Name *"
              className="w-full px-3 py-2 text-sm border border-[#DED6C8] rounded-xl"
            />
            <input
              type="tel"
              required
              value={mPhone}
              onChange={(e) => setMPhone(e.target.value)}
              placeholder="Mobile Number *"
              className="w-full px-3 py-2 text-sm border border-[#DED6C8] rounded-xl"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={mArea}
                onChange={(e) => setMArea(e.target.value === 'outside' ? 'outside' : 'dhaka')}
                className="px-3 py-2 text-sm border border-[#DED6C8] rounded-xl"
              >
                <option value="dhaka">Inside Dhaka</option>
                <option value="outside">Outside Dhaka</option>
              </select>
              <input
                type="number"
                min={1}
                max={50}
                value={mQty}
                onChange={(e) => setMQty(Number(e.target.value) || 1)}
                placeholder="Qty"
                className="px-3 py-2 text-sm border border-[#DED6C8] rounded-xl tabular-nums"
              />
            </div>
            <select
              value={mProductId}
              onChange={(e) => setMProductId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#DED6C8] rounded-xl"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — ৳{p.price}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={mAddress}
              onChange={(e) => setMAddress(e.target.value)}
              placeholder="Complete address *"
              className="w-full px-3 py-2 text-sm border border-[#DED6C8] rounded-xl"
            />
            <input
              type="text"
              value={mNote}
              onChange={(e) => setMNote(e.target.value)}
              placeholder="Note (optional)"
              className="w-full px-3 py-2 text-sm border border-[#DED6C8] rounded-xl"
            />
            <button
              type="submit"
              disabled={creatingManual}
              className="w-full py-2.5 bg-[#7A1C32] hover:bg-[#5E1425] text-white text-sm font-bold rounded-xl cursor-pointer"
            >
              {creatingManual ? 'Creating...' : 'Create order'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
