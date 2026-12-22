import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  PackageCheck,
  Search,
  Truck,
  X,
} from 'lucide-react';
import { formatBDT } from '../data/products';
import { lookupOrderTrackingPublic } from '../lib/storeSync';
import type { OrderStatus, OrderTrackingRecord } from '../types/store';
import { LUXURY_EASE } from './MotionPrimitives';

interface OrderTrackingModalProps {
  isOpen: boolean;
  onClose: () => void;
  langCode: string;
}

const PROGRESS_STEPS: { labelBn: string; labelEn: string; statuses: OrderStatus[] }[] = [
  { labelBn: 'অর্ডার গ্রহণ', labelEn: 'Received', statuses: ['নতুন অর্ডার', 'প্রসেসিং', 'হোল্ড', 'রেডি টু শিপ', 'ডেলিভারির পথে', 'সম্পন্ন'] },
  { labelBn: 'প্যাকিং ও প্রস্তুত', labelEn: 'Ready to Ship', statuses: ['প্রসেসিং', 'রেডি টু শিপ', 'ডেলিভারির পথে', 'সম্পন্ন'] },
  { labelBn: 'কুরিয়ারে পথে', labelEn: 'Shipped', statuses: ['ডেলিভারির পথে', 'সম্পন্ন'] },
  { labelBn: 'ডেলিভারি সম্পন্ন', labelEn: 'Delivered', statuses: ['সম্পন্ন'] },
];

export function OrderTrackingModal({ isOpen, onClose, langCode }: OrderTrackingModalProps) {
  const isBn = langCode === 'bn';
  const [orderIdInput, setOrderIdInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<OrderTrackingRecord | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setResult(null);

    if (!orderIdInput.trim() || !phoneInput.trim()) {
      setError(
        isBn
          ? 'অর্ডার নম্বর এবং মোবাইল নম্বর উভয়ই দিন।'
          : 'Please enter both Order Number and Mobile Number.',
      );
      return;
    }

    setLoading(true);
    try {
      const record = await lookupOrderTrackingPublic(orderIdInput, phoneInput);
      if (!record) {
        setError(
          isBn
            ? 'এই অর্ডার নম্বর ও মোবাইল নম্বরে কোনো অর্ডার পাওয়া যায়নি। অনুগ্রহ করে সঠিক তথ্য দিন।'
            : 'No matching order found. Please check your Order Number and Mobile Number.',
        );
      } else {
        setResult(record);
      }
    } catch {
      setError(
        isBn
          ? 'এই মুহূর্তে ট্র্যাক করা যাচ্ছে না। একটু পর আবার চেষ্টা করুন।'
          : 'Unable to check order status right now. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  const isNegativeStatus = result?.status === 'বাতিল' || result?.status === 'রিটার্ন';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-label={isBn ? 'অর্ডার ট্র্যাক করুন' : 'Track Your Order'}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.22, ease: LUXURY_EASE }}
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-[#E5E7EB] overflow-hidden"
          >
            <div className="px-5 py-4 bg-[#F85606] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Truck className="w-5 h-5" />
                <h2 className="text-base font-bold">
                  {isBn ? 'অর্ডার ট্র্যাক করুন' : 'Track Your Order'}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="p-1.5 rounded-lg hover:bg-white/20 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-[#666666]">
                {isBn
                  ? 'লগইন ছাড়াই আপনার অর্ডার নম্বর (যেমন: MFH-1234) এবং মোবাইল নম্বর দিয়ে অর্ডারের বর্তমান অবস্থা জানুন।'
                  : 'Track your order live without logging in using your Order ID (e.g. MFH-1234) and phone number.'}
              </p>

              <form onSubmit={handleSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#333333] mb-1">
                    {isBn ? 'অর্ডার নম্বর *' : 'Order Number *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={orderIdInput}
                    onChange={(e) => setOrderIdInput(e.target.value)}
                    placeholder="MFH-1234"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D1D5DB] rounded-xl uppercase focus:outline-none focus:border-[#F85606]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#333333] mb-1">
                    {isBn ? 'মোবাইল নম্বর *' : 'Mobile Number *'}
                  </label>
                  <input
                    type="tel"
                    required
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="01711-000000"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D1D5DB] rounded-xl tabular-nums focus:outline-none focus:border-[#F85606]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 bg-[#F85606] hover:bg-[#E04A00] disabled:opacity-60 text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                  <span>
                    {loading
                      ? isBn
                        ? 'খোঁজা হচ্ছে...'
                        : 'Checking...'
                      : isBn
                        ? 'অবস্থা দেখুন'
                        : 'Track Status'}
                  </span>
                </button>
              </form>

              {error && (
                <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {result && (
                <div className="p-4 rounded-xl bg-[#FAF8F4] border border-[#E5DEC9] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs text-[#78716C]">
                        {isBn ? 'অর্ডার নম্বর' : 'Order'}
                      </p>
                      <p className="text-base font-bold text-[#1C1917] tabular-nums">
                        #{result.orderId}
                      </p>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold ${
                        result.status === 'সম্পন্ন'
                          ? 'bg-[#DCFCE7] text-[#166534]'
                          : isNegativeStatus
                            ? 'bg-[#FEE2E2] text-[#991B1B]'
                            : result.status === 'হোল্ড'
                              ? 'bg-[#FEF3C7] text-[#92400E]'
                              : 'bg-[#DBEAFE] text-[#1E40AF]'
                      }`}
                    >
                      {result.status}
                    </span>
                  </div>

                  {!isNegativeStatus && (
                    <div className="grid grid-cols-4 gap-1.5 pt-1">
                      {PROGRESS_STEPS.map((st, idx) => {
                        const done = st.statuses.includes(result.status);
                        return (
                          <div key={idx} className="text-center space-y-1">
                            <div
                              className={`h-1.5 rounded-full ${
                                done ? 'bg-[#16A34A]' : 'bg-[#E5E7EB]'
                              }`}
                            />
                            <p
                              className={`text-[10px] leading-tight ${
                                done ? 'font-bold text-[#166534]' : 'text-[#9CA3AF]'
                              }`}
                            >
                              {isBn ? st.labelBn : st.labelEn}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="pt-2 border-t border-[#E5DEC9] text-xs text-[#57534E] space-y-1">
                    <div className="flex justify-between">
                      <span>{isBn ? 'মোট আইটেম' : 'Items'}:</span>
                      <span className="font-semibold text-[#1C1917] tabular-nums">
                        {result.itemCount}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>{isBn ? 'মোট বিল' : 'Total'}:</span>
                      <span className="font-bold text-[#F85606] tabular-nums">
                        {formatBDT(result.total, langCode)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>{isBn ? 'এলাকা' : 'Area'}:</span>
                      <span className="font-medium text-[#1C1917]">
                        {result.areaLabel}
                      </span>
                    </div>
                    {result.courierName && (
                      <div className="flex justify-between">
                        <span>{isBn ? 'কুরিয়ার' : 'Courier'}:</span>
                        <span className="font-semibold text-[#1C1917]">
                          {result.courierName}
                        </span>
                      </div>
                    )}
                    {result.trackingCode && (
                      <div className="flex justify-between">
                        <span>{isBn ? 'ট্র্যাকিং কোড' : 'Tracking Code'}:</span>
                        <span className="font-mono font-bold text-[#0F766E]">
                          {result.trackingCode}
                        </span>
                      </div>
                    )}
                  </div>

                  {result.timeline && result.timeline.length > 0 && (
                    <div className="pt-2 border-t border-[#E5DEC9] space-y-1.5">
                      <p className="text-[11px] font-bold text-[#78716C] flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{isBn ? 'অর্ডার আপডেট' : 'Updates'}</span>
                      </p>
                      <div className="space-y-1 max-h-28 overflow-y-auto">
                        {result.timeline.map((ev, i) => (
                          <div key={i} className="flex items-start justify-between gap-2 text-[11px]">
                            <span className="inline-flex items-center gap-1 text-[#1C1917]">
                              {i === 0 ? (
                                <CheckCircle2 className="w-3 h-3 text-[#16A34A] shrink-0" />
                              ) : (
                                <PackageCheck className="w-3 h-3 text-[#9CA3AF] shrink-0" />
                              )}
                              {ev.label}
                            </span>
                            <span className="text-[#9CA3AF] whitespace-nowrap shrink-0 tabular-nums">
                              {new Date(ev.atMs).toLocaleDateString(isBn ? 'bn-BD' : 'en-US', {
                                day: 'numeric',
                                month: 'short',
                              })}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
