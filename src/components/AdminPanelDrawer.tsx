import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { signOut, type User } from 'firebase/auth';
import { signInWithGoogleSafe } from '../lib/authHelpers';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BarChart3,
  Check,
  FileSpreadsheet,
  Flame,
  Globe,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  Lock,
  LogOut,
  MapPin,
  Megaphone,
  MessageSquareQuote,
  NotebookPen,
  Package,
  Palette,
  Receipt,
  Save,
  Search,
  Settings2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { DEFAULT_DESIGN_SETTINGS } from '../data/products';
import { auth, googleProvider } from '../lib/firebase';
import { uploadProductImageFromDevice } from '../lib/imageUpload';
import {
  DEFAULT_OPS_ADMIN_CONFIG,
  DEFAULT_OPS_PUBLIC_CONFIG,
  saveDesignSettings,
} from '../lib/storeSync';
import type {
  AdminEmailAccess,
  AdminNoteItem,
  AdsCollectionConfig,
  BlockedPhoneEntry,
  CustomerReview,
  DiscountCampaign,
  IncompleteOrder,
  LandingPageConfig,
  MissingSearchLog,
  OpsAdminConfig,
  OpsPublicConfig,
  Product,
  PurchaseEntry,
  QuizAdminItem,
  SearchSynonymEntry,
  SellerProfile,
  StaffRole,
  StoreDesignSettings,
  StoredOrder,
} from '../types/store';
import { BrandLogo } from './BrandLogo';
import { LUXURY_EASE } from './MotionPrimitives';
import { AdminAccessTab } from './admin/AdminAccessTab';
import { AdminBannerTab } from './admin/AdminBannerTab';
import { AdminCampaignsTab } from './admin/AdminCampaignsTab';
import { AdminCashMemoTab } from './admin/AdminCashMemoTab';
import { AdminContactTab } from './admin/AdminContactTab';
import { AdminCustomersTab } from './admin/AdminCustomersTab';
import { AdminDashboardTab } from './admin/AdminDashboardTab';
import { AdminFinanceTab } from './admin/AdminFinanceTab';
import { AdminHeroTab } from './admin/AdminHeroTab';
import { AdminIncompleteOrdersTab } from './admin/AdminIncompleteOrdersTab';
import { AdminLayoutTab } from './admin/AdminLayoutTab';
import { AdminMarketingTab } from './admin/AdminMarketingTab';
import { AdminMonthlyReportTab } from './admin/AdminMonthlyReportTab';
import { AdminNotesTab } from './admin/AdminNotesTab';
import { AdminOperationsTab } from './admin/AdminOperationsTab';
import { AdminOrdersTab } from './admin/AdminOrdersTab';
import { AdminProductsTab } from './admin/AdminProductsTab';
import { AdminQuizzesTab } from './admin/AdminQuizzesTab';
import { AdminReviewsTab } from './admin/AdminReviewsTab';
import { AdminSellersTab } from './admin/AdminSellersTab';
import { AdminSeoTab } from './admin/AdminSeoTab';
import { AdminSmartStockSearchTab } from './admin/AdminSmartStockSearchTab';
import { AdminThemeTab } from './admin/AdminThemeTab';

interface AdminPanelDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  isAdmin: boolean;
  staffRole?: StaffRole;
  mainOwnerEmail: string;
  adminEmails: AdminEmailAccess[];
  products: Product[];
  publishedDesign: StoreDesignSettings;
  draftDesign: StoreDesignSettings | null;
  orders: StoredOrder[];
  purchaseEntries: PurchaseEntry[];
  reviews: CustomerReview[];
  sellers: SellerProfile[];
  visitorCount: number;
  quizzes: QuizAdminItem[];
  campaigns: DiscountCampaign[];
  incompleteOrders?: IncompleteOrder[];
  blockedPhones?: BlockedPhoneEntry[];
  searchSynonyms?: SearchSynonymEntry[];
  missingSearches?: MissingSearchLog[];
  landingPages?: LandingPageConfig[];
  adsCollections?: AdsCollectionConfig[];
  opsPublic?: OpsPublicConfig;
  opsAdmin?: OpsAdminConfig;
  adminNotes?: AdminNoteItem[];
  onPreviewDesign: (preview: StoreDesignSettings | null) => void;
  onBackToProfile?: () => void;
}

type AdminSection =
  | 'dashboard'
  | 'orders'
  | 'incomplete'
  | 'customers'
  | 'products'
  | 'stock-search'
  | 'sellers'
  | 'finance'
  | 'cash-memo'
  | 'monthly-report'
  | 'reviews'
  | 'campaigns'
  | 'quizzes'
  | 'marketing'
  | 'operations'
  | 'notes'
  | 'contact'
  | 'banner'
  | 'hero'
  | 'theme'
  | 'layout'
  | 'seo'
  | 'admin-access';

interface NavGroup {
  groupTitle: string;
  items: {
    key: AdminSection;
    label: string;
    icon: typeof Layers;
    badge?: string;
    isDesignSetting?: boolean;
  }[];
}

const MODERATOR_RESTRICTED_SECTIONS: AdminSection[] = [
  'finance',
  'monthly-report',
  'operations',
  'notes',
  'admin-access',
];

export function AdminPanelDrawer({
  isOpen,
  onClose,
  user,
  isAdmin,
  staffRole = 'administrator',
  mainOwnerEmail,
  adminEmails,
  products,
  publishedDesign,
  draftDesign,
  orders,
  purchaseEntries,
  reviews,
  sellers,
  visitorCount,
  quizzes,
  campaigns,
  incompleteOrders = [],
  blockedPhones = [],
  searchSynonyms = [],
  missingSearches = [],
  landingPages = [],
  adsCollections = [],
  opsPublic = DEFAULT_OPS_PUBLIC_CONFIG,
  opsAdmin = DEFAULT_OPS_ADMIN_CONFIG,
  adminNotes = [],
  onPreviewDesign,
  onBackToProfile,
}: AdminPanelDrawerProps) {
  const isModerator = staffRole === 'moderator';
  const [activeSection, setActiveSection] = useState<AdminSection>('dashboard');
  const [authLoading, setAuthLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Shared sub-states
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [cashMemoOrderId, setCashMemoOrderId] = useState<string>('');
  const [uploadingTarget, setUploadingTarget] = useState<string | null>(null);

  // Design settings form state
  const [designForm, setDesignForm] = useState<StoreDesignSettings>(
    draftDesign || publishedDesign,
  );
  const [hasUnsavedDesign, setHasUnsavedDesign] = useState(false);
  const [savingDesign, setSavingDesign] = useState(false);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    const freshlyOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;

    if (freshlyOpened) {
      setDesignForm(draftDesign || publishedDesign);
      setHasUnsavedDesign(false);
      return;
    }

    if (!hasUnsavedDesign) {
      setDesignForm(draftDesign || publishedDesign);
    }
  }, [draftDesign, publishedDesign, isOpen, hasUnsavedDesign]);

  useEffect(() => {
    if (!isOpen) {
      onPreviewDesign(null);
      setHasUnsavedDesign(false);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, onPreviewDesign]);

  useEffect(() => {
    if (isModerator && MODERATOR_RESTRICTED_SECTIONS.includes(activeSection)) {
      setActiveSection('dashboard');
    }
  }, [isModerator, activeSection]);

  const navGroups: NavGroup[] = useMemo(() => {
    const activeOrdersCount = orders.filter((o) => !o.deletedAtMs).length;
    const newIncompleteCount = incompleteOrders.filter(
      (o) => o.status === 'open',
    ).length;

    const groups: NavGroup[] = [
      {
        groupTitle: 'ড্যাশবোর্ড ও অর্ডার',
        items: [
          {
            key: 'dashboard',
            label: 'সারাংশ ড্যাশবোর্ড',
            icon: LayoutDashboard,
          },
          {
            key: 'orders',
            label: 'অর্ডার ম্যানেজমেন্ট',
            icon: Package,
            badge: activeOrdersCount.toLocaleString('bn-BD'),
          },
          {
            key: 'incomplete',
            label: 'অসম্পূর্ণ অর্ডার',
            icon: ShoppingBag,
            badge:
              newIncompleteCount > 0
                ? newIncompleteCount.toLocaleString('bn-BD')
                : undefined,
          },
          {
            key: 'customers',
            label: 'কাস্টমার CRM',
            icon: Users,
          },
          {
            key: 'cash-memo',
            label: 'ক্যাশ মেমো ও PDF',
            icon: Receipt,
          },
        ],
      },
      {
        groupTitle: 'পণ্য ও মার্কেটিং',
        items: [
          {
            key: 'products',
            label: 'পণ্য, রেট ও ছবি',
            icon: Layers,
            badge: products.length.toLocaleString('bn-BD'),
          },
          {
            key: 'stock-search',
            label: 'স্মার্ট স্টক ও সার্চ',
            icon: BarChart3,
            badge:
              missingSearches.length > 0
                ? missingSearches.length.toLocaleString('bn-BD')
                : undefined,
          },
          {
            key: 'sellers',
            label: 'সেলার ও শপ অনুমোদন',
            icon: Store,
            badge: sellers.length.toLocaleString('bn-BD'),
          },
          {
            key: 'campaigns',
            label: 'বিশেষ ডিসকাউন্ট ও অফার',
            icon: Flame,
            badge: campaigns.length.toLocaleString('bn-BD'),
          },
          {
            key: 'quizzes',
            label: 'কুইজ ও কুপন পুরস্কার',
            icon: Award,
            badge: quizzes.length.toLocaleString('bn-BD'),
          },
          {
            key: 'marketing',
            label: 'মার্কেটিং ও ল্যান্ডিং পেজ',
            icon: Sparkles,
            badge:
              landingPages.length + adsCollections.length > 0
                ? (landingPages.length + adsCollections.length).toLocaleString(
                    'bn-BD',
                  )
                : undefined,
          },
          {
            key: 'reviews',
            label: 'ক্রেতার রিভিউ ও ভিজিটর',
            icon: MessageSquareQuote,
            badge: reviews.length.toLocaleString('bn-BD'),
          },
        ],
      },
      ...(!isModerator
        ? [
            {
              groupTitle: 'হিসাব ও অপারেশনস',
              items: [
                {
                  key: 'finance' as AdminSection,
                  label: 'লাভ-ক্ষতি ও খরচ',
                  icon: TrendingUp,
                },
                {
                  key: 'monthly-report' as AdminSection,
                  label: 'মাসিক হিসাব ও PDF সিট',
                  icon: FileSpreadsheet,
                },
                {
                  key: 'operations' as AdminSection,
                  label: 'সেটিংস ও ব্যাকআপ',
                  icon: Settings2,
                },
                {
                  key: 'notes' as AdminSection,
                  label: 'নোট ও রিমাইন্ডার',
                  icon: NotebookPen,
                  badge:
                    adminNotes.filter((n) => !n.done).length > 0
                      ? adminNotes
                          .filter((n) => !n.done)
                          .length.toLocaleString('bn-BD')
                      : undefined,
                },
                {
                  key: 'admin-access' as AdminSection,
                  label: 'অ্যাডমিন জিমেইল ও রোল',
                  icon: ShieldCheck,
                  badge: (
                    1 +
                    adminEmails.filter((a) => a.email !== mainOwnerEmail).length
                  ).toLocaleString('bn-BD'),
                },
              ],
            },
          ]
        : []),
      {
        groupTitle: 'ওয়েবসাইট ডিজাইন ও SEO',
        items: [
          {
            key: 'contact',
            label: 'নাম, ঠিকানা ও যোগাযোগ',
            icon: MapPin,
            isDesignSetting: true,
          },
          {
            key: 'banner',
            label: 'চলমান ব্যানার ও মাঝের স্ট্রিপ',
            icon: Megaphone,
            isDesignSetting: true,
          },
          {
            key: 'hero',
            label: 'হিরো সেকশন ও ছবি',
            icon: ImageIcon,
            isDesignSetting: true,
          },
          {
            key: 'theme',
            label: 'কালার থিম ও প্যালেট',
            icon: Palette,
            isDesignSetting: true,
          },
          {
            key: 'layout',
            label: 'কার্ড ও গ্রিড লেআউট',
            icon: LayoutGrid,
            isDesignSetting: true,
          },
          {
            key: 'seo',
            label: 'SEO ও গুগল সার্চ',
            icon: Search,
            isDesignSetting: true,
          },
        ],
      },
    ];

    return groups;
  }, [
    isModerator,
    products.length,
    sellers.length,
    orders,
    incompleteOrders,
    missingSearches.length,
    landingPages.length,
    adsCollections.length,
    reviews.length,
    campaigns.length,
    quizzes.length,
    adminNotes,
    adminEmails,
    mainOwnerEmail,
  ]);

  const flatItems = useMemo(
    () => navGroups.flatMap((g) => g.items),
    [navGroups],
  );

  const currentItem =
    flatItems.find((i) => i.key === activeSection) || flatItems[0];

  const showSuccess = (msg: string) => {
    setErrorMessage('');
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((prev) => (prev === msg ? '' : prev));
    }, 3600);
  };

  const showError = (msg: string) => {
    setErrorMessage(msg);
  };

  const handleSignIn = async () => {
    setAuthLoading(true);
    setErrorMessage('');
    try {
      const result = await signInWithGoogleSafe(auth, googleProvider);
      if (!result.ok && !result.silent) {
        setErrorMessage(result.message || 'লগইন করতে সমস্যা হয়েছে।');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    onPreviewDesign(null);
  };

  const handleDesignChange = (patch: Partial<StoreDesignSettings>) => {
    const next = { ...designForm, ...patch };
    setDesignForm(next);
    setHasUnsavedDesign(true);
    onPreviewDesign(next);
  };

  const handleSaveDesign = async (target: 'draft' | 'published') => {
    if (!user) return;
    setSavingDesign(true);
    setErrorMessage('');
    try {
      await saveDesignSettings(designForm, user.uid, target);
      setHasUnsavedDesign(false);
      if (target === 'published') {
        try {
          const idToken = await user.getIdToken();
          await fetch('/api/seo/refresh-cache', {
            method: 'POST',
            headers: { Authorization: `Bearer ${idToken}` },
          });
        } catch {
          // Cache refreshes automatically on TTL if endpoint is unreachable
        }
        onPreviewDesign(null);
        showSuccess(
          'পরিবর্তনগুলো লাইভ পাবলিশ হয়েছে — ওয়েবসাইটে সব ক্রেতা এখনই দেখতে পাবেন!',
        );
      } else {
        showSuccess('পরিবর্তনগুলো ড্রাফট হিসেবে সংরক্ষিত হয়েছে।');
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'তথ্য সংরক্ষণ করা যায়নি।',
      );
    } finally {
      setSavingDesign(false);
    }
  };

  const handleHeroImageUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingTarget('hero');
    setErrorMessage('');
    try {
      const uploadedUrl = await uploadProductImageFromDevice(files[0]);
      handleDesignChange({ heroImage: uploadedUrl });
      showSuccess('হিরো ব্যানারের নতুন ছবি আপলোড হয়েছে।');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'ব্যানার ছবি আপলোড করা যায়নি।',
      );
    } finally {
      setUploadingTarget(null);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="admin-studio-shell"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: LUXURY_EASE }}
          className="fixed inset-0 z-[60] bg-[#F6F4EF] flex font-sans"
          role="dialog"
          aria-modal="true"
          aria-label="মল্লিকা ফ্যাশন হাউস — অ্যাডমিন কন্ট্রোল স্টুডিও"
        >
          {/* Desktop Persistent Left Sidebar (260px) */}
          <aside className="hidden lg:flex w-[264px] shrink-0 bg-[#171310] text-[#F5EFE6] border-r border-[#2B241E] flex-col">
            {/* Studio Brand Header */}
            <div className="h-16 px-5 border-b border-white/10 flex items-center gap-3 shrink-0">
              <BrandLogo size="sm" alt={designForm.storeName || 'Mallika Fashion House'} />
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">
                  {designForm.storeName || 'Mallika Fashion'}
                </p>
                <p className="text-xs text-[#A89E91]">অ্যাডমিন স্টুডিও</p>
              </div>
            </div>

            {/* Grouped Separate Option Links */}
            {user && isAdmin ? (
              <nav
                aria-label="অ্যাডমিন মেনু"
                className="flex-1 overflow-y-auto px-3 py-5 space-y-6"
              >
                {navGroups.map((group) => (
                  <div key={group.groupTitle} className="space-y-1.5">
                    <p className="px-3 text-xs font-semibold text-[#A89E91]">
                      {group.groupTitle}
                    </p>
                    {group.items.map((item) => {
                      const active = activeSection === item.key;
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => {
                            setActiveSection(item.key);
                            setEditingProduct(null);
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#7A1C32] text-white font-semibold'
                              : 'text-[#D6CEC2] hover:text-white hover:bg-white/8'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon className="w-4 h-4 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.badge !== undefined && (
                            <span
                              className={`px-2 py-0.5 text-[11px] font-bold rounded-md tabular-nums ${
                                active
                                  ? 'bg-white/20 text-white'
                                  : 'bg-white/10 text-[#D6CEC2]'
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </nav>
            ) : (
              <div className="flex-1" />
            )}

            {/* Sidebar Footer Actions */}
            <div className="p-3 border-t border-white/10 space-y-1.5 shrink-0">
              {onBackToProfile && (
                <button
                  type="button"
                  onClick={onBackToProfile}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-[#D6CEC2] hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4 text-[#D4AF37]" />
                  <span>প্রোফাইলে ফিরে যান</span>
                </button>
              )}
              {user && (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-[#D6CEC2] hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>লগআউট করুন</span>
                </button>
              )}
            </div>
          </aside>

          {/* Main Workspace Column */}
          <div className="flex-1 flex flex-col min-w-0">
            {/* Clean Top Bar Contract: Breadcrumb Left · Primary Save/Publish + Exit Right */}
            <header className="h-16 bg-white border-b border-[#E5DEC9] px-4 sm:px-8 flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="lg:hidden shrink-0">
                  <BrandLogo size="xs" alt={designForm.storeName || 'Mallika Fashion House'} />
                </div>
                <div className="flex items-center gap-2 text-sm sm:text-base min-w-0">
                  <span className="hidden sm:inline text-[#78716C] font-medium whitespace-nowrap">
                    অ্যাডমিন স্টুডিও
                  </span>
                  <span
                    aria-hidden="true"
                    className="hidden sm:inline text-[#C4B5A0]"
                  >
                    /
                  </span>
                  <h2 className="font-bold text-[#1C1917] truncate">
                    {currentItem.label}
                  </h2>
                  {hasUnsavedDesign && (
                    <span className="hidden md:inline-block text-xs font-semibold text-[#92400E] bg-[#FEF3C7] px-2.5 py-0.5 rounded-md whitespace-nowrap">
                      প্রিভিউ পরিবর্তন (অপ্রকাশিত)
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {user && isAdmin && currentItem.isDesignSetting && (
                  <>
                    <button
                      type="button"
                      disabled={savingDesign}
                      onClick={() => handleSaveDesign('draft')}
                      className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-sm font-semibold text-[#1C1917] bg-[#FAF8F4] hover:bg-[#EFE9DF] border border-[#DED6C8] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Save className="w-4 h-4" />
                      <span>ড্রাফট সেভ</span>
                    </button>

                    <button
                      type="button"
                      disabled={savingDesign}
                      onClick={() => handleSaveDesign('published')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-sm font-semibold text-white bg-[#7A1C32] hover:bg-[#5E1425] disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Globe className="w-4 h-4" />
                      <span>
                        {savingDesign ? 'পাবলিশ হচ্ছে...' : 'লাইভ পাবলিশ করুন'}
                      </span>
                    </button>
                  </>
                )}

                {onBackToProfile && (
                  <button
                    type="button"
                    onClick={onBackToProfile}
                    className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-semibold text-[#1C1917] bg-[#FAF8F4] border border-[#DED6C8] rounded-xl whitespace-nowrap cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>প্রোফাইল</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="অ্যাডমিন প্যানেল বন্ধ করুন"
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-sm font-semibold text-[#57534E] hover:text-[#1C1917] bg-[#F5F1EA] hover:bg-[#E8E1D3] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span className="hidden sm:inline">বন্ধ করুন</span>
                </button>
              </div>
            </header>

            {/* Mobile Horizontal Separate Options Bar (< lg) */}
            {user && isAdmin && (
              <div className="lg:hidden bg-white border-b border-[#E5DEC9] px-4 py-2.5 flex items-center gap-2 overflow-x-auto shrink-0">
                {flatItems.map((item) => {
                  const active = activeSection === item.key;
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        setActiveSection(item.key);
                        setEditingProduct(null);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#7A1C32] text-white border-[#7A1C32]'
                          : 'bg-[#FAF8F4] text-[#57534E] border-[#DED6C8]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Auth Gate or Main Workspace */}
            {!user ? (
              <div className="flex-1 flex items-center justify-center p-6">
                <div className="max-w-md w-full bg-white border border-[#E5DEC9] rounded-2xl p-8 text-center space-y-4">
                  <div className="flex justify-center">
                    <BrandLogo size="xl" alt="Mallika Fashion House" />
                  </div>
                  <h3 className="text-xl font-bold text-[#1C1917]">
                    অ্যাডমিন স্টুডিও লগইন
                  </h3>
                  <p className="text-sm text-[#57534E] leading-relaxed">
                    ওয়েবসাইটের ঠিকানা, মোবাইল, ইমেইল, পণ্য ও ডিজাইন পরিবর্তন করতে অনুমোদিত অ্যাডমিন Google অ্যাকাউন্ট দিয়ে সাইন-ইন করুন।
                  </p>

                  {errorMessage && (
                    <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] text-left flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleSignIn}
                    disabled={authLoading}
                    className="w-full py-3 px-5 min-h-[46px] bg-[#171310] hover:bg-[#7A1C32] disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
                  >
                    {authLoading
                      ? 'যাচাই করা হচ্ছে...'
                      : 'Google দিয়ে অ্যাডমিন লগইন করুন'}
                  </button>
                </div>
              </div>
            ) : !isAdmin ? (
              <div className="flex-1 flex items-center justify-center p-6">
                <div className="max-w-md w-full bg-white border border-[#E5DEC9] rounded-2xl p-8 text-center space-y-4">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FEF2F2] flex items-center justify-center text-[#991B1B]">
                    <Lock className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-bold text-[#1C1917]">
                    অ্যাডমিন অনুমতি নেই
                  </h3>
                  <p className="text-sm text-[#57534E] leading-relaxed">
                    বর্তমান Google অ্যাকাউন্টটির অ্যাডমিন প্রবেশাধিকার নেই। অনুমোদিত স্টোর অ্যাডমিন অ্যাকাউন্ট দিয়ে প্রবেশ করুন।
                  </p>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="px-5 py-2.5 bg-[#171310] hover:bg-[#7A1C32] text-white text-sm font-semibold rounded-xl cursor-pointer"
                  >
                    অন্য Google অ্যাকাউন্ট দিয়ে লগইন করুন
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto p-5 sm:p-8">
                <div className="max-w-5xl mx-auto space-y-6">
                  {/* Status / Error Feedback */}
                  <AnimatePresence>
                    {(statusMessage || errorMessage) && (
                      <motion.div
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                      >
                        {statusMessage && (
                          <div className="p-4 rounded-xl bg-[#F0FDF4] border border-[#86EFAC] text-sm font-medium text-[#166534] flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <Check className="w-4 h-4 shrink-0" />
                              <span>{statusMessage}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setStatusMessage('')}
                              className="p-1 hover:bg-[#DCFCE7] rounded-lg cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                        {errorMessage && (
                          <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm font-medium text-[#991B1B] flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <AlertCircle className="w-4 h-4 shrink-0" />
                              <span>{errorMessage}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setErrorMessage('')}
                              className="p-1 hover:bg-[#FEE2E2] rounded-lg cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Single Focused Workspace View */}
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeSection}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18, ease: LUXURY_EASE }}
                    >
                      {activeSection === 'dashboard' && (
                        <AdminDashboardTab
                          orders={orders}
                          products={products}
                          purchaseEntries={purchaseEntries}
                          incompleteOrders={incompleteOrders}
                          visitorCount={visitorCount}
                          isModerator={isModerator}
                          onNavigate={(sec) => {
                            if (
                              isModerator &&
                              MODERATOR_RESTRICTED_SECTIONS.includes(
                                sec as AdminSection,
                              )
                            ) {
                              return;
                            }
                            setActiveSection(sec as AdminSection);
                          }}
                        />
                      )}

                      {activeSection === 'incomplete' && (
                        <AdminIncompleteOrdersTab
                          incompleteOrders={incompleteOrders}
                          opsPublic={opsPublic}
                          onSuccess={showSuccess}
                          onError={showError}
                        />
                      )}

                      {activeSection === 'customers' && (
                        <AdminCustomersTab
                          orders={orders}
                          blockedPhones={blockedPhones}
                          isModerator={isModerator}
                          onSuccess={showSuccess}
                          onError={showError}
                        />
                      )}

                      {activeSection === 'stock-search' && (
                        <AdminSmartStockSearchTab
                          products={products}
                          orders={orders}
                          synonyms={searchSynonyms}
                          missingSearches={missingSearches}
                          onSuccess={showSuccess}
                          onError={showError}
                        />
                      )}

                      {activeSection === 'finance' && !isModerator && (
                        <AdminFinanceTab
                          user={user}
                          orders={orders}
                          products={products}
                          purchaseEntries={purchaseEntries}
                          onSuccess={showSuccess}
                          onError={showError}
                        />
                      )}

                      {activeSection === 'marketing' && (
                        <AdminMarketingTab
                          products={products}
                          landingPages={landingPages}
                          adsCollections={adsCollections}
                          isModerator={isModerator}
                          onSuccess={showSuccess}
                          onError={showError}
                        />
                      )}

                      {activeSection === 'operations' && !isModerator && (
                        <AdminOperationsTab
                          opsPublic={opsPublic}
                          opsAdmin={opsAdmin}
                          blockedPhones={blockedPhones}
                          orders={orders}
                          products={products}
                          purchaseEntries={purchaseEntries}
                          reviews={reviews}
                          onOpenNotes={() => setActiveSection('notes')}
                          onSuccess={showSuccess}
                          onError={showError}
                        />
                      )}

                      {activeSection === 'notes' && !isModerator && (
                        <AdminNotesTab
                          user={user}
                          notes={adminNotes}
                          onSuccess={showSuccess}
                          onError={showError}
                        />
                      )}

                      {activeSection === 'contact' && (
                        <AdminContactTab
                          designForm={designForm}
                          onDesignChange={handleDesignChange}
                          onResetContactDefaults={() => {
                            handleDesignChange({
                              storeName: DEFAULT_DESIGN_SETTINGS.storeName,
                              storeAddress: DEFAULT_DESIGN_SETTINGS.storeAddress,
                              storePhone: DEFAULT_DESIGN_SETTINGS.storePhone,
                              storeEmail: DEFAULT_DESIGN_SETTINGS.storeEmail,
                              whatsappNumber: DEFAULT_DESIGN_SETTINGS.whatsappNumber,
                            });
                            showSuccess('দোকানের ঠিকানা, WhatsApp ও যোগাযোগ তথ্য ডিফল্টে রিসেট হয়েছে।');
                          }}
                        />
                      )}

                      {activeSection === 'banner' && (
                        <AdminBannerTab
                          designForm={designForm}
                          onDesignChange={handleDesignChange}
                          onResetBannerDefaults={() => {
                            handleDesignChange({
                              bannerEnabled: DEFAULT_DESIGN_SETTINGS.bannerEnabled,
                              bannerMessages: DEFAULT_DESIGN_SETTINGS.bannerMessages,
                              bannerSpeed: DEFAULT_DESIGN_SETTINGS.bannerSpeed,
                            });
                            showSuccess('ওপরের ঘোষণা ব্যানার ডিফল্টে রিসেট হয়েছে।');
                          }}
                          onResetRunwayDefaults={() => {
                            handleDesignChange({
                              runwayEnabled: DEFAULT_DESIGN_SETTINGS.runwayEnabled,
                              runwayMessages: DEFAULT_DESIGN_SETTINGS.runwayMessages,
                              runwaySpeed: DEFAULT_DESIGN_SETTINGS.runwaySpeed,
                            });
                            showSuccess('মাঝের চলমান স্ট্রিপ ডিফল্টে রিসেট হয়েছে।');
                          }}
                        />
                      )}

                      {activeSection === 'hero' && (
                        <AdminHeroTab
                          designForm={designForm}
                          uploadingTarget={uploadingTarget}
                          onDesignChange={handleDesignChange}
                          onHeroImageUpload={(files) =>
                            void handleHeroImageUpload(files)
                          }
                          onResetHeroDefaults={() => {
                            handleDesignChange({
                              heroEyebrow: DEFAULT_DESIGN_SETTINGS.heroEyebrow,
                              heroTitle: DEFAULT_DESIGN_SETTINGS.heroTitle,
                              heroSubtitle: DEFAULT_DESIGN_SETTINGS.heroSubtitle,
                              heroImage: DEFAULT_DESIGN_SETTINGS.heroImage,
                            });
                            showSuccess('হিরো সেকশন ডিফল্টে রিসেট হয়েছে।');
                          }}
                        />
                      )}

                      {activeSection === 'theme' && (
                        <AdminThemeTab
                          designForm={designForm}
                          onDesignChange={handleDesignChange}
                          onResetThemeDefaults={() => {
                            handleDesignChange({
                              accentColor: DEFAULT_DESIGN_SETTINGS.accentColor,
                              canvasColor: DEFAULT_DESIGN_SETTINGS.canvasColor,
                              surfaceColor: DEFAULT_DESIGN_SETTINGS.surfaceColor,
                            });
                            showSuccess('কালার থিম ডিফল্টে রিসেট হয়েছে।');
                          }}
                        />
                      )}

                      {activeSection === 'layout' && (
                        <AdminLayoutTab
                          designForm={designForm}
                          onDesignChange={handleDesignChange}
                          onResetLayoutDefaults={() => {
                            handleDesignChange({
                              gridColumns: DEFAULT_DESIGN_SETTINGS.gridColumns,
                              cardRadius: DEFAULT_DESIGN_SETTINGS.cardRadius,
                              cardImageRatio:
                                DEFAULT_DESIGN_SETTINGS.cardImageRatio,
                            });
                            showSuccess('কার্ড ও গ্রিড লেআউট ডিফল্টে রিসেট হয়েছে।');
                          }}
                        />
                      )}

                      {activeSection === 'products' && (
                        <AdminProductsTab
                          user={user}
                          products={products}
                          uploadingTarget={uploadingTarget}
                          setUploadingTarget={setUploadingTarget}
                          editingProduct={editingProduct}
                          setEditingProduct={setEditingProduct}
                          isModerator={isModerator}
                          onSuccess={showSuccess}
                          onError={showError}
                        />
                      )}

                      {activeSection === 'sellers' && (
                        <AdminSellersTab
                          sellers={sellers}
                          products={products}
                          onSuccess={showSuccess}
                          onError={showError}
                        />
                      )}

                      {activeSection === 'orders' && (
                        <AdminOrdersTab
                          user={user}
                          orders={orders}
                          products={products}
                          quizzes={quizzes}
                          blockedPhones={blockedPhones}
                          opsPublic={opsPublic}
                          opsAdmin={opsAdmin}
                          storeName={
                            designForm.storeName || DEFAULT_DESIGN_SETTINGS.storeName
                          }
                          storePhone={
                            designForm.storePhone || DEFAULT_DESIGN_SETTINGS.storePhone
                          }
                          isModerator={isModerator}
                          onOpenMonthlyReport={
                            isModerator
                              ? undefined
                              : () => setActiveSection('monthly-report')
                          }
                          onOpenCashMemo={(orderId) => {
                            if (orderId) setCashMemoOrderId(orderId);
                            setActiveSection('cash-memo');
                          }}
                          onSuccess={showSuccess}
                          onError={showError}
                        />
                      )}

                      {activeSection === 'cash-memo' && (
                        <AdminCashMemoTab
                          orders={orders}
                          storeName={designForm.storeName || DEFAULT_DESIGN_SETTINGS.storeName}
                          storeAddress={
                            designForm.storeAddress || DEFAULT_DESIGN_SETTINGS.storeAddress
                          }
                          storePhone={
                            designForm.storePhone || DEFAULT_DESIGN_SETTINGS.storePhone
                          }
                          storeEmail={
                            designForm.storeEmail || DEFAULT_DESIGN_SETTINGS.storeEmail
                          }
                          initialOrderId={cashMemoOrderId}
                          onSuccess={showSuccess}
                          onError={showError}
                        />
                      )}

                      {activeSection === 'monthly-report' && !isModerator && (
                        <AdminMonthlyReportTab
                          user={user}
                          storeName={designForm.storeName || DEFAULT_DESIGN_SETTINGS.storeName}
                          storeAddress={
                            designForm.storeAddress || DEFAULT_DESIGN_SETTINGS.storeAddress
                          }
                          storePhone={
                            designForm.storePhone || DEFAULT_DESIGN_SETTINGS.storePhone
                          }
                          orders={orders}
                          products={products}
                          purchaseEntries={purchaseEntries}
                          visitorCount={visitorCount}
                          onSuccess={showSuccess}
                          onError={showError}
                        />
                      )}

                      {activeSection === 'reviews' && (
                        <AdminReviewsTab
                          reviews={reviews}
                          visitorCount={visitorCount}
                          onSuccess={showSuccess}
                          onError={showError}
                        />
                      )}

                      {activeSection === 'campaigns' && (
                        <AdminCampaignsTab
                          user={user}
                          campaigns={campaigns}
                          sellers={sellers}
                          onSuccess={showSuccess}
                          onError={showError}
                        />
                      )}

                      {activeSection === 'quizzes' && (
                        <AdminQuizzesTab
                          user={user}
                          quizzes={quizzes}
                          onSuccess={showSuccess}
                          onError={showError}
                        />
                      )}

                      {activeSection === 'seo' && (
                        <AdminSeoTab
                          designForm={designForm}
                          onDesignChange={handleDesignChange}
                          onResetSeoDefaults={() => {
                            handleDesignChange({
                              seoTitle: DEFAULT_DESIGN_SETTINGS.seoTitle,
                              seoDescription: DEFAULT_DESIGN_SETTINGS.seoDescription,
                              seoKeywords: DEFAULT_DESIGN_SETTINGS.seoKeywords,
                              googleSiteVerification: '',
                              googleVerificationFile: '',
                            });
                            showSuccess('SEO ও গুগল সার্চ তথ্য ডিফল্টে রিসেট হয়েছে।');
                          }}
                        />
                      )}

                      {activeSection === 'admin-access' && !isModerator && (
                        <AdminAccessTab
                          user={user}
                          mainOwnerEmail={mainOwnerEmail}
                          adminEmails={adminEmails}
                          onSuccess={showSuccess}
                          onError={showError}
                        />
                      )}
                    </motion.div>
                  </AnimatePresence>

                  {currentItem.isDesignSetting && (
                    <div className="sm:hidden pt-4 border-t border-[#E5DEC9] flex items-center gap-3">
                      <button
                        type="button"
                        disabled={savingDesign}
                        onClick={() => handleSaveDesign('draft')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-semibold text-[#1C1917] bg-white border border-[#DED6C8] rounded-xl cursor-pointer"
                      >
                        <Save className="w-4 h-4" />
                        <span>ড্রাফট সেভ</span>
                      </button>
                      <button
                        type="button"
                        disabled={savingDesign}
                        onClick={() => handleSaveDesign('published')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-semibold text-white bg-[#7A1C32] disabled:opacity-60 rounded-xl cursor-pointer"
                      >
                        <Globe className="w-4 h-4" />
                        <span>{savingDesign ? 'পাবলিশ হচ্ছে...' : 'লাইভ পাবলিশ'}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
