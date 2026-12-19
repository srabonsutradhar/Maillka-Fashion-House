import { useState } from 'react';
import { BadgeCheck, Ban, CheckCircle2, Clock, Store } from 'lucide-react';
import { CATEGORIES } from '../../data/products';
import { updateSellerStatusAdmin } from '../../lib/storeSync';
import type { Product, SellerProfile, SellerStatus } from '../../types/store';
import { ResilientImage } from '../ResilientImage';

interface AdminSellersTabProps {
  sellers: SellerProfile[];
  products: Product[];
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

const STATUS_META: Record<SellerStatus, { label: string; className: string }> = {
  pending: {
    label: 'অপেক্ষমাণ',
    className: 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]',
  },
  approved: {
    label: 'অনুমোদিত',
    className: 'bg-[#DCFCE7] text-[#166534] border-[#86EFAC]',
  },
  suspended: {
    label: 'স্থগিত',
    className: 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]',
  },
};

export function AdminSellersTab({
  sellers,
  products,
  onSuccess,
  onError,
}: AdminSellersTabProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | SellerStatus>('all');

  const categoryMap = new Map(CATEGORIES.map((c) => [c.key, c.label]));
  const filtered =
    filterStatus === 'all'
      ? sellers
      : sellers.filter((s) => s.status === filterStatus);

  const pendingCount = sellers.filter((s) => s.status === 'pending').length;
  const approvedCount = sellers.filter((s) => s.status === 'approved').length;

  const handleUpdate = async (
    seller: SellerProfile,
    next: { status: SellerStatus; verified: boolean },
    successText: string,
  ) => {
    setBusyId(seller.id);
    try {
      await updateSellerStatusAdmin(seller.id, next);
      onSuccess(successText);
    } catch (err) {
      onError(
        err instanceof Error ? err.message : 'সেলারের অবস্থা পরিবর্তন করা যায়নি।',
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <div className="bg-white border border-[#E5DEC9] rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-[#1C1917] flex items-center gap-2">
              <Store className="w-5 h-5 text-[#7A1C32]" />
              <span>মার্কেটপ্লেস সেলার ও ব্যবসা অনুমোদন</span>
            </h3>
            <p className="text-sm text-[#57534E] mt-1">
              যারা আপনার মার্কেটপ্লেসে পণ্য বিক্রি করতে আবেদন করেছেন, তাদের অনুমোদন, ভেরিফাই বা স্থগিত করুন।
            </p>
          </div>
          <div className="flex items-center gap-4 text-sm tabular-nums shrink-0">
            <div className="px-3.5 py-2 rounded-xl bg-[#FEF3C7] text-[#92400E] font-semibold">
              অপেক্ষমাণ: {pendingCount.toLocaleString('bn-BD')}
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-[#DCFCE7] text-[#166534] font-semibold">
              অনুমোদিত: {approvedCount.toLocaleString('bn-BD')}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mt-5 pt-4 border-t border-[#EFE9DF]">
          {(['all', 'pending', 'approved', 'suspended'] as const).map((status) => {
            const active = filterStatus === status;
            const label =
              status === 'all' ? `সব শপ (${sellers.length})` : STATUS_META[status].label;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setFilterStatus(status)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  active
                    ? 'bg-[#7A1C32] text-white border-[#7A1C32]'
                    : 'bg-[#FAF8F4] text-[#57534E] border-[#DED6C8]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sellers List */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E5DEC9] rounded-2xl p-10 text-center">
          <Clock className="w-8 h-8 text-[#A89E91] mx-auto mb-2" />
          <p className="text-base font-semibold text-[#1C1917]">
            এই ক্যাটাগরিতে কোনো সেলার আবেদন পাওয়া যায়নি
          </p>
          <p className="text-sm text-[#57534E] mt-1">
            ক্রেতারা &ldquo;নিজের শপ খুলুন / সেলার সেন্টার&rdquo; থেকে আবেদন করলে এখানে তাৎক্ষণিকভাবে দেখা যাবে।
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((seller) => {
            const statusMeta = STATUS_META[seller.status];
            const productCount = products.filter((p) => p.sellerId === seller.id).length;
            const isBusy = busyId === seller.id;

            return (
              <div
                key={seller.id}
                className="bg-white border border-[#E5DEC9] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-[#F3ECE1] border border-[#E5DEC9] overflow-hidden flex items-center justify-center shrink-0">
                    {seller.logoUrl ? (
                      <ResilientImage
                        src={seller.logoUrl}
                        alt={seller.shopName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Store className="w-5 h-5 text-[#7A1C32]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-base font-bold text-[#1C1917]">
                        {seller.shopName}
                      </h4>
                      {seller.verified && (
                        <BadgeCheck className="w-4 h-4 text-[#7A1C32] shrink-0" />
                      )}
                      <span
                        className={`px-2 py-0.5 text-[11px] font-semibold rounded border ${statusMeta.className}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                    <p className="text-xs text-[#57534E] mt-1">
                      {seller.ownerEmail} · {seller.phone} · {categoryMap.get(seller.categoryFocus) || seller.categoryFocus}
                    </p>
                    <p className="text-xs text-[#78716C] mt-0.5">
                      {seller.address} · মোট পণ্য: {productCount.toLocaleString('bn-BD')} টি
                    </p>
                    {seller.description && (
                      <p className="text-xs text-[#57534E] mt-1.5 line-clamp-2">
                        {seller.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {seller.status !== 'approved' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void handleUpdate(
                          seller,
                          { status: 'approved', verified: seller.verified },
                          `${seller.shopName} অনুমোদিত হয়েছে!`,
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#166534] hover:opacity-90 disabled:opacity-60 rounded-xl cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>অনুমোদন দিন</span>
                    </button>
                  )}

                  {seller.status === 'approved' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void handleUpdate(
                          seller,
                          { status: 'approved', verified: !seller.verified },
                          seller.verified
                            ? `${seller.shopName}-এর ভেরিফাইড চিহ্ন সরানো হয়েছে।`
                            : `${seller.shopName} ভেরিফাইড শপ হিসেবে চিহ্নিত হয়েছে!`,
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1C1917] bg-[#F5F1EA] hover:bg-[#E8E1D3] border border-[#DED6C8] disabled:opacity-60 rounded-xl cursor-pointer"
                    >
                      <BadgeCheck className="w-3.5 h-3.5 text-[#7A1C32]" />
                      <span>{seller.verified ? 'ভেরিফাইড সরান' : 'ভেরিফাই করুন'}</span>
                    </button>
                  )}

                  {seller.status !== 'suspended' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void handleUpdate(
                          seller,
                          { status: 'suspended', verified: false },
                          `${seller.shopName} স্থগিত করা হয়েছে।`,
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] disabled:opacity-60 rounded-xl cursor-pointer"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>স্থগিত</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
