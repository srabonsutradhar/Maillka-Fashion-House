import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Loader2,
  Plus,
  Tag,
  TicketPercent,
  Trash2,
} from 'lucide-react';
import { formatBDT } from '../../data/products';
import { copyTextSafe } from '../../lib/authHelpers';
import {
  formatDateTimeLocalValue,
  formatScheduleWindow,
  isSellerPromoLiveNow,
  parseDateTimeLocalValue,
} from '../../lib/campaigns';
import {
  deleteSellerPromo,
  saveSellerPromo,
  subscribeMySellerPromos,
} from '../../lib/storeSync';
import type { DiscountType, SellerPromoCode } from '../../types/store';

interface SellerPromoCodesCardProps {
  sellerUid: string;
  sellerName: string;
  langCode: string;
  onStatus: (msg: string) => void;
  onError: (msg: string) => void;
}

export function SellerPromoCodesCard({
  sellerUid,
  sellerName,
  langCode,
  onStatus,
  onError,
}: SellerPromoCodesCardProps) {
  const [promos, setPromos] = useState<SellerPromoCode[]>([]);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [discountType, setDiscountType] = useState<DiscountType>('fixed');
  const [discountValue, setDiscountValue] = useState('50');
  const [minOrderAmount, setMinOrderAmount] = useState('500');
  const [startLocal, setStartLocal] = useState('');
  const [endLocal, setEndLocal] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    if (!sellerUid) {
      setPromos([]);
      return;
    }
    const unsub = subscribeMySellerPromos(
      sellerUid,
      (list) => setPromos(list),
      (err) => console.warn('Seller promos subscription issue:', err.message),
    );
    return () => unsub();
  }, [sellerUid]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    onError('');
    onStatus('');

    const cleanCode = code
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '');
    if (cleanCode.length < 3 || cleanCode.length > 24) {
      onError('প্রমো কোড ৩–২৪ অক্ষরের (A-Z, 0-9, -, _) হতে হবে।');
      return;
    }

    const val = Math.round(Number(discountValue) || 0);
    if (val < 1 || (discountType === 'percent' && val > 60)) {
      onError(
        discountType === 'percent'
          ? 'শতকরা ছাড় ১% থেকে ৬০%-এর মধ্যে দিন।'
          : 'ছাড়ের পরিমাণ কমপক্ষে ১ টাকা দিন।',
      );
      return;
    }

    const minOrder = Math.max(0, Math.round(Number(minOrderAmount) || 0));
    const startAtMs = parseDateTimeLocalValue(startLocal);
    const endAtMs = parseDateTimeLocalValue(endLocal);
    if (startAtMs && endAtMs && endAtMs <= startAtMs) {
      onError('শেষের সময় শুরুর সময়ের পর হতে হবে।');
      return;
    }

    setSaving(true);
    try {
      await saveSellerPromo(
        {
          code: cleanCode,
          sellerId: sellerUid,
          sellerName,
          title: title.trim() || undefined,
          discountType,
          discountValue: val,
          minOrderAmount: minOrder,
          active: true,
          startAtMs,
          endAtMs,
        },
        sellerUid,
      );
      setCode('');
      setTitle('');
      setDiscountValue(discountType === 'percent' ? '10' : '50');
      setMinOrderAmount('500');
      setStartLocal('');
      setEndLocal('');
      onStatus(`আপনার শপের প্রমো কোড "${cleanCode}" চালু করা হয়েছে!`);
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : 'প্রমো কোড সেভ করা যায়নি। এই কোডটি অন্য শপ ব্যবহার করে থাকলে নতুন নাম দিন।',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (promo: SellerPromoCode) => {
    setBusyCode(promo.code);
    onError('');
    onStatus('');
    try {
      await saveSellerPromo({ ...promo, active: !promo.active }, sellerUid);
      onStatus(
        !promo.active
          ? `প্রমো কোড "${promo.code}" চালু হয়েছে।`
          : `প্রমো কোড "${promo.code}" বন্ধ রাখা হয়েছে।`,
      );
    } catch {
      onError('প্রমো কোডের অবস্থা পরিবর্তন করা যায়নি।');
    } finally {
      setBusyCode(null);
    }
  };

  const handleDelete = async (promoCode: string) => {
    setBusyCode(promoCode);
    onError('');
    onStatus('');
    try {
      await deleteSellerPromo(promoCode);
      onStatus(`প্রমো কোড "${promoCode}" মুছে ফেলা হয়েছে।`);
    } catch {
      onError('প্রমো কোড মুছে ফেলা যায়নি।');
    } finally {
      setBusyCode(null);
    }
  };

  const handleCopy = (promoCode: string) => {
    void copyTextSafe(promoCode).then((ok) => {
      if (!ok) return;
      setCopiedCode(promoCode);
      window.setTimeout(
        () => setCopiedCode((prev) => (prev === promoCode ? null : prev)),
        1800,
      );
    });
  };

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-[#F0F0F0] flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold text-[#212121] flex items-center gap-2">
            <TicketPercent className="w-4 h-4 text-[#0F766E]" />
            <span>আমার শপের প্রমো কোড (সেলার নিয়ন্ত্রিত)</span>
          </h4>
          <p className="text-xs text-[#6B7280] mt-1">
            আপনার শপের ক্রেতাদের জন্য নিজস্ব প্রমো কোড তৈরি করুন। এই ছাড় শুধুমাত্র আপনার শপের পণ্যের ওপর প্রযোজ্য হবে।
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-[#F0FDFA] text-[#0F766E] border border-[#99F6E4] text-[11px] font-semibold">
          শুধু আপনার শপে
        </span>
      </div>

      <div className="p-4 sm:p-5 space-y-5">
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="rounded-xl bg-[#FAFAFA] border border-[#E5E7EB] p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#374151] mb-1">
                প্রমো কোড *
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="যেমন: SHOP50"
                maxLength={24}
                required
                className="w-full px-3 py-2 text-xs font-mono uppercase rounded-lg border border-[#D1D5DB] bg-white focus:outline-none focus:border-[#F85606]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#374151] mb-1">
                অফারের নাম (ঐচ্ছিক)
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="যেমন: ঈদ স্পেশাল ছাড়"
                maxLength={80}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#D1D5DB] bg-white focus:outline-none focus:border-[#F85606]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#374151] mb-1">
                ছাড়ের ধরন ও পরিমাণ *
              </label>
              <div className="flex gap-1.5">
                <select
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value as DiscountType)}
                  className="px-2 py-2 text-xs rounded-lg border border-[#D1D5DB] bg-white"
                >
                  <option value="fixed">৳</option>
                  <option value="percent">%</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={discountType === 'percent' ? 60 : 100000}
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  required
                  className="flex-1 min-w-0 px-3 py-2 text-xs rounded-lg border border-[#D1D5DB] bg-white tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#374151] mb-1">
                ন্যূনতম অর্ডার (৳)
              </label>
              <input
                type="number"
                min={0}
                max={1000000}
                value={minOrderAmount}
                onChange={(e) => setMinOrderAmount(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#D1D5DB] bg-white tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-[#374151] mb-1">
                শুরুর সময় (ঐচ্ছিক)
              </label>
              <input
                type="datetime-local"
                value={startLocal}
                onChange={(e) => setStartLocal(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#D1D5DB] bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#374151] mb-1">
                শেষের সময় (ঐচ্ছিক)
              </label>
              <input
                type="datetime-local"
                value={endLocal}
                onChange={(e) => setEndLocal(e.target.value)}
                min={startLocal || formatDateTimeLocalValue(Date.now())}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#D1D5DB] bg-white"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              <span>প্রমো কোড তৈরি করুন</span>
            </button>
          </div>
        </form>

        {promos.length === 0 ? (
          <div className="py-6 text-center text-sm text-[#757575]">
            <Tag className="w-7 h-7 mx-auto mb-1.5 text-[#D1D5DB]" />
            এখনো আপনার শপের কোনো প্রমো কোড তৈরি করা হয়নি।
          </div>
        ) : (
          <div className="space-y-2.5">
            {promos.map((promo) => {
              const liveNow = isSellerPromoLiveNow(promo);
              const isBusy = busyCode === promo.code;
              return (
                <div
                  key={promo.code}
                  className="rounded-xl border border-[#E5E7EB] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded bg-[#0F766E] text-white font-mono text-xs font-bold tracking-wider">
                        {promo.code}
                      </span>
                      <span className="text-xs font-bold text-[#1F2937]">
                        {promo.discountType === 'percent'
                          ? `${promo.discountValue}% ছাড়`
                          : `${formatBDT(promo.discountValue, langCode)} ছাড়`}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          liveNow
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : 'bg-[#F3F4F6] text-[#6B7280]'
                        }`}
                      >
                        {liveNow ? 'চালু' : promo.active ? 'নির্ধারিত সময়ের বাইরে' : 'বন্ধ'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#6B7280]">
                      {promo.title ? `${promo.title} · ` : ''}
                      ন্যূনতম অর্ডার: {formatBDT(promo.minOrderAmount, langCode)}
                      {(promo.startAtMs || promo.endAtMs)
                        ? ` · ${formatScheduleWindow(promo.startAtMs, promo.endAtMs, langCode)}`
                        : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopy(promo.code)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D1D5DB] text-[11px] font-semibold text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
                    >
                      {copiedCode === promo.code ? (
                        <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedCode === promo.code ? 'কপি' : 'কোড'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleActive(promo)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#D1D5DB] text-[11px] font-semibold text-[#374151] hover:bg-[#F3F4F6] cursor-pointer disabled:opacity-60"
                    >
                      {promo.active ? 'বন্ধ করুন' : 'চালু করুন'}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDelete(promo.code)}
                      aria-label="প্রমো কোড মুছুন"
                      className="p-1.5 rounded-lg border border-[#FECACA] text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer disabled:opacity-60"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
