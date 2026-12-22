import { useMemo, useState } from 'react';
import {
  Ban,
  Crown,
  Phone,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { formatBDT } from '../../data/products';
import { normalizePhoneKey } from '../../lib/orderTracking';
import { addBlockedPhoneAdmin, removeBlockedPhoneAdmin } from '../../lib/storeSync';
import type { BlockedPhoneEntry, StoredOrder } from '../../types/store';

interface AdminCustomersTabProps {
  orders: StoredOrder[];
  blockedPhones: BlockedPhoneEntry[];
  isModerator: boolean;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

interface CustomerGroup {
  phoneKey: string;
  phone: string;
  name: string;
  totalOrders: number;
  delivered: number;
  cancelledOrReturned: number;
  totalSpent: number;
  lastOrderMs: number;
  lastOrderText: string;
  successRate: number;
}

export function AdminCustomersTab({
  orders,
  blockedPhones,
  isModerator,
  onSuccess,
  onError,
}: AdminCustomersTabProps) {
  const [search, setSearch] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const blockedSet = useMemo(
    () => new Set(blockedPhones.map((b) => b.phoneKey)),
    [blockedPhones],
  );

  const customers = useMemo<CustomerGroup[]>(() => {
    const map = new Map<string, CustomerGroup>();
    orders
      .filter((o) => !o.deletedAtMs)
      .forEach((o) => {
        const key = normalizePhoneKey(o.phone) || o.phone;
        if (!key) return;
        const cur = map.get(key) || {
          phoneKey: key,
          phone: o.phone,
          name: o.customerName,
          totalOrders: 0,
          delivered: 0,
          cancelledOrReturned: 0,
          totalSpent: 0,
          lastOrderMs: 0,
          lastOrderText: o.createdAt,
          successRate: 100,
        };
        cur.totalOrders += 1;
        if (o.status === 'সম্পন্ন') {
          cur.delivered += 1;
          cur.totalSpent += o.total;
        } else if (o.status === 'বাতিল' || o.status === 'রিটার্ন') {
          cur.cancelledOrReturned += 1;
        }
        if ((o.createdAtMs || 0) >= cur.lastOrderMs) {
          cur.lastOrderMs = o.createdAtMs || 0;
          cur.lastOrderText = o.createdAt;
          if (o.customerName) cur.name = o.customerName;
        }
        const resolved = cur.delivered + cur.cancelledOrReturned;
        cur.successRate = resolved > 0 ? Math.round((cur.delivered / resolved) * 100) : 100;
        map.set(key, cur);
      });

    return Array.from(map.values()).sort((a, b) => b.totalSpent - a.totalSpent || b.totalOrders - a.totalOrders);
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.phoneKey.includes(q),
    );
  }, [customers, search]);

  const handleToggleBlock = async (c: CustomerGroup) => {
    setBusyKey(c.phoneKey);
    try {
      if (blockedSet.has(c.phoneKey)) {
        await removeBlockedPhoneAdmin(c.phoneKey);
        onSuccess(`${c.phone} আনব্লক করা হয়েছে।`);
      } else {
        await addBlockedPhoneAdmin(c.phone, 'CRM থেকে ব্লক করা হয়েছে');
        onSuccess(`${c.phone} ব্লকলিস্টে যুক্ত করা হয়েছে।`);
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'পরিবর্তন করা যায়নি।');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold text-[#1C1917] flex items-center gap-2">
            <Users className="w-5 h-5 text-[#7A1C32]" />
            <span>কাস্টমার তালিকা ও CRM</span>
          </h3>
          <p className="text-sm text-[#57534E] mt-1">
            মোবাইল নম্বর অনুযায়ী প্রতিটি ক্রেতার মোট অর্ডার, ডেলিভারি সফলতার হার ও VIP স্ট্যাটাস দেখুন।
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="নাম বা ফোন নম্বর খুঁজুন..."
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#DED6C8] rounded-xl focus:outline-none focus:border-[#7A1C32]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E5DEC9] rounded-2xl p-12 text-center text-sm text-[#57534E]">
          কোনো কাস্টমার পাওয়া যায়নি।
        </div>
      ) : (
        <div className="overflow-x-auto bg-white border border-[#E5DEC9] rounded-2xl">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#FAF8F4] border-b border-[#E5DEC9] text-xs font-bold text-[#57534E]">
              <tr>
                <th className="px-4 py-3">ক্রেতা</th>
                <th className="px-4 py-3">অর্ডার</th>
                <th className="px-4 py-3">ডেলিভারি / বাতিল</th>
                <th className="px-4 py-3">সফলতা</th>
                <th className="px-4 py-3">মোট খরচ</th>
                <th className="px-4 py-3">সর্বশেষ অর্ডার</th>
                {!isModerator && <th className="px-4 py-3 text-right">অ্যাকশন</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE9DF]">
              {filtered.map((c) => {
                const isBlocked = blockedSet.has(c.phoneKey);
                const isVip = c.totalSpent >= 5000 || c.delivered >= 3;
                return (
                  <tr key={c.phoneKey} className={isBlocked ? 'bg-[#FEF2F2]/60' : ''}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#1C1917]">{c.name}</span>
                        {isVip && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] text-[10px] font-bold">
                            <Crown className="w-3 h-3" />
                            VIP
                          </span>
                        )}
                        {isBlocked && (
                          <span className="px-1.5 py-0.5 rounded bg-[#FEE2E2] text-[#991B1B] text-[10px] font-bold">
                            ব্লকড
                          </span>
                        )}
                      </div>
                      <a
                        href={`tel:${c.phone}`}
                        className="inline-flex items-center gap-1 text-xs text-[#7A1C32] tabular-nums hover:underline"
                      >
                        <Phone className="w-3 h-3" />
                        {c.phone}
                      </a>
                    </td>
                    <td className="px-4 py-3 font-semibold tabular-nums">{c.totalOrders}টি</td>
                    <td className="px-4 py-3 tabular-nums">
                      <span className="text-[#166534] font-semibold">{c.delivered}</span>
                      {' / '}
                      <span className="text-[#B91C1C] font-semibold">{c.cancelledOrReturned}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-bold tabular-nums ${
                          c.successRate >= 80
                            ? 'bg-[#DCFCE7] text-[#166534]'
                            : c.successRate >= 50
                              ? 'bg-[#FEF3C7] text-[#92400E]'
                              : 'bg-[#FEE2E2] text-[#991B1B]'
                        }`}
                      >
                        {c.successRate}%
                      </span>
                    </td>
                    <td className="px-4 py-3 font-bold text-[#1C1917] tabular-nums">
                      {formatBDT(c.totalSpent, 'bn')}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#78716C]">{c.lastOrderText}</td>
                    {!isModerator && (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={busyKey === c.phoneKey}
                          onClick={() => void handleToggleBlock(c)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                            isBlocked
                              ? 'bg-[#DCFCE7] text-[#166534]'
                              : 'bg-[#FEE2E2] text-[#991B1B]'
                          }`}
                        >
                          {isBlocked ? (
                            <>
                              <ShieldCheck className="w-3.5 h-3.5" /> আনব্লক
                            </>
                          ) : (
                            <>
                              <Ban className="w-3.5 h-3.5" /> ব্লক
                            </>
                          )}
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
