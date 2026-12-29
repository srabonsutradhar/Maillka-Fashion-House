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
      onSuccess('Delivery, cost, and operation settings saved.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not save.');
    }
  };

  const handleAddBlock = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await addBlockedPhoneAdmin(blockPhone, blockReason);
      setBlockPhone('');
      setBlockReason('');
      onSuccess('Number added to blacklist.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to block.');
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
    onSuccess('Complete Data Backup (JSON) has been downloaded.');
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-xl font-bold text-[#1C1917] flex items-center gap-2">
          <Settings className="w-5 h-5 text-[#7A1C32]" />
          <span>Operations, Security, Backup, and Guide</span>
        </h3>
        <p className="text-sm text-[#57534E] mt-1">
          Manage delivery charges, fake order prevention, and complete data backups from here.
        </p>
      </div>

      {/* Delivery, Cost & Order Cap Settings */}
      <form
        onSubmit={handleSaveSettings}
        className="bg-white border border-[#E5DEC9] rounded-2xl p-5 space-y-4"
      >
        <h4 className="text-base font-bold text-[#1C1917]">Delivery Charges, Unit Costs, and Order Limits</h4>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#57534E] mb-1">Inside Dhaka (৳)</label>
            <input
              type="number"
              value={pubForm.insideDhakaDelivery}
              onChange={(e) => setPubForm({ ...pubForm, insideDhakaDelivery: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#57534E] mb-1">Outside Dhaka (৳)</label>
            <input
              type="number"
              value={pubForm.outsideDhakaDelivery}
              onChange={(e) => setPubForm({ ...pubForm, outsideDhakaDelivery: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#57534E] mb-1">Free Delivery Threshold (৳)</label>
            <input
              type="number"
              value={pubForm.freeDeliveryThreshold}
              onChange={(e) => setPubForm({ ...pubForm, freeDeliveryThreshold: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#57534E] mb-1">Max Orders Per Hour</label>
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
            <label className="block text-xs font-semibold text-[#57534E] mb-1">Default Courier Cost (৳)</label>
            <input
              type="number"
              value={admForm.defaultCourierCost}
              onChange={(e) => setAdmForm({ ...admForm, defaultCourierCost: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#57534E] mb-1">Default Packaging Cost (৳)</label>
            <input
              type="number"
              value={admForm.defaultPackagingCost}
              onChange={(e) => setAdmForm({ ...admForm, defaultPackagingCost: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#57534E] mb-1">Default COD Charge (%)</label>
            <input
              type="number"
              step="0.5"
              value={admForm.defaultCodPercent}
              onChange={(e) => setAdmForm({ ...admForm, defaultCodPercent: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#57534E] mb-1">Default Courier Name</label>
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
          Save Settings
        </button>
      </form>

      {/* Pending Notes Shortcut & Backup */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <h4 className="text-sm font-bold text-[#1C1917] flex items-center gap-2">
              <NotebookPen className="w-4 h-4 text-[#7A1C32]" /> Notes for Later Connection
            </h4>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Telegram Bot, Steadfast API, Facebook Pixel and GA4 Moved aside now. For reminders “Notes and Reminders” tabbed and noted down.
            </p>
          </div>
          {onOpenNotes && (
            <button
              type="button"
              onClick={onOpenNotes}
              className="w-full py-2.5 px-4 bg-[#171310] hover:bg-[#7A1C32] text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <NotebookPen className="w-4 h-4" /> Open Notes and Reminders
            </button>
          )}
        </div>

        <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <h4 className="text-sm font-bold text-[#1C1917] flex items-center gap-2">
              <Download className="w-4 h-4 text-[#7A1C32]" /> Complete Data Backup
            </h4>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Secure backups of all products, orders, ledgers, reviews, blocklists, and settings JSON downloaded to your device.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="w-full py-2.5 px-4 bg-[#166534] hover:bg-[#14532D] text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" /> JSON Download Backup
          </button>
        </div>
      </div>

      {/* Blocked Phones */}
      <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 space-y-4">
        <h4 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-[#B91C1C]" /> Fake Order Prevention — Blocked Phone Numbers ({blockedPhones.length})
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
            placeholder="Reason (Optional, e.g., Fake Order)"
            className="md:col-span-6 px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl"
          />
          <button
            type="submit"
            className="md:col-span-2 py-2 px-3 bg-[#B91C1C] hover:bg-[#991B1B] text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <Ban className="w-4 h-4" /> Block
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
                      .then(() => onSuccess(`${b.phone} Unblocked.`))
                      .catch((err) => onError(err instanceof Error ? err.message : 'Failed'))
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
          <BookOpen className="w-4 h-4" /> Easy User Guide)
        </h4>
        <ul className="space-y-1.5 text-xs text-[#57534E] leading-relaxed">
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#166534] shrink-0 mt-0.5" />
            <span><strong>Order Management:</strong> “Order Management” Access 8 statuses, manual courier tracking, 4x6 label printing, and profit calculations.</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#166534] shrink-0 mt-0.5" />
            <span><strong>Incomplete Order Recovery:</strong> Unfinished checkouts are stored here with phone numbers; call/WhatsApp and convert into orders.</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#166534] shrink-0 mt-0.5" />
            <span><strong>Landing Page:</strong> “Marketing and Landing Page” Generate dedicated links for ads from the <code>/?lp=...</code> and <code>/?ads=...</code> tab.</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#166534] shrink-0 mt-0.5" />
            <span><strong>Team Roles:</strong> “Admin Gmail and Roles” Moderators added will not be able to view profits, losses, expenses, notes, or backups.</span>
          </li>
        </ul>
      </div>
    </div>
  );
}
