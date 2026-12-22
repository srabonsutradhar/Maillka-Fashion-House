import { useEffect, useState, type FormEvent } from 'react';
import {
  Ban,
  BookOpen,
  CheckCircle2,
  Download,
  NotebookPen,
  Settings,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  addBlockedPhoneAdmin,
  removeBlockedPhoneAdmin,
  saveOpsAdminConfig,
  saveOpsPublicConfig,
} from '../../lib/storeSync';
import type {
  BlockedPhoneEntry,
  CustomerReview,
  OpsAdminConfig,
  OpsPublicConfig,
  Product,
  PurchaseEntry,
  StoredOrder,
} from '../../types/store';

interface AdminOperationsTabProps {
  opsPublic: OpsPublicConfig;
  opsAdmin: OpsAdminConfig;
  blockedPhones: BlockedPhoneEntry[];
  orders: StoredOrder[];
  products: Product[];
  purchaseEntries: PurchaseEntry[];
  reviews: CustomerReview[];
  onOpenNotes?: () => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AdminOperationsTab({
  opsPublic,
  opsAdmin,
  blockedPhones,
  orders,
  products,
  purchaseEntries,
  reviews,
  onOpenNotes,
  onSuccess,
  onError,
}: AdminOperationsTabProps) {
  const [pubForm, setPubForm] = useState<OpsPublicConfig>(opsPublic);
  const [admForm, setAdmForm] = useState<OpsAdminConfig>(opsAdmin);
  const [blockPhone, setBlockPhone] = useState('');
  const [blockReason, setBlockReason] = useState('');

  useEffect(() => setPubForm(opsPublic), [opsPublic]);
  useEffect(() => setAdmForm(opsAdmin), [opsAdmin]);

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await Promise.all([saveOpsPublicConfig(pubForm), saveOpsAdminConfig(admForm)]);
      onSuccess('ডেলিভারি, কস্ট ও অপারেশন সেটিংস সংরক্ষিত হয়েছে।');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'সংরক্ষণ করা যায়নি।');
    }
  };

  const handleAddBlock = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await addBlockedPhoneAdmin(blockPhone, blockReason);
      setBlockPhone('');
      setBlockReason('');
      onSuccess('নম্বরটি ব্লকলিস্টে যুক্ত হয়েছে।');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ব্লক করা যায়নি।');
    }
  };

  const handleDownloadBackup = () => {
    const backup = {
      exportedAt: new Date().toISOString(),
      products,
      orders,
      purchaseEntries,
      reviews,
      blockedPhones,
      opsPublic,
      opsAdmin,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mallika-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onSuccess('সম্পূর্ণ ডেটা ব্যাকআপ (JSON) ডাউনলোড হয়েছে।');
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-xl font-bold text-[#1C1917] flex items-center gap-2">
          <Settings className="w-5 h-5 text-[#7A1C32]" />
          <span>অপারেশন, সিকিউরিটি, ব্যাকআপ ও গাইড</span>
        </h3>
        <p className="text-sm text-[#57534E] mt-1">
          ডেলিভারি চার্জ, ফেক অর্ডার প্রতিরোধ এবং সম্পূর্ণ ডেটা ব্যাকআপ এখান থেকে নিয়ন্ত্রণ করুন।
        </p>
      </div>

      {/* Delivery, Cost & Order Cap Settings */}
      <form
        onSubmit={handleSaveSettings}
        className="bg-white border border-[#E5DEC9] rounded-2xl p-5 space-y-4"
      >
        <h4 className="text-base font-bold text-[#1C1917]">ডেলিভারি চার্জ, ইউনিট খরচ ও অর্ডার লিমিট</h4>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#57534E] mb-1">ঢাকার ভেতরে (৳)</label>
            <input
              type="number"
              value={pubForm.insideDhakaDelivery}
              onChange={(e) => setPubForm({ ...pubForm, insideDhakaDelivery: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#57534E] mb-1">ঢাকার বাইরে (৳)</label>
            <input
              type="number"
              value={pubForm.outsideDhakaDelivery}
              onChange={(e) => setPubForm({ ...pubForm, outsideDhakaDelivery: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#57534E] mb-1">ফ্রি ডেলিভারি সীমা (৳)</label>
            <input
              type="number"
              value={pubForm.freeDeliveryThreshold}
              onChange={(e) => setPubForm({ ...pubForm, freeDeliveryThreshold: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#57534E] mb-1">প্রতি ঘণ্টায় সর্বোচ্চ অর্ডার</label>
            <input
              type="number"
              min={1}
              max={20}
              value={pubForm.maxOrdersPerHour}
              onChange={(e) => setPubForm({ ...pubForm, maxOrdersPerHour: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#57534E] mb-1">ডিফল্ট কুরিয়ার খরচ (৳)</label>
            <input
              type="number"
              value={admForm.defaultCourierCost}
              onChange={(e) => setAdmForm({ ...admForm, defaultCourierCost: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#57534E] mb-1">ডিফল্ট প্যাকেজিং খরচ (৳)</label>
            <input
              type="number"
              value={admForm.defaultPackagingCost}
              onChange={(e) => setAdmForm({ ...admForm, defaultPackagingCost: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#57534E] mb-1">ডিফল্ট COD চার্জ (%)</label>
            <input
              type="number"
              step="0.5"
              value={admForm.defaultCodPercent}
              onChange={(e) => setAdmForm({ ...admForm, defaultCodPercent: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#57534E] mb-1">ডিফল্ট কুরিয়ার নাম</label>
            <input
              type="text"
              value={admForm.defaultCourierName}
              onChange={(e) => setAdmForm({ ...admForm, defaultCourierName: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl"
            />
          </div>
        </div>

        <button
          type="submit"
          className="px-5 py-2.5 bg-[#7A1C32] hover:bg-[#5E1425] text-white text-sm font-semibold rounded-xl cursor-pointer"
        >
          সেটিংস সংরক্ষণ করুন
        </button>
      </form>

      {/* Pending Notes Shortcut & Backup */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <h4 className="text-sm font-bold text-[#1C1917] flex items-center gap-2">
              <NotebookPen className="w-4 h-4 text-[#7A1C32]" /> পরে কানেক্ট করার নোট
            </h4>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Telegram Bot, Steadfast API, Facebook Pixel এবং GA4 এখন সরিয়ে রাখা হয়েছে। এগুলো মনে রাখার জন্য “নোট ও রিমাইন্ডার” ট্যাবে লিখে রাখা আছে।
            </p>
          </div>
          {onOpenNotes && (
            <button
              type="button"
              onClick={onOpenNotes}
              className="w-full py-2.5 px-4 bg-[#171310] hover:bg-[#7A1C32] text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <NotebookPen className="w-4 h-4" /> নোট ও রিমাইন্ডার খুলুন
            </button>
          )}
        </div>

        <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <h4 className="text-sm font-bold text-[#1C1917] flex items-center gap-2">
              <Download className="w-4 h-4 text-[#7A1C32]" /> সম্পূর্ণ ডেটা ব্যাকআপ
            </h4>
            <p className="text-xs text-[#57534E] leading-relaxed">
              সকল পণ্য, অর্ডার, হিসাব বই, রিভিউ, ব্লকলিস্ট ও সেটিংসের নিরাপদ JSON ব্যাকআপ আপনার ডিভাইসে ডাউনলোড করে রাখুন।
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="w-full py-2.5 px-4 bg-[#166534] hover:bg-[#14532D] text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" /> JSON ব্যাকআপ ডাউনলোড করুন
          </button>
        </div>
      </div>

      {/* Blocked Phones */}
      <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 space-y-4">
        <h4 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-[#B91C1C]" /> ফেক অর্ডার প্রতিরোধ — ব্লকড ফোন নম্বর ({blockedPhones.length})
        </h4>
        <form onSubmit={handleAddBlock} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <input
            type="tel"
            required
            value={blockPhone}
            onChange={(e) => setBlockPhone(e.target.value)}
            placeholder="01XXXXXXXXX"
            className="md:col-span-4 px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl tabular-nums"
          />
          <input
            type="text"
            value={blockReason}
            onChange={(e) => setBlockReason(e.target.value)}
            placeholder="কারণ (ঐচ্ছিক, যেমন: ফেক অর্ডার)"
            className="md:col-span-6 px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl"
          />
          <button
            type="submit"
            className="md:col-span-2 py-2 px-3 bg-[#B91C1C] hover:bg-[#991B1B] text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <Ban className="w-4 h-4" /> ব্লক করুন
          </button>
        </form>
        {blockedPhones.length > 0 && (
          <div className="space-y-2 max-h-56 overflow-y-auto">
            {blockedPhones.map((b) => (
              <div
                key={b.phoneKey}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-[#991B1B]">{b.phone}</span>
                  {b.reason && <span className="text-[#7F1D1D]"> — {b.reason}</span>}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void removeBlockedPhoneAdmin(b.phoneKey)
                      .then(() => onSuccess(`${b.phone} আনব্লক হয়েছে।`))
                      .catch((err) => onError(err instanceof Error ? err.message : 'ব্যর্থ'))
                  }
                  className="p-1.5 text-[#991B1B] hover:bg-white rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Step-by-Step Admin Guide */}
      <div className="bg-[#FAF8F4] border border-[#E5DEC9] rounded-2xl p-5 space-y-2.5">
        <h4 className="text-sm font-bold text-[#7A1C32] flex items-center gap-2">
          <BookOpen className="w-4 h-4" /> সহজ ব্যবহার গাইড (বাংলায়)
        </h4>
        <ul className="space-y-1.5 text-xs text-[#57534E] leading-relaxed">
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#166534] shrink-0 mt-0.5" />
            <span><strong>অর্ডার পরিচালনা:</strong> “অর্ডার ম্যানেজমেন্ট” থেকে ৮টি স্ট্যাটাস, ম্যানুয়াল কুরিয়ার ট্র্যাকিং, ৪×৬ লেবেল প্রিন্ট ও লাভ হিসাব করা যাবে।</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#166534] shrink-0 mt-0.5" />
            <span><strong>ইনকমপ্লিট অর্ডার রিকভারি:</strong> চেকআউট অসম্পূর্ণ থাকলে এখানে ফোন নম্বরসহ জমা হয়; কল/WhatsApp করে অর্ডারে রূপান্তর করুন।</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#166534] shrink-0 mt-0.5" />
            <span><strong>ল্যান্ডিং পেজ:</strong> “মার্কেটিং ও ল্যান্ডিং পেজ” ট্যাব থেকে বিজ্ঞাপনের জন্য আলাদা <code>/?lp=...</code> ও <code>/?ads=...</code> লিংক তৈরি করুন।</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#166534] shrink-0 mt-0.5" />
            <span><strong>টিম রোল:</strong> “অ্যাডমিন জিমেইল ও রোল” থেকে মডারেটর যুক্ত করলে তিনি লাভ-ক্ষতি, খরচ, নোট বা ব্যাকআপ দেখতে পাবেন না।</span>
          </li>
        </ul>
      </div>
    </div>
  );
}
