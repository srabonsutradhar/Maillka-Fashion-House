import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { signOut, type User } from 'firebase/auth';
import { copyTextSafe, signInWithGoogleSafe } from '../lib/authHelpers';
import {
  AlertCircle,
  Award,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Gift,
  HelpCircle,
  Loader2,
  LogOut,
  MapPin,
  Package,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  User as UserIcon,
  X,
} from 'lucide-react';
import { formatBDT, formatCount } from '../data/products';
import { formatOrderStatus, type UITranslationKeys } from '../lib/i18n';
import { auth, googleProvider } from '../lib/firebase';
import { computeQuizOptionDigest } from '../lib/quizCrypto';
import {
  claimQuizCouponInFirestore,
  saveUserProfileToFirestore,
} from '../lib/storeSync';
import type {
  QuizPublic,
  StoredOrder,
  UserCoinsWallet,
  UserCoupon,
  UserProfile,
} from '../types/store';
import { BrandLogo } from './BrandLogo';
import { LUXURY_EASE } from './MotionPrimitives';
import { DailyCoinsCard } from './profile/DailyCoinsCard';

interface CustomerProfileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  isAdmin: boolean;
  profile: UserProfile | null;
  coinsWallet?: UserCoinsWallet | null;
  quizzes: QuizPublic[];
  coupons: UserCoupon[];
  orders: StoredOrder[];
  langCode: string;
  t: UITranslationKeys;
  initialTab?: ProfileTab;
  onOpenCart: () => void;
  onOpenAdminStudio: () => void;
  onOpenSellerCenter?: () => void;
}

export type ProfileTab = 'profile' | 'quizzes' | 'orders';

export function CustomerProfileDrawer({
  isOpen,
  onClose,
  user,
  isAdmin,
  profile,
  coinsWallet = null,
  quizzes,
  coupons,
  orders,
  langCode,
  t,
  initialTab = 'profile',
  onOpenCart,
  onOpenAdminStudio,
  onOpenSellerCenter,
}: CustomerProfileDrawerProps) {
  const [activeTab, setActiveTab] = useState<ProfileTab>(initialTab);
  const [authLoading, setAuthLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Profile form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [defaultArea, setDefaultArea] = useState<'dhaka' | 'outside'>('dhaka');
  const [defaultAddress, setDefaultAddress] = useState('');
  const [defaultNote, setDefaultNote] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Quiz state
  const [selectedOptions, setSelectedOptions] = useState<Record<string, number>>({});
  const [quizFeedback, setQuizFeedback] = useState<
    Record<string, { type: 'error' | 'success'; text: string }>
  >({});
  const [claimingQuizId, setClaimingQuizId] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName);
      setPhone(profile.phone);
      setDefaultArea(profile.defaultArea);
      setDefaultAddress(profile.defaultAddress);
      setDefaultNote(profile.defaultNote);
    } else if (user) {
      setFullName((prev) => prev || user.displayName || '');
    }
  }, [profile, user]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  const couponByQuizId = new Map(coupons.map((c) => [c.quizId, c]));
  const unusedCoupons = coupons.filter((c) => !c.used);

  const handleSignIn = async () => {
    setAuthLoading(true);
    setErrorMsg('');
    try {
      const result = await signInWithGoogleSafe(auth, googleProvider);
      if (!result.ok && !result.silent) {
        setErrorMsg(result.message || t.googleSignInError);
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setStatusMsg('');
    setErrorMsg('');
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMsg('');
    setStatusMsg('');

    if (fullName.trim().length < 2) {
      setErrorMsg(t.profileErrName);
      return;
    }
    if (phone.trim().length < 6) {
      setErrorMsg(t.profileErrPhone);
      return;
    }
    if (defaultAddress.trim().length < 4) {
      setErrorMsg(t.profileErrAddress);
      return;
    }

    setSavingProfile(true);
    try {
      await saveUserProfileToFirestore(
        user.uid,
        {
          fullName,
          phone,
          defaultArea,
          defaultAddress,
          defaultNote,
        },
        profile?.createdAt,
      );
      setStatusMsg(t.profileSavedSuccess);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : t.profileErrSave,
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSubmitQuiz = async (quiz: QuizPublic) => {
    if (!user) return;
    const chosenIdx = selectedOptions[quiz.id];
    if (typeof chosenIdx !== 'number') {
      setQuizFeedback((prev) => ({
        ...prev,
        [quiz.id]: {
          type: 'error',
          text: t.selectOptionError,
        },
      }));
      return;
    }

    setClaimingQuizId(quiz.id);
    setQuizFeedback((prev) => {
      const next = { ...prev };
      delete next[quiz.id];
      return next;
    });

    try {
      const digest = await computeQuizOptionDigest(
        quiz.id,
        chosenIdx,
        quiz.optionSalt,
      );
      if (digest !== quiz.optionDigest) {
        setQuizFeedback((prev) => ({
          ...prev,
          [quiz.id]: {
            type: 'error',
            text: t.wrongAnswerError,
          },
        }));
        return;
      }

      await claimQuizCouponInFirestore(user.uid, quiz, chosenIdx);
      setQuizFeedback((prev) => ({
        ...prev,
        [quiz.id]: {
          type: 'success',
          text: `${t.quizWonPrefix} "${quiz.couponCode}" ${t.quizWonSuffix}`,
        },
      }));
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Quiz verification failed.';
      setQuizFeedback((prev) => ({
        ...prev,
        [quiz.id]: {
          type: 'error',
          text: message.includes('PERMISSION_DENIED')
            ? t.couponNotFoundError
            : message,
        },
      }));
    } finally {
      setClaimingQuizId(null);
    }
  };

  const handleCopyCoupon = (code: string) => {
    void copyTextSafe(code).then((ok) => {
      if (!ok) return;
      setCopiedCode(code);
      window.setTimeout(() => {
        setCopiedCode((prev) => (prev === code ? null : prev));
      }, 2000);
    });
  };

  const formatCouponValue = (coupon: {
    discountType: 'fixed' | 'percent';
    discountValue: number;
  }) => {
    if (coupon.discountType === 'percent') {
      return `${coupon.discountValue}% ${t.offWord}`;
    }
    return `${formatBDT(coupon.discountValue, langCode)} ${t.offWord}`;
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="profile-drawer-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: LUXURY_EASE }}
          className="fixed inset-0 z-[60] flex justify-end bg-black/55 backdrop-blur-[3px]"
          role="dialog"
          aria-modal="true"
          aria-label={t.drawerTitleGuest}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            key="profile-drawer-panel"
            initial={{ x: '100%' }}
            animate={{ x: '0%' }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.42, ease: LUXURY_EASE }}
            className="w-full max-w-xl bg-[#FAF9F6] h-full flex flex-col shadow-2xl border-l border-[#E4E0D8]"
          >
            {/* Header */}
            <div className="px-6 py-4 bg-white border-b border-[#E4E0D8] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <BrandLogo size="sm" alt="Mallika Fashion House A to Z" />
                <div className="min-w-0">
                  <h2 className="font-display text-lg sm:text-xl font-bold text-[#1C1917] truncate">
                    {user ? profile?.fullName || user.displayName || t.tabProfile : t.drawerTitleGuest}
                  </h2>
                  <p className="text-xs text-[#57534E] mt-0.5 truncate">
                    {user ? t.drawerSubtitleSignedIn : t.drawerSubtitleGuest}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {user && (
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] bg-[#F2F0EC] rounded-lg cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{t.signOutLabel}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close profile"
                  className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-[#F2F0EC] text-[#1C1917] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Sign-in Welcome Gate */}
            {!user ? (
              <div className="flex-1 overflow-y-auto p-6 flex items-center justify-center">
                <div className="max-w-md w-full bg-white border border-[#E4E0D8] rounded-xl p-6 sm:p-7 space-y-5">
                  <div className="flex justify-center">
                    <BrandLogo size="xl" alt="Mallika Fashion House A to Z" />
                  </div>

                  <div className="text-center space-y-2">
                    <h3 className="font-display text-xl font-bold text-[#1C1917]">
                      {t.welcomeGateTitle}
                    </h3>
                    <p className="text-sm text-[#57534E] leading-relaxed">
                      {t.welcomeGateDesc}
                    </p>
                  </div>

                  <div className="space-y-2.5 text-xs sm:text-sm text-[#1C1917] bg-[#FAF9F6] border border-[#E4E0D8] rounded-xl p-4">
                    <div className="flex items-start gap-2.5">
                      <MapPin className="w-4 h-4 text-[#7A1C32] shrink-0 mt-0.5" />
                      <span>{t.welcomeBullet1}</span>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <Award className="w-4 h-4 text-[#7A1C32] shrink-0 mt-0.5" />
                      <span>
                        {quizzes.length > 0
                          ? `${formatCount(quizzes.length, langCode)} ${t.welcomeBullet2Suffix}`
                          : t.welcomeBullet2Fallback}
                      </span>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <Package className="w-4 h-4 text-[#7A1C32] shrink-0 mt-0.5" />
                      <span>{t.welcomeBullet3}</span>
                    </div>
                  </div>

                  {errorMsg && (
                    <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleSignIn}
                    disabled={authLoading}
                    className="w-full py-3 px-5 min-h-[46px] bg-[#7A1C32] hover:bg-[#5E1425] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {authLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{t.signingInLabel}</span>
                      </>
                    ) : (
                      <span>{t.signInGoogleBtn}</span>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Navigation Tabs with Animated Sliding Underline */}
                <div className="px-4 sm:px-6 pt-3 bg-white border-b border-[#E4E0D8] flex items-center gap-2 overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => setActiveTab('profile')}
                    className={`relative inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer ${
                      activeTab === 'profile'
                        ? 'text-[#7A1C32]'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    <UserIcon className="w-4 h-4" />
                    <span>{t.tabProfile}</span>
                    {activeTab === 'profile' && (
                      <motion.span
                        layoutId="profile-tab-indicator"
                        transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                        className="absolute inset-x-1 bottom-0 h-[2px] bg-[#7A1C32]"
                      />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('quizzes')}
                    className={`relative inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer ${
                      activeTab === 'quizzes'
                        ? 'text-[#7A1C32]'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    <Gift className="w-4 h-4" />
                    <span>
                      {t.tabQuizzes} (
                      {unusedCoupons.length > 0
                        ? `${formatCount(unusedCoupons.length, langCode)} ${t.activeWord}`
                        : formatCount(quizzes.length, langCode)}
                      )
                    </span>
                    {activeTab === 'quizzes' && (
                      <motion.span
                        layoutId="profile-tab-indicator"
                        transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                        className="absolute inset-x-1 bottom-0 h-[2px] bg-[#7A1C32]"
                      />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('orders')}
                    className={`relative inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer ${
                      activeTab === 'orders'
                        ? 'text-[#7A1C32]'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    <Package className="w-4 h-4" />
                    <span>
                      {t.tabOrders} ({formatCount(orders.length, langCode)})
                    </span>
                    {activeTab === 'orders' && (
                      <motion.span
                        layoutId="profile-tab-indicator"
                        transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                        className="absolute inset-x-1 bottom-0 h-[2px] bg-[#7A1C32]"
                      />
                    )}
                  </button>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAdminStudio();
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-[#7A1C32] hover:bg-[#FAF6EE] whitespace-nowrap cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>{t.adminPanelButton}</span>
                    </button>
                  )}
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
                  {statusMsg && (
                    <div className="p-3 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-xs sm:text-sm text-[#166534] flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{statusMsg}</span>
                    </div>
                  )}
                  {errorMsg && (
                    <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm text-[#991B1B] flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  {/* Daily Login Coins Quick Banner inside Profile */}
                  {activeTab === 'profile' && (
                    <div className="bg-gradient-to-r from-[#FFFBEB] to-[#FFF7ED] border border-[#FCD34D] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="w-10 h-10 rounded-full bg-[#F59E0B] text-white flex items-center justify-center shrink-0">
                          <Coins className="w-5 h-5" />
                        </span>
                        <div>
                          <p className="text-xs font-bold text-[#78350F]">
                            {langCode === 'bn'
                              ? `আপনার কয়েন ব্যালেন্স: ${formatCount(coinsWallet?.coinsBalance ?? 0, langCode)} কয়েন`
                              : `Your Coin Balance: ${coinsWallet?.coinsBalance ?? 0} coins`}
                          </p>
                          <p className="text-[11px] text-[#92400E]">
                            {langCode === 'bn'
                              ? 'প্রতিদিন লগইন করে কয়েন নিন ও ডিসকাউন্ট ভাউচারে রূপান্তর করুন'
                              : 'Check in daily for coins and redeem them into vouchers'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('quizzes')}
                        className="px-3.5 py-2 rounded-lg bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        {langCode === 'bn' ? 'কয়েন সংগ্রহ ও ভাউচার' : 'Collect Coins'}
                      </button>
                    </div>
                  )}

                  {/* Seller Center Card for any verified member to open a business shop */}
                  {onOpenSellerCenter && activeTab === 'profile' && (
                    <div className="bg-[#FAF6EE] border border-[#D9CDB8] rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7A1C32]">
                          <Store className="w-4 h-4 shrink-0" />
                          <span>{t.openSellerCenterCta}</span>
                        </div>
                        <p className="text-xs text-[#57534E]">
                          {t.sellerCenterDesc}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenSellerCenter();
                        }}
                        className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#7A1C32] text-white hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {t.navSell}
                      </button>
                    </div>
                  )}

                  {/* Owner-only Admin Studio Card inside Profile */}
                  {isAdmin && activeTab === 'profile' && (
                    <div className="bg-[#FAF6EE] border border-[#A67C33] rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7A1C32]">
                          <ShieldCheck className="w-4 h-4 shrink-0" />
                          <span>{t.adminStudioActive}</span>
                        </div>
                        <p className="text-xs text-[#57534E] leading-relaxed">
                          {t.adminProfileCardDesc}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenAdminStudio();
                        }}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] bg-[#7A1C32] hover:bg-[#5E1425] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>{t.adminPanelButton}</span>
                      </button>
                    </div>
                  )}

                  {/* Tab 1: Profile Form */}
                  {activeTab === 'profile' && (
                    <form
                      onSubmit={handleSaveProfile}
                      className="bg-white border border-[#E4E0D8] rounded-xl p-5 space-y-4"
                    >
                      <div>
                        <h3 className="text-base font-semibold text-[#1C1917]">
                          {t.savedProfileHeading}
                        </h3>
                        <p className="text-xs text-[#57534E] mt-0.5">
                          {t.savedProfileDesc}
                        </p>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#1C1917] mb-1">
                          {t.customerNameLabel}
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={100}
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder={t.customerNamePlaceholder}
                          className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#E4E0D8] rounded-lg"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#1C1917] mb-1">
                          {t.phoneLabel}
                        </label>
                        <input
                          type="tel"
                          required
                          maxLength={24}
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="017XX-XXXXXX"
                          className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#E4E0D8] rounded-lg"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
                          {t.deliveryAreaLabel}
                        </label>
                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={() => setDefaultArea('dhaka')}
                            className={`p-3 rounded-lg border text-xs font-medium text-left cursor-pointer ${
                              defaultArea === 'dhaka'
                                ? 'bg-[#7A1C32] text-white border-[#7A1C32]'
                                : 'bg-[#FAF9F6] text-[#1C1917] border-[#E4E0D8]'
                            }`}
                          >
                            {t.insideDhaka} ({formatBDT(70, langCode)})
                          </button>
                          <button
                            type="button"
                            onClick={() => setDefaultArea('outside')}
                            className={`p-3 rounded-lg border text-xs font-medium text-left cursor-pointer ${
                              defaultArea === 'outside'
                                ? 'bg-[#7A1C32] text-white border-[#7A1C32]'
                                : 'bg-[#FAF9F6] text-[#1C1917] border-[#E4E0D8]'
                            }`}
                          >
                            {t.outsideDhaka} ({formatBDT(130, langCode)})
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#1C1917] mb-1">
                          {t.addressLabel}
                        </label>
                        <textarea
                          rows={3}
                          required
                          maxLength={300}
                          value={defaultAddress}
                          onChange={(e) => setDefaultAddress(e.target.value)}
                          placeholder={t.addressPlaceholder}
                          className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#E4E0D8] rounded-lg"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#1C1917] mb-1">
                          {t.deliveryNoteLabel}
                        </label>
                        <input
                          type="text"
                          maxLength={240}
                          value={defaultNote}
                          onChange={(e) => setDefaultNote(e.target.value)}
                          placeholder={t.deliveryNotePlaceholder}
                          className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#E4E0D8] rounded-lg"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={savingProfile}
                        className="w-full py-3 px-5 min-h-[44px] bg-[#7A1C32] hover:bg-[#5E1425] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {savingProfile ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>{t.savingLabel}</span>
                          </>
                        ) : (
                          <span>{profile ? t.updateProfileBtn : t.saveProfileBtn}</span>
                        )}
                      </button>
                    </form>
                  )}

                  {/* Tab 2: Daily Login Coins, Quizzes & Earned Coupons */}
                  {activeTab === 'quizzes' && (
                    <div className="space-y-6">
                      {/* Daily Login Coins Wallet & Redemption */}
                      <DailyCoinsCard
                        uid={user.uid}
                        wallet={coinsWallet}
                        langCode={langCode}
                        onStatus={setStatusMsg}
                        onError={setErrorMsg}
                      />

                      {/* Earned Coupons Wallet */}
                      <div className="bg-white border border-[#E4E0D8] rounded-xl p-5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-base font-semibold text-[#1C1917] flex items-center gap-2">
                            <Tag className="w-4 h-4 text-[#7A1C32]" />
                            <span>
                              {t.earnedCouponsHeading} ({formatCount(coupons.length, langCode)})
                            </span>
                          </h3>
                          {unusedCoupons.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenCart();
                              }}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#7A1C32] hover:underline cursor-pointer"
                            >
                              <ShoppingBag className="w-3.5 h-3.5" />
                              <span>{t.useAtCheckoutBtn}</span>
                            </button>
                          )}
                        </div>
                        <p className="text-[11px] text-[#57534E]">
                          {langCode === 'bn'
                            ? 'প্রতিটি কোশ্চেন ভাউচার এবং কয়েন ভাউচার একজন গ্রাহক শুধুমাত্র একবারই ব্যবহার করতে পারবেন।'
                            : 'Each Question Voucher and Coin Voucher can only be used once per customer.'}
                        </p>

                        {coupons.length === 0 ? (
                          <p className="text-xs text-[#57534E] bg-[#FAF9F6] border border-[#E4E0D8] rounded-lg p-3.5">
                            {t.noCouponsYet}
                          </p>
                        ) : (
                          <div className="space-y-2.5">
                            {coupons.map((coupon) => (
                              <div
                                key={coupon.quizId}
                                className={`p-3.5 rounded-lg border flex flex-wrap items-center justify-between gap-3 ${
                                  coupon.used
                                    ? 'bg-[#F2F0EC] border-[#E4E0D8] opacity-70'
                                    : 'bg-[#FDF8EE] border-[#D4AF37]/50'
                                }`}
                              >
                                <div className="space-y-0.5">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-mono text-sm font-bold text-[#7A1C32] tracking-wider">
                                      {coupon.couponCode}
                                    </span>
                                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#7A1C32] text-white">
                                      {formatCouponValue(coupon)}
                                    </span>
                                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#F3ECE1] text-[#57534E]">
                                      {coupon.source === 'coin'
                                        ? langCode === 'bn'
                                          ? 'কয়েন ভাউচার'
                                          : 'Coin Voucher'
                                        : langCode === 'bn'
                                          ? 'কোশ্চেন ভাউচার'
                                          : 'Question Voucher'}
                                    </span>
                                    {coupon.used ? (
                                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#E4E0D8] text-[#57534E]">
                                        {t.couponUsedLabel}{' '}
                                        {coupon.usedInOrderId ? `(${coupon.usedInOrderId})` : ''}
                                      </span>
                                    ) : (
                                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#DCFCE7] text-[#166534]">
                                        {t.couponAvailableLabel}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-[#57534E]">
                                    {coupon.rewardTitle}
                                    {coupon.minOrderAmount > 0
                                      ? ` · ${t.minOrderPrefix} ${formatBDT(coupon.minOrderAmount, langCode)}`
                                      : ''}
                                  </p>
                                </div>

                                {!coupon.used && (
                                  <button
                                    type="button"
                                    onClick={() => handleCopyCoupon(coupon.couponCode)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-white border border-[#E4E0D8] hover:border-[#7A1C32] rounded-md text-[#1C1917] cursor-pointer"
                                  >
                                    {copiedCode === coupon.couponCode ? (
                                      <>
                                        <Check className="w-3.5 h-3.5 text-[#166534]" />
                                        <span>{t.copiedLabel}</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3.5 h-3.5" />
                                        <span>{t.copyCodeLabel}</span>
                                      </>
                                    )}
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Active Store Quizzes */}
                      <div className="space-y-3">
                        <h3 className="text-base font-semibold text-[#1C1917] flex items-center gap-2">
                          <HelpCircle className="w-4 h-4 text-[#7A1C32]" />
                          <span>
                            {t.activeQuizzesHeading} ({formatCount(quizzes.length, langCode)})
                          </span>
                        </h3>

                        {quizzes.length === 0 ? (
                          <div className="bg-white border border-[#E4E0D8] rounded-xl p-6 text-center text-sm text-[#57534E]">
                            {t.noActiveQuizzes}
                          </div>
                        ) : (
                          quizzes.map((quiz, qIdx) => {
                            const unlocked = couponByQuizId.get(quiz.id);
                            const feedback = quizFeedback[quiz.id];
                            const chosen = selectedOptions[quiz.id];

                            return (
                              <div
                                key={quiz.id}
                                className="bg-white border border-[#E4E0D8] rounded-xl p-5 space-y-3.5"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-[#7A1C32]">
                                    {t.quizNumberLabel} #{formatCount(qIdx + 1, langCode)} · {quiz.rewardTitle}
                                  </span>
                                  <span className="text-[11px] font-medium px-2.5 py-0.5 rounded bg-[#F3ECE1] text-[#1C1917]">
                                    {t.rewardLabel}: {formatCouponValue(quiz)}
                                  </span>
                                </div>

                                <p className="text-sm font-semibold text-[#1C1917] leading-relaxed">
                                  {quiz.question}
                                </p>

                                {unlocked ? (
                                  <div className="p-3.5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-xs sm:text-sm text-[#166534] flex items-start justify-between gap-3">
                                    <div className="flex items-start gap-2">
                                      <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
                                      <div>
                                        <p className="font-semibold">
                                          {t.quizUnlockedTitle}
                                        </p>
                                        <p className="mt-0.5">
                                          {t.quizCodeLabel}: <strong className="font-mono">{unlocked.couponCode}</strong>{' '}
                                          ({unlocked.used ? t.couponUsedLabel : t.quizReadyToUse})
                                        </p>
                                      </div>
                                    </div>
                                  </div>
                                ) : (
                                  <>
                                    <div className="space-y-2">
                                      {quiz.options.map((optionText, optIdx) => {
                                        const isSelected = chosen === optIdx;
                                        return (
                                          <button
                                            key={optIdx}
                                            type="button"
                                            onClick={() => {
                                              setSelectedOptions((prev) => ({
                                                ...prev,
                                                [quiz.id]: optIdx,
                                              }));
                                              setQuizFeedback((prev) => {
                                                const next = { ...prev };
                                                delete next[quiz.id];
                                                return next;
                                              });
                                            }}
                                            className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-sm transition-colors flex items-center gap-2.5 cursor-pointer ${
                                              isSelected
                                                ? 'bg-[#FDF4F5] border-[#7A1C32] text-[#7A1C32] font-medium'
                                                : 'bg-[#FAF9F6] border-[#E4E0D8] text-[#1C1917] hover:bg-[#F2F0EC]'
                                            }`}
                                          >
                                            <span
                                              className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                                isSelected
                                                  ? 'border-[#7A1C32] bg-[#7A1C32]'
                                                  : 'border-[#A8A29E] bg-white'
                                              }`}
                                            >
                                              {isSelected && (
                                                <span className="w-1.5 h-1.5 rounded-full bg-white" />
                                              )}
                                            </span>
                                            <span>{optionText}</span>
                                          </button>
                                        );
                                      })}
                                    </div>

                                    {feedback && (
                                      <div
                                        className={`p-3 rounded-lg text-xs flex items-start gap-2 ${
                                          feedback.type === 'success'
                                            ? 'bg-[#F0FDF4] border border-[#BBF7D0] text-[#166534]'
                                            : 'bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]'
                                        }`}
                                      >
                                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                                        <span>{feedback.text}</span>
                                      </div>
                                    )}

                                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                      <span className="text-[11px] text-[#57534E]">
                                        {quiz.minOrderAmount > 0
                                          ? `${t.minOrderPrefix}: ${formatBDT(quiz.minOrderAmount, langCode)}`
                                          : t.anyOrderEligible}
                                      </span>
                                      <button
                                        type="button"
                                        disabled={claimingQuizId === quiz.id}
                                        onClick={() => void handleSubmitQuiz(quiz)}
                                        className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] bg-[#7A1C32] hover:bg-[#5E1425] disabled:opacity-60 text-white text-xs font-semibold rounded-lg cursor-pointer"
                                      >
                                        {claimingQuizId === quiz.id ? (
                                          <>
                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                            <span>{t.verifyingLabel}</span>
                                          </>
                                        ) : (
                                          <>
                                            <Award className="w-3.5 h-3.5" />
                                            <span>{t.submitQuizBtn}</span>
                                          </>
                                        )}
                                      </button>
                                    </div>
                                  </>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}

                  {/* Tab 3: Personal Order History */}
                  {activeTab === 'orders' && (
                    <div className="space-y-3">
                      <h3 className="text-base font-semibold text-[#1C1917]">
                        {t.orderHistoryHeading}
                      </h3>
                      {orders.length === 0 ? (
                        <div className="bg-white border border-[#E4E0D8] rounded-xl p-8 text-center text-sm text-[#57534E]">
                          {t.noOrdersYet}
                        </div>
                      ) : (
                        orders.map((order) => (
                          <div
                            key={order.docId}
                            className="bg-white border border-[#E4E0D8] rounded-xl p-4 space-y-2.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <span className="text-sm font-bold text-[#1C1917] tabular-nums">
                                  #{order.orderId}
                                </span>
                                <span className="text-xs text-[#57534E] ml-2">
                                  {order.createdAt}
                                </span>
                              </div>
                              <span className="text-xs font-semibold px-2.5 py-1 rounded bg-[#F3ECE1] text-[#7A1C32]">
                                {formatOrderStatus(order.status, t)}
                              </span>
                            </div>
                            <p className="text-xs text-[#57534E]">
                              {order.items
                                .map(
                                  (i) =>
                                    `${i.name} (${i.size}) × ${formatCount(i.quantity, langCode)}`,
                                )
                                .join(' · ')}
                            </p>
                            <p className="text-xs text-[#57534E]">
                              {t.addressPrefix}:{' '}
                              {order.area === 'outside' ? t.outsideDhaka : t.insideDhaka},{' '}
                              {order.address}
                            </p>
                            <div className="pt-2 border-t border-[#E4E0D8] flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span>
                                {order.discountAmount && order.discountAmount > 0
                                  ? `${t.couponDiscountLabel} (${order.couponCode}): -${formatBDT(order.discountAmount, langCode)}`
                                  : t.codFullLabel}
                              </span>
                              <span className="text-sm font-bold text-[#7A1C32] tabular-nums">
                                {t.totalLabel}: {formatBDT(order.total, langCode)}
                              </span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
