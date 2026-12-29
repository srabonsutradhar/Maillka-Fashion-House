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
  Wallet,
  X,
} from 'lucide-react';
import { DEFAULT_DESIGN_SETTINGS } from '../data/products';
import { auth, googleProvider } from '../lib/firebase';
import { uploadProductImageFromDevice } from '../lib/imageUpload';
import {
  ADMIN_SHELL_TEXT,
  fmtAdminNum,
  loadSavedAdminLang,
  saveAdminLang,
  type AdminLang,
} from '../lib/adminI18n';
import {
  translateAdminToast,
  useAdminDomTranslator,
} from '../lib/adminFullTranslator';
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
  SellerLedgerEntry,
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
import { AdminLookbookTab } from './admin/AdminLookbookTab';
import { AdminMarketingTab } from './admin/AdminMarketingTab';
import { AdminMonthlyReportTab } from './admin/AdminMonthlyReportTab';
import { AdminNotesTab } from './admin/AdminNotesTab';
import { AdminOperationsTab } from './admin/AdminOperationsTab';
import { AdminOrdersTab } from './admin/AdminOrdersTab';
import { AdminProductsTab } from './admin/AdminProductsTab';
import { AdminQuizzesTab } from './admin/AdminQuizzesTab';
import { AdminReviewsTab } from './admin/AdminReviewsTab';
import { AdminSellerLedgerTab } from './admin/AdminSellerLedgerTab';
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
  sellerLedgers?: SellerLedgerEntry[];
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
  | 'seller-ledger'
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
  | 'lookbook'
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
  'seller-ledger',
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
  sellerLedgers = [],
  onPreviewDesign,
  onBackToProfile,
}: AdminPanelDrawerProps) {
  const isModerator = staffRole === 'moderator';
  // Admin panel English / Bengali language state (persisted in localStorage)
  const [adminLang, setAdminLang] = useState<AdminLang>(() => loadSavedAdminLang());
  const tx = ADMIN_SHELL_TEXT[adminLang];
  const toggleAdminLang = () => {
    setAdminLang((prev) => {
      const next: AdminLang = prev === 'bn' ? 'en' : 'bn';
      saveAdminLang(next);
      return next;
    });
  };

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
  const adminRootRef = useRef<HTMLDivElement | null>(null);
  const { isTranslating } = useAdminDomTranslator(adminRootRef, isOpen, adminLang);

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
        groupTitle: tx.groups.dashboardOrders,
        items: [
          {
            key: 'dashboard',
            label: tx.items.dashboard,
            icon: LayoutDashboard,
          },
          {
            key: 'orders',
            label: tx.items.orders,
            icon: Package,
            badge: fmtAdminNum(activeOrdersCount, adminLang),
          },
          {
            key: 'incomplete',
            label: tx.items.incomplete,
            icon: ShoppingBag,
            badge:
              newIncompleteCount > 0
                ? fmtAdminNum(newIncompleteCount, adminLang)
                : undefined,
          },
          {
            key: 'customers',
            label: tx.items.customers,
            icon: Users,
          },
          {
            key: 'cash-memo',
            label: tx.items['cash-memo'],
            icon: Receipt,
          },
        ],
      },
      {
        groupTitle: tx.groups.productsMarketing,
        items: [
          {
            key: 'products',
            label: tx.items.products,
            icon: Layers,
            badge: fmtAdminNum(products.length, adminLang),
          },
          {
            key: 'stock-search',
            label: tx.items['stock-search'],
            icon: BarChart3,
            badge:
              missingSearches.length > 0
                ? fmtAdminNum(missingSearches.length, adminLang)
                : undefined,
          },
          {
            key: 'sellers',
            label: tx.items.sellers,
            icon: Store,
            badge: fmtAdminNum(sellers.length, adminLang),
          },
          {
            key: 'campaigns',
            label: tx.items.campaigns,
            icon: Flame,
            badge: fmtAdminNum(campaigns.length, adminLang),
          },
          {
            key: 'quizzes',
            label: tx.items.quizzes,
            icon: Award,
            badge: fmtAdminNum(quizzes.length, adminLang),
          },
          {
            key: 'marketing',
            label: tx.items.marketing,
            icon: Sparkles,
            badge:
              landingPages.length + adsCollections.length > 0
                ? fmtAdminNum(landingPages.length + adsCollections.length, adminLang)
                : undefined,
          },
          {
            key: 'reviews',
            label: tx.items.reviews,
            icon: MessageSquareQuote,
            badge: fmtAdminNum(reviews.length, adminLang),
          },
        ],
      },
      ...(!isModerator
        ? [
            {
              groupTitle: tx.groups.financeOps,
              items: [
                {
                  key: 'seller-ledger' as AdminSection,
                  label: tx.items['seller-ledger'],
                  icon: Wallet,
                  badge:
                    sellerLedgers.length > 0
                      ? fmtAdminNum(sellerLedgers.length, adminLang)
                      : undefined,
                },
                {
                  key: 'finance' as AdminSection,
                  label: tx.items.finance,
                  icon: TrendingUp,
                },
                {
                  key: 'monthly-report' as AdminSection,
                  label: tx.items['monthly-report'],
                  icon: FileSpreadsheet,
                },
                {
                  key: 'operations' as AdminSection,
                  label: tx.items.operations,
                  icon: Settings2,
                },
                {
                  key: 'notes' as AdminSection,
                  label: tx.items.notes,
                  icon: NotebookPen,
                  badge:
                    adminNotes.filter((n) => !n.done).length > 0
                      ? fmtAdminNum(adminNotes.filter((n) => !n.done).length, adminLang)
                      : undefined,
                },
                {
                  key: 'admin-access' as AdminSection,
                  label: tx.items['admin-access'],
                  icon: ShieldCheck,
                  badge: fmtAdminNum(
                    1 + adminEmails.filter((a) => a.email !== mainOwnerEmail).length,
                    adminLang,
                  ),
                },
              ],
            },
          ]
        : []),
      {
        groupTitle: tx.groups.designSeo,
        items: [
          {
            key: 'contact',
            label: tx.items.contact,
            icon: MapPin,
            isDesignSetting: true,
          },
          {
            key: 'banner',
            label: tx.items.banner,
            icon: Megaphone,
            isDesignSetting: true,
          },
          {
            key: 'hero',
            label: tx.items.hero,
            icon: ImageIcon,
            isDesignSetting: true,
          },
          {
            key: 'theme',
            label: tx.items.theme,
            icon: Palette,
            isDesignSetting: true,
          },
          {
            key: 'layout',
            label: tx.items.layout,
            icon: LayoutGrid,
            isDesignSetting: true,
          },
          {
            key: 'lookbook',
            label: tx.items.lookbook,
            icon: Sparkles,
            isDesignSetting: true,
          },
          {
            key: 'seo',
            label: tx.items.seo,
            icon: Search,
            isDesignSetting: true,
          },
        ],
      },
    ];

    return groups;
  }, [
    isModerator,
    adminLang,
    tx,
    products.length,
    sellers.length,
    sellerLedgers.length,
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
    const nextMsg = translateAdminToast(msg, adminLang);
    setStatusMessage(nextMsg);
    window.setTimeout(() => {
      setStatusMessage((prev) => (prev === nextMsg ? '' : prev));
    }, 3600);
  };

  const showError = (msg: string) => {
    setErrorMessage(translateAdminToast(msg, adminLang));
  };

  const handleSignIn = async () => {
    setAuthLoading(true);
    setErrorMessage('');
    try {
      const result = await signInWithGoogleSafe(auth, googleProvider);
      if (!result.ok && !result.silent) {
        setErrorMessage(result.message || 'Sign in failed. Please try again.');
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
          'Changes published live — all shoppers can see them now!',
        );
      } else {
        showSuccess('Changes saved as draft.');
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to save changes.',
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
      showSuccess('New hero banner image uploaded.');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to upload banner image.',
      );
    } finally {
      setUploadingTarget(null);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={adminRootRef}
          key="admin-studio-shell"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: LUXURY_EASE }}
          className="fixed inset-0 z-[60] glass-studio-canvas flex font-sans"
          role="dialog"
          aria-modal="true"
          aria-label={tx.studioSubtitle}
        >
          {/* Desktop Persistent Left Sidebar (264px) — Deep Obsidian 3D Glass */}
          <aside className="hidden lg:flex w-[264px] shrink-0 glass-3d-sidebar text-[#F5EFE6] flex-col relative z-10">
            {/* Studio Brand Header */}
            <div className="h-16 px-5 border-b border-white/10 flex items-center gap-3 shrink-0">
              <BrandLogo size="sm" alt={designForm.storeName || 'Mallika Fashion House'} />
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">
                  {designForm.storeName || 'Mallika Fashion'}
                </p>
                <p className="text-xs text-[#A89E91]">{tx.studioSubtitle}</p>
              </div>
            </div>

            {/* Grouped Separate Option Links */}
            {user && isAdmin ? (
              <nav
                aria-label={tx.adminMenuAria}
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
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                            active
                              ? 'glass-3d-nav-active text-white font-semibold'
                              : 'text-[#D6CEC2] hover:text-white hover:bg-white/10'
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
                  <span>{tx.backToProfile}</span>
                </button>
              )}
              {user && (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-[#D6CEC2] hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{tx.logout}</span>
                </button>
              )}
            </div>
          </aside>

          {/* Main Workspace Column */}
          <div className="flex-1 flex flex-col min-w-0">
            {/* Clean Frosted Glass Top Bar Contract */}
            <header className="h-16 glass-3d-header px-4 sm:px-8 flex items-center justify-between gap-3 shrink-0 safe-pt relative z-10">
              <div className="flex items-center gap-3 min-w-0">
                <div className="lg:hidden shrink-0">
                  <BrandLogo size="xs" alt={designForm.storeName || 'Mallika Fashion House'} />
                </div>
                <div className="flex items-center gap-2 text-sm sm:text-base min-w-0">
                  <span className="hidden sm:inline text-[#78716C] font-medium whitespace-nowrap">
                    {tx.studioSubtitle}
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
                      {tx.unsavedPreview}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {/* One-click Admin Panel language toggle */}
                <button
                  type="button"
                  data-no-translate="true"
                  onClick={toggleAdminLang}
                  aria-label="Toggle Admin Language"
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-bold text-[#7A1C32] bg-[#FFF1F2] hover:bg-[#FFE4E6] border border-[#FECDD3] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>{isTranslating ? tx.translating : tx.switchBtnLabel}</span>
                </button>

                {user && isAdmin && currentItem.isDesignSetting && (
                  <>
                    <button
                      type="button"
                      disabled={savingDesign}
                      onClick={() => handleSaveDesign('draft')}
                      className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-sm font-semibold text-[#1C1917] bg-[#FAF8F4] hover:bg-[#EFE9DF] border border-[#DED6C8] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Save className="w-4 h-4" />
                      <span>{tx.saveDraft}</span>
                    </button>

                    <button
                      type="button"
                      disabled={savingDesign}
                      onClick={() => handleSaveDesign('published')}
                      className="glass-3d-btn-primary inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-sm font-semibold text-white disabled:opacity-60 rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Globe className="w-4 h-4" />
                      <span>
                        {savingDesign ? tx.publishing : tx.publishLive}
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
                    <span>{tx.profileShort}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onClose}
                  aria-label={tx.closeAria}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-sm font-semibold text-[#57534E] hover:text-[#1C1917] bg-[#F5F1EA] hover:bg-[#E8E1D3] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span className="hidden sm:inline">{tx.close}</span>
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
                    {tx.loginTitle}
                  </h3>
                  <p className="text-sm text-[#57534E] leading-relaxed">
                    {tx.loginSubtitle}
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
                    {authLoading ? tx.signingIn : tx.loginBtn}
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
                    {tx.restrictedTitle}
                  </h3>
                  <p className="text-sm text-[#57534E] leading-relaxed">
                    {tx.restrictedSubtitle}
                  </p>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="px-5 py-2.5 bg-[#171310] hover:bg-[#7A1C32] text-white text-sm font-semibold rounded-xl cursor-pointer"
                  >
                    {tx.logout}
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

                      {activeSection === 'seller-ledger' && !isModerator && (
                        <AdminSellerLedgerTab
                          user={user}
                          adminLang={adminLang}
                          ledgers={sellerLedgers}
                          orders={orders}
                          sellers={sellers}
                          opsAdmin={opsAdmin}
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
                            showSuccess('Store address, WhatsApp, and contact info reset to defaults.');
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
                            showSuccess('Top announcement banner reset to defaults.');
                          }}
                          onResetRunwayDefaults={() => {
                            handleDesignChange({
                              runwayEnabled: DEFAULT_DESIGN_SETTINGS.runwayEnabled,
                              runwayMessages: DEFAULT_DESIGN_SETTINGS.runwayMessages,
                              runwaySpeed: DEFAULT_DESIGN_SETTINGS.runwaySpeed,
                            });
                            showSuccess('Middle marquee strip reset to defaults.');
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
                            showSuccess('Hero section reset to defaults.');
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
                            showSuccess('Color theme reset to defaults.');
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
                            showSuccess('Card and grid layout reset to defaults.');
                          }}
                        />
                      )}

                      {activeSection === 'lookbook' && (
                        <AdminLookbookTab
                          designForm={designForm}
                          products={products}
                          onDesignChange={handleDesignChange}
                          onSuccess={showSuccess}
                          onError={showError}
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
                            showSuccess('SEO and search settings reset to defaults.');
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
                        <span>{tx.saveDraft}</span>
                      </button>
                      <button
                        type="button"
                        disabled={savingDesign}
                        onClick={() => handleSaveDesign('published')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-semibold text-white bg-[#7A1C32] disabled:opacity-60 rounded-xl cursor-pointer"
                      >
                        <Globe className="w-4 h-4" />
                        <span>{savingDesign ? tx.publishing : tx.publishLive}</span>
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
