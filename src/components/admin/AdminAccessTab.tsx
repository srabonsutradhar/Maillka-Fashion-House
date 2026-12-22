import { useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  Crown,
  MailPlus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  addAdminEmailToFirestore,
  isValidAdminEmailFormat,
  normalizeAdminEmail,
  removeAdminEmailFromFirestore,
  replaceDelegatedAdminEmailsInFirestore,
  updateAdminEmailRoleInFirestore,
} from '../../lib/storeSync';
import type { AdminEmailAccess, StaffRole } from '../../types/store';

interface AdminAccessTabProps {
  user: User;
  mainOwnerEmail: string;
  adminEmails: AdminEmailAccess[];
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AdminAccessTab({
  user,
  mainOwnerEmail,
  adminEmails,
  onSuccess,
  onError,
}: AdminAccessTabProps) {
  const [newEmail, setNewEmail] = useState('');
  const [note, setNote] = useState('');
  const [selectedRole, setSelectedRole] = useState<StaffRole>('admin');
  const [submittingMode, setSubmittingMode] = useState<'add' | 'replace' | null>(
    null,
  );
  const [removingEmail, setRemovingEmail] = useState<string | null>(null);
  const [confirmRemoveEmail, setConfirmRemoveEmail] = useState<string | null>(
    null,
  );
  const [confirmReplace, setConfirmReplace] = useState(false);

  const normalizedMain = normalizeAdminEmail(mainOwnerEmail);
  const currentUserEmail = normalizeAdminEmail(user.email || '');
  const isCurrentMainOwner =
    Boolean(normalizedMain) && currentUserEmail === normalizedMain;

  // Delegated admins stored in /adminEmails (excluding mainOwner if ever present)
  const delegatedAdmins = adminEmails.filter(
    (item) => item.email !== normalizedMain,
  );

  const validateNewEmailInput = (): string | null => {
    const clean = normalizeAdminEmail(newEmail);
    if (!clean) {
      onError('অনুগ্রহ করে নতুন অ্যাডমিন জিমেইল ঠিকানা লিখুন।');
      return null;
    }
    if (!isValidAdminEmailFormat(clean)) {
      onError('সঠিক জিমেইল / ইমেইল ঠিকানা দিন (যেমন: buyer@gmail.com)।');
      return null;
    }
    if (normalizedMain && clean === normalizedMain) {
      onError('এই জিমেইলটি ইতোমধ্যেই মেইন ওনার হিসেবে স্থায়ী অ্যাক্সেসে আছে।');
      return null;
    }
    return clean;
  };

  const handleAddAdmin = async (e: FormEvent) => {
    e.preventDefault();
    const clean = validateNewEmailInput();
    if (!clean) return;

    if (delegatedAdmins.some((a) => a.email === clean)) {
      onError('এই জিমেইলটি ইতোমধ্যেই অ্যাডমিন তালিকায় যুক্ত করা আছে।');
      return;
    }

    setSubmittingMode('add');
    try {
      await addAdminEmailToFirestore(
        clean,
        note,
        {
          uid: user.uid,
          email: user.email,
        },
        selectedRole,
      );
      setNewEmail('');
      setNote('');
      setConfirmReplace(false);
      onSuccess(
        `"${clean}" (${selectedRole}) হিসেবে যুক্ত হয়েছে!`,
      );
    } catch (err) {
      onError(
        err instanceof Error ? err.message : 'নতুন অ্যাডমিন জিমেইল যোগ করা যায়নি।',
      );
    } finally {
      setSubmittingMode(null);
    }
  };

  const handleReplaceDelegatedAdmins = async () => {
    const clean = validateNewEmailInput();
    if (!clean) return;

    if (!confirmReplace) {
      setConfirmReplace(true);
      return;
    }

    setSubmittingMode('replace');
    try {
      await replaceDelegatedAdminEmailsInFirestore(
        clean,
        note,
        delegatedAdmins,
        normalizedMain,
        { uid: user.uid, email: user.email },
      );
      setNewEmail('');
      setNote('');
      setConfirmReplace(false);
      onSuccess(
        `অ্যাডমিন জিমেইল পরিবর্তন করে "${clean}" সেট করা হয়েছে! মেইন ওনার অ্যাক্সেসও পূর্বের মতো বহাল আছে।`,
      );
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : 'অ্যাডমিন জিমেইল পরিবর্তন করা যায়নি।',
      );
    } finally {
      setSubmittingMode(null);
    }
  };

  const handleRemoveEmail = async (email: string) => {
    if (email === normalizedMain) return;
    if (confirmRemoveEmail !== email) {
      setConfirmRemoveEmail(email);
      return;
    }

    setRemovingEmail(email);
    try {
      await removeAdminEmailFromFirestore(email);
      setConfirmRemoveEmail(null);
      onSuccess(`"${email}" কে অ্যাডমিন তালিকা থেকে সরানো হয়েছে।`);
    } catch (err) {
      onError(
        err instanceof Error ? err.message : 'অ্যাডমিন জিমেইল সরানো যায়নি।',
      );
    } finally {
      setRemovingEmail(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold text-[#1C1917] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#7A1C32]" />
            <span>অ্যাডমিন জিমেইল ও মালিকানা অ্যাক্সেস</span>
          </h3>
          <p className="text-sm text-[#57534E] mt-1 max-w-2xl leading-relaxed">
            আপনার আগের মেইন জিমেইলটি স্থায়ীভাবে মাস্টার অ্যাক্সেসে থাকবে। পেজটি কারও কাছে বিক্রি করলে বা ম্যানেজার নিয়োগ দিলে নিচে তার জিমেইল যোগ বা পরিবর্তন করুন—তাহলে তিনি এই অ্যাডমিন প্যানেলের সব কাজ করতে পারবেন।
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#E5DEC9] text-xs font-medium text-[#1C1917]">
          <UserCheck className="w-4 h-4 text-[#166534] shrink-0" />
          <span>
            লগইন:{' '}
            <strong className="font-semibold">{user.email || 'Admin'}</strong>
            {isCurrentMainOwner ? ' (মেইন ওনার)' : ' (অ্যাডমিন)'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Add / Change Delegated Admin Gmail Form */}
        <form
          onSubmit={handleAddAdmin}
          className="xl:col-span-7 bg-white border border-[#E5DEC9] rounded-2xl p-6 space-y-5"
        >
          <div className="pb-3 border-b border-[#EFE8DC]">
            <h4 className="text-base font-bold text-[#1C1917]">
              নতুন অ্যাডমিন জিমেইল যোগ / পরিবর্তন করুন
            </h4>
            <p className="text-xs text-[#57534E] mt-1">
              যোগ করা জিমেইল দিয়ে Google সাইন-ইন করলেই পণ্য, দাম, ছবি, ঠিকানা, থিম, কুইজ ও অর্ডার সব কিছু কন্ট্রোল করা যাবে।
            </p>
          </div>

          <div>
            <label
              htmlFor="admin-email-input"
              className="flex items-center gap-2 text-sm font-semibold text-[#1C1917] mb-2"
            >
              <MailPlus className="w-4 h-4 text-[#7A1C32]" />
              <span>নতুন অ্যাডমিনের জিমেইল ঠিকানা</span>
            </label>
            <input
              id="admin-email-input"
              type="email"
              required
              maxLength={150}
              value={newEmail}
              onChange={(e) => {
                setNewEmail(e.target.value);
                setConfirmReplace(false);
              }}
              placeholder="যেমন: newbuyer@gmail.com"
              className="w-full px-4 py-3 text-base text-[#1C1917] bg-[#FAF8F4] border border-[#DED6C8] rounded-xl focus:outline-none focus:border-[#7A1C32]"
            />
          </div>

          <div>
            <label
              htmlFor="admin-note-input"
              className="block text-sm font-semibold text-[#1C1917] mb-2"
            >
              পরিচয় বা নোট (ঐচ্ছিক)
            </label>
            <input
              id="admin-note-input"
              type="text"
              maxLength={80}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="যেমন: নতুন ক্রেতা / স্টোর ম্যানেজার"
              className="w-full px-4 py-3 text-sm text-[#1C1917] bg-[#FAF8F4] border border-[#DED6C8] rounded-xl focus:outline-none focus:border-[#7A1C32]"
            />
          </div>

          <div>
            <label
              htmlFor="admin-role-select"
              className="block text-sm font-semibold text-[#1C1917] mb-2"
            >
              টিম রোল ও অনুমতি
            </label>
            <select
              id="admin-role-select"
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value as StaffRole)}
              className="w-full px-4 py-3 text-sm text-[#1C1917] bg-[#FAF8F4] border border-[#DED6C8] rounded-xl focus:outline-none focus:border-[#7A1C32]"
            >
              <option value="administrator">অ্যাডমিনিস্ট্রেটর (সম্পূর্ণ অ্যাক্সেস)</option>
              <option value="admin">অ্যাডমিন (দোকান, অর্ডার ও হিসাব)</option>
              <option value="moderator">মডারেটর (শুধু অর্ডার ও পণ্য — লাভ/খরচ/ব্যাকআপ লুকানো)</option>
            </select>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <button
              type="submit"
              disabled={submittingMode !== null}
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] bg-[#7A1C32] hover:bg-[#5E1425] disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
            >
              <MailPlus className="w-4 h-4 shrink-0" />
              <span>
                {submittingMode === 'add'
                  ? 'যুক্ত হচ্ছে...'
                  : 'নতুন অ্যাডমিন জিমেইল যোগ করুন'}
              </span>
            </button>

            {delegatedAdmins.length > 0 && (
              <button
                type="button"
                disabled={submittingMode !== null}
                onClick={() => void handleReplaceDelegatedAdmins()}
                className={`inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[46px] text-sm font-semibold rounded-xl border transition-colors cursor-pointer ${
                  confirmReplace
                    ? 'bg-[#B45309] text-white border-[#B45309] hover:bg-[#92400E]'
                    : 'bg-[#FAF8F4] text-[#1C1917] border-[#DED6C8] hover:bg-[#EFE9DF]'
                }`}
              >
                <RefreshCw className="w-4 h-4 shrink-0" />
                <span>
                  {submittingMode === 'replace'
                    ? 'পরিবর্তন হচ্ছে...'
                    : confirmReplace
                      ? 'নিশ্চিত করে পরিবর্তন করুন'
                      : 'আগেরটি সরিয়ে এটি পরিবর্তন করুন'}
                </span>
              </button>
            )}
          </div>

          {confirmReplace && (
            <p className="text-xs text-[#92400E] bg-[#FEF3C7] border border-[#FDE68A] px-3.5 py-2.5 rounded-xl">
              দ্বিতীয়বার ক্লিক করলে আগে যোগ করা অ্যাডমিন জিমেইলগুলো সরে গিয়ে নতুন জিমেইলটি সেট হবে। মেইন ওনারের স্থায়ী অ্যাক্সেস সবসময় অক্ষুণ্ণ থাকবে।
            </p>
          )}
        </form>

        {/* Right: Active Admin Registry */}
        <div className="xl:col-span-5 space-y-4">
          <div className="bg-[#171310] text-[#F5EFE6] border border-[#2F2721] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <span className="text-sm font-semibold text-[#D4AF37]">
                সক্রিয় অ্যাডমিন তালিকা
              </span>
              <span className="text-xs text-[#A89E91]">
                মোট {1 + delegatedAdmins.length} জন
              </span>
            </div>

            {/* Permanent Main Owner Card */}
            <div className="p-4 rounded-xl bg-white/8 border border-[#D4AF37]/40 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D4AF37]">
                  <Crown className="w-3.5 h-3.5 shrink-0" />
                  <span>মেইন ওনার (স্থায়ী অ্যাক্সেস)</span>
                </span>
                <span className="px-2 py-0.5 text-[10px] font-semibold bg-[#D4AF37]/20 text-[#FDE68A] rounded">
                  সুরক্ষিত
                </span>
              </div>
              <p className="text-sm font-semibold text-white break-all">
                {normalizedMain || (isCurrentMainOwner ? user.email : 'প্রাইমারি ওনার জিমেইল')}
              </p>
              <p className="text-xs text-[#C7BEB2]">
                এই অ্যাকাউন্টটি স্থায়ীভাবে মাস্টার অ্যাডমিন থাকবে এবং ডিলিট করা যাবে না।
              </p>
            </div>

            {/* Delegated / Added Admin Gmails */}
            {delegatedAdmins.length === 0 ? (
              <div className="p-4 rounded-xl bg-white/5 border border-white/10 text-xs text-[#C7BEB2] leading-relaxed">
                এখনো আলাদা কোনো অ্যাডমিন জিমেইল যোগ করা হয়নি। পেজটি কারও কাছে বিক্রি করলে বা কাউকে দায়িত্ব দিতে চাইলে বাঁ পাশের ফর্ম থেকে তার জিমেইল যোগ করুন।
              </div>
            ) : (
              <div className="space-y-2.5">
                {delegatedAdmins.map((adminItem) => {
                  const isSelf = adminItem.email === currentUserEmail;
                  const isConfirming = confirmRemoveEmail === adminItem.email;
                  return (
                    <div
                      key={adminItem.email}
                      className="p-3.5 rounded-xl bg-white/6 border border-white/12 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#86EFAC] shrink-0" />
                          <span className="text-sm font-semibold text-white break-all">
                            {adminItem.email}
                          </span>
                        </div>
                        <p className="text-xs text-[#C7BEB2]">
                          {adminItem.note || 'স্টোর স্টাফ'}
                          {adminItem.createdAtText
                            ? ` · যুক্ত: ${adminItem.createdAtText}`
                            : ''}
                          {isSelf ? ' · (আপনি)' : ''}
                        </p>
                        <select
                          value={adminItem.role}
                          onChange={(e) =>
                            void updateAdminEmailRoleInFirestore(
                              adminItem.email,
                              e.target.value as StaffRole,
                            )
                              .then(() => onSuccess(`${adminItem.email}-এর রোল আপডেট হয়েছে।`))
                              .catch((err) => onError(err instanceof Error ? err.message : 'রোল পরিবর্তন ব্যর্থ'))
                          }
                          className="mt-1 px-2 py-1 text-[11px] font-semibold bg-[#2B241E] text-[#FDE68A] border border-white/15 rounded-lg"
                        >
                          <option value="administrator">Administrator</option>
                          <option value="admin">Admin</option>
                          <option value="moderator">Moderator</option>
                        </select>
                      </div>

                      <button
                        type="button"
                        disabled={removingEmail === adminItem.email}
                        onClick={() => void handleRemoveEmail(adminItem.email)}
                        title="অ্যাডমিন অ্যাক্সেস সরান"
                        className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                          isConfirming
                            ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                            : 'bg-white/10 text-[#FCA5A5] hover:bg-[#991B1B] hover:text-white'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>
                          {removingEmail === adminItem.email
                            ? 'সরছে...'
                            : isConfirming
                              ? 'নিশ্চিত?'
                              : 'সরান'}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3-Step Handover Quick Guide */}
          <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 space-y-2.5">
            <p className="text-xs font-bold text-[#7A1C32]">
              ক্রেতা কীভাবে অ্যাডমিন প্যানেল ব্যবহার করবেন?
            </p>
            <ol className="text-xs text-[#57534E] space-y-1.5 list-decimal list-inside leading-relaxed">
              <li>ক্রেতার সঠিক জিমেইলটি এখানে যোগ বা পরিবর্তন করুন।</li>
              <li>
                ক্রেতা ওয়েবসাইটের <strong>Profile & Quiz</strong> থেকে Google দিয়ে ওই জিমেইলে সাইন-ইন করবেন।
              </li>
              <li>
                লগইন করা মাত্রই প্রোফাইলের ভেতর <strong>অ্যাডমিন প্যানেল</strong> ওপেন হয়ে যাবে এবং তিনি সব কিছু কন্ট্রোল করতে পারবেন।
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
