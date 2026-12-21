import { useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  CalendarClock,
  Edit3,
  Flame,
  Globe,
  Lock,
  Plus,
  Store,
  Trash2,
} from 'lucide-react';
import {
  formatDateTimeLocalValue,
  formatScheduleWindow,
  getCampaignPhase,
  parseDateTimeLocalValue,
} from '../../lib/campaigns';
import { deleteCampaignAdmin, saveCampaignAdmin } from '../../lib/storeSync';
import type { DiscountCampaign, SellerProfile } from '../../types/store';

interface AdminCampaignsTabProps {
  user: User;
  campaigns: DiscountCampaign[];
  sellers: SellerProfile[];
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

const PHASE_BADGE: Record<
  ReturnType<typeof getCampaignPhase>,
  { label: string; cls: string }
> = {
  live: {
    label: 'চলমান (লাইভ)',
    cls: 'bg-[#F0FDF4] text-[#166534] border border-[#BBF7D0]',
  },
  upcoming: {
    label: 'আসন্ন',
    cls: 'bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]',
  },
  ended: {
    label: 'মেয়াদোত্তীর্ণ',
    cls: 'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]',
  },
  paused: {
    label: 'বন্ধ',
    cls: 'bg-[#F2F0EC] text-[#57534E] border border-[#E6DFD3]',
  },
};

export function AdminCampaignsTab({
  user,
  campaigns,
  sellers,
  onSuccess,
  onError,
}: AdminCampaignsTabProps) {
  const [editing, setEditing] = useState<DiscountCampaign | null>(null);
  const [startInput, setStartInput] = useState('');
  const [endInput, setEndInput] = useState('');
  const [saving, setSaving] = useState(false);

  const openNew = () => {
    const now = Date.now();
    const start = now;
    const end = now + 3 * 24 * 60 * 60 * 1000;
    setEditing({
      id: `camp-${now.toString().slice(-6)}`,
      title: '',
      description: '',
      badgeText: 'SPECIAL OFFER',
      discountPercent: 15,
      startAtMs: start,
      endAtMs: end,
      active: true,
      includeOfficialStore: true,
    });
    setStartInput(formatDateTimeLocalValue(start));
    setEndInput(formatDateTimeLocalValue(end));
  };

  const openEdit = (camp: DiscountCampaign) => {
    setEditing({ ...camp });
    setStartInput(formatDateTimeLocalValue(camp.startAtMs));
    setEndInput(formatDateTimeLocalValue(camp.endAtMs));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;

    if (editing.title.trim().length < 2) {
      onError('অফার/ক্যাম্পেইনের নাম লিখুন (কমপক্ষে ২ অক্ষর)।');
      return;
    }

    const startAtMs = parseDateTimeLocalValue(startInput);
    const endAtMs = parseDateTimeLocalValue(endInput);
    if (!startAtMs || !endAtMs) {
      onError('শুরু ও শেষ হওয়ার সঠিক তারিখ ও সময় নির্বাচন করুন।');
      return;
    }
    if (endAtMs <= startAtMs) {
      onError('শেষ হওয়ার সময় শুরুর সময়ের পরে হতে হবে।');
      return;
    }

    setSaving(true);
    onError('');
    try {
      await saveCampaignAdmin(
        {
          ...editing,
          startAtMs,
          endAtMs,
        },
        user.uid,
      );
      setEditing(null);
      onSuccess('বিশেষ ডিসকাউন্ট ক্যাম্পেইন সেভ ও লাইভ হয়েছে!');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ক্যাম্পেইন সেভ করা যায়নি।');
    } finally {
      setSaving(false);
    }
  };

  const approvedSellers = sellers.filter((s) => s.status === 'approved');

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="bg-white border border-[#E6DFD3] rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-[#1C1917] flex items-center gap-2">
            <Flame className="w-5 h-5 text-[#F85606]" />
            <span>বিশেষ ডিসকাউন্ট ক্যাম্পেইন ও সময়-সীমাবদ্ধ অফার</span>
          </h3>
          <p className="text-sm text-[#57534E]">
            ফ্ল্যাশ সেলের মতো নির্দিষ্ট সময়ের জন্য বিশেষ ছাড় চালু করুন। অন্য স্টোরের সেলাররা চাইলে এই অফারে যোগ দিতে বা বাদ দিতে পারবে।
          </p>
        </div>

        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] bg-[#F85606] hover:bg-[#E04D05] text-white text-sm font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>নতুন অফার ক্যাম্পেইন</span>
        </button>
      </div>

      {/* Policy Clarification Banner */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="p-4 rounded-xl bg-[#FFF5F0] border border-[#FFD4BF] text-xs text-[#7C2D12] flex items-start gap-2.5">
          <Store className="w-4 h-4 text-[#F85606] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>ডিসকাউন্ট ক্যাম্পেইন (সেলার অপশনাল):</strong> অনুমোদিত সেলাররা তাদের সেলার সেন্টারের <em>&ldquo;অফার ও ভাউচার&rdquo;</em> ট্যাব থেকে অফারে যুক্ত হতে বা নিজের স্টোরে বন্ধ রাখতে পারবে।
          </p>
        </div>
        <div className="p-4 rounded-xl bg-[#FAF4EC] border border-[#D4AF37]/45 text-xs text-[#5E1425] flex items-start gap-2.5">
          <Lock className="w-4 h-4 text-[#7A1C32] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>কোশ্চেন ভাউচার / কুইজ কুপন (বাধ্যতামূলক):</strong> কুইজ ভাউচার কেবল অ্যাডমিন পরিচালনা করে; কোনো সেলার এই অপশনটি নিজের স্টোরে বন্ধ করতে পারবে না।
          </p>
        </div>
      </div>

      {/* Campaign Builder Form */}
      {editing && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="bg-white border-2 border-[#F85606]/30 rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm"
        >
          <div className="flex items-center justify-between border-b border-[#EFE9DF] pb-3">
            <h4 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-[#F85606]" />
              <span>ক্যাম্পেইন তথ্য ও সময়সূচি</span>
            </h4>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-3 py-1.5 text-sm font-medium text-[#57534E] hover:text-[#1C1917] bg-[#FAF8F4] rounded-lg cursor-pointer"
            >
              বাতিল করুন
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                অফারের নাম *
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                placeholder="যেমন: ঈদ স্পেশাল ফ্ল্যাশ ডিসকাউন্ট"
                className="w-full px-4 py-2.5 text-sm bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl focus:outline-none focus:border-[#F85606]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                ছোট ব্যাজ লেখা (ঐচ্ছিক)
              </label>
              <input
                type="text"
                maxLength={40}
                value={editing.badgeText || ''}
                onChange={(e) => setEditing({ ...editing, badgeText: e.target.value })}
                placeholder="SPECIAL OFFER"
                className="w-full px-4 py-2.5 text-sm bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl focus:outline-none focus:border-[#F85606]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
              অফারের সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)
            </label>
            <textarea
              rows={2}
              maxLength={240}
              value={editing.description || ''}
              onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              placeholder="সীমিত সময়ের জন্য অংশগ্রহণকারী সকল স্টোরের পণ্যে বিশেষ ছাড়!"
              className="w-full px-4 py-2.5 text-sm bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl focus:outline-none focus:border-[#F85606]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                ডিসকাউন্ট শতাংশ (%) *
              </label>
              <input
                type="number"
                min={1}
                max={80}
                required
                value={editing.discountPercent}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    discountPercent: Math.max(1, Math.min(80, Number(e.target.value) || 1)),
                  })
                }
                className="w-full px-4 py-2.5 text-sm tabular-nums bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl focus:outline-none focus:border-[#F85606]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                শুরুর তারিখ ও সময় *
              </label>
              <input
                type="datetime-local"
                required
                value={startInput}
                onChange={(e) => setStartInput(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl focus:outline-none focus:border-[#F85606]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                শেষ হওয়ার তারিখ ও সময় *
              </label>
              <input
                type="datetime-local"
                required
                value={endInput}
                onChange={(e) => setEndInput(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl focus:outline-none focus:border-[#F85606]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#EFE9DF]">
            <div className="flex flex-wrap items-center gap-5">
              <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#1C1917] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.active}
                  onChange={(e) => setEditing({ ...editing, active: e.target.checked })}
                  className="w-4 h-4 accent-[#F85606]"
                />
                <span>ক্যাম্পেইন চালু রাখুন</span>
              </label>

              <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#1C1917] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.includeOfficialStore}
                  onChange={(e) =>
                    setEditing({ ...editing, includeOfficialStore: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#7A1C32]"
                />
                <span>অফিসিয়াল স্টোরে প্রযোজ্য</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] bg-[#F85606] hover:bg-[#E04D05] disabled:opacity-60 text-white text-sm font-semibold rounded-xl cursor-pointer"
            >
              <Globe className="w-4 h-4" />
              <span>{saving ? 'সেভ হচ্ছে...' : 'অফার সেভ ও প্রকাশ করুন'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Campaign List */}
      {campaigns.length === 0 ? (
        <div className="bg-white border border-[#E6DFD3] rounded-2xl p-10 text-center text-sm text-[#57534E]">
          এখনো কোনো বিশেষ ডিসকাউন্ট ক্যাম্পেইন তৈরি হয়নি। ওপরের &ldquo;নতুন অফার ক্যাম্পেইন&rdquo; বাটনে ক্লিক করে শুরু করুন।
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {campaigns.map((camp) => {
            const phase = getCampaignPhase(camp);
            const badge = PHASE_BADGE[phase];
            const optedInCount = approvedSellers.filter((s) =>
              s.optedInCampaignIds?.includes(camp.id),
            ).length;

            return (
              <div
                key={camp.id}
                className="bg-white border border-[#E6DFD3] rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-xs"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-[#FFF1EA] text-[#F85606] border border-[#FFD4BF] tabular-nums">
                        -{camp.discountPercent}% ছাড়
                      </span>
                      {camp.badgeText && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#FAF4EC] text-[#7A1C32]">
                          {camp.badgeText}
                        </span>
                      )}
                    </div>
                    <span className={`text-xs px-2.5 py-0.5 rounded-lg font-semibold ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </div>

                  <h4 className="text-base font-bold text-[#1C1917] leading-snug">
                    {camp.title}
                  </h4>

                  {camp.description && (
                    <p className="text-xs text-[#57534E] leading-relaxed">
                      {camp.description}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#78716C] pt-1">
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock className="w-3.5 h-3.5 text-[#F85606]" />
                      {formatScheduleWindow(camp.startAtMs, camp.endAtMs, 'bn')}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Store className="w-3.5 h-3.5 text-[#166534]" />
                      {optedInCount.toLocaleString('bn-BD')} টি সেলার যুক্ত
                    </span>
                  </div>

                  <p className="text-[11px] text-[#78716C]">
                    অফিসিয়াল স্টোর:{' '}
                    <strong className={camp.includeOfficialStore ? 'text-[#166534]' : 'text-[#991B1B]'}>
                      {camp.includeOfficialStore ? 'চালু' : 'বন্ধ'}
                    </strong>
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#EFE9DF]">
                  <button
                    type="button"
                    onClick={() => openEdit(camp)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FAF8F4] hover:bg-[#EFE9DF] border border-[#DFD7CA] rounded-xl cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>এডিট</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await deleteCampaignAdmin(camp.id);
                        onSuccess('ক্যাম্পেইনটি মুছে ফেলা হয়েছে।');
                      } catch (err) {
                        onError(
                          err instanceof Error ? err.message : 'ক্যাম্পেইন মুছা যায়নি।',
                        );
                      }
                    }}
                    aria-label="ক্যাম্পেইন মুছুন"
                    className="p-2 text-[#78716C] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded-xl transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
