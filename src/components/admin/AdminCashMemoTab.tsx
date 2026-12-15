import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  FileDown,
  Loader2,
  MapPin,
  PenTool,
  Phone,
  Receipt,
  RotateCcw,
  Search,
  ShoppingBag,
} from 'lucide-react';
import { formatBDT } from '../../data/products';
import {
  getSignatureFontClass,
  getSignatureInkClass,
  loadPdfSignatureSettings,
  savePdfSignatureSettings,
  type PdfSignatureSettings,
} from '../../lib/pdfSignature';
import type { StoredOrder } from '../../types/store';
import { BRAND_LOGO_URL } from '../BrandLogo';

interface AdminCashMemoTabProps {
  orders: StoredOrder[];
  storeName: string;
  storeAddress: string;
  storePhone: string;
  storeEmail: string;
  initialOrderId?: string;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

type PaymentMark = 'cod' | 'paid' | 'partial';

const DEFAULT_MEMO_NOTE =
  'বিক্রিত পণ্য পরিবর্তনযোগ্য হলে ৩ দিনের মধ্যে অক্ষত অবস্থায় ক্যাশ মেমোসহ যোগাযোগ করুন। মল্লিকা ফ্যাশন হাউস থেকে কেনাকাটার জন্য আন্তরিক ধন্যবাদ।';

function normalizeOrderQuery(input: string): string {
  return input.trim().replace(/^#+/, '').toLowerCase();
}

function findMatchingOrders(orders: StoredOrder[], rawQuery: string): StoredOrder[] {
  const q = normalizeOrderQuery(rawQuery);
  if (!q) return [];

  const exact = orders.filter((o) => o.orderId.toLowerCase() === q);
  if (exact.length > 0) return exact;

  const prefixed = orders.filter(
    (o) =>
      o.orderId.toLowerCase() === `mfh-${q}` ||
      o.orderId.toLowerCase().endsWith(`-${q}`),
  );
  if (prefixed.length > 0) return prefixed;

  return orders.filter(
    (o) =>
      o.orderId.toLowerCase().includes(q) ||
      o.phone.toLowerCase().includes(q) ||
      o.customerName.toLowerCase().includes(q),
  );
}

export function AdminCashMemoTab({
  orders,
  storeName,
  storeAddress,
  storePhone,
  storeEmail,
  initialOrderId = '',
  onSuccess,
  onError,
}: AdminCashMemoTabProps) {
  const [orderInput, setOrderInput] = useState<string>(initialOrderId);
  const [activeQuery, setActiveQuery] = useState<string>(initialOrderId);
  const [selectedDocId, setSelectedDocId] = useState<string>('');

  const [paymentMark, setPaymentMark] = useState<PaymentMark>('cod');
  const [advanceAmountInput, setAdvanceAmountInput] = useState<string>('0');
  const [memoNote, setMemoNote] = useState<string>(DEFAULT_MEMO_NOTE);
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);

  const [signatureSettings, setSignatureSettings] = useState<PdfSignatureSettings>(() =>
    loadPdfSignatureSettings(),
  );
  const [embeddedLogoUrl, setEmbeddedLogoUrl] = useState<string>(BRAND_LOGO_URL);

  const memoPrintRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    savePdfSignatureSettings(signatureSettings);
  }, [signatureSettings]);

  // Preload store logo into a data URL so html2canvas never hits CORS/cache errors
  useEffect(() => {
    let active = true;
    const loadDataUrl = async () => {
      try {
        const res = await fetch(BRAND_LOGO_URL);
        if (!res.ok) return;
        const blob = await res.blob();
        const reader = new FileReader();
        reader.onloadend = () => {
          if (active && typeof reader.result === 'string') {
            setEmbeddedLogoUrl(reader.result);
          }
        };
        reader.readAsDataURL(blob);
      } catch {
        // Keep relative path fallback
      }
    };
    void loadDataUrl();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (initialOrderId && initialOrderId.trim()) {
      setOrderInput(initialOrderId);
      setActiveQuery(initialOrderId);
      setSelectedDocId('');
      setPaymentMark('cod');
      setAdvanceAmountInput('0');
    }
  }, [initialOrderId]);

  const matchingOrders = useMemo(
    () => findMatchingOrders(orders, activeQuery),
    [orders, activeQuery],
  );

  const activeOrder = useMemo<StoredOrder | null>(() => {
    if (selectedDocId) {
      const explicit = orders.find((o) => o.docId === selectedDocId);
      if (explicit) return explicit;
    }
    if (matchingOrders.length > 0) {
      return matchingOrders[0];
    }
    return null;
  }, [orders, matchingOrders, selectedDocId]);

  const recentOrders = useMemo(() => orders.slice(0, 6), [orders]);

  const handleLookupSubmit = (e: FormEvent) => {
    e.preventDefault();
    onError('');
    const cleaned = orderInput.trim();
    if (!cleaned) {
      onError('ক্যাশ মেমো তৈরি করতে অনুগ্রহ করে অর্ডার নং লিখুন।');
      return;
    }
    setActiveQuery(cleaned);
    setSelectedDocId('');
    const found = findMatchingOrders(orders, cleaned);
    if (found.length === 0) {
      onError(`"${cleaned}" নম্বরে কোনো অর্ডার খুঁজে পাওয়া যায়নি।`);
    } else {
      const target = found[0];
      setPaymentMark(target.status === 'সম্পন্ন' ? 'paid' : 'cod');
      setAdvanceAmountInput('0');
    }
  };

  const handleSelectOrder = (order: StoredOrder) => {
    onError('');
    setOrderInput(order.orderId);
    setActiveQuery(order.orderId);
    setSelectedDocId(order.docId);
    setPaymentMark(order.status === 'সম্পন্ন' ? 'paid' : 'cod');
    setAdvanceAmountInput('0');
  };

  const handleDownloadPdf = async () => {
    if (!activeOrder || !memoPrintRef.current) return;
    setExportingPdf(true);
    onError('');
    try {
      if (typeof document !== 'undefined' && document.fonts?.ready) {
        try {
          await Promise.race([
            document.fonts.ready,
            new Promise((resolve) => window.setTimeout(resolve, 1500)),
          ]);
        } catch {
          // Proceed with system fallback fonts if webfont loading stalls
        }
      }

      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas-pro'),
        import('jspdf'),
      ]);

      const canvas = await html2canvas(memoPrintRef.current, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#FFFFFF',
        scrollX: 0,
        scrollY: 0,
        windowWidth: 794,
        logging: false,
      });

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgData = canvas.toDataURL('image/png');
      const imgHeight = Math.min(pageHeight, (canvas.height * pageWidth) / canvas.width);

      pdf.addImage(imgData, 'PNG', 0, 0, pageWidth, imgHeight, undefined, 'FAST');
      const safeOrderSlug = activeOrder.orderId.replace(/[^a-zA-Z0-9_-]/g, '');
      pdf.save(`mallika-cash-memo-${safeOrderSlug || 'order'}.pdf`);
      onSuccess(`অর্ডার #${activeOrder.orderId}-এর ক্যাশ মেমো PDF ডাউনলোড হয়েছে।`);
    } catch (err) {
      onError(
        err instanceof Error
          ? `ক্যাশ মেমো PDF তৈরি করা যায়নি: ${err.message}`
          : 'ক্যাশ মেমো PDF ডাউনলোড করতে সমস্যা হয়েছে।',
      );
    } finally {
      setExportingPdf(false);
    }
  };

  const signatureFontClass = getSignatureFontClass(signatureSettings.fontStyle);
  const signatureInkClass = getSignatureInkClass(signatureSettings.inkColor);
  const trimmedSignatureName = signatureSettings.nameText.trim();
  const trimmedDesignation =
    signatureSettings.designation.trim() || 'স্বত্বাধিকারী / অনুমোদিত স্বাক্ষরকারী';
  const todayPrintDateBn = new Date().toLocaleDateString('bn-BD', { dateStyle: 'medium' });

  const advancePaid = useMemo(() => {
    if (!activeOrder) return 0;
    if (paymentMark === 'paid') return activeOrder.total;
    if (paymentMark === 'cod') return 0;
    const raw = Math.max(0, Math.round(Number(advanceAmountInput) || 0));
    return Math.min(activeOrder.total, raw);
  }, [activeOrder, paymentMark, advanceAmountInput]);

  const dueAmount = activeOrder ? Math.max(0, activeOrder.total - advancePaid) : 0;
  const totalPieces = activeOrder
    ? activeOrder.items.reduce((sum, item) => sum + item.quantity, 0)
    : 0;

  const paymentStatusBadge =
    paymentMark === 'paid'
      ? { label: 'পরিশোধিত · PAID', classes: 'bg-[#DCFCE7] text-[#166534] border-[#86EFAC]' }
      : paymentMark === 'partial'
        ? { label: 'আংশিক পরিশোধিত · PARTIAL', classes: 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]' }
        : { label: 'ক্যাশ অন ডেলিভারি · COD', classes: 'bg-[#FDF2F4] text-[#7A1C32] border-[#FBCFE8]' };

  const renderCashMemoDocument = (forPdf: boolean) => {
    if (!activeOrder) return null;

    return (
      <div
        className={
          forPdf
            ? 'w-[794px] min-h-[1122px] bg-[#FFFFFF] text-[#1C1917] p-9 flex flex-col justify-between font-sans'
            : 'bg-white border border-[#D9CDB8] rounded-2xl shadow-sm p-6 sm:p-9 text-[#1C1917] space-y-6'
        }
      >
        <div className="space-y-6">
          {/* Top Boutique Letterhead */}
          <div className="border-b-2 border-[#7A1C32] pb-5 flex flex-col sm:flex-row sm:items-start justify-between gap-5">
            <div className="flex items-start gap-3.5">
              <div className="w-14 h-14 rounded-full bg-white border-2 border-[#D4AF37] p-1 shrink-0 overflow-hidden flex items-center justify-center">
                <img
                  src={embeddedLogoUrl}
                  alt={storeName}
                  className="w-full h-full object-contain rounded-full"
                />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#9A6E1C]">
                  ক্যাশ মেমো ও বিক্রয় রশিদ · Cash Memo
                </p>
                <h2 className="text-2xl font-bold text-[#1C1917] mt-0.5">{storeName}</h2>
                <p className="text-xs text-[#57534E] mt-1">{storeAddress}</p>
                <p className="text-xs text-[#57534E] tabular-nums mt-0.5">
                  মোবাইল: {storePhone}
                  {storeEmail ? ` · ইমেইল: ${storeEmail}` : ''}
                </p>
              </div>
            </div>

            <div className="sm:text-right space-y-1.5 shrink-0">
              <div className="inline-block px-3.5 py-1 rounded-lg bg-[#7A1C32] text-white text-xs font-bold tracking-wide">
                CASH MEMO / INVOICE
              </div>
              <p className="text-sm font-bold text-[#1C1917] tabular-nums">
                অর্ডার নং: #{activeOrder.orderId}
              </p>
              <p className="text-xs text-[#57534E] tabular-nums">
                মেমো নং: CM-{activeOrder.orderId}
              </p>
              <p className="text-xs text-[#57534E]">তারিখ: {activeOrder.createdAt}</p>
              <div>
                <span
                  className={`inline-block px-2.5 py-0.5 text-[11px] font-bold rounded-md border ${paymentStatusBadge.classes}`}
                >
                  {paymentStatusBadge.label}
                </span>
              </div>
            </div>
          </div>

          {/* 2-Column Customer & Order Metadata Box */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-[#FAF8F4] border border-[#E5DEC9] space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#7A1C32]">
                ক্রেতার তথ্য (Bill To)
              </p>
              <p className="text-base font-bold text-[#1C1917]">{activeOrder.customerName}</p>
              <p className="text-xs text-[#57534E] flex items-center gap-1.5 tabular-nums">
                <Phone className="w-3.5 h-3.5 text-[#7A1C32] shrink-0" />
                <span>{activeOrder.phone}</span>
              </p>
              <p className="text-xs text-[#57534E] flex items-start gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#7A1C32] shrink-0 mt-0.5" />
                <span>
                  {activeOrder.areaLabel}: {activeOrder.address}
                </span>
              </p>
              {activeOrder.deliveryNote && (
                <p className="text-[11px] text-[#78716C] pt-1 border-t border-[#E5DEC9]">
                  ডেলিভারি নোট: {activeOrder.deliveryNote}
                </p>
              )}
            </div>

            <div className="p-4 rounded-xl bg-[#FAF8F4] border border-[#E5DEC9] space-y-1.5 text-xs">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#7A1C32]">
                অর্ডার ও পেমেন্ট তথ্য
              </p>
              <div className="flex justify-between gap-2 pt-0.5">
                <span className="text-[#57534E]">অর্ডার স্ট্যাটাস:</span>
                <span className="font-bold text-[#1C1917]">{activeOrder.status}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#57534E]">পেমেন্ট মাধ্যম:</span>
                <span className="font-semibold text-[#1C1917]">{activeOrder.paymentMethod}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#57534E]">মোট আইটেম ও পরিমাণ:</span>
                <span className="font-semibold tabular-nums">
                  {activeOrder.items.length.toLocaleString('bn-BD')} ধরন ({totalPieces.toLocaleString('bn-BD')} পিস)
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#57534E]">মেমো প্রিন্ট তারিখ:</span>
                <span className="font-semibold tabular-nums">{todayPrintDateBn}</span>
              </div>
            </div>
          </div>

          {/* Itemized Product Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-[#EFE6D8] text-[#1C1917] font-bold">
                  <th className="py-2.5 px-3 text-center border border-[#D9CDB8] w-12">ক্র.</th>
                  <th className="py-2.5 px-3 text-left border border-[#D9CDB8]">পণ্যের বিবরণ</th>
                  <th className="py-2.5 px-3 text-center border border-[#D9CDB8] w-20">পরিমাণ</th>
                  <th className="py-2.5 px-3 text-right border border-[#D9CDB8] w-28">একক দর</th>
                  <th className="py-2.5 px-3 text-right border border-[#D9CDB8] w-32">মোট মূল্য</th>
                </tr>
              </thead>
              <tbody>
                {activeOrder.items.map((item, idx) => {
                  const qty = Math.max(1, Number(item.quantity) || 1);
                  const unitPrice = Number(item.unitPrice) || 0;
                  const lineTotal =
                    typeof item.lineTotal === 'number' ? item.lineTotal : unitPrice * qty;
                  return (
                    <tr
                      key={`${item.productId || 'item'}-${idx}`}
                      className={idx % 2 === 1 ? 'bg-[#FAF8F4]' : 'bg-white'}
                    >
                      <td className="py-2.5 px-3 border border-[#E5DEC9] text-center tabular-nums font-medium text-[#57534E]">
                        {(idx + 1).toLocaleString('bn-BD')}
                      </td>
                      <td className="py-2.5 px-3 border border-[#E5DEC9]">
                        <p className="font-semibold text-[#1C1917]">{item.name || 'পণ্য'}</p>
                        <p className="text-[11px] text-[#78716C]">
                          সাইজ: {item.size || 'স্ট্যান্ডার্ড'} · রঙ: {item.colorName || 'ডিফল্ট'}
                        </p>
                      </td>
                      <td className="py-2.5 px-3 border border-[#E5DEC9] text-center tabular-nums font-semibold">
                        {qty.toLocaleString('bn-BD')}
                      </td>
                      <td className="py-2.5 px-3 border border-[#E5DEC9] text-right tabular-nums text-[#57534E]">
                        {formatBDT(unitPrice, 'bn')}
                      </td>
                      <td className="py-2.5 px-3 border border-[#E5DEC9] text-right tabular-nums font-bold text-[#1C1917]">
                        {formatBDT(lineTotal, 'bn')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Totals & Note Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-start pt-1">
            <div className="sm:col-span-6 p-4 rounded-xl bg-[#FAF8F4] border border-[#E5DEC9] space-y-1.5">
              <p className="text-xs font-bold text-[#7A1C32]">শর্তাবলি ও বিশেষ নোট</p>
              <p className="text-xs text-[#57534E] leading-relaxed">
                {memoNote.trim() || DEFAULT_MEMO_NOTE}
              </p>
            </div>

            <div className="sm:col-span-6 rounded-xl border border-[#D9CDB8] overflow-hidden">
              <div className="divide-y divide-[#EFE9DF] text-xs sm:text-sm">
                <div className="px-4 py-2.5 flex items-center justify-between">
                  <span className="text-[#57534E]">পণ্যের উপমোট (Subtotal)</span>
                  <span className="font-semibold tabular-nums">
                    {formatBDT(activeOrder.subtotal, 'bn')}
                  </span>
                </div>

                {activeOrder.discountAmount && activeOrder.discountAmount > 0 ? (
                  <div className="px-4 py-2.5 flex items-center justify-between text-[#166534] bg-[#F0FDF4]">
                    <span>
                      কুপন ছাড়{activeOrder.couponCode ? ` (${activeOrder.couponCode})` : ''}
                    </span>
                    <span className="font-semibold tabular-nums">
                      -{formatBDT(activeOrder.discountAmount, 'bn')}
                    </span>
                  </div>
                ) : null}

                <div className="px-4 py-2.5 flex items-center justify-between">
                  <span className="text-[#57534E]">ডেলিভারি চার্জ</span>
                  <span className="font-semibold tabular-nums">
                    {activeOrder.deliveryFee === 0
                      ? 'ফ্রি ডেলিভারি'
                      : formatBDT(activeOrder.deliveryFee, 'bn')}
                  </span>
                </div>

                <div className="px-4 py-3 flex items-center justify-between bg-[#FDF2F4] text-[#7A1C32]">
                  <span className="font-bold text-sm sm:text-base">সর্বমোট বিল</span>
                  <span className="font-bold text-base sm:text-lg tabular-nums">
                    {formatBDT(activeOrder.total, 'bn')}
                  </span>
                </div>

                {(paymentMark === 'paid' || paymentMark === 'partial') && (
                  <>
                    <div className="px-4 py-2 flex items-center justify-between text-[#166534]">
                      <span>পরিশোধিত / অগ্রিম জমা</span>
                      <span className="font-semibold tabular-nums">
                        {formatBDT(advancePaid, 'bn')}
                      </span>
                    </div>
                    <div className="px-4 py-2.5 flex items-center justify-between bg-[#FAF8F4] font-bold">
                      <span>বাকি প্রদেয় (Due)</span>
                      <span
                        className={`tabular-nums ${
                          dueAmount === 0 ? 'text-[#166534]' : 'text-[#92400E]'
                        }`}
                      >
                        {formatBDT(dueAmount, 'bn')}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Signature & Footer Area */}
        <div className="pt-6">
          <div className="flex items-end justify-between gap-10 pt-2">
            <div className="w-[190px] text-center">
              <div className="h-[42px]" />
              <div className="border-t border-[#78716C] pt-1">
                <p className="text-[11px] font-bold text-[#1C1917]">ক্রেতার স্বাক্ষর</p>
                <p className="text-[9px] text-[#78716C]">{activeOrder.customerName}</p>
              </div>
            </div>

            {signatureSettings.enabled && (
              <div className="w-[240px] text-center">
                <div className="min-h-[42px] flex items-end justify-center pb-1 px-2">
                  {trimmedSignatureName ? (
                    <span
                      className={`${signatureFontClass} ${signatureInkClass} text-[30px] leading-none`}
                    >
                      {trimmedSignatureName}
                    </span>
                  ) : (
                    <span className="text-[10px]">&nbsp;</span>
                  )}
                </div>
                <div className="border-t border-[#1C1917] pt-1">
                  <p className="text-[11px] font-bold text-[#1C1917]">{trimmedDesignation}</p>
                  <p className="text-[9px] text-[#57534E]">{storeName}</p>
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 pt-2.5 border-t border-[#E5DEC9] flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#78716C]">
            <span>
              {storeName} — অফিশিয়াল ক্যাশ মেমো · অর্ডার #{activeOrder.orderId}
            </span>
            <span>ধন্যবাদ ও আবার আসবেন</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & PDF Action */}
      <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
        <div>
          <h3 className="text-xl font-bold text-[#1C1917] flex items-center gap-2">
            <Receipt className="w-5 h-5 text-[#7A1C32]" />
            <span>ক্যাশ মেমো তৈরি ও PDF ডাউনলোড</span>
          </h3>
          <p className="text-sm text-[#57534E] mt-1">
            যেকোনো অর্ডার নং (যেমন: MFH-1024 বা 1024) লিখুন — সাথে সাথে ওই অর্ডারের পূর্ণাঙ্গ ক্যাশ মেমো তৈরি হবে এবং PDF ডাউনলোড করতে পারবেন।
          </p>
        </div>

        <button
          type="button"
          disabled={!activeOrder || exportingPdf}
          onClick={() => void handleDownloadPdf()}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#7A1C32] hover:bg-[#5E1425] disabled:opacity-50 rounded-xl shadow-sm transition-colors shrink-0 cursor-pointer"
        >
          {exportingPdf ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <FileDown className="w-4 h-4" />
          )}
          <span>
            {exportingPdf
              ? 'ক্যাশ মেমো PDF তৈরি হচ্ছে...'
              : activeOrder
                ? `ক্যাশ মেমো PDF ডাউনলোড (#${activeOrder.orderId})`
                : 'ক্যাশ মেমো PDF ডাউনলোড'}
          </span>
        </button>
      </div>

      {/* Order No Lookup & Recent Orders Quick Pick */}
      <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 sm:p-6 space-y-4">
        <form onSubmit={handleLookupSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={orderInput}
              onChange={(e) => setOrderInput(e.target.value)}
              placeholder="অর্ডার নং লিখুন (যেমন: MFH-1024, 1024, বা ক্রেতার ফোন)..."
              aria-label="অর্ডার নং"
              className="w-full pl-10 pr-4 py-3 text-sm font-semibold bg-[#FAF8F4] border border-[#DED6C8] rounded-xl text-[#1C1917] focus:outline-none focus:border-[#7A1C32]"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] bg-[#171310] hover:bg-[#7A1C32] text-white text-sm font-semibold rounded-xl transition-colors shrink-0 cursor-pointer"
          >
            <Receipt className="w-4 h-4" />
            <span>মেমো তৈরি করুন</span>
          </button>
        </form>

        {/* Multiple Matches Picker */}
        {matchingOrders.length > 1 && (
          <div className="pt-1 space-y-2">
            <p className="text-xs font-semibold text-[#7A1C32]">
              একাধিক অর্ডার পাওয়া গেছে — নির্দিষ্ট অর্ডারটি বেছে নিন:
            </p>
            <div className="flex flex-wrap gap-2">
              {matchingOrders.slice(0, 8).map((o) => {
                const isSelected = activeOrder?.docId === o.docId;
                return (
                  <button
                    key={o.docId}
                    type="button"
                    onClick={() => handleSelectOrder(o)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#7A1C32] text-white border-[#7A1C32]'
                        : 'bg-[#FAF8F4] text-[#1C1917] border-[#DED6C8] hover:border-[#7A1C32]'
                    }`}
                  >
                    #{o.orderId} · {o.customerName} ({formatBDT(o.total, 'bn')})
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Quick-Pick Recent Orders */}
        {recentOrders.length > 0 && (
          <div className="pt-2 border-t border-[#EFE9DF] space-y-2">
            <p className="text-xs font-semibold text-[#57534E]">
              সাম্প্রতিক অর্ডার থেকে সরাসরি মেমো তৈরি করুন:
            </p>
            <div className="flex flex-wrap gap-2">
              {recentOrders.map((o) => {
                const isSelected = activeOrder?.docId === o.docId;
                return (
                  <button
                    key={o.docId}
                    type="button"
                    onClick={() => handleSelectOrder(o)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#7A1C32] text-white border-[#7A1C32]'
                        : 'bg-[#FAF8F4] text-[#1C1917] border-[#DED6C8] hover:bg-[#EFE9DF]'
                    }`}
                  >
                    <span className="tabular-nums">#{o.orderId}</span>
                    <span className="opacity-75">·</span>
                    <span>{o.customerName}</span>
                    <span className="opacity-75 tabular-nums">({formatBDT(o.total, 'bn')})</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Memo Options & Signature Quick Controls (when an order is matched) */}
      {activeOrder ? (
        <>
          <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-[#1C1917] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#166534]" />
                <span>ক্যাশ মেমো সেটিংস ও সিগনেচার</span>
              </h4>
              <span className="text-xs text-[#78716C]">
                অর্ডার #{activeOrder.orderId} · {activeOrder.customerName}
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Payment Mark & Partial Advance */}
              <div className="space-y-3">
                <div>
                  <span className="block text-xs font-semibold text-[#57534E] mb-1.5">
                    মেমোতে পেমেন্ট স্ট্যাটাস
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { key: 'cod', label: 'ক্যাশ অন ডেলিভারি (COD)' },
                        { key: 'paid', label: 'সম্পূর্ণ পরিশোধিত (PAID)' },
                        { key: 'partial', label: 'আংশিক অগ্রিম পরিশোধিত' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setPaymentMark(opt.key)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                          paymentMark === opt.key
                            ? 'bg-[#7A1C32] text-white border-[#7A1C32]'
                            : 'bg-[#FAF8F4] text-[#1C1917] border-[#DED6C8]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {paymentMark === 'partial' && (
                  <div>
                    <label
                      htmlFor="cash-memo-advance-input"
                      className="block text-xs font-semibold text-[#57534E] mb-1"
                    >
                      অগ্রিম পরিশোধিত টাকা (৳)
                    </label>
                    <input
                      id="cash-memo-advance-input"
                      type="number"
                      min={0}
                      max={activeOrder.total}
                      value={advanceAmountInput}
                      onChange={(e) => setAdvanceAmountInput(e.target.value)}
                      className="w-44 px-3 py-2 text-sm font-bold tabular-nums bg-[#FAF8F4] border border-[#DED6C8] rounded-xl text-[#1C1917] focus:outline-none focus:border-[#7A1C32]"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="cash-memo-note-input"
                    className="block text-xs font-semibold text-[#57534E] mb-1"
                  >
                    মেমোর নিচের নোট / শর্তাবলি
                  </label>
                  <input
                    id="cash-memo-note-input"
                    type="text"
                    value={memoNote}
                    onChange={(e) => setMemoNote(e.target.value)}
                    maxLength={220}
                    className="w-full px-3.5 py-2 text-xs font-medium bg-[#FAF8F4] border border-[#DED6C8] rounded-xl text-[#1C1917] focus:outline-none focus:border-[#7A1C32]"
                  />
                </div>
              </div>

              {/* Keyboard Signature Sync */}
              <div className="space-y-3 p-4 rounded-xl bg-[#FAF8F4] border border-[#E5DEC9]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#1C1917] flex items-center gap-1.5">
                    <PenTool className="w-3.5 h-3.5 text-[#7A1C32]" />
                    <span>বিক্রেতার সিগনেচার (কিবোর্ড)</span>
                  </span>
                  <div className="flex items-center gap-2">
                    {trimmedSignatureName && (
                      <button
                        type="button"
                        onClick={() =>
                          setSignatureSettings((prev) => ({ ...prev, nameText: '' }))
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#57534E] bg-white border border-[#DED6C8] rounded-md cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>মুছুন</span>
                      </button>
                    )}
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1C1917] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={signatureSettings.enabled}
                        onChange={(e) =>
                          setSignatureSettings((prev) => ({
                            ...prev,
                            enabled: e.target.checked,
                          }))
                        }
                        className="w-3.5 h-3.5 accent-[#7A1C32] cursor-pointer"
                      />
                      <span>দেখান</span>
                    </label>
                  </div>
                </div>

                {signatureSettings.enabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={signatureSettings.nameText}
                      onChange={(e) =>
                        setSignatureSettings((prev) => ({
                          ...prev,
                          nameText: e.target.value,
                        }))
                      }
                      placeholder="সিগনেচারের নাম লিখুন..."
                      maxLength={45}
                      aria-label="ক্যাশ মেমো সিগনেচার নাম"
                      className="px-3 py-2 text-xs font-medium bg-white border border-[#DED6C8] rounded-lg text-[#1C1917] focus:outline-none focus:border-[#7A1C32]"
                    />
                    <input
                      type="text"
                      value={signatureSettings.designation}
                      onChange={(e) =>
                        setSignatureSettings((prev) => ({
                          ...prev,
                          designation: e.target.value,
                        }))
                      }
                      placeholder="পদবি (যেমন: স্বত্বাধিকারী)"
                      maxLength={60}
                      aria-label="ক্যাশ মেমো পদবি"
                      className="px-3 py-2 text-xs font-medium bg-white border border-[#DED6C8] rounded-lg text-[#1C1917] focus:outline-none focus:border-[#7A1C32]"
                    />
                  </div>
                )}

                {signatureSettings.enabled && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { key: 'classic', label: 'ক্লাসিক' },
                        { key: 'brush', label: 'ব্রাশ' },
                        { key: 'modern', label: 'মডার্ন' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() =>
                          setSignatureSettings((prev) => ({
                            ...prev,
                            fontStyle: opt.key,
                          }))
                        }
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border cursor-pointer ${
                          signatureSettings.fontStyle === opt.key
                            ? 'bg-[#7A1C32] text-white border-[#7A1C32]'
                            : 'bg-white text-[#57534E] border-[#DED6C8]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Live On-Screen Cash Memo Preview */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#57534E] px-1">
              লাইভ ক্যাশ মেমো প্রিভিউ — PDF ডাউনলোড করলে ঠিক এই ফরম্যাটে A4 পেজে সেভ হবে
            </p>
            {renderCashMemoDocument(false)}
          </div>

          {/* Off-Screen Fixed A4 Canvas Target for Clean PDF Export */}
          <div
            aria-hidden="true"
            className="fixed -left-[9999px] top-0 w-[794px] pointer-events-none select-none"
          >
            <div ref={memoPrintRef}>{renderCashMemoDocument(true)}</div>
          </div>
        </>
      ) : (
        <div className="bg-white border border-[#E5DEC9] rounded-2xl p-12 text-center space-y-2.5">
          <ShoppingBag className="w-9 h-9 mx-auto text-[#A89E91]" />
          <p className="text-base font-bold text-[#1C1917]">
            {orders.length === 0
              ? 'এখনো কোনো অর্ডার আসেনি'
              : activeQuery
                ? `"${activeQuery}" অর্ডার নং-এ কোনো অর্ডার পাওয়া যায়নি`
                : 'উপরে অর্ডার নং দিন অথবা সাম্প্রতিক অর্ডার থেকে বাছাই করুন'}
          </p>
          <p className="text-sm text-[#57534E]">
            {orders.length === 0
              ? 'ক্রেতারা ওয়েবসাইট থেকে অর্ডার করলে এখানে অর্ডার নং দিয়ে ক্যাশ মেমো তৈরি করতে পারবেন।'
              : 'উদাহরণ: অর্ডার তালিকার #MFH-1024 থেকে শুধু 1024 বা পুরো MFH-1024 লিখে "মেমো তৈরি করুন" চাপুন।'}
          </p>
        </div>
      )}
    </div>
  );
}
