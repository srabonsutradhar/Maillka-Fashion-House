import { Suspense, lazy, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { getRedirectResult, onAuthStateChanged, type User } from 'firebase/auth';
import { AlertCircle, Award, Check, User as UserIcon } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
const AdminPanelDrawer = lazy(() =>
  import('./components/AdminPanelDrawer').then((m) => ({ default: m.AdminPanelDrawer })),
);
const SellerCenterDrawer = lazy(() =>
  import('./components/SellerCenterDrawer').then((m) => ({ default: m.SellerCenterDrawer })),
);
import {
  BrandLoadingScreen,
} from './components/BrandLogo';
import { CartDrawer } from './components/CartDrawer';
import {
  CustomerProfileDrawer,
  type ProfileTab,
} from './components/CustomerProfileDrawer';
import { DarazHeroSection } from './components/DarazHeroSection';
import { FeaturedShowcaseCarousel } from './components/FeaturedShowcaseCarousel';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { LuxuryMarqueeBanner } from './components/LuxuryMarqueeBanner';
import {
  EditorialReveal,
  InteractiveAtelierPass,
  LUXURY_EASE,
  ScrollProgressLine,
} from './components/MotionPrimitives';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { AdsCollectionView } from './components/AdsCollectionView';
import { LandingPageView } from './components/LandingPageView';
import { OrderTrackingModal } from './components/OrderTrackingModal';
import {
  CampaignOfferBanner,
  CategoryDirectorySection,
  FlashDealsSection,
  KidsCornerSection,
  SellerShopsDirectory,
} from './components/MarketplaceSections';
import { ReviewsAndFeedbackSection } from './components/ReviewsAndFeedbackSection';
import { StyleAdvisorSection } from './components/StyleAdvisorSection';
import { WhatsAppFloatingButton } from './components/WhatsAppFloatingButton';
import {
  DEFAULT_DESIGN_SETTINGS,
  OFFICIAL_SELLER_ID,
  OFFICIAL_SELLER_NAME,
  PRODUCTS,
  PRODUCT_BY_ID_MAP,
  QUIZ_BY_ID_MAP,
  containsBengaliScript,
  formatCount,
} from './data/products';
import { trackEvent } from './lib/analytics';
import {
  applyCampaignsToProduct,
  isCampaignLiveNow,
  isQuizLiveNow,
} from './lib/campaigns';
import { auth, db } from './lib/firebase';
import {
  PRESET_LANGUAGES,
  UI_STRINGS_BN,
  UI_STRINGS_EN,
  isRtlLanguage,
  translateStringsBatch,
  type LanguageOption,
  type UITranslationKeys,
} from './lib/i18n';
import { smartFilterProducts } from './lib/smartSearch';
import {
  DEFAULT_OPS_ADMIN_CONFIG,
  DEFAULT_OPS_PUBLIC_CONFIG,
  fetchMyStaffRole,
  logMissingSearchQuery,
  recordStoreVisitOncePerSession,
  seedDefaultConnectionNotesAdmin,
  seedInitialCatalogIfEmpty,
  subscribeActiveCampaigns,
  subscribeActiveQuizzes,
  subscribeActiveSellerPromos,
  subscribeAdminEmails,
  subscribeAdminNotes,
  subscribeAdminQuizzes,
  subscribeAllAdsCollectionsAdmin,
  subscribeAllCampaignsAdmin,
  subscribeAllLandingPagesAdmin,
  subscribeAllProductsAdmin,
  subscribeAllReviewsAdmin,
  subscribeAllSellersAdmin,
  subscribeApprovedSellers,
  subscribeBlockedPhonesAdmin,
  subscribeDraftDesign,
  subscribeIncompleteOrdersAdmin,
  subscribeMissingSearchesAdmin,
  subscribeOpsAdminConfig,
  subscribeOpsPublicConfig,
  subscribeOrdersAdmin,
  subscribePublishedAdsCollections,
  subscribePublishedDesign,
  subscribePublishedLandingPages,
  subscribePublishedProducts,
  subscribePublishedReviews,
  subscribePurchaseEntriesAdmin,
  subscribeSearchSynonyms,
  subscribeSellerLedgersAdmin,
  subscribeUserCoinsWallet,
  subscribeUserCoupons,
  subscribeUserOrders,
  subscribeUserProfile,
  subscribeVisitorCount,
} from './lib/storeSync';
import { getThemeStyleVars } from './lib/theme';
import type {
  AdminEmailAccess,
  AdminNoteItem,
  AdsCollectionConfig,
  BlockedPhoneEntry,
  CartItem,
  CategoryKey,
  CustomerReview,
  DiscountCampaign,
  IncompleteOrder,
  LandingPageConfig,
  MissingSearchLog,
  OpsAdminConfig,
  OpsPublicConfig,
  Product,
  ProductColor,
  PurchaseEntry,
  QuizAdminItem,
  QuizPublic,
  SearchSynonymEntry,
  SellerLedgerEntry,
  SellerProfile,
  SellerPromoCode,
  StaffRole,
  StoreDesignSettings,
  StoredOrder,
  UserCoinsWallet,
  UserCoupon,
  UserProfile,
} from './types/store';

type SortOrder = 'featured' | 'price-asc' | 'price-desc';

const VALID_CATEGORY_KEYS: CategoryKey[] = [
  'all',
  'saree-threepiece',
  'tshirt-pant',
  'apparel-orna',
  'kids',
  'bedsheet',
  'electronics',
  'accessories',
  'beauty-care',
  'home-living',
  'other',
];

export default function App() {
  const [selectedCategory, setSelectedCategory] = useState<CategoryKey>(() => {
    try {
      const cat = new URLSearchParams(window.location.search).get('category');
      if (cat && VALID_CATEGORY_KEYS.includes(cat as CategoryKey)) {
        return cat as CategoryKey;
      }
    } catch {
      // Ignore invalid URL
    }
    return 'all';
  });
  const [searchQuery, setSearchQuery] = useState<string>(() => {
    try {
      return new URLSearchParams(window.location.search).get('q') || '';
    } catch {
      return '';
    }
  });
  const [sortOrder, setSortOrder] = useState<SortOrder>('featured');
  const [stockFilter, setStockFilter] = useState<'all' | 'in-stock' | 'on-sale'>('all');
  const [minPriceInput, setMinPriceInput] = useState<string>('');
  const [maxPriceInput, setMaxPriceInput] = useState<string>('');
  const [lpSlug, setLpSlug] = useState<string | null>(() => {
    try {
      return new URLSearchParams(window.location.search).get('lp') || null;
    } catch {
      return null;
    }
  });
  const [adsSlug, setAdsSlug] = useState<string | null>(() => {
    try {
      return new URLSearchParams(window.location.search).get('ads') || null;
    } catch {
      return null;
    }
  });
  const [detailProductId, setDetailProductId] = useState<string | null>(() => {
    try {
      return new URLSearchParams(window.location.search).get('product') || null;
    } catch {
      return null;
    }
  });
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isTrackingOpen, setIsTrackingOpen] = useState<boolean>(false);
  const [isProfileOpen, setIsProfileOpen] = useState<boolean>(false);
  const [profileInitialTab, setProfileInitialTab] =
    useState<ProfileTab>('profile');
  const [isAdminOpen, setIsAdminOpen] = useState<boolean>(false);
  const [isSellerCenterOpen, setIsSellerCenterOpen] = useState<boolean>(false);
  const [selectedSellerId, setSelectedSellerId] = useState<string>('');
  const [visibleCatalogCount, setVisibleCatalogCount] = useState<number>(12);
  const [toastMessage, setToastMessage] = useState<string>('');
  const [toastKind, setToastKind] = useState<'cart' | 'error'>('cart');
  const [isInitialSplash, setIsInitialSplash] = useState<boolean>(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setIsInitialSplash(false), 1050);
    return () => window.clearTimeout(timer);
  }, []);

  // Multilingual state (English default with localStorage persistence + Gemini any-language translation)
  const [selectedLang, setSelectedLang] = useState<LanguageOption>(() => {
    try {
      const saved = window.localStorage.getItem('mfh_selected_lang');
      if (saved) {
        const parsed = JSON.parse(saved) as LanguageOption;
        if (parsed && parsed.code && parsed.promptName) {
          return parsed;
        }
      }
    } catch {
      // Ignore storage errors
    }
    return PRESET_LANGUAGES[0];
  });
  const [translatedUi, setTranslatedUi] = useState<Partial<UITranslationKeys>>({});
  const [translatedContent, setTranslatedContent] = useState<
    Record<string, string>
  >({});
  const [isTranslating, setIsTranslating] = useState<boolean>(false);
  const prevLangCodeRef = useRef<string>(selectedLang.code);

  useEffect(() => {
    try {
      window.localStorage.setItem('mfh_selected_lang', JSON.stringify(selectedLang));
    } catch {
      // Ignore storage errors
    }
  }, [selectedLang]);

  // Live Firestore state
  const [liveProducts, setLiveProducts] = useState<Product[]>(PRODUCTS);
  const [adminProducts, setAdminProducts] = useState<Product[]>(PRODUCTS);
  const [publishedDesign, setPublishedDesign] = useState<StoreDesignSettings>(
    DEFAULT_DESIGN_SETTINGS,
  );
  const [draftDesign, setDraftDesign] = useState<StoreDesignSettings | null>(
    null,
  );
  const [previewDesign, setPreviewDesign] =
    useState<StoreDesignSettings | null>(null);
  const [orders, setOrders] = useState<StoredOrder[]>([]);
  const [purchaseEntries, setPurchaseEntries] = useState<PurchaseEntry[]>([]);
  const [visitorCount, setVisitorCount] = useState<number>(0);
  const [publishedReviews, setPublishedReviews] = useState<CustomerReview[]>([]);
  const [adminReviews, setAdminReviews] = useState<CustomerReview[]>([]);
  const [approvedSellers, setApprovedSellers] = useState<SellerProfile[]>([]);
  const [adminSellers, setAdminSellers] = useState<SellerProfile[]>([]);
  const [activeQuizzes, setActiveQuizzes] = useState<QuizPublic[]>([]);
  const [adminQuizzes, setAdminQuizzes] = useState<QuizAdminItem[]>([]);
  const [publicCampaigns, setPublicCampaigns] = useState<DiscountCampaign[]>([]);
  const [adminCampaigns, setAdminCampaigns] = useState<DiscountCampaign[]>([]);
  const [searchSynonyms, setSearchSynonyms] = useState<SearchSynonymEntry[]>([]);
  const [missingSearches, setMissingSearches] = useState<MissingSearchLog[]>([]);
  const [incompleteOrders, setIncompleteOrders] = useState<IncompleteOrder[]>([]);
  const [blockedPhones, setBlockedPhones] = useState<BlockedPhoneEntry[]>([]);
  const [publishedLandingPages, setPublishedLandingPages] = useState<LandingPageConfig[]>([]);
  const [adminLandingPages, setAdminLandingPages] = useState<LandingPageConfig[]>([]);
  const [publishedAdsCollections, setPublishedAdsCollections] = useState<AdsCollectionConfig[]>([]);
  const [adminAdsCollections, setAdminAdsCollections] = useState<AdsCollectionConfig[]>([]);
  const [opsPublic, setOpsPublic] = useState<OpsPublicConfig>(DEFAULT_OPS_PUBLIC_CONFIG);
  const [opsAdmin, setOpsAdmin] = useState<OpsAdminConfig>(DEFAULT_OPS_ADMIN_CONFIG);
  const [adminNotes, setAdminNotes] = useState<AdminNoteItem[]>([]);
  const [sellerLedgers, setSellerLedgers] = useState<SellerLedgerEntry[]>([]);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  // Auth, Customer Profile & Admin status (never exposes admin email in public UI)
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [staffRole, setStaffRole] = useState<StaffRole>('admin');
  const [mainOwnerEmail, setMainOwnerEmail] = useState<string>('');
  const [adminEmails, setAdminEmails] = useState<AdminEmailAccess[]>([]);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [userCoinsWallet, setUserCoinsWallet] = useState<UserCoinsWallet | null>(null);
  const [userCoupons, setUserCoupons] = useState<UserCoupon[]>([]);
  const [userOrders, setUserOrders] = useState<StoredOrder[]>([]);
  const [activeSellerPromos, setActiveSellerPromos] = useState<SellerPromoCode[]>([]);

  const userUid = user?.uid ?? null;
  const userEmailVerified = Boolean(user?.emailVerified);

  // Ensure Admin Studio automatically closes if session signs out or lacks admin access
  useEffect(() => {
    if (!userUid || !userEmailVerified || !isAdmin) {
      setIsAdminOpen(false);
    }
  }, [userUid, userEmailVerified, isAdmin]);

  // Subscribe to published products, design, quizzes, reviews & live visitor metric for ALL shoppers
  useEffect(() => {
    void recordStoreVisitOncePerSession();

    const unsubProducts = subscribePublishedProducts(
      (remoteList, hasRemote) => {
        if (hasRemote) {
          setLiveProducts(remoteList);
        }
      },
      (err) => {
        console.warn('Published products subscription issue:', err.message);
      },
    );

    const unsubDesign = subscribePublishedDesign(
      (settings) => {
        if (settings) {
          setPublishedDesign(settings);
        }
      },
      (err) => {
        console.warn('Published design subscription issue:', err.message);
      },
    );

    const unsubQuizzes = subscribeActiveQuizzes(
      (quizList) => {
        setActiveQuizzes(quizList);
      },
      (err) => {
        console.warn('Active quizzes subscription issue:', err.message);
      },
    );

    const unsubVisitors = subscribeVisitorCount(
      (total) => setVisitorCount(total),
      (err) => console.warn('Visitor counter subscription issue:', err.message),
    );

    const unsubReviews = subscribePublishedReviews(
      (revList) => setPublishedReviews(revList),
      (err) => console.warn('Published reviews subscription issue:', err.message),
    );

    const unsubSellers = subscribeApprovedSellers(
      (sellerList) => setApprovedSellers(sellerList),
      (err) => console.warn('Approved sellers subscription issue:', err.message),
    );

    const unsubCampaigns = subscribeActiveCampaigns(
      (campList) => setPublicCampaigns(campList),
      (err) => console.warn('Active campaigns subscription issue:', err.message),
    );

    const unsubSellerPromos = subscribeActiveSellerPromos(
      (promoList) => setActiveSellerPromos(promoList),
      (err) => console.warn('Active seller promos subscription issue:', err.message),
    );

    const unsubSynonyms = subscribeSearchSynonyms(
      (list) => setSearchSynonyms(list),
      (err) => console.warn('Search synonyms subscription issue:', err.message),
    );

    const unsubOpsPublic = subscribeOpsPublicConfig(
      (cfg) => setOpsPublic(cfg),
      (err) => console.warn('Ops public config subscription issue:', err.message),
    );

    const unsubLandingPages = subscribePublishedLandingPages(
      (list) => setPublishedLandingPages(list),
      (err) => console.warn('Landing pages subscription issue:', err.message),
    );

    const unsubAdsCollections = subscribePublishedAdsCollections(
      (list) => setPublishedAdsCollections(list),
      (err) => console.warn('Ads collections subscription issue:', err.message),
    );

    return () => {
      unsubProducts();
      unsubDesign();
      unsubQuizzes();
      unsubVisitors();
      unsubReviews();
      unsubSellers();
      unsubCampaigns();
      unsubSellerPromos();
      unsubSynonyms();
      unsubOpsPublic();
      unsubLandingPages();
      unsubAdsCollections();
    };
  }, []);

  // Auth listener + Server-verified Admin check (race-safe with monotonic request ID)
  useEffect(() => {
    let isMounted = true;
    let verifySeq = 0;

    // Complete redirect-based Google Sign-In smoothly on iPhone Safari / mobile browsers
    void getRedirectResult(auth).catch((err) => {
      console.warn('Redirect sign-in completion issue:', err instanceof Error ? err.message : err);
    });

    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      const reqId = ++verifySeq;
      if (!isMounted) return;

      setUser(currentUser);
      setAuthReady(true);

      if (!currentUser || !currentUser.emailVerified) {
        setIsAdmin(false);
        setStaffRole('moderator');
        setMainOwnerEmail('');
        return;
      }

      try {
        const token = await currentUser.getIdToken();
        if (!isMounted || reqId !== verifySeq) return;
        const verifyRes = await fetch('/api/admin/verify', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!isMounted || reqId !== verifySeq) return;
        if (verifyRes.ok) {
          const data = (await verifyRes.json()) as {
            isAdmin?: boolean;
            mainOwnerEmail?: string;
          };
          if (!isMounted || reqId !== verifySeq) return;
          if (data.isAdmin) {
            const ownerEmail = data.mainOwnerEmail || '';
            const resolvedRole = await fetchMyStaffRole(currentUser.email, ownerEmail);
            if (!isMounted || reqId !== verifySeq) return;
            setIsAdmin(true);
            setMainOwnerEmail(ownerEmail);
            setStaffRole(resolvedRole);
            return;
          }
        }
      } catch {
        // Fallback to Firestore /adminEmails/{email} or /admins/{uid} check
      }

      if (!isMounted || reqId !== verifySeq) return;

      try {
        const cleanEmail = (currentUser.email || '').trim().toLowerCase();
        if (cleanEmail) {
          const emailAdminDoc = await getDoc(doc(db, 'adminEmails', cleanEmail));
          if (!isMounted || reqId !== verifySeq) return;
          if (emailAdminDoc.exists()) {
            const rawRole = (emailAdminDoc.data() as Record<string, unknown>).role;
            setIsAdmin(true);
            setStaffRole(
              rawRole === 'administrator' || rawRole === 'admin' || rawRole === 'moderator'
                ? rawRole
                : 'admin',
            );
            setMainOwnerEmail('');
            return;
          }
        }
        const adminDoc = await getDoc(doc(db, 'admins', currentUser.uid));
        if (!isMounted || reqId !== verifySeq) return;
        setIsAdmin(adminDoc.exists());
        setStaffRole(adminDoc.exists() ? 'admin' : 'moderator');
        setMainOwnerEmail('');
      } catch {
        if (!isMounted || reqId !== verifySeq) return;
        setIsAdmin(false);
        setStaffRole('moderator');
        setMainOwnerEmail('');
      }
    });

    return () => {
      isMounted = false;
      verifySeq += 1;
      unsubAuth();
    };
  }, []);

  // Subscribe to signed-in customer's own profile, coupons, and order history (primitive deps)
  useEffect(() => {
    if (!authReady || !userUid || !userEmailVerified) {
      setUserProfile(null);
      setUserCoinsWallet(null);
      setUserCoupons([]);
      setUserOrders([]);
      return;
    }

    const unsubProfile = subscribeUserProfile(
      userUid,
      (prof) => setUserProfile(prof),
      (err) => console.warn('User profile subscription issue:', err.message),
    );
    const unsubCoins = subscribeUserCoinsWallet(
      userUid,
      (wallet) => setUserCoinsWallet(wallet),
      (err) => console.warn('User coins subscription issue:', err.message),
    );
    const unsubCoupons = subscribeUserCoupons(
      userUid,
      (list) => setUserCoupons(list),
      (err) => console.warn('User coupons subscription issue:', err.message),
    );
    const unsubMyOrders = subscribeUserOrders(
      userUid,
      (list) => setUserOrders(list),
      (err) => console.warn('User orders subscription issue:', err.message),
    );

    return () => {
      unsubProfile();
      unsubCoins();
      unsubCoupons();
      unsubMyOrders();
    };
  }, [authReady, userUid, userEmailVerified]);

  // Seed initial catalog once when admin signs in & subscribe to admin-only live streams (primitive deps)
  useEffect(() => {
    if (!authReady || !userUid || !userEmailVerified || !isAdmin) {
      setOrders([]);
      setAdminSellers([]);
      setAdminQuizzes([]);
      setAdminCampaigns([]);
      setAdminEmails([]);
      setPurchaseEntries([]);
      setAdminReviews([]);
      setIncompleteOrders([]);
      setBlockedPhones([]);
      setMissingSearches([]);
      setAdminLandingPages([]);
      setAdminAdsCollections([]);
      setOpsAdmin(DEFAULT_OPS_ADMIN_CONFIG);
      setAdminNotes([]);
      setSellerLedgers([]);
      return;
    }

    const isFullAdminUser = staffRole !== 'moderator';

    void seedInitialCatalogIfEmpty(userUid).catch((err) =>
      console.warn('Initial catalog seed check issue:', err),
    );

    const unsubAllProducts = subscribeAllProductsAdmin(
      (list) => {
        if (list.length > 0) {
          setAdminProducts(list);
        }
      },
      (err) => console.warn('Admin products subscription issue:', err.message),
    );

    const unsubDraftDesign = subscribeDraftDesign(
      (settings) => {
        if (settings) {
          setDraftDesign(settings);
        }
      },
      (err) => console.warn('Draft design subscription issue:', err.message),
    );

    const unsubOrders = subscribeOrdersAdmin(
      (orderList) => {
        setOrders(orderList);
      },
      (err) => console.warn('Admin orders subscription issue:', err.message),
    );

    const unsubPurchases = isFullAdminUser
      ? subscribePurchaseEntriesAdmin(
          (entries) => setPurchaseEntries(entries),
          (err) => console.warn('Purchase entries subscription issue:', err.message),
        )
      : () => {
          setPurchaseEntries([]);
        };

    const unsubAdminReviews = subscribeAllReviewsAdmin(
      (revList) => setAdminReviews(revList),
      (err) => console.warn('Admin reviews subscription issue:', err.message),
    );

    const unsubAdminQuizzes = subscribeAdminQuizzes(
      (quizList) => {
        setAdminQuizzes(quizList);
      },
      (err) => console.warn('Admin quizzes subscription issue:', err.message),
    );

    const unsubAdminCampaigns = subscribeAllCampaignsAdmin(
      (campList) => {
        setAdminCampaigns(campList);
      },
      (err) => console.warn('Admin campaigns subscription issue:', err.message),
    );

    const unsubAdminEmails = isFullAdminUser
      ? subscribeAdminEmails(
          (emailList) => {
            setAdminEmails(emailList);
          },
          (err) => console.warn('Admin emails subscription issue:', err.message),
        )
      : () => {
          setAdminEmails([]);
        };

    const unsubAdminSellers = subscribeAllSellersAdmin(
      (sellerList) => setAdminSellers(sellerList),
      (err) => console.warn('Admin sellers subscription issue:', err.message),
    );

    const unsubIncomplete = subscribeIncompleteOrdersAdmin(
      (list) => setIncompleteOrders(list),
      (err) => console.warn('Incomplete orders subscription issue:', err.message),
    );

    const unsubBlockedPhones = subscribeBlockedPhonesAdmin(
      (list) => setBlockedPhones(list),
      (err) => console.warn('Blocked phones subscription issue:', err.message),
    );

    const unsubMissingSearches = subscribeMissingSearchesAdmin(
      (list) => setMissingSearches(list),
      (err) => console.warn('Missing searches subscription issue:', err.message),
    );

    const unsubAdminLps = subscribeAllLandingPagesAdmin(
      (list) => setAdminLandingPages(list),
      (err) => console.warn('Admin landing pages subscription issue:', err.message),
    );

    const unsubAdminAds = subscribeAllAdsCollectionsAdmin(
      (list) => setAdminAdsCollections(list),
      (err) => console.warn('Admin ads collections subscription issue:', err.message),
    );

    const unsubOpsAdmin = isFullAdminUser
      ? subscribeOpsAdminConfig(
          (cfg) => setOpsAdmin(cfg),
          (err) => console.warn('Ops admin config subscription issue:', err.message),
        )
      : () => {
          setOpsAdmin(DEFAULT_OPS_ADMIN_CONFIG);
        };

    const unsubAdminNotes = isFullAdminUser
      ? subscribeAdminNotes(
          (notesList) => {
            setAdminNotes(notesList);
            try {
              if (!window.localStorage.getItem('mfh_seeded_conn_notes_v2')) {
                window.localStorage.setItem('mfh_seeded_conn_notes_v2', '1');
                const existingIds = new Set(notesList.map((n) => n.id));
                void seedDefaultConnectionNotesAdmin(userUid, existingIds).catch(() => {});
              }
            } catch {
              // Ignore storage errors
            }
          },
          (err) => console.warn('Admin notes subscription issue:', err.message),
        )
      : () => {
          setAdminNotes([]);
        };

    const unsubSellerLedgers = isFullAdminUser
      ? subscribeSellerLedgersAdmin(
          (list) => setSellerLedgers(list),
          (err) => console.warn('Seller ledgers subscription issue:', err.message),
        )
      : () => {
          setSellerLedgers([]);
        };

    return () => {
      unsubAllProducts();
      unsubDraftDesign();
      unsubOrders();
      unsubPurchases();
      unsubAdminReviews();
      unsubAdminQuizzes();
      unsubAdminCampaigns();
      unsubAdminEmails();
      unsubAdminSellers();
      unsubIncomplete();
      unsubBlockedPhones();
      unsubMissingSearches();
      unsubAdminLps();
      unsubAdminAds();
      unsubOpsAdmin();
      unsubAdminNotes();
      unsubSellerLedgers();
    };
  }, [authReady, userUid, userEmailVerified, isAdmin, staffRole]);

  const activeDesign = previewDesign || publishedDesign;

  // Normalize only exact legacy Bengali seed entries into curated English baseline; preserve any custom admin edits!
  const englishBaselineDesign = useMemo<StoreDesignSettings>(() => {
    const LEGACY_NAMES = new Set([
      'মল্লিকা ফ্যাশন হাউস',
      'Mallika Fashion House',
    ]);
    const LEGACY_ADDRESSES = new Set([
      'বাড়ি ২৪, রোড ১১, বনানী, ঢাকা-১২১৩',
      'বাড়ি ২৪, রোড ১১, বনানী, ঢাকা-১২১৩',
    ]);
    const LEGACY_PHONES = new Set([
      '+৮৮০ ১৭১১-০০৪৪৫৫ (সকাল ১০টা – রাত ৯টা)',
      '+৮৮০ ১৭১১-০০৪৪৫৫',
    ]);
    const LEGACY_EYEBROWS = new Set([
      'মল্লিকা অ্যাতেলিয়র · ঐতিহ্য ও আধুনিকতার সংগ্রহ',
      'মল্লিকা ফ্যাশন হাউস · ঐতিহ্যবাহী সংগ্রহ',
    ]);
    const LEGACY_TITLES = new Set([
      'হাতে বোনা ঢাকাই ঐতিহ্য ও সমসাময়িক ফ্যাশন',
    ]);
    const LEGACY_SUBTITLES = new Set([
      'হাতে বোনা ঢাকাই জামদানি শাড়ি, এমব্রয়ডারি থ্রি-পিস, আরামদায়ক সুতি টি-শার্ট, পাঞ্জাবি, মসলিন ওড়না ও খাটের চাদরের এক অনন্য সমাহার।',
    ]);
    const LEGACY_BANNERS = new Set([
      'মল্লিকা ফ্যাশন হাউস · নতুন ঈদ ও উৎসবের বিশেষ সংগ্রহ এখন স্টকে',
      '২,৫০০ টাকার বেশি অর্ডারে সারাদেশে ফ্রি হোম ডেলিভারি',
      '১০০% খাঁটি হাতে বোনা ও কম্বড সুতি কাপড় · ৭ দিনের সহজ এক্সচেঞ্জ',
    ]);

    const cleanName = activeDesign.storeName.trim();
    const cleanAddress = activeDesign.storeAddress.trim();
    const cleanPhone = activeDesign.storePhone.trim();
    const cleanEyebrow = activeDesign.heroEyebrow.trim();
    const cleanTitle = activeDesign.heroTitle.trim();
    const cleanSubtitle = activeDesign.heroSubtitle.trim();

    const allLegacyBanners =
      activeDesign.bannerMessages.length > 0 &&
      activeDesign.bannerMessages.every((m) => LEGACY_BANNERS.has(m.trim()));

    const isLegacyBoutiqueTheme =
      activeDesign.accentColor.toUpperCase() === '#7A1C32' &&
      activeDesign.canvasColor.toUpperCase() === '#F3ECE1';

    return {
      ...activeDesign,
      accentColor: isLegacyBoutiqueTheme
        ? DEFAULT_DESIGN_SETTINGS.accentColor
        : activeDesign.accentColor,
      canvasColor: isLegacyBoutiqueTheme
        ? DEFAULT_DESIGN_SETTINGS.canvasColor
        : activeDesign.canvasColor,
      surfaceColor: isLegacyBoutiqueTheme
        ? DEFAULT_DESIGN_SETTINGS.surfaceColor
        : activeDesign.surfaceColor,
      storeName:
        !cleanName || LEGACY_NAMES.has(cleanName)
          ? DEFAULT_DESIGN_SETTINGS.storeName
          : activeDesign.storeName,
      storeAddress:
        !cleanAddress || LEGACY_ADDRESSES.has(cleanAddress)
          ? DEFAULT_DESIGN_SETTINGS.storeAddress
          : activeDesign.storeAddress,
      storePhone:
        !cleanPhone || LEGACY_PHONES.has(cleanPhone)
          ? DEFAULT_DESIGN_SETTINGS.storePhone
          : activeDesign.storePhone,
      heroEyebrow:
        !cleanEyebrow || LEGACY_EYEBROWS.has(cleanEyebrow)
          ? DEFAULT_DESIGN_SETTINGS.heroEyebrow
          : activeDesign.heroEyebrow,
      heroTitle:
        !cleanTitle || LEGACY_TITLES.has(cleanTitle)
          ? DEFAULT_DESIGN_SETTINGS.heroTitle
          : activeDesign.heroTitle,
      heroSubtitle:
        !cleanSubtitle || LEGACY_SUBTITLES.has(cleanSubtitle)
          ? DEFAULT_DESIGN_SETTINGS.heroSubtitle
          : activeDesign.heroSubtitle,
      bannerMessages: allLegacyBanners
        ? DEFAULT_DESIGN_SETTINGS.bannerMessages
        : activeDesign.bannerMessages,
      whatsappNumber:
        activeDesign.whatsappNumber || DEFAULT_DESIGN_SETTINGS.whatsappNumber,
      runwayEnabled: activeDesign.runwayEnabled !== false,
      runwayMessages:
        activeDesign.runwayMessages && activeDesign.runwayMessages.length > 0
          ? activeDesign.runwayMessages
          : DEFAULT_DESIGN_SETTINGS.runwayMessages || [],
      runwaySpeed: activeDesign.runwaySpeed || 'normal',
    };
  }, [activeDesign]);

  const englishBaselineProducts = useMemo<Product[]>(() => {
    return liveProducts.map((p) => {
      const seed = PRODUCT_BY_ID_MAP.get(p.id);
      if (seed && containsBengaliScript(p.name)) {
        return {
          ...p,
          name: seed.name,
          categoryLabel: seed.categoryLabel,
          subCategory: seed.subCategory,
          shortDescription: seed.shortDescription,
          description: seed.description,
          fabric: seed.fabric,
          careNote: seed.careNote,
          stockStatus: seed.stockStatus,
          featuredTag: p.featuredTag ? seed.featuredTag || p.featuredTag : undefined,
          colors: p.colors.map((c, idx) => ({
            ...c,
            name: seed.colors[idx]?.name || c.name,
          })),
          sizes: p.sizes.map((sz, idx) =>
            containsBengaliScript(sz) ? seed.sizes[idx] || sz : sz,
          ),
        };
      }
      return p;
    });
  }, [liveProducts]);

  const englishBaselineQuizzes = useMemo<QuizPublic[]>(() => {
    return activeQuizzes.map((qz) => {
      const seed = QUIZ_BY_ID_MAP.get(qz.id);
      if (seed && containsBengaliScript(qz.question)) {
        return {
          ...qz,
          question: seed.question,
          rewardTitle: seed.rewardTitle,
          options: qz.options.map((opt, idx) => seed.options[idx] || opt),
        };
      }
      return qz;
    });
  }, [activeQuizzes]);

  // Dynamic translation effect across English (default), Bengali, and any world language
  useEffect(() => {
    let cancelled = false;

    if (prevLangCodeRef.current !== selectedLang.code) {
      prevLangCodeRef.current = selectedLang.code;
      setTranslatedUi({});
      setTranslatedContent({});
    }

    const notifyTranslationError = (customMsg?: string) => {
      const fallbackMsg =
        selectedLang.code === 'bn'
          ? UI_STRINGS_BN.translationErrorMsg
          : UI_STRINGS_EN.translationErrorMsg;
      const msg = customMsg?.trim() ? customMsg.trim() : fallbackMsg;
      setToastKind('error');
      setToastMessage(msg);
      window.setTimeout(() => {
        setToastMessage((prev) => (prev === msg ? '' : prev));
      }, 4200);
    };

    const runTranslation = async () => {
      // Case 1: English default — translate any custom admin-entered Bengali text cleanly
      if (selectedLang.code === 'en') {
        const customBengaliPayload: Record<string, string> = {};

        if (containsBengaliScript(englishBaselineDesign.storeName)) {
          customBengaliPayload['design.storeName'] = englishBaselineDesign.storeName;
        }
        if (containsBengaliScript(englishBaselineDesign.storeAddress)) {
          customBengaliPayload['design.storeAddress'] =
            englishBaselineDesign.storeAddress;
        }
        if (containsBengaliScript(englishBaselineDesign.storePhone)) {
          customBengaliPayload['design.storePhone'] = englishBaselineDesign.storePhone;
        }
        if (containsBengaliScript(englishBaselineDesign.heroEyebrow)) {
          customBengaliPayload['design.heroEyebrow'] =
            englishBaselineDesign.heroEyebrow;
        }
        if (containsBengaliScript(englishBaselineDesign.heroTitle)) {
          customBengaliPayload['design.heroTitle'] = englishBaselineDesign.heroTitle;
        }
        if (containsBengaliScript(englishBaselineDesign.heroSubtitle)) {
          customBengaliPayload['design.heroSubtitle'] =
            englishBaselineDesign.heroSubtitle;
        }
        englishBaselineDesign.bannerMessages.forEach((msg, idx) => {
          if (containsBengaliScript(msg)) {
            customBengaliPayload[`banner.${idx}`] = msg;
          }
        });
        (englishBaselineDesign.runwayMessages || []).forEach((msg, idx) => {
          if (containsBengaliScript(msg)) {
            customBengaliPayload[`runway.${idx}`] = msg;
          }
        });

        englishBaselineProducts.forEach((p) => {
          if (containsBengaliScript(p.name)) customBengaliPayload[`prod.${p.id}.name`] = p.name;
          if (containsBengaliScript(p.categoryLabel))
            customBengaliPayload[`prod.${p.id}.catLabel`] = p.categoryLabel;
          if (containsBengaliScript(p.subCategory))
            customBengaliPayload[`prod.${p.id}.subCat`] = p.subCategory;
          if (containsBengaliScript(p.shortDescription))
            customBengaliPayload[`prod.${p.id}.short`] = p.shortDescription;
          if (containsBengaliScript(p.description))
            customBengaliPayload[`prod.${p.id}.desc`] = p.description;
          if (containsBengaliScript(p.fabric))
            customBengaliPayload[`prod.${p.id}.fabric`] = p.fabric;
          if (containsBengaliScript(p.careNote))
            customBengaliPayload[`prod.${p.id}.care`] = p.careNote;
          if (containsBengaliScript(p.stockStatus))
            customBengaliPayload[`prod.${p.id}.stock`] = p.stockStatus;
          if (p.featuredTag && containsBengaliScript(p.featuredTag)) {
            customBengaliPayload[`prod.${p.id}.tag`] = p.featuredTag;
          }
          p.colors.forEach((c, cIdx) => {
            if (containsBengaliScript(c.name)) {
              customBengaliPayload[`prod.${p.id}.color.${cIdx}`] = c.name;
            }
          });
          p.sizes.forEach((sz, sIdx) => {
            if (containsBengaliScript(sz)) {
              customBengaliPayload[`prod.${p.id}.size.${sIdx}`] = sz;
            }
          });
        });

        englishBaselineQuizzes.forEach((qz) => {
          if (containsBengaliScript(qz.question))
            customBengaliPayload[`quiz.${qz.id}.q`] = qz.question;
          if (containsBengaliScript(qz.rewardTitle))
            customBengaliPayload[`quiz.${qz.id}.reward`] = qz.rewardTitle;
          qz.options.forEach((opt, oIdx) => {
            if (containsBengaliScript(opt)) {
              customBengaliPayload[`quiz.${qz.id}.opt.${oIdx}`] = opt;
            }
          });
        });

        if (Object.keys(customBengaliPayload).length === 0) {
          setTranslatedUi({});
          setTranslatedContent({});
          setIsTranslating(false);
          return;
        }

        setIsTranslating(true);
        try {
          const contentMap = await translateStringsBatch(
            'English',
            customBengaliPayload,
          );
          if (!cancelled) {
            setTranslatedUi({});
            setTranslatedContent(contentMap);
          }
        } catch (err) {
          console.error('Custom English translation error:', err);
        } finally {
          if (!cancelled) setIsTranslating(false);
        }
        return;
      }

      // Build clean English source payload for Bengali or any other world language
      const dynamicPayload: Record<string, string> = {
        'design.storeName': englishBaselineDesign.storeName,
        'design.storeAddress': englishBaselineDesign.storeAddress,
        'design.storePhone': englishBaselineDesign.storePhone,
        'design.heroEyebrow': englishBaselineDesign.heroEyebrow,
        'design.heroTitle': englishBaselineDesign.heroTitle,
        'design.heroSubtitle': englishBaselineDesign.heroSubtitle,
      };

      englishBaselineDesign.bannerMessages.forEach((msg, idx) => {
        dynamicPayload[`banner.${idx}`] = msg;
      });
      const defaultRunwaySet = new Set(DEFAULT_DESIGN_SETTINGS.runwayMessages || []);
      (englishBaselineDesign.runwayMessages || []).forEach((msg, idx) => {
        if (!(selectedLang.code === 'bn' && defaultRunwaySet.has(msg))) {
          dynamicPayload[`runway.${idx}`] = msg;
        }
      });

      englishBaselineProducts.forEach((p) => {
        dynamicPayload[`prod.${p.id}.name`] = p.name;
        dynamicPayload[`prod.${p.id}.catLabel`] = p.categoryLabel;
        dynamicPayload[`prod.${p.id}.subCat`] = p.subCategory;
        dynamicPayload[`prod.${p.id}.short`] = p.shortDescription;
        dynamicPayload[`prod.${p.id}.desc`] = p.description;
        dynamicPayload[`prod.${p.id}.fabric`] = p.fabric;
        dynamicPayload[`prod.${p.id}.care`] = p.careNote;
        dynamicPayload[`prod.${p.id}.stock`] = p.stockStatus;
        if (p.featuredTag) {
          dynamicPayload[`prod.${p.id}.tag`] = p.featuredTag;
        }
        p.colors.forEach((c, cIdx) => {
          dynamicPayload[`prod.${p.id}.color.${cIdx}`] = c.name;
        });
        p.sizes.forEach((sz, sIdx) => {
          dynamicPayload[`prod.${p.id}.size.${sIdx}`] = sz;
        });
      });

      englishBaselineQuizzes.forEach((qz) => {
        dynamicPayload[`quiz.${qz.id}.q`] = qz.question;
        dynamicPayload[`quiz.${qz.id}.reward`] = qz.rewardTitle;
        qz.options.forEach((opt, oIdx) => {
          dynamicPayload[`quiz.${qz.id}.opt.${oIdx}`] = opt;
        });
      });

      setIsTranslating(true);
      try {
        if (selectedLang.code === 'bn') {
          // Use handcrafted UI_STRINGS_BN + translate non-Bengali dynamic content
          const nonBengaliPayload: Record<string, string> = {};
          Object.entries(dynamicPayload).forEach(([k, v]) => {
            if (v && !containsBengaliScript(v)) {
              nonBengaliPayload[k] = v;
            }
          });
          const contentMap =
            Object.keys(nonBengaliPayload).length > 0
              ? await translateStringsBatch('Bengali', nonBengaliPayload)
              : {};
          if (!cancelled) {
            setTranslatedUi({});
            setTranslatedContent(contentMap);
          }
        } else {
          const uiPayload: Record<string, string> = { ...UI_STRINGS_EN };
          const [uiMap, contentMap] = await Promise.all([
            translateStringsBatch(selectedLang.promptName, uiPayload),
            translateStringsBatch(selectedLang.promptName, dynamicPayload),
          ]);
          if (!cancelled) {
            setTranslatedUi(uiMap as Partial<UITranslationKeys>);
            setTranslatedContent(contentMap);
            if (Object.keys(uiMap).length === 0) {
              notifyTranslationError();
            }
          }
        }
      } catch (err) {
        console.error('Translation error:', err);
        if (!cancelled) {
          notifyTranslationError(
            err instanceof Error ? err.message : undefined,
          );
        }
      } finally {
        if (!cancelled) {
          setIsTranslating(false);
        }
      }
    };

    const debounceTimer = window.setTimeout(() => {
      if (!cancelled) {
        void runTranslation();
      }
    }, 200);

    return () => {
      cancelled = true;
      window.clearTimeout(debounceTimer);
    };
  }, [
    selectedLang,
    englishBaselineDesign,
    englishBaselineProducts,
    englishBaselineQuizzes,
  ]);

  const t: UITranslationKeys = useMemo(() => {
    if (selectedLang.code === 'bn') return UI_STRINGS_BN;
    if (selectedLang.code === 'en') return UI_STRINGS_EN;
    return { ...UI_STRINGS_EN, ...translatedUi };
  }, [selectedLang.code, translatedUi]);

  const localizedDesign: StoreDesignSettings = useMemo(() => {
    const base = englishBaselineDesign;
    const defaultRunways = DEFAULT_DESIGN_SETTINGS.runwayMessages || [];
    const defaultRunwayBnMap = new Map<string, string>([
      [defaultRunways[0] || '', UI_STRINGS_BN.runwayStrip1],
      [defaultRunways[1] || '', UI_STRINGS_BN.runwayStrip2],
      [defaultRunways[2] || '', UI_STRINGS_BN.runwayStrip3],
      [defaultRunways[3] || '', UI_STRINGS_BN.runwayStrip4],
      [defaultRunways[4] || '', UI_STRINGS_BN.runwayStrip5],
    ]);

    const rawLocalizedName =
      translatedContent['design.storeName'] || base.storeName;
    const storeNameWithAtoZ = /a\s*to\s*z/i.test(rawLocalizedName)
      ? rawLocalizedName
      : `${rawLocalizedName.trim()} A to Z`;

    return {
      ...base,
      storeName: storeNameWithAtoZ,
      storeAddress: translatedContent['design.storeAddress'] || base.storeAddress,
      storePhone: translatedContent['design.storePhone'] || base.storePhone,
      heroEyebrow: translatedContent['design.heroEyebrow'] || base.heroEyebrow,
      heroTitle: translatedContent['design.heroTitle'] || base.heroTitle,
      heroSubtitle: translatedContent['design.heroSubtitle'] || base.heroSubtitle,
      bannerMessages: base.bannerMessages.map(
        (msg, idx) => translatedContent[`banner.${idx}`] || msg,
      ),
      runwayMessages: (base.runwayMessages || []).map((msg, idx) => {
        if (selectedLang.code === 'bn' && defaultRunwayBnMap.has(msg)) {
          return defaultRunwayBnMap.get(msg) || msg;
        }
        return translatedContent[`runway.${idx}`] || msg;
      }),
    };
  }, [englishBaselineDesign, translatedContent, selectedLang.code]);

  const localizedProducts: Product[] = useMemo(() => {
    return englishBaselineProducts.map((p) => ({
      ...p,
      name: translatedContent[`prod.${p.id}.name`] || p.name,
      categoryLabel:
        translatedContent[`prod.${p.id}.catLabel`] || p.categoryLabel,
      subCategory: translatedContent[`prod.${p.id}.subCat`] || p.subCategory,
      shortDescription:
        translatedContent[`prod.${p.id}.short`] || p.shortDescription,
      description: translatedContent[`prod.${p.id}.desc`] || p.description,
      fabric: translatedContent[`prod.${p.id}.fabric`] || p.fabric,
      careNote: translatedContent[`prod.${p.id}.care`] || p.careNote,
      stockStatus: translatedContent[`prod.${p.id}.stock`] || p.stockStatus,
      featuredTag: p.featuredTag
        ? translatedContent[`prod.${p.id}.tag`] || p.featuredTag
        : undefined,
      colors: p.colors.map((c, idx) => ({
        ...c,
        name: translatedContent[`prod.${p.id}.color.${idx}`] || c.name,
      })),
      sizes: p.sizes.map(
        (sz, idx) => translatedContent[`prod.${p.id}.size.${idx}`] || sz,
      ),
    }));
  }, [englishBaselineProducts, translatedContent]);

  const localizedQuizzes: QuizPublic[] = useMemo(() => {
    return englishBaselineQuizzes.map((qz) => ({
      ...qz,
      question: translatedContent[`quiz.${qz.id}.q`] || qz.question,
      rewardTitle: translatedContent[`quiz.${qz.id}.reward`] || qz.rewardTitle,
      options: qz.options.map(
        (opt, idx) => translatedContent[`quiz.${qz.id}.opt.${idx}`] || opt,
      ),
    }));
  }, [englishBaselineQuizzes, translatedContent]);

  const localizedCategories = useMemo(
    () => [
      { key: 'all' as CategoryKey, label: t.catAll },
      { key: 'saree-threepiece' as CategoryKey, label: t.catSareeThreepiece },
      { key: 'tshirt-pant' as CategoryKey, label: t.catTshirtPant },
      { key: 'apparel-orna' as CategoryKey, label: t.catApparelOrna },
      { key: 'kids' as CategoryKey, label: t.catKids },
      { key: 'bedsheet' as CategoryKey, label: t.catBedsheet },
      { key: 'electronics' as CategoryKey, label: t.catElectronics },
      { key: 'accessories' as CategoryKey, label: t.catAccessories },
      { key: 'beauty-care' as CategoryKey, label: t.catBeautyCare },
      { key: 'home-living' as CategoryKey, label: t.catHomeLiving },
      { key: 'other' as CategoryKey, label: t.catOther },
    ],
    [t],
  );

  const liveCampaigns = useMemo(
    () => publicCampaigns.filter((c) => isCampaignLiveNow(c, nowMs)),
    [publicCampaigns, nowMs],
  );

  const sellerById = useMemo(
    () => new Map(approvedSellers.map((s) => [s.id, s])),
    [approvedSellers],
  );

  const effectiveProducts: Product[] = useMemo(() => {
    if (liveCampaigns.length === 0) return localizedProducts;
    return localizedProducts.map(
      (p) => applyCampaignsToProduct(p, liveCampaigns, sellerById).product,
    );
  }, [localizedProducts, liveCampaigns, sellerById]);

  const liveQuizzes: QuizPublic[] = useMemo(
    () => localizedQuizzes.filter((qz) => isQuizLiveNow(qz, nowMs)),
    [localizedQuizzes, nowMs],
  );

  const detailProduct = useMemo(
    () =>
      detailProductId
        ? effectiveProducts.find((p) => p.id === detailProductId) || null
        : null,
    [detailProductId, effectiveProducts],
  );

  useEffect(() => {
    if (detailProduct) {
      trackEvent('ViewContent', {
        value: detailProduct.price,
        contentName: detailProduct.name,
        contentIds: [detailProduct.id],
      });
    }
  }, [detailProduct]);

  const activeLandingPage = useMemo(
    () =>
      lpSlug
        ? publishedLandingPages.find((lp) => lp.slug === lpSlug) || null
        : null,
    [lpSlug, publishedLandingPages],
  );

  const activeAdsCollection = useMemo(
    () =>
      adsSlug
        ? publishedAdsCollections.find((col) => col.slug === adsSlug) || null
        : null,
    [adsSlug, publishedAdsCollections],
  );

  const adsCollectionProducts = useMemo(() => {
    if (!activeAdsCollection) return [];
    if (activeAdsCollection.productIds.length > 0) {
      const idSet = new Set(activeAdsCollection.productIds);
      return effectiveProducts.filter((p) => idSet.has(p.id));
    }
    if (
      activeAdsCollection.categoryFilter &&
      activeAdsCollection.categoryFilter !== 'all'
    ) {
      return effectiveProducts.filter(
        (p) => p.category === activeAdsCollection.categoryFilter,
      );
    }
    return effectiveProducts;
  }, [activeAdsCollection, effectiveProducts]);

  // Sync URL query params & SEO head tags for deep-linking and search indexing
  useEffect(() => {
    try {
      const params = new URLSearchParams();
      if (lpSlug) {
        params.set('lp', lpSlug);
      } else if (adsSlug) {
        params.set('ads', adsSlug);
      } else if (detailProductId) {
        params.set('product', detailProductId);
      } else {
        if (selectedCategory !== 'all') {
          params.set('category', selectedCategory);
        }
        if (searchQuery.trim()) {
          params.set('q', searchQuery.trim());
        }
      }
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`;
      if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
        window.history.replaceState(null, '', nextUrl);
      }

      const baseSeoTitle =
        activeDesign.seoTitle?.trim() ||
        `${activeDesign.storeName} – Couture & Heritage Apparel`;
      const baseSeoDesc =
        activeDesign.seoDescription?.trim() ||
        DEFAULT_DESIGN_SETTINGS.seoDescription ||
        '';

      document.title = detailProduct
        ? `${detailProduct.name} | ${activeDesign.storeName}`
        : baseSeoTitle;

      const ensureMeta = (
        attr: 'name' | 'property',
        key: string,
        content: string,
      ) => {
        if (!content) return;
        let el = document.querySelector<HTMLMetaElement>(
          `meta[${attr}="${key}"]`,
        );
        if (!el) {
          el = document.createElement('meta');
          el.setAttribute(attr, key);
          document.head.appendChild(el);
        }
        el.setAttribute('content', content);
      };

      ensureMeta(
        'name',
        'description',
        detailProduct ? detailProduct.shortDescription : baseSeoDesc,
      );
      if (activeDesign.seoKeywords?.trim()) {
        ensureMeta('name', 'keywords', activeDesign.seoKeywords.trim());
      }
      if (activeDesign.googleSiteVerification?.trim()) {
        ensureMeta(
          'name',
          'google-site-verification',
          activeDesign.googleSiteVerification.trim(),
        );
      }

      const canonicalHref = `${window.location.origin}${nextUrl}`;
      let canonical = document.querySelector<HTMLLinkElement>(
        'link[rel="canonical"]',
      );
      if (!canonical) {
        canonical = document.createElement('link');
        canonical.setAttribute('rel', 'canonical');
        document.head.appendChild(canonical);
      }
      canonical.setAttribute('href', canonicalHref);
      ensureMeta('property', 'og:url', canonicalHref);
      ensureMeta('property', 'og:title', document.title);
    } catch {
      // Ignore DOM/history errors
    }
  }, [
    lpSlug,
    adsSlug,
    detailProductId,
    detailProduct,
    selectedCategory,
    searchQuery,
    activeDesign.storeName,
    activeDesign.seoTitle,
    activeDesign.seoDescription,
    activeDesign.seoKeywords,
    activeDesign.googleSiteVerification,
  ]);

  const totalCartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems],
  );

  const unusedCouponCount = useMemo(
    () => userCoupons.filter((c) => !c.used).length,
    [userCoupons],
  );

  const filteredProducts = useMemo(() => {
    const queryText = searchQuery.trim();
    const minPrice = minPriceInput.trim() ? Number(minPriceInput) : null;
    const maxPrice = maxPriceInput.trim() ? Number(maxPriceInput) : null;

    const baseList = effectiveProducts.filter((product) => {
      const matchesCategory =
        selectedCategory === 'all' || product.category === selectedCategory;
      if (!matchesCategory) return false;

      if (selectedSellerId) {
        const productSeller = product.sellerId || OFFICIAL_SELLER_ID;
        if (productSeller !== selectedSellerId) return false;
      }

      if (stockFilter === 'in-stock' && product.stockStatus === 'Out of Stock') {
        return false;
      }
      if (
        stockFilter === 'on-sale' &&
        !product.isFlashDeal &&
        !(product.originalPrice && product.originalPrice > product.price)
      ) {
        return false;
      }
      if (minPrice !== null && !Number.isNaN(minPrice) && product.price < minPrice) {
        return false;
      }
      if (maxPrice !== null && !Number.isNaN(maxPrice) && product.price > maxPrice) {
        return false;
      }
      return true;
    });

    const searchedList = queryText
      ? smartFilterProducts(baseList, queryText, searchSynonyms)
      : baseList;

    if (sortOrder === 'price-asc') {
      return [...searchedList].sort((a, b) => a.price - b.price);
    }
    if (sortOrder === 'price-desc') {
      return [...searchedList].sort((a, b) => b.price - a.price);
    }
    return searchedList;
  }, [
    effectiveProducts,
    selectedCategory,
    selectedSellerId,
    searchQuery,
    searchSynonyms,
    stockFilter,
    minPriceInput,
    maxPriceInput,
    sortOrder,
  ]);

  const activeSellerLabel = useMemo(() => {
    if (!selectedSellerId) return '';
    if (selectedSellerId === OFFICIAL_SELLER_ID) return OFFICIAL_SELLER_NAME;
    return approvedSellers.find((s) => s.id === selectedSellerId)?.shopName || selectedSellerId;
  }, [selectedSellerId, approvedSellers]);

  const showToast = (msg: string) => {
    setToastKind('cart');
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? '' : prev));
    }, 2600);
  };

  const handleAddToCart = (
    product: Product,
    size: string,
    color: ProductColor,
    quantity: number,
  ) => {
    const key = `${product.id}__${size}__${color.name}`;
    setCartItems((prev) => {
      const existingIndex = prev.findIndex((item) => item.key === key);
      if (existingIndex !== -1) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: Math.min(20, updated[existingIndex].quantity + quantity),
        };
        return updated;
      }
      return [
        ...prev,
        {
          key,
          product,
          selectedSize: size,
          selectedColor: color,
          quantity,
        },
      ];
    });
    trackEvent('AddToCart', {
      value: product.price * quantity,
      contentName: product.name,
      contentIds: [product.id],
    });
    showToast(`"${product.name}" ${t.addedToastSuffix}`);
  };

  const handleAddAndOpenCart = (
    product: Product,
    size: string,
    color: ProductColor,
    quantity: number,
  ) => {
    handleAddToCart(product, size, color, quantity);
    setIsCartOpen(true);
  };

  const handleUpdateQuantity = (key: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.key === key
            ? { ...item, quantity: Math.max(0, Math.min(20, item.quantity + delta)) }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const handleRemoveItem = (key: string) => {
    setCartItems((prev) => prev.filter((item) => item.key !== key));
  };

  const handleClearCart = () => {
    setCartItems([]);
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSelectCategoryJump = (category: CategoryKey) => {
    setSelectedCategory(category);
    scrollToSection('catalog');
  };

  const themeStyle = useMemo(
    () => getThemeStyleVars(localizedDesign),
    [localizedDesign],
  );

  const isRtl =
    isRtlLanguage(selectedLang.code) || isRtlLanguage(selectedLang.promptName);

  if (lpSlug && activeLandingPage) {
    const lpProduct =
      effectiveProducts.find((p) => p.id === activeLandingPage.productId) || null;
    return (
      <MotionConfig reducedMotion="user">
        <LandingPageView
          page={activeLandingPage}
          product={lpProduct}
          reviews={publishedReviews}
          opsPublic={opsPublic}
          storeName={localizedDesign.storeName}
          storePhone={localizedDesign.storePhone}
          langCode={selectedLang.code}
          user={user}
          onBackToStore={() => setLpSlug(null)}
          onOpenTracking={() => setIsTrackingOpen(true)}
        />
        <OrderTrackingModal
          isOpen={isTrackingOpen}
          onClose={() => setIsTrackingOpen(false)}
          langCode={selectedLang.code}
        />
      </MotionConfig>
    );
  }

  if (adsSlug && activeAdsCollection) {
    return (
      <MotionConfig reducedMotion="user">
        <AdsCollectionView
          collection={activeAdsCollection}
          products={adsCollectionProducts}
          storeName={localizedDesign.storeName}
          cartCount={totalCartCount}
          langCode={selectedLang.code}
          t={t}
          cardRadius={activeDesign.cardRadius}
          imageRatio={activeDesign.cardImageRatio}
          onBackToStore={() => setAdsSlug(null)}
          onOpenCart={() => setIsCartOpen(true)}
          onAddToCart={handleAddToCart}
          onViewDetails={(p) => setDetailProductId(p.id)}
        />
        <ProductDetailModal
          product={detailProduct}
          langCode={selectedLang.code}
          t={t}
          onClose={() => setDetailProductId(null)}
          onAddToCart={handleAddToCart}
          onAddAndOpenCart={handleAddAndOpenCart}
        />
        <CartDrawer
          isOpen={isCartOpen}
          items={cartItems}
          localizedProducts={effectiveProducts}
          langCode={selectedLang.code}
          t={t}
          user={user}
          userProfile={userProfile}
          userCoupons={userCoupons}
          sellerPromos={activeSellerPromos}
          opsPublic={opsPublic}
          onOpenProfile={(tab) => {
            setProfileInitialTab(tab || 'profile');
            setIsCartOpen(false);
            setIsProfileOpen(true);
          }}
          onOpenTracking={() => setIsTrackingOpen(true)}
          onClose={() => setIsCartOpen(false)}
          onUpdateQuantity={handleUpdateQuantity}
          onRemoveItem={handleRemoveItem}
          onClearCart={handleClearCart}
        />
        <OrderTrackingModal
          isOpen={isTrackingOpen}
          onClose={() => setIsTrackingOpen(false)}
          langCode={selectedLang.code}
        />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div
        id="top"
        lang={selectedLang.code.startsWith('custom-') ? undefined : selectedLang.code}
        dir={isRtl ? 'rtl' : 'ltr'}
        style={themeStyle}
        className="min-h-screen flex flex-col transition-colors duration-200 overflow-x-clip relative"
      >
        {/* Branded Fullscreen Page Loading Splash */}
        <BrandLoadingScreen
          isVisible={isInitialSplash}
          storeName={localizedDesign.storeName}
        />

        {/* Subtle Viewport Brand Logo Watermark Removed for Crisp Daraz Marketplace Clarity */}

        {/* Top Scroll Progress Line */}
        <ScrollProgressLine />

        {/* Daraz-style Top Utility Bar (Sell / Track / Help / Announcement / Translator) */}
        <LuxuryMarqueeBanner
          bannerEnabled={localizedDesign.bannerEnabled}
          messages={localizedDesign.bannerMessages}
          speed={localizedDesign.bannerSpeed}
          accentColor={localizedDesign.accentColor}
          currentLangCode={selectedLang.code}
          currentLangLabel={selectedLang.nativeLabel}
          isTranslating={isTranslating}
          translateLabel={t.languageLabel}
          translatingLabel={t.translatingLabel}
          translatorHeading={t.translatorHeading}
          translatorSubheading={t.translatorSubheading}
          customPlaceholder={t.customLanguagePlaceholder}
          applyLabel={t.applyLanguage}
          sellLabel={t.sellOnMarketplace}
          trackOrderLabel={t.trackOrder}
          helpLabel={t.helpSupport}
          onOpenSellerCenter={() => setIsSellerCenterOpen(true)}
          onTrackOrder={() => setIsTrackingOpen(true)}
          onOpenHelp={() => scrollToSection('site-footer')}
          onSelectLanguage={(opt) => setSelectedLang(opt)}
        />

        {/* Iconic Daraz Orange Sticky Header with Central Predictive Search */}
        <Header
          storeName={localizedDesign.storeName}
          cartCount={totalCartCount}
          unusedCouponCount={unusedCouponCount}
          isLoggedIn={Boolean(user && user.emailVerified)}
          langCode={selectedLang.code}
          t={t}
          searchQuery={searchQuery}
          products={localizedProducts}
          customSynonyms={searchSynonyms}
          onSearchChange={(q) => setSearchQuery(q)}
          onSearchSubmit={(submitted) => {
            const cleaned = submitted.trim();
            if (cleaned.length >= 2) {
              const matches = smartFilterProducts(
                effectiveProducts,
                cleaned,
                searchSynonyms,
              );
              if (matches.length === 0) {
                void logMissingSearchQuery(cleaned).catch(() => {});
              }
            }
            scrollToSection('catalog');
          }}
          onViewProduct={(p) => setDetailProductId(p.id)}
          onOpenCart={() => setIsCartOpen(true)}
          onOpenProfile={() => {
            setProfileInitialTab('profile');
            setIsProfileOpen(true);
          }}
          onOpenSellerCenter={() => setIsSellerCenterOpen(true)}
          onSelectCategoryJump={handleSelectCategoryJump}
        />

        <main className="flex-1 pb-8">
          {/* 1. Daraz Hero: Left Category Sidebar + Hover Mega-Menu | Campaign Slider | Right Seller Hub | Quick Channels */}
          <DarazHeroSection
            products={effectiveProducts}
            langCode={selectedLang.code}
            t={t}
            onSelectCategory={(cat) => {
              setSelectedCategory(cat);
              scrollToSection('catalog');
            }}
            onViewProduct={(p) => setDetailProductId(p.id)}
            onJumpToSection={scrollToSection}
            onOpenSellerCenter={() => setIsSellerCenterOpen(true)}
            onOpenQuizzes={() => {
              setProfileInitialTab('quizzes');
              setIsProfileOpen(true);
            }}
          />

          {/* 1.5 Time-Limited Special Discount Campaigns Banner */}
          <CampaignOfferBanner
            campaigns={liveCampaigns}
            sellers={approvedSellers}
            langCode={selectedLang.code}
            onShopCampaign={() => {
              setSelectedCategory('all');
              setSelectedSellerId('');
              scrollToSection('catalog');
            }}
          />

          {/* 1.8 Interactive Dressed Doll Lookbook Showcase (Live Editable from Admin Panel) */}
          <FeaturedShowcaseCarousel
            products={effectiveProducts}
            langCode={selectedLang.code}
            enabled={activeDesign.lookbookEnabled !== false}
            customTitle={activeDesign.lookbookTitle}
            customSubtitle={activeDesign.lookbookSubtitle}
            customItems={activeDesign.lookbookItems}
            onAddToCart={handleAddToCart}
            onViewDetails={(p) => setDetailProductId(p.id)}
          />

          {/* 2. Flash Sale Block (On Sale Now + Live Countdown + 6-Column Grid) */}
          <FlashDealsSection
            products={effectiveProducts}
            langCode={selectedLang.code}
            t={t}
            onAddToCart={handleAddToCart}
            onViewDetails={(p) => setDetailProductId(p.id)}
            onShopAll={() => {
              setSelectedCategory('all');
              scrollToSection('catalog');
            }}
          />

          {/* 3. Categories Flat Square Grid */}
          <CategoryDirectorySection
            products={effectiveProducts}
            selectedCategory={selectedCategory}
            langCode={selectedLang.code}
            t={t}
            onSelectCategory={(cat) => {
              setSelectedCategory(cat);
              scrollToSection('catalog');
            }}
          />

          {/* 4. Dedicated Step: Kids & Baby Zone (Age-group filtered) */}
          <KidsCornerSection
            products={effectiveProducts}
            langCode={selectedLang.code}
            t={t}
            onAddToCart={handleAddToCart}
            onViewDetails={(p) => setDetailProductId(p.id)}
            onBrowseAllKids={() => {
              setSelectedCategory('kids');
              scrollToSection('catalog');
            }}
          />

          {/* 5. MallikaMall — Official & Verified Partner Shops */}
          <SellerShopsDirectory
            storeName={localizedDesign.storeName}
            products={effectiveProducts}
            approvedSellers={approvedSellers}
            selectedSellerId={selectedSellerId}
            langCode={selectedLang.code}
            t={t}
            onSelectSeller={(sid) => {
              setSelectedSellerId(sid);
              if (sid) scrollToSection('catalog');
            }}
            onOpenSellerCenter={() => setIsSellerCenterOpen(true)}
          />

          {/* 6. Just For You — Dense Daraz Marketplace Product Feed */}
          <section id="catalog" className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-7 pb-10">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div>
                <h2 className="text-lg sm:text-xl font-semibold text-[#424242]">
                  {t.justForYouTitle}
                </h2>
                <p className="text-xs text-[#757575] tabular-nums">
                  {t.catalogCountPrefix} {formatCount(filteredProducts.length, selectedLang.code)} {t.catalogCountSuffix}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1">
                  {(['all', 'in-stock', 'on-sale'] as const).map((key) => {
                    const active = stockFilter === key;
                    const label =
                      key === 'all'
                        ? selectedLang.code === 'bn'
                          ? 'সব'
                          : 'All'
                        : key === 'in-stock'
                          ? selectedLang.code === 'bn'
                            ? 'স্টকে আছে'
                            : 'In Stock'
                          : selectedLang.code === 'bn'
                            ? 'অফার/সেল'
                            : 'On Sale';
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setStockFilter(key);
                          setVisibleCatalogCount(12);
                        }}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded border whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-[#F85606] text-white border-[#F85606]'
                            : 'bg-white text-[#555555] border-[#E5E7EB] hover:border-[#F85606]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                <div className="hidden sm:inline-flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    value={minPriceInput}
                    onChange={(e) => setMinPriceInput(e.target.value)}
                    placeholder={selectedLang.code === 'bn' ? 'সর্বনিম্ন ৳' : 'Min ৳'}
                    aria-label="Minimum price"
                    className="w-20 px-2 py-1.5 text-xs bg-white border border-[#E5E7EB] rounded tabular-nums focus:outline-none focus:border-[#F85606]"
                  />
                  <span className="text-xs text-[#999999]">–</span>
                  <input
                    type="number"
                    min={0}
                    value={maxPriceInput}
                    onChange={(e) => setMaxPriceInput(e.target.value)}
                    placeholder={selectedLang.code === 'bn' ? 'সর্বোচ্চ ৳' : 'Max ৳'}
                    aria-label="Maximum price"
                    className="w-20 px-2 py-1.5 text-xs bg-white border border-[#E5E7EB] rounded tabular-nums focus:outline-none focus:border-[#F85606]"
                  />
                </div>

                <select
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value as SortOrder)}
                  aria-label="Sort products"
                  className="px-3 py-2 text-xs font-medium bg-white text-[#212121] border border-[#E5E7EB] rounded focus:outline-none focus:border-[#F85606] cursor-pointer"
                >
                  <option value="featured">{t.sortFeatured}</option>
                  <option value="price-asc">{t.sortPriceAsc}</option>
                  <option value="price-desc">{t.sortPriceDesc}</option>
                </select>
              </div>
            </div>

            {/* Compact Single-Row Scrollable Category Filter Strip */}
            <div
              role="tablist"
              aria-label="Category filter"
              className="flex items-center gap-1.5 overflow-x-auto pb-3 mb-4"
            >
              {localizedCategories.map((cat) => {
                const isActive = selectedCategory === cat.key;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setSelectedCategory(cat.key);
                      setVisibleCatalogCount(12);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-[#F85606] text-white border-[#F85606]'
                        : 'bg-white text-[#555555] border-[#E5E7EB] hover:border-[#F85606] hover:text-[#F85606]'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {/* Active Seller Filter Banner */}
            {selectedSellerId && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded border border-[#F85606] bg-[#FFF5F0] text-xs sm:text-sm text-[#212121]">
                <span>
                  {t.shopFilterLabel}{' '}
                  <strong className="font-bold text-[#F85606]">{activeSellerLabel}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedSellerId('')}
                  className="text-xs font-semibold text-[#F85606] underline underline-offset-4 cursor-pointer"
                >
                  {t.clearShopFilter}
                </button>
              </div>
            )}

            {/* Dense 6-Column Daraz Product Grid */}
            {filteredProducts.length === 0 ? (
              <div className="py-14 px-4 text-center bg-white border border-[#E5E7EB] rounded">
                <p className="text-base font-semibold text-[#212121] mb-1.5">
                  {t.emptyTitle}
                </p>
                <p className="text-sm text-[#666666] mb-5">
                  {t.emptySubtitle}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setSelectedSellerId('');
                    setSearchQuery('');
                  }}
                  className="px-5 py-2 bg-[#F85606] hover:bg-[#E04A00] text-white text-sm font-semibold rounded transition-colors cursor-pointer"
                >
                  {t.viewAllProducts}
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5 sm:gap-3">
                  <AnimatePresence mode="popLayout">
                    {filteredProducts.slice(0, visibleCatalogCount).map((product, idx) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        index={idx}
                        cardRadius={activeDesign.cardRadius}
                        imageRatio={activeDesign.cardImageRatio}
                        langCode={selectedLang.code}
                        t={t}
                        onAddToCart={handleAddToCart}
                        onViewDetails={(p) => setDetailProductId(p.id)}
                        onSelectSeller={(sid) => {
                          setSelectedSellerId(sid);
                          scrollToSection('catalog');
                        }}
                      />
                    ))}
                  </AnimatePresence>
                </div>

                {filteredProducts.length > visibleCatalogCount && (
                  <div className="mt-7 text-center">
                    <button
                      type="button"
                      onClick={() => setVisibleCatalogCount((c) => c + 12)}
                      className="px-16 py-2.5 text-xs font-bold tracking-wide text-[#F85606] bg-white border border-[#F85606] hover:bg-[#FFF5F0] rounded transition-colors cursor-pointer"
                    >
                      {t.loadMore}
                    </button>
                  </div>
                )}
              </>
            )}
          </section>

          {/* Member Profile & Quiz Rewards Showcase */}
          <section
            id="quiz-rewards"
            className="py-10 border-t"
            style={{
              borderColor: 'var(--brand-border, #E5E7EB)',
              backgroundColor: 'var(--brand-card-alt, #F8F9FA)',
            }}
          >
            <EditorialReveal className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
              <div
                style={{
                  backgroundColor: 'var(--brand-card, #FAF6EE)',
                  borderColor: 'var(--brand-gold, #A67C33)',
                }}
                className="rounded-2xl border p-6 sm:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8 shadow-sm"
              >
                <EditorialReveal delay={0.08} direction="up" className="max-w-xl">
                  <p
                    className="text-sm font-semibold mb-2 flex items-center gap-1.5"
                    style={{ color: 'var(--brand-gold, #A67C33)' }}
                  >
                    <Award className="w-4 h-4 shrink-0" />
                    <span>{t.quizBannerEyebrow}</span>
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-bold mb-3 leading-snug">
                    {t.quizBannerTitle}
                  </h2>
                  <p
                    className="text-base leading-relaxed mb-6"
                    style={{ color: 'var(--brand-muted, #57534E)' }}
                  >
                    {t.quizBannerDesc}
                  </p>

                  <div className="flex flex-wrap items-center gap-3">
                    <motion.button
                      type="button"
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => {
                        setProfileInitialTab('quizzes');
                        setIsProfileOpen(true);
                      }}
                      style={{
                        backgroundColor: 'var(--brand-accent, #7A1C32)',
                        color: 'var(--brand-accent-ink, #FFFFFF)',
                      }}
                      className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] hover:opacity-90 text-sm font-semibold rounded-lg transition-opacity whitespace-nowrap cursor-pointer"
                    >
                      <Award className="w-4 h-4 shrink-0" />
                      <span>{t.quizBannerCta}</span>
                    </motion.button>
                    <motion.button
                      type="button"
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => {
                        setProfileInitialTab('profile');
                        setIsProfileOpen(true);
                      }}
                      style={{
                        backgroundColor: 'var(--brand-canvas, #F3ECE1)',
                        color: 'var(--brand-ink, #1C1917)',
                        borderColor: 'var(--brand-border, #D9CDB8)',
                      }}
                      className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] border hover:opacity-85 text-sm font-medium rounded-lg transition-opacity whitespace-nowrap cursor-pointer"
                    >
                      <UserIcon className="w-4 h-4 shrink-0" />
                      <span>{t.profileBtn}</span>
                    </motion.button>
                  </div>
                </EditorialReveal>

                {/* 3D Tilt Interactive Atelier Privilege Pass */}
                <EditorialReveal
                  delay={0.18}
                  direction="up"
                  className="flex justify-center lg:justify-end shrink-0"
                >
                  <InteractiveAtelierPass
                    storeName={localizedDesign.storeName}
                    quizCount={localizedQuizzes.length}
                    passBadge={t.passBadge}
                    quizSummaryText={
                      localizedQuizzes.length > 0
                        ? `${formatCount(localizedQuizzes.length, selectedLang.code)} ${t.passQuizReadySuffix}`
                        : t.passQuizFallback
                    }
                    unlockLabel={t.passUnlockNow}
                    onOpenQuizzes={() => {
                      setProfileInitialTab('quizzes');
                      setIsProfileOpen(true);
                    }}
                  />
                </EditorialReveal>
              </div>
            </EditorialReveal>
          </section>

          {/* Section 4: AI Style & Outfit Concierge */}
          <StyleAdvisorSection
            products={localizedProducts}
            langCode={selectedLang.code}
            langPromptName={selectedLang.promptName}
            t={t}
            onViewDetails={(p) => setDetailProductId(p.id)}
            onAddToCart={handleAddToCart}
          />

          {/* Section 5: Live Store Visitor Counter + Public Reviews & Feedback */}
          <ReviewsAndFeedbackSection
            reviews={publishedReviews}
            visitorCount={visitorCount}
            localizedProducts={localizedProducts}
            user={user}
            userProfile={userProfile}
            langCode={selectedLang.code}
            t={t}
          />
        </main>

        <div id="site-footer">
          <Footer
            storeName={localizedDesign.storeName}
            storeAddress={localizedDesign.storeAddress}
            storePhone={localizedDesign.storePhone}
            storeEmail={localizedDesign.storeEmail}
            whatsappNumber={localizedDesign.whatsappNumber}
            t={t}
            onSelectCategoryJump={handleSelectCategoryJump}
            onOpenSellerCenter={() => setIsSellerCenterOpen(true)}
            onTrackOrder={() => setIsTrackingOpen(true)}
          />
        </div>

        {/* Product Detail Modal */}
        <ProductDetailModal
          product={detailProduct}
          langCode={selectedLang.code}
          t={t}
          onClose={() => setDetailProductId(null)}
          onAddToCart={handleAddToCart}
          onAddAndOpenCart={handleAddAndOpenCart}
        />

        {/* Cart & Checkout Slide-over Drawer */}
        <CartDrawer
          isOpen={isCartOpen}
          items={cartItems}
          localizedProducts={effectiveProducts}
          langCode={selectedLang.code}
          t={t}
          user={user}
          userProfile={userProfile}
          userCoupons={userCoupons}
          sellerPromos={activeSellerPromos}
          opsPublic={opsPublic}
          onOpenProfile={(tab) => {
            setProfileInitialTab(tab || 'profile');
            setIsCartOpen(false);
            setIsProfileOpen(true);
          }}
          onOpenTracking={() => setIsTrackingOpen(true)}
          onClose={() => setIsCartOpen(false)}
          onUpdateQuantity={handleUpdateQuantity}
          onRemoveItem={handleRemoveItem}
          onClearCart={handleClearCart}
        />

        {/* Self-service Login-free Order Tracking Modal */}
        <OrderTrackingModal
          isOpen={isTrackingOpen}
          onClose={() => setIsTrackingOpen(false)}
          langCode={selectedLang.code}
        />

        {/* Customer Profile, Quiz & Coupon Wallet Drawer (also houses Admin access strictly for verified owner) */}
        <CustomerProfileDrawer
          isOpen={isProfileOpen}
          onClose={() => setIsProfileOpen(false)}
          user={user}
          isAdmin={isAdmin}
          profile={userProfile}
          coinsWallet={userCoinsWallet}
          quizzes={liveQuizzes}
          coupons={userCoupons}
          orders={userOrders}
          langCode={selectedLang.code}
          t={t}
          initialTab={profileInitialTab}
          onOpenCart={() => setIsCartOpen(true)}
          onOpenAdminStudio={() => setIsAdminOpen(true)}
          onOpenSellerCenter={() => setIsSellerCenterOpen(true)}
        />

        {/* Lazy-loaded Multi-Vendor Seller Center Drawer */}
        {isSellerCenterOpen && (
          <Suspense fallback={null}>
            <SellerCenterDrawer
              isOpen={isSellerCenterOpen}
              onClose={() => setIsSellerCenterOpen(false)}
              user={user}
              langCode={selectedLang.code}
              storeName={localizedDesign.storeName}
              campaigns={publicCampaigns}
              quizzes={liveQuizzes}
              commissionRate={opsAdmin.defaultCommissionRate ?? 10}
              onSelectSeller={(sid) => {
                setSelectedSellerId(sid);
                setIsSellerCenterOpen(false);
                scrollToSection('catalog');
              }}
            />
          </Suspense>
        )}

        {/* Owner-only Admin Studio Drawer: only accessible from inside verified Admin Profile */}
        {user && isAdmin && (
          <Suspense fallback={null}>
            <AdminPanelDrawer
              isOpen={isAdminOpen}
              onClose={() => setIsAdminOpen(false)}
              user={user}
              isAdmin={isAdmin}
              staffRole={staffRole}
              mainOwnerEmail={mainOwnerEmail}
              adminEmails={adminEmails}
              products={adminProducts}
              publishedDesign={publishedDesign}
              draftDesign={draftDesign}
              orders={orders}
              purchaseEntries={purchaseEntries}
              reviews={adminReviews}
              sellers={adminSellers}
              visitorCount={visitorCount}
              quizzes={adminQuizzes}
              campaigns={adminCampaigns}
              incompleteOrders={incompleteOrders}
              blockedPhones={blockedPhones}
              searchSynonyms={searchSynonyms}
              missingSearches={missingSearches}
              landingPages={adminLandingPages}
              adsCollections={adminAdsCollections}
              opsPublic={opsPublic}
              opsAdmin={opsAdmin}
              adminNotes={adminNotes}
              sellerLedgers={sellerLedgers}
              onPreviewDesign={setPreviewDesign}
              onBackToProfile={() => {
                setIsAdminOpen(false);
                setProfileInitialTab('profile');
                setIsProfileOpen(true);
              }}
            />
          </Suspense>
        )}

        {/* Direct WhatsApp Floating Button (bottom-left so it never overlaps cart toast) */}
        <WhatsAppFloatingButton
          whatsappNumber={localizedDesign.whatsappNumber}
          t={t}
        />

        {/* Animated Feedback Toast */}
        <AnimatePresence>
          {toastMessage && (
            <motion.div
              key="cart-feedback-toast"
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.25, ease: LUXURY_EASE }}
              className="fixed bottom-5 right-5 z-40 max-w-sm flex items-center gap-3 px-4 py-3 bg-[#171310] text-[#F5EFE6] text-sm rounded-lg shadow-lg border border-[#D4AF37]/30"
            >
              {toastKind === 'error' ? (
                <AlertCircle className="w-4 h-4 text-[#FBBF24] shrink-0" />
              ) : (
                <Check className="w-4 h-4 text-[#86EFAC] shrink-0" />
              )}
              <span>{toastMessage}</span>
              {toastKind === 'cart' && (
                <button
                  type="button"
                  onClick={() => setIsCartOpen(true)}
                  className="text-xs font-semibold underline underline-offset-4 text-[#D4AF37] hover:text-white whitespace-nowrap cursor-pointer"
                >
                  {t.viewCart}
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
