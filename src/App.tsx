import { Suspense, lazy, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ArrowDown, Award, Check, Search, User as UserIcon, X } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
const AdminPanelDrawer = lazy(() =>
  import('./components/AdminPanelDrawer').then((m) => ({ default: m.AdminPanelDrawer })),
);
import {
  BrandLoadingScreen,
  BrandLogo,
  BrandWatermark,
} from './components/BrandLogo';
import { CartDrawer } from './components/CartDrawer';
import {
  CustomerProfileDrawer,
  type ProfileTab,
} from './components/CustomerProfileDrawer';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { LuxuryMarqueeBanner } from './components/LuxuryMarqueeBanner';
import {
  AtelierParallaxImage,
  CoutureHeadline,
  EditorialReveal,
  EditorialWordCycle,
  InteractiveAtelierPass,
  LUXURY_EASE,
  ScrollProgressLine,
} from './components/MotionPrimitives';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ReviewsAndFeedbackSection } from './components/ReviewsAndFeedbackSection';
import { StyleAdvisorSection } from './components/StyleAdvisorSection';
import { WhatsAppFloatingButton } from './components/WhatsAppFloatingButton';
import {
  DEFAULT_DESIGN_SETTINGS,
  PRODUCTS,
  PRODUCT_BY_ID_MAP,
  QUIZ_BY_ID_MAP,
  containsBengaliScript,
  formatCount,
} from './data/products';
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
import {
  recordStoreVisitOncePerSession,
  seedInitialCatalogIfEmpty,
  subscribeActiveQuizzes,
  subscribeAdminEmails,
  subscribeAdminQuizzes,
  subscribeAllProductsAdmin,
  subscribeAllReviewsAdmin,
  subscribeDraftDesign,
  subscribeOrdersAdmin,
  subscribePublishedDesign,
  subscribePublishedProducts,
  subscribePublishedReviews,
  subscribePurchaseEntriesAdmin,
  subscribeUserCoupons,
  subscribeUserOrders,
  subscribeUserProfile,
  subscribeVisitorCount,
} from './lib/storeSync';
import { getThemeStyleVars, isDarkColor } from './lib/theme';
import type {
  AdminEmailAccess,
  CartItem,
  CategoryKey,
  CustomerReview,
  Product,
  ProductColor,
  PurchaseEntry,
  QuizAdminItem,
  QuizPublic,
  StoreDesignSettings,
  StoredOrder,
  UserCoupon,
  UserProfile,
} from './types/store';

type SortOrder = 'featured' | 'price-asc' | 'price-desc';

const GRID_COLUMNS_CLASS: Record<number, string> = {
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
};

const VALID_CATEGORY_KEYS: CategoryKey[] = [
  'all',
  'saree-threepiece',
  'tshirt-pant',
  'apparel-orna',
  'bedsheet',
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
  const [detailProductId, setDetailProductId] = useState<string | null>(() => {
    try {
      return new URLSearchParams(window.location.search).get('product') || null;
    } catch {
      return null;
    }
  });
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isProfileOpen, setIsProfileOpen] = useState<boolean>(false);
  const [profileInitialTab, setProfileInitialTab] =
    useState<ProfileTab>('profile');
  const [isAdminOpen, setIsAdminOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string>('');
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
  const [activeQuizzes, setActiveQuizzes] = useState<QuizPublic[]>([]);
  const [adminQuizzes, setAdminQuizzes] = useState<QuizAdminItem[]>([]);

  // Auth, Customer Profile & Admin status (never exposes admin email in public UI)
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [mainOwnerEmail, setMainOwnerEmail] = useState<string>('');
  const [adminEmails, setAdminEmails] = useState<AdminEmailAccess[]>([]);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [userCoupons, setUserCoupons] = useState<UserCoupon[]>([]);
  const [userOrders, setUserOrders] = useState<StoredOrder[]>([]);

  // Ensure Admin Studio automatically closes if session signs out or lacks admin access
  useEffect(() => {
    if (!user || !isAdmin) {
      setIsAdminOpen(false);
    }
  }, [user, isAdmin]);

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
        console.error('Published products subscription error:', err);
      },
    );

    const unsubDesign = subscribePublishedDesign(
      (settings) => {
        if (settings) {
          setPublishedDesign(settings);
        }
      },
      (err) => {
        console.error('Published design subscription error:', err);
      },
    );

    const unsubQuizzes = subscribeActiveQuizzes(
      (quizList) => {
        setActiveQuizzes(quizList);
      },
      (err) => {
        console.error('Active quizzes subscription error:', err);
      },
    );

    const unsubVisitors = subscribeVisitorCount(
      (total) => setVisitorCount(total),
      (err) => console.error('Visitor counter subscription error:', err),
    );

    const unsubReviews = subscribePublishedReviews(
      (revList) => setPublishedReviews(revList),
      (err) => console.error('Published reviews subscription error:', err),
    );

    return () => {
      unsubProducts();
      unsubDesign();
      unsubQuizzes();
      unsubVisitors();
      unsubReviews();
    };
  }, []);

  // Auth listener + Server-verified Admin check (never stores or displays admin email in client)
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (!currentUser || !currentUser.emailVerified) {
        setIsAdmin(false);
        setMainOwnerEmail('');
        return;
      }

      try {
        const token = await currentUser.getIdToken();
        const verifyRes = await fetch('/api/admin/verify', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (verifyRes.ok) {
          const data = (await verifyRes.json()) as {
            isAdmin?: boolean;
            mainOwnerEmail?: string;
          };
          if (data.isAdmin) {
            setIsAdmin(true);
            setMainOwnerEmail(data.mainOwnerEmail || '');
            return;
          }
        }
      } catch {
        // Fallback to Firestore /adminEmails/{email} or /admins/{uid} check
      }

      try {
        const cleanEmail = (currentUser.email || '').trim().toLowerCase();
        if (cleanEmail) {
          const emailAdminDoc = await getDoc(doc(db, 'adminEmails', cleanEmail));
          if (emailAdminDoc.exists()) {
            setIsAdmin(true);
            setMainOwnerEmail('');
            return;
          }
        }
        const adminDoc = await getDoc(doc(db, 'admins', currentUser.uid));
        setIsAdmin(adminDoc.exists());
        setMainOwnerEmail('');
      } catch {
        setIsAdmin(false);
        setMainOwnerEmail('');
      }
    });

    return () => unsubAuth();
  }, []);

  // Subscribe to signed-in customer's own profile, coupons, and order history
  useEffect(() => {
    if (!user || !user.emailVerified) {
      setUserProfile(null);
      setUserCoupons([]);
      setUserOrders([]);
      return;
    }

    const unsubProfile = subscribeUserProfile(
      user.uid,
      (prof) => setUserProfile(prof),
      (err) => console.error('User profile subscription error:', err),
    );
    const unsubCoupons = subscribeUserCoupons(
      user.uid,
      (list) => setUserCoupons(list),
      (err) => console.error('User coupons subscription error:', err),
    );
    const unsubMyOrders = subscribeUserOrders(
      user.uid,
      (list) => setUserOrders(list),
      (err) => console.error('User orders subscription error:', err),
    );

    return () => {
      unsubProfile();
      unsubCoupons();
      unsubMyOrders();
    };
  }, [user]);

  // Seed initial catalog once when admin signs in & subscribe to admin-only live streams
  useEffect(() => {
    if (!user || !isAdmin) {
      setAdminQuizzes([]);
      setAdminEmails([]);
      setPurchaseEntries([]);
      setAdminReviews([]);
      return;
    }

    void seedInitialCatalogIfEmpty(user.uid).catch((err) =>
      console.error('Initial catalog seed check error:', err),
    );

    const unsubAllProducts = subscribeAllProductsAdmin(
      (list) => {
        if (list.length > 0) {
          setAdminProducts(list);
        }
      },
      (err) => console.error('Admin products subscription error:', err),
    );

    const unsubDraftDesign = subscribeDraftDesign(
      (settings) => {
        if (settings) {
          setDraftDesign(settings);
        }
      },
      (err) => console.error('Draft design subscription error:', err),
    );

    const unsubOrders = subscribeOrdersAdmin(
      (orderList) => {
        setOrders(orderList);
      },
      (err) => console.error('Admin orders subscription error:', err),
    );

    const unsubPurchases = subscribePurchaseEntriesAdmin(
      (entries) => setPurchaseEntries(entries),
      (err) => console.error('Purchase entries subscription error:', err),
    );

    const unsubAdminReviews = subscribeAllReviewsAdmin(
      (revList) => setAdminReviews(revList),
      (err) => console.error('Admin reviews subscription error:', err),
    );

    const unsubAdminQuizzes = subscribeAdminQuizzes(
      (quizList) => {
        setAdminQuizzes(quizList);
      },
      (err) => console.error('Admin quizzes subscription error:', err),
    );

    const unsubAdminEmails = subscribeAdminEmails(
      (emailList) => {
        setAdminEmails(emailList);
      },
      (err) => console.error('Admin emails subscription error:', err),
    );

    return () => {
      unsubAllProducts();
      unsubDraftDesign();
      unsubOrders();
      unsubPurchases();
      unsubAdminReviews();
      unsubAdminQuizzes();
      unsubAdminEmails();
    };
  }, [user, isAdmin]);

  const activeDesign = previewDesign || publishedDesign;

  // Normalize only exact legacy Bengali seed entries into curated English baseline; preserve any custom admin edits!
  const englishBaselineDesign = useMemo<StoreDesignSettings>(() => {
    const LEGACY_NAMES = new Set(['মল্লিকা ফ্যাশন হাউস']);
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

    return {
      ...activeDesign,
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

    const notifyTranslationError = () => {
      const msg =
        selectedLang.code === 'bn'
          ? UI_STRINGS_BN.translationErrorMsg
          : UI_STRINGS_EN.translationErrorMsg;
      setToastMessage(msg);
      window.setTimeout(() => {
        setToastMessage((prev) => (prev === msg ? '' : prev));
      }, 3400);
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
        if (!cancelled) notifyTranslationError();
      } finally {
        if (!cancelled) {
          setIsTranslating(false);
        }
      }
    };

    void runTranslation();

    return () => {
      cancelled = true;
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

    return {
      ...base,
      storeName: translatedContent['design.storeName'] || base.storeName,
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
      { key: 'bedsheet' as CategoryKey, label: t.catBedsheet },
    ],
    [t],
  );

  const runwayCraftItems = useMemo(() => {
    const customList = (localizedDesign.runwayMessages || [])
      .map((m) => m.trim())
      .filter(Boolean);
    if (customList.length > 0) return customList;
    return [
      t.runwayStrip1,
      t.runwayStrip2,
      t.runwayStrip3,
      t.runwayStrip4,
      t.runwayStrip5,
    ];
  }, [localizedDesign.runwayMessages, t]);

  const runwayDurations = useMemo(() => {
    const spd = localizedDesign.runwaySpeed || 'normal';
    if (spd === 'slow') return { track1: '54s', track2: '64s' };
    if (spd === 'fast') return { track1: '22s', track2: '28s' };
    return { track1: '36s', track2: '44s' };
  }, [localizedDesign.runwaySpeed]);

  const detailProduct = useMemo(
    () =>
      detailProductId
        ? localizedProducts.find((p) => p.id === detailProductId) || null
        : null,
    [detailProductId, localizedProducts],
  );

  // Sync URL query params & SEO head tags for deep-linking and search indexing
  useEffect(() => {
    try {
      const params = new URLSearchParams();
      if (detailProductId) {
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
    const queryText = searchQuery.trim().toLowerCase();

    const list = localizedProducts.filter((product) => {
      const matchesCategory =
        selectedCategory === 'all' || product.category === selectedCategory;

      if (!matchesCategory) return false;
      if (!queryText) return true;

      const searchable = [
        product.name,
        product.categoryLabel,
        product.subCategory,
        product.shortDescription,
        product.fabric,
        product.englishKeywords,
      ]
        .join(' ')
        .toLowerCase();

      return searchable.includes(queryText);
    });

    if (sortOrder === 'price-asc') {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortOrder === 'price-desc') {
      return [...list].sort((a, b) => b.price - a.price);
    }
    return list;
  }, [localizedProducts, selectedCategory, searchQuery, sortOrder]);

  const showToast = (msg: string) => {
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
    () => getThemeStyleVars(activeDesign),
    [activeDesign],
  );

  const isRtl =
    isRtlLanguage(selectedLang.code) || isRtlLanguage(selectedLang.promptName);

  const servicePromises = [
    { title: t.promise1Title, desc: t.promise1Desc },
    { title: t.promise2Title, desc: t.promise2Desc },
    { title: t.promise3Title, desc: t.promise3Desc },
    { title: t.promise4Title, desc: t.promise4Desc },
  ];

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

        {/* Subtle Viewport Brand Logo Watermark Visible Across All Sections */}
        <BrandWatermark isDark={isDarkColor(activeDesign.canvasColor)} />

        {/* Top Couture Gold Scroll Reading Bar */}
        <ScrollProgressLine />

        {/* Top Luxury Moving Announcement Banner + Prominent Universal Language Translator */}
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
          onSelectLanguage={(opt) => setSelectedLang(opt)}
        />

        {/* Strict 3-Zone Header */}
        <Header
          storeName={localizedDesign.storeName}
          cartCount={totalCartCount}
          unusedCouponCount={unusedCouponCount}
          isLoggedIn={Boolean(user && user.emailVerified)}
          langCode={selectedLang.code}
          t={t}
          onOpenCart={() => setIsCartOpen(true)}
          onOpenProfile={() => {
            setProfileInitialTab('profile');
            setIsProfileOpen(true);
          }}
          onSelectCategoryJump={handleSelectCategoryJump}
          onJumpToAdvisor={() => scrollToSection('style-advisor')}
        />

        <main className="flex-1">
          {/* Section 1: Luxury Editorial Hero Showcase with Couture Typography & Parallax Frame */}
          <section
            className="border-b overflow-hidden"
            style={{
              background: 'var(--brand-hero-bg)',
              borderColor: 'var(--brand-border, #D9CDB8)',
            }}
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
                <div className="lg:col-span-5 flex flex-col justify-center py-2">
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, ease: LUXURY_EASE }}
                    className="inline-flex items-center gap-2.5 mb-3"
                  >
                    <BrandLogo size="xs" alt={localizedDesign.storeName} />
                    <p
                      className="text-sm font-semibold"
                      style={{ color: 'var(--brand-gold, #A67C33)' }}
                    >
                      {localizedDesign.heroEyebrow}
                    </p>
                  </motion.div>

                  {/* Masked Kinetic Headline */}
                  <CoutureHeadline
                    text={localizedDesign.heroTitle}
                    className="text-4xl sm:text-5xl lg:text-[50px] font-bold leading-[1.12] mb-4 text-balance"
                  />

                  {/* Animated Cycling Heritage Weave Phrase */}
                  <EditorialWordCycle
                    label={t.heroCraftLabel}
                    phrases={runwayCraftItems}
                  />

                  <motion.p
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.72, delay: 0.35, ease: LUXURY_EASE }}
                    className="text-base sm:text-lg leading-relaxed mb-7 max-w-lg"
                    style={{ color: 'var(--brand-muted, #57534E)' }}
                  >
                    {localizedDesign.heroSubtitle}
                  </motion.p>

                  <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.72, delay: 0.48, ease: LUXURY_EASE }}
                    className="flex flex-wrap items-center gap-3.5"
                  >
                    <motion.button
                      type="button"
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => scrollToSection('catalog')}
                      style={{
                        backgroundColor: 'var(--brand-accent, #7A1C32)',
                        color: 'var(--brand-accent-ink, #FFFFFF)',
                      }}
                      className="inline-flex items-center gap-2 px-6 py-3 min-h-[44px] hover:opacity-90 text-sm font-semibold rounded-lg transition-opacity whitespace-nowrap cursor-pointer shadow-sm"
                    >
                      <span>{t.exploreCollection}</span>
                      <ArrowDown className="w-4 h-4" />
                    </motion.button>
                    <motion.button
                      type="button"
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => scrollToSection('style-advisor')}
                      style={{
                        backgroundColor: 'var(--brand-card, #FAF6EE)',
                        color: 'var(--brand-ink, #1C1917)',
                        borderColor: 'var(--brand-border, #D9CDB8)',
                      }}
                      className="inline-flex items-center px-5 py-3 min-h-[44px] border hover:opacity-85 text-sm font-medium rounded-lg transition-opacity whitespace-nowrap cursor-pointer"
                    >
                      {t.getStyleAdvice}
                    </motion.button>
                  </motion.div>
                </div>

                {/* Right Parallax Atelier Hero Image with Curtain Clip-Path Reveal */}
                <div className="lg:col-span-7">
                  <AtelierParallaxImage
                    src={localizedDesign.heroImage}
                    alt={localizedDesign.storeName}
                    captionTitle={t.heroCaptionTitle}
                    captionSub={t.heroCaptionSub}
                  />
                </div>
              </div>

              {/* Full-width 4-column Service Strip below Hero with staggered reveal */}
              <div
                className="mt-10 pt-6 border-t grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 text-base"
                style={{ borderColor: 'var(--brand-border, #D9CDB8)' }}
              >
                {servicePromises.map((item, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{
                      duration: 0.55,
                      delay: idx * 0.08,
                      ease: LUXURY_EASE,
                    }}
                  >
                    <p className="font-bold text-[15px] sm:text-base">{item.title}</p>
                    <p
                      className="text-sm mt-1 leading-snug"
                      style={{ color: 'var(--brand-muted, #57534E)' }}
                    >
                      {item.desc}
                    </p>
                  </motion.div>
                ))}
              </div>
            </div>
          </section>

          {/* Dual-Track Craftsmanship Runway Ticker (Editable via Admin Panel) */}
          {localizedDesign.runwayEnabled !== false && runwayCraftItems.length > 0 && (
            <section
              aria-label="Heritage Craftsmanship Runway"
              className="bg-[#171310] text-[#F5EFE6] border-b border-[#D4AF37]/30 py-3.5 overflow-hidden select-none"
            >
              <div className="space-y-1.5">
                {/* Track 1: Forward */}
                <div
                  className="animate-luxury-marquee items-center whitespace-nowrap"
                  style={{ '--marquee-duration': runwayDurations.track1 } as CSSProperties}
                >
                  {[0, 1].map((dupIdx) => (
                    <div key={dupIdx} className="inline-flex items-center shrink-0">
                      {runwayCraftItems.map((craft, i) => (
                        <span
                          key={`t1-${dupIdx}-${i}`}
                          className="inline-flex items-center"
                        >
                          <span className="text-sm sm:text-base font-medium px-5 text-[#F5EFE6]">
                            {craft}
                          </span>
                          <span
                            aria-hidden="true"
                            className="text-[#D4AF37] text-xs"
                          >
                            ◆
                          </span>
                        </span>
                      ))}
                    </div>
                  ))}
                </div>

                {/* Track 2: Reverse */}
                <div
                  className="animate-luxury-marquee-reverse items-center whitespace-nowrap opacity-85"
                  style={{ '--marquee-duration': runwayDurations.track2 } as CSSProperties}
                >
                  {[0, 1].map((dupIdx) => (
                    <div key={dupIdx} className="inline-flex items-center shrink-0">
                      {[
                        localizedDesign.storeName,
                        ...runwayCraftItems.slice().reverse(),
                      ].map((craft, i) => (
                        <span
                          key={`t2-${dupIdx}-${i}`}
                          className="inline-flex items-center"
                        >
                          <span className="text-xs sm:text-sm font-medium px-5 text-[#D4AF37]">
                            {craft}
                          </span>
                          <span
                            aria-hidden="true"
                            className="text-[#D4AF37]/70 text-xs"
                          >
                            ✦
                          </span>
                        </span>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* Section 2: Product Catalog & Filters */}
          <section id="catalog" className="py-14 lg:py-16">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              {/* Catalog Header + Search + Sort */}
              <EditorialReveal className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
                <div>
                  <h2 className="text-3xl sm:text-4xl font-bold mb-1.5">
                    {t.catalogTitle}
                  </h2>
                  <p
                    className="text-base tabular-nums"
                    style={{ color: 'var(--brand-muted, #57534E)' }}
                  >
                    {t.catalogCountPrefix}{' '}
                    {formatCount(filteredProducts.length, selectedLang.code)}{' '}
                    {t.catalogCountSuffix}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
                  {/* Search Input */}
                  <div className="relative flex-1 sm:w-64">
                    <Search
                      className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      style={{ color: 'var(--brand-muted, #57534E)' }}
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t.searchPlaceholder}
                      aria-label={t.searchPlaceholder}
                      style={{
                        backgroundColor: 'var(--brand-card, #FAF6EE)',
                        borderColor: 'var(--brand-border, #D9CDB8)',
                        color: 'var(--brand-ink, #1C1917)',
                      }}
                      className="w-full pl-10 pr-9 py-2.5 min-h-[42px] text-sm border rounded-lg focus:outline-none"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 opacity-70 hover:opacity-100 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Sort Select */}
                  <select
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value as SortOrder)}
                    aria-label="Sort products"
                    style={{
                      backgroundColor: 'var(--brand-card, #FAF6EE)',
                      borderColor: 'var(--brand-border, #D9CDB8)',
                      color: 'var(--brand-ink, #1C1917)',
                    }}
                    className="px-3.5 py-2.5 min-h-[42px] text-sm border rounded-lg focus:outline-none cursor-pointer"
                  >
                    <option value="featured">{t.sortFeatured}</option>
                    <option value="price-asc">{t.sortPriceAsc}</option>
                    <option value="price-desc">{t.sortPriceDesc}</option>
                  </select>
                </div>
              </EditorialReveal>

              {/* Category Segmented Filter Tabs with Sliding layoutId Pill */}
              <EditorialReveal delay={0.08}>
                <div
                  role="tablist"
                  aria-label="Category filter"
                  style={{ borderColor: 'var(--brand-border, #D9CDB8)' }}
                  className="flex flex-wrap items-center gap-2 mb-8 pb-4 border-b"
                >
                  {localizedCategories.map((cat) => {
                    const isActive = selectedCategory === cat.key;
                    return (
                      <button
                        key={cat.key}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setSelectedCategory(cat.key)}
                        style={
                          isActive
                            ? {
                                color: 'var(--brand-accent-ink, #FFFFFF)',
                                borderColor: 'var(--brand-accent, #7A1C32)',
                              }
                            : {
                                backgroundColor: 'var(--brand-card, #FAF6EE)',
                                color: 'var(--brand-muted, #57534E)',
                                borderColor: 'var(--brand-border, #D9CDB8)',
                              }
                        }
                        className="relative px-4 py-2 min-h-[40px] text-sm font-medium border rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer overflow-hidden"
                      >
                        {isActive && (
                          <motion.span
                            layoutId="catalog-tab-pill"
                            transition={{
                              type: 'spring',
                              stiffness: 340,
                              damping: 30,
                            }}
                            style={{
                              backgroundColor: 'var(--brand-accent, #7A1C32)',
                            }}
                            className="absolute inset-0 z-0"
                          />
                        )}
                        <span className="relative z-10">{cat.label}</span>
                      </button>
                    );
                  })}
                </div>
              </EditorialReveal>

              {/* Animated Product Grid */}
              {filteredProducts.length === 0 ? (
                <EditorialReveal
                  className="py-16 text-center border rounded-xl"
                >
                  <div
                    style={{
                      backgroundColor: 'var(--brand-card, #FAF6EE)',
                      borderColor: 'var(--brand-border, #D9CDB8)',
                    }}
                    className="py-10 px-4 rounded-xl"
                  >
                    <p className="font-display text-lg font-semibold mb-2">
                      {t.emptyTitle}
                    </p>
                    <p
                      className="text-sm mb-5"
                      style={{ color: 'var(--brand-muted, #57534E)' }}
                    >
                      {t.emptySubtitle}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('all');
                        setSearchQuery('');
                      }}
                      style={{
                        backgroundColor: 'var(--brand-accent, #7A1C32)',
                        color: 'var(--brand-accent-ink, #FFFFFF)',
                      }}
                      className="px-5 py-2.5 min-h-[42px] text-sm font-medium rounded-lg transition-opacity hover:opacity-90 cursor-pointer"
                    >
                      {t.viewAllProducts}
                    </button>
                  </div>
                </EditorialReveal>
              ) : (
                <motion.div
                  layout
                  className={`grid gap-7 ${
                    GRID_COLUMNS_CLASS[activeDesign.gridColumns] ||
                    GRID_COLUMNS_CLASS[3]
                  }`}
                >
                  <AnimatePresence mode="popLayout">
                    {filteredProducts.map((product, idx) => (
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
                      />
                    ))}
                  </AnimatePresence>
                </motion.div>
              )}
            </div>
          </section>

          {/* Section 3: Member Profile & Quiz Rewards Showcase with 3D Interactive Atelier Pass */}
          <section
            id="quiz-rewards"
            className="py-14 border-t"
            style={{
              borderColor: 'var(--brand-border, #D9CDB8)',
              backgroundColor: 'var(--brand-card-alt, #EFE6D8)',
            }}
          >
            <EditorialReveal className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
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

        <Footer
          storeName={localizedDesign.storeName}
          storeAddress={localizedDesign.storeAddress}
          storePhone={localizedDesign.storePhone}
          storeEmail={localizedDesign.storeEmail}
          whatsappNumber={localizedDesign.whatsappNumber}
          t={t}
          onSelectCategoryJump={handleSelectCategoryJump}
        />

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
          localizedProducts={localizedProducts}
          langCode={selectedLang.code}
          t={t}
          user={user}
          userProfile={userProfile}
          userCoupons={userCoupons}
          onOpenProfile={(tab) => {
            setProfileInitialTab(tab || 'profile');
            setIsCartOpen(false);
            setIsProfileOpen(true);
          }}
          onClose={() => setIsCartOpen(false)}
          onUpdateQuantity={handleUpdateQuantity}
          onRemoveItem={handleRemoveItem}
          onClearCart={handleClearCart}
        />

        {/* Customer Profile, Quiz & Coupon Wallet Drawer (also houses Admin access strictly for verified owner) */}
        <CustomerProfileDrawer
          isOpen={isProfileOpen}
          onClose={() => setIsProfileOpen(false)}
          user={user}
          isAdmin={isAdmin}
          profile={userProfile}
          quizzes={localizedQuizzes}
          coupons={userCoupons}
          orders={userOrders}
          langCode={selectedLang.code}
          t={t}
          initialTab={profileInitialTab}
          onOpenCart={() => setIsCartOpen(true)}
          onOpenAdminStudio={() => setIsAdminOpen(true)}
        />

        {/* Owner-only Admin Studio Drawer: only accessible from inside verified Admin Profile */}
        {user && isAdmin && (
          <Suspense fallback={null}>
            <AdminPanelDrawer
              isOpen={isAdminOpen}
              onClose={() => setIsAdminOpen(false)}
              user={user}
              isAdmin={isAdmin}
              mainOwnerEmail={mainOwnerEmail}
              adminEmails={adminEmails}
              products={adminProducts}
              publishedDesign={publishedDesign}
              draftDesign={draftDesign}
              orders={orders}
              purchaseEntries={purchaseEntries}
              reviews={adminReviews}
              visitorCount={visitorCount}
              quizzes={adminQuizzes}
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

        {/* Animated Cart Feedback Toast */}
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
              className="fixed bottom-5 right-5 z-40 flex items-center gap-3 px-4 py-3 bg-[#171310] text-[#F5EFE6] text-sm rounded-lg shadow-lg border border-[#D4AF37]/30"
            >
              <Check className="w-4 h-4 text-[#86EFAC] shrink-0" />
              <span>{toastMessage}</span>
              <button
                type="button"
                onClick={() => setIsCartOpen(true)}
                className="text-xs font-semibold underline underline-offset-4 text-[#D4AF37] hover:text-white whitespace-nowrap cursor-pointer"
              >
                {t.viewCart}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
