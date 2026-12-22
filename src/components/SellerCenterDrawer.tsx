import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { signOut, type User } from 'firebase/auth';
import { copyTextSafe, signInWithGoogleSafe } from '../lib/authHelpers';
import {
  AlertCircle,
  BadgeCheck,
  BarChart3,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Flame,
  ImagePlus,
  Loader2,
  Lock,
  LogOut,
  Package,
  Pencil,
  Percent,
  Phone,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  Store,
  Trash2,
  TrendingUp,
  Truck,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import {
  AVAILABLE_STUDIO_IMAGES,
  CATEGORIES,
  KIDS_AGE_GROUPS,
  formatBDT,
} from '../data/products';
import {
  formatScheduleWindow,
  getCampaignPhase,
  getQuizPhase,
} from '../lib/campaigns';
import { auth, googleProvider } from '../lib/firebase';
import { uploadProductImageFromDevice } from '../lib/imageUpload';
import {
  computeEffectiveLedgerStatus,
  deleteProductFromFirestore,
  saveProductToFirestore,
  saveSellerProfileToFirestore,
  subscribeMySellerLedgers,
  subscribeMySellerProfile,
  subscribeSellerOrders,
  subscribeSellerProducts,
  toggleSellerCampaignOptIn,
  upsertSellerLedgerOnReadyToShip,
} from '../lib/storeSync';
import type {
  CategoryKey,
  DiscountCampaign,
  Product,
  QuizPublic,
  SellerLedgerEntry,
  SellerProfile,
  StoredOrder,
} from '../types/store';
import { sanitizeSafeTel } from '../lib/urlSafety';
import { BrandLogo } from './BrandLogo';
import { LUXURY_EASE } from './MotionPrimitives';
import { ResilientImage } from './ResilientImage';
import { SellerPromoCodesCard } from './seller/SellerPromoCodesCard';

interface SellerCenterDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  langCode: string;
  storeName?: string;
  campaigns?: DiscountCampaign[];
  quizzes?: QuizPublic[];
  commissionRate?: number;
  onSelectSeller?: (sellerId: string) => void;
}

type SellerTab = 'overview' | 'products' | 'orders' | 'payouts' | 'offers' | 'shop';
type ProductFilterStatus = 'all' | 'live' | 'draft' | 'out';

const PRODUCT_CATEGORIES = CATEGORIES.filter((c) => c.key !== 'all') as {
  key: Exclude<CategoryKey, 'all'>;
  label: string;
}[];

const STOCK_OPTIONS: { value: string; label: string }[] = [
  { value: 'In Stock', label: 'স্টকে আছে' },
  { value: 'Low Stock', label: 'অল্প স্টক' },
  { value: 'Out of Stock', label: 'স্টক শেষ' },
];

const ORDER_STATUS_META: Record<
  string,
  { label: string; color: string; bg: string; border: string }
> = {
  'নতুন অর্ডার': {
    label: 'নতুন অর্ডার',
    color: '#92400E',
    bg: '#FEF3C7',
    border: '#FCD34D',
  },
  'প্রসেসিং': {
    label: 'প্রসেসিং',
    color: '#6D28D9',
    bg: '#F5F3FF',
    border: '#DDD6FE',
  },
  'ডেলিভারির পথে': {
    label: 'ডেলিভারির পথে',
    color: '#0369A1',
    bg: '#F0F9FF',
    border: '#BAE6FD',
  },
  'সম্পন্ন': {
    label: 'সম্পন্ন',
    color: '#15803D',
    bg: '#F0FDF4',
    border: '#86EFAC',
  },
  'বাতিল': {
    label: 'বাতিল',
    color: '#B91C1C',
    bg: '#FEF2F2',
    border: '#FECACA',
  },
};

function getOrderStatusMeta(status: string) {
  return (
    ORDER_STATUS_META[status] || {
      label: status || 'অজানা',
      color: '#374151',
      bg: '#F3F4F6',
      border: '#D1D5DB',
    }
  );
}

function isOutOfStock(stockStatus: string | undefined): boolean {
  const s = (stockStatus || '').toLowerCase();
  return s.includes('out') || s.includes('শেষ') || s.includes('নেই');
}

function isLowStock(stockStatus: string | undefined): boolean {
  const s = (stockStatus || '').toLowerCase();
  return s.includes('low') || s.includes('অল্প') || s.includes('সীমিত');
}

function normalizeStockValue(stockStatus: string | undefined): string {
  if (isOutOfStock(stockStatus)) return 'Out of Stock';
  if (isLowStock(stockStatus)) return 'Low Stock';
  return 'In Stock';
}

function formatOrderTimestamp(order: StoredOrder): string {
  if (order.createdAt) return order.createdAt;
  if (order.createdAtMs) {
    try {
      return new Date(order.createdAtMs).toLocaleDateString('bn-BD', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return new Date(order.createdAtMs).toLocaleDateString();
    }
  }
  return '';
}

function ProgressBarSvg({ pct, fill }: { pct: number; fill: string }) {
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
  return (
    <svg
      className="w-full h-2 rounded overflow-hidden block"
      viewBox="0 0 100 8"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <rect x="0" y="0" width="100" height="8" fill="#F3F4F6" />
      {clamped > 0 && <rect x="0" y="0" width={clamped} height="8" fill={fill} />}
    </svg>
  );
}

export function SellerCenterDrawer({
  isOpen,
  onClose,
  user,
  langCode,
  storeName = 'Mallika Fashion House A to Z',
  campaigns = [],
  quizzes = [],
  commissionRate = 10,
  onSelectSeller,
}: SellerCenterDrawerProps) {
  const [seller, setSeller] = useState<SellerProfile | null>(null);
  const [sellerLoaded, setSellerLoaded] = useState(false);
  const [myProducts, setMyProducts] = useState<Product[]>([]);
  const [myOrders, setMyOrders] = useState<StoredOrder[]>([]);
  // সেলারের নিজস্ব লেজার (কমিশন, ৭ দিনের কাউন্টডাউন ও পেআউট তথ্য)
  const [myLedgers, setMyLedgers] = useState<SellerLedgerEntry[]>([]);
  const [shippingOrderDocId, setShippingOrderDocId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<SellerTab>('overview');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [savingShop, setSavingShop] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [togglingCampaignId, setTogglingCampaignId] = useState<string | null>(null);

  // Inventory filter & inline controls
  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState<'all' | CategoryKey>('all');
  const [productStatusFilter, setProductStatusFilter] = useState<ProductFilterStatus>('all');
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Orders filter controls
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');

  const handleToggleCampaignOptIn = async (campaign: DiscountCampaign) => {
    if (!user?.uid || !seller) return;
    const currentIds = Array.isArray(seller.optedInCampaignIds)
      ? seller.optedInCampaignIds
      : [];
    const currentlyOptedIn = currentIds.includes(campaign.id);
    const nextOptIn = !currentlyOptedIn;

    setTogglingCampaignId(campaign.id);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const nextIds = await toggleSellerCampaignOptIn(
        user.uid,
        currentIds,
        campaign.id,
        nextOptIn,
      );
      setSeller((prev) => (prev ? { ...prev, optedInCampaignIds: nextIds } : prev));
      setStatusMsg(
        nextOptIn
          ? `"${campaign.title}" অফারে আপনার শপ যুক্ত হয়েছে! আপনার প্রকাশিত পণ্যে ${campaign.discountPercent}% ছাড় দেখা যাবে।`
          : `"${campaign.title}" অফার থেকে আপনার শপ সরানো হয়েছে।`,
      );
    } catch {
      setErrorMsg('অফারের সেটিংস আপডেট করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setTogglingCampaignId(null);
    }
  };

  // সেলার "Ready to Ship" বাটনে ক্লিক করলে Steadfast API কল ও লেজার রেকর্ড তৈরি
  const handleReadyToShip = async (order: StoredOrder) => {
    if (!user || !seller) return;
    const myItems = order.items.filter((i) => i.sellerId === user.uid);
    const orderShare = myItems.reduce((sum, i) => sum + i.lineTotal, 0);
    setShippingOrderDocId(order.docId);
    setErrorMsg('');
    try {
      const idToken = await user.getIdToken();
      const resp = await fetch('/api/seller/ready-to-ship', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          orderId: order.orderId,
          recipientName: order.customerName,
          recipientPhone: order.phone,
          recipientAddress: order.address,
          pickupAddress: seller.address,
          sellerName: seller.shopName,
          codAmount: order.paymentMethod.toLowerCase().includes('cash') ? orderShare : 0,
          note: `${myItems.length} item(s)`,
        }),
      });
      const json = (await resp.json()) as {
        ok?: boolean;
        courierName?: string;
        trackingCode?: string;
        consignmentId?: string;
        defaultCommissionPercent?: number;
        message?: string;
        error?: string;
      };
      if (!resp.ok || !json.ok) {
        setErrorMsg(json.error || 'Steadfast বুকিং ব্যর্থ হয়েছে।');
        return;
      }

      await upsertSellerLedgerOnReadyToShip({
        orderDocId: order.docId,
        orderId: order.orderId,
        sellerId: user.uid,
        sellerName: seller.shopName,
        customerName: order.customerName,
        customerPhone: order.phone,
        grossAmount: orderShare,
        commissionRate: commissionRate ?? json.defaultCommissionPercent ?? 10,
        courierName: json.courierName || 'Steadfast',
        trackingCode: json.trackingCode || `PENDING-${order.orderId}`,
        consignmentId: json.consignmentId || '',
        pickupAddress: seller.address,
      });

      setStatusMsg(
        json.message ||
          `অর্ডার #${order.orderId} Ready to Ship হয়েছে! রাইডার আপনার ঠিকানা থেকে পার্সেল সংগ্রহ করবেন।`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ready to Ship আপডেট করা যায়নি।');
    } finally {
      setShippingOrderDocId(null);
    }
  };

  // Shop registration / profile form
  const [shopName, setShopName] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [categoryFocus, setCategoryFocus] = useState<CategoryKey>('saree-threepiece');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [logoUrl, setLogoUrl] = useState('');

  // Seller product editor state
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [pName, setPName] = useState('');
  const [pCategory, setPCategory] = useState<Exclude<CategoryKey, 'all'>>('saree-threepiece');
  const [pSubCategory, setPSubCategory] = useState('');
  const [pPrice, setPPrice] = useState('');
  const [pOriginalPrice, setPOriginalPrice] = useState('');
  const [pCostPrice, setPCostPrice] = useState('');
  const [pStockStatus, setPStockStatus] = useState('In Stock');
  const [pImage, setPImage] = useState(AVAILABLE_STUDIO_IMAGES[1].url);
  const [pShortDesc, setPShortDesc] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pFabric, setPFabric] = useState('খাঁটি সুতি / মানসম্মত উপাদান');
  const [pSizes, setPSizes] = useState('S, M, L, XL');
  const [pColorName, setPColorName] = useState('ডিফল্ট');
  const [pColorHex, setPColorHex] = useState('#F85606');
  const [pAgeGroup, setPAgeGroup] = useState('');
  const [pIsFlashDeal, setPIsFlashDeal] = useState(false);
  const [pPublished, setPPublished] = useState(true);
  const [savingProduct, setSavingProduct] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const userUid = user?.uid ?? null;
  const userEmailVerified = Boolean(user?.emailVerified);

  useEffect(() => {
    if (!isOpen || !userUid || !userEmailVerified) {
      setSeller(null);
      setSellerLoaded(false);
      setMyProducts([]);
      setMyOrders([]);
      return;
    }
    const unsub = subscribeMySellerProfile(
      userUid,
      (profile) => {
        setSeller(profile);
        setSellerLoaded(true);
        if (profile) {
          setShopName(profile.shopName);
          setTagline(profile.tagline || '');
          setDescription(profile.description || '');
          setCategoryFocus(profile.categoryFocus);
          setPhone(profile.phone);
          setAddress(profile.address);
          setLogoUrl(profile.logoUrl || '');
        }
      },
      (err) => {
        setSellerLoaded(true);
        setErrorMsg(err.message);
      },
    );
    return () => unsub();
  }, [isOpen, userUid, userEmailVerified]);

  useEffect(() => {
    if (!isOpen || !userUid || !userEmailVerified || seller?.status !== 'approved') {
      setMyProducts([]);
      setMyOrders([]);
      return;
    }
    const unsubProducts = subscribeSellerProducts(
      userUid,
      setMyProducts,
      (err) => {
        console.warn('Seller products subscription issue:', err.message);
        setErrorMsg('আপনার পণ্য লোড করতে সাময়িক সমস্যা হচ্ছে।');
      },
    );
    const unsubOrders = subscribeSellerOrders(
      userUid,
      setMyOrders,
      (err) => {
        console.warn('Seller orders subscription issue:', err.message);
        setErrorMsg('আপনার অর্ডার লোড করতে সাময়িক সমস্যা হচ্ছে।');
      },
    );
    const unsubLedgers = subscribeMySellerLedgers(
      userUid,
      setMyLedgers,
      (err) => {
        console.warn('Seller ledger subscription issue:', err.message);
      },
    );
    return () => {
      unsubProducts();
      unsubOrders();
      unsubLedgers();
    };
  }, [isOpen, userUid, userEmailVerified, seller?.status]);

  const showToast = (msg: string) => {
    setErrorMsg('');
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg((prev) => (prev === msg ? '' : prev)), 4000);
  };

  const handleCopyText = async (value: string, label: string) => {
    const ok = await copyTextSafe(value);
    if (ok) {
      setCopiedId(value);
      showToast(`${label} কপি হয়েছে: ${value}`);
      window.setTimeout(() => setCopiedId((prev) => (prev === value ? null : prev)), 2000);
    } else {
      setErrorMsg('কপি করা যায়নি।');
    }
  };

  const handleGoogleLogin = async () => {
    setAuthLoading(true);
    setErrorMsg('');
    try {
      const result = await signInWithGoogleSafe(auth, googleProvider);
      if (!result.ok && !result.silent) {
        setErrorMsg(result.message || 'Google লগইন করা যায়নি।');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setActiveTab('overview');
      setShowProductForm(false);
      setEditingProduct(null);
      showToast('আপনি সফলভাবে সাইন আউট করেছেন।');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'সাইন আউট করা যায়নি।');
    }
  };

  const handleShopSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (shopName.trim().length < 2) {
      setErrorMsg('শপের নাম লিখুন (কমপক্ষে ২ অক্ষর)।');
      return;
    }
    if (phone.trim().length < 6) {
      setErrorMsg('সঠিক মোবাইল নম্বর লিখুন।');
      return;
    }
    if (address.trim().length < 4) {
      setErrorMsg('ব্যবসার পূর্ণ ঠিকানা লিখুন।');
      return;
    }
    setSavingShop(true);
    setErrorMsg('');
    try {
      await saveSellerProfileToFirestore(
        user.uid,
        user.email || '',
        {
          shopName,
          tagline,
          description,
          categoryFocus,
          phone,
          address,
          logoUrl,
        },
        Boolean(seller),
      );
      showToast(
        seller
          ? 'আপনার শপের তথ্য আপডেট হয়েছে।'
          : 'আবেদন জমা হয়েছে! অ্যাডমিন অনুমোদন করলে আপনি পণ্য যোগ করতে পারবেন।',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'শপের তথ্য সংরক্ষণ করা যায়নি।');
    } finally {
      setSavingShop(false);
    }
  };

  const handleUploadImage = async (
    files: FileList | null,
    target: 'logo' | 'product',
  ) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setErrorMsg('');
    try {
      const url = await uploadProductImageFromDevice(files[0]);
      if (target === 'logo') setLogoUrl(url);
      else setPImage(url);
      showToast('ছবি সফলভাবে আপলোড হয়েছে।');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ছবি আপলোড করা যায়নি।');
    } finally {
      setUploading(false);
    }
  };

  const resetProductForm = () => {
    setEditingProduct(null);
    setPName('');
    setPCategory(
      seller?.categoryFocus && seller.categoryFocus !== 'all'
        ? seller.categoryFocus
        : 'saree-threepiece',
    );
    setPSubCategory('');
    setPPrice('');
    setPOriginalPrice('');
    setPCostPrice('');
    setPStockStatus('In Stock');
    setPImage(AVAILABLE_STUDIO_IMAGES[1].url);
    setPShortDesc('');
    setPDesc('');
    setPFabric('খাঁটি সুতি / মানসম্মত উপাদান');
    setPSizes('S, M, L, XL');
    setPColorName('ডিফল্ট');
    setPColorHex('#F85606');
    setPAgeGroup('');
    setPIsFlashDeal(false);
    setPPublished(true);
  };

  const startEditProduct = (product: Product) => {
    setEditingProduct(product);
    setPName(product.name);
    setPCategory(product.category);
    setPSubCategory(product.subCategory);
    setPPrice(String(product.price));
    setPOriginalPrice(product.originalPrice ? String(product.originalPrice) : '');
    setPCostPrice(
      typeof product.costPrice === 'number' && Number.isFinite(product.costPrice)
        ? String(product.costPrice)
        : '',
    );
    setPStockStatus(normalizeStockValue(product.stockStatus));
    setPImage(product.image);
    setPShortDesc(product.shortDescription);
    setPDesc(product.description);
    setPFabric(product.fabric);
    setPSizes(product.sizes.join(', '));
    setPColorName(product.colors[0]?.name || 'ডিফল্ট');
    setPColorHex(product.colors[0]?.hex || '#F85606');
    setPAgeGroup(product.ageGroup || '');
    setPIsFlashDeal(Boolean(product.isFlashDeal));
    setPPublished(product.published !== false);
    setActiveTab('products');
    setShowProductForm(true);
  };

  const handleProductSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !seller || seller.status !== 'approved') return;
    const priceNum = Number(pPrice);
    if (pName.trim().length < 2) {
      setErrorMsg('পণ্যের নাম লিখুন।');
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum < 1) {
      setErrorMsg('সঠিক বিক্রয় মূল্য লিখুন।');
      return;
    }

    const catObj = PRODUCT_CATEGORIES.find((c) => c.key === pCategory);
    const id = editingProduct?.id || `sl-${user.uid.slice(0, 6)}-${Date.now()}`;
    const sizesArr = pSizes
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const originalPriceNum = Number(pOriginalPrice);
    const trimmedCost = pCostPrice.trim();
    const parsedCost = trimmedCost !== '' ? Number(trimmedCost) : NaN;
    const validCostPrice =
      Number.isFinite(parsedCost) && parsedCost >= 0 && parsedCost <= 1000000
        ? Math.round(parsedCost)
        : undefined;

    const product: Product = {
      id,
      name: pName.trim(),
      englishKeywords: `${pName.trim()} ${pSubCategory.trim()} ${seller.shopName}`,
      category: pCategory,
      categoryLabel: catObj?.label || 'Other Products',
      subCategory: pSubCategory.trim() || catObj?.label || 'Featured',
      price: Math.round(priceNum),
      originalPrice:
        Number.isFinite(originalPriceNum) && originalPriceNum > priceNum
          ? Math.round(originalPriceNum)
          : undefined,
      costPrice: validCostPrice,
      image: pImage.trim() || AVAILABLE_STUDIO_IMAGES[1].url,
      galleryImages: editingProduct?.galleryImages,
      shortDescription: pShortDesc.trim() || pName.trim(),
      description: pDesc.trim() || pShortDesc.trim() || pName.trim(),
      fabric: pFabric.trim() || 'মানসম্মত উপাদান',
      careNote: editingProduct?.careNote || 'বিক্রেতার নির্দেশনা অনুযায়ী ব্যবহার ও যত্ন নিন।',
      sizes: sizesArr.length > 0 ? sizesArr.slice(0, 10) : ['স্ট্যান্ডার্ড'],
      colors: [{ name: pColorName.trim() || 'ডিফল্ট', hex: pColorHex }],
      stockStatus: pStockStatus,
      featuredTag: editingProduct?.featuredTag,
      published: pPublished,
      sortOrder: editingProduct?.sortOrder ?? 50,
      sellerId: user.uid,
      sellerName: seller.shopName,
      sellerVerified: seller.verified,
      isFlashDeal: pIsFlashDeal,
      ageGroup: pCategory === 'kids' && pAgeGroup ? pAgeGroup : undefined,
    };

    setSavingProduct(true);
    setErrorMsg('');
    try {
      await saveProductToFirestore(product, user.uid, pPublished);
      showToast(editingProduct ? 'পণ্য আপডেট হয়েছে।' : 'নতুন পণ্য মার্কেটপ্লেসে যুক্ত হয়েছে!');
      setShowProductForm(false);
      resetProductForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'পণ্য সংরক্ষণ করা যায়নি।');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleTogglePublished = async (product: Product) => {
    if (!user) return;
    const nextPublished = product.published === false;
    setBusyProductId(product.id);
    setErrorMsg('');
    try {
      await saveProductToFirestore(
        { ...product, published: nextPublished },
        user.uid,
        nextPublished,
      );
      showToast(nextPublished ? 'পণ্যটি লাইভ করা হয়েছে।' : 'পণ্যটি ড্রাফট করা হয়েছে।');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'স্ট্যাটাস পরিবর্তন করা যায়নি।');
    } finally {
      setBusyProductId(null);
    }
  };

  const handleStockChange = async (product: Product, nextStock: string) => {
    if (!user) return;
    setBusyProductId(product.id);
    setErrorMsg('');
    try {
      await saveProductToFirestore(
        { ...product, stockStatus: nextStock },
        user.uid,
        product.published !== false,
      );
      showToast('স্টক স্ট্যাটাস আপডেট হয়েছে।');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'স্টক স্ট্যাটাস আপডেট করা যায়নি।');
    } finally {
      setBusyProductId(null);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    setBusyProductId(product.id);
    setErrorMsg('');
    try {
      await deleteProductFromFirestore(product.id);
      setConfirmDeleteId(null);
      showToast('পণ্যটি ডিলিট করা হয়েছে।');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'পণ্য ডিলিট করা যায়নি।');
    } finally {
      setBusyProductId(null);
    }
  };

  // Analytics derived strictly from seller's live orders & products
  const sellerAnalytics = useMemo(() => {
    const uid = user?.uid || '';
    const liveCount = myProducts.filter((p) => p.published !== false).length;
    const draftCount = myProducts.filter((p) => p.published === false).length;
    const outCount = myProducts.filter((p) => isOutOfStock(p.stockStatus)).length;
    const flashCount = myProducts.filter((p) => Boolean(p.isFlashDeal)).length;

    let totalRevenue = 0;
    let totalUnits = 0;
    let pendingOrders = 0;
    const statusCounts: Record<string, number> = {
      'নতুন অর্ডার': 0,
      'প্রসেসিং': 0,
      'ডেলিভারির পথে': 0,
      'সম্পন্ন': 0,
      'বাতিল': 0,
    };

    for (const order of myOrders) {
      const share = order.items
        .filter((item) => item.sellerId === uid)
        .reduce((s, i) => s + i.lineTotal, 0);
      const qty = order.items
        .filter((item) => item.sellerId === uid)
        .reduce((s, i) => s + i.quantity, 0);
      if (order.status !== 'বাতিল') {
        totalRevenue += share;
        totalUnits += qty;
      }
      if (order.status === 'নতুন অর্ডার') pendingOrders += 1;
      statusCounts[order.status] = (statusCounts[order.status] || 0) + 1;
    }

    return {
      liveCount,
      draftCount,
      outCount,
      flashCount,
      totalRevenue,
      totalUnits,
      pendingOrders,
      statusCounts,
    };
  }, [myProducts, myOrders, user?.uid]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return myProducts.filter((p) => {
      if (productCategoryFilter !== 'all' && p.category !== productCategoryFilter) {
        return false;
      }
      if (productStatusFilter === 'live' && p.published === false) return false;
      if (productStatusFilter === 'draft' && p.published !== false) return false;
      if (productStatusFilter === 'out' && !isOutOfStock(p.stockStatus)) return false;
      if (q) {
        const hay = `${p.name} ${p.id} ${p.subCategory} ${p.categoryLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [myProducts, productSearch, productCategoryFilter, productStatusFilter]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return myOrders.filter((order) => {
      if (orderStatusFilter !== 'all' && order.status !== orderStatusFilter) {
        return false;
      }
      if (q) {
        const hay = `${order.orderId} ${order.customerName} ${order.phone} ${order.address}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [myOrders, orderSearch, orderStatusFilter]);

  const filteredOrdersPayout = useMemo(() => {
    const uid = user?.uid || '';
    return filteredOrders.reduce((sum, order) => {
      const share = order.items
        .filter((i) => i.sellerId === uid)
        .reduce((s, i) => s + i.lineTotal, 0);
      return sum + share;
    }, 0);
  }, [filteredOrders, user?.uid]);

  // Live form pricing & profit previews
  const pricePreviewNum = Number(pPrice);
  const origPreviewNum = Number(pOriginalPrice);
  const costPreviewNum = pCostPrice.trim() !== '' ? Number(pCostPrice) : NaN;
  const previewDiscountPct =
    Number.isFinite(pricePreviewNum) &&
    pricePreviewNum > 0 &&
    Number.isFinite(origPreviewNum) &&
    origPreviewNum > pricePreviewNum
      ? Math.round(((origPreviewNum - pricePreviewNum) / origPreviewNum) * 100)
      : 0;
  const previewUnitProfit =
    Number.isFinite(pricePreviewNum) &&
    pricePreviewNum > 0 &&
    Number.isFinite(costPreviewNum) &&
    costPreviewNum >= 0
      ? Math.round(pricePreviewNum - costPreviewNum)
      : null;
  const previewMarginPct =
    previewUnitProfit !== null && pricePreviewNum > 0
      ? Math.round((previewUnitProfit / pricePreviewNum) * 100)
      : null;

  const focusCatLabel =
    categoryFocus === 'all'
      ? 'সব ধরনের পণ্য'
      : PRODUCT_CATEGORIES.find((c) => c.key === categoryFocus)?.label || categoryFocus;

  const statusBreakdownRows = [
    { key: 'নতুন অর্ডার', label: 'নতুন অর্ডার', fill: '#F59E0B' },
    { key: 'প্রসেসিং', label: 'প্রসেসিং', fill: '#7C3AED' },
    { key: 'ডেলিভারির পথে', label: 'ডেলিভারির পথে', fill: '#0284C7' },
    { key: 'সম্পন্ন', label: 'সম্পন্ন', fill: '#16A34A' },
    { key: 'বাতিল', label: 'বাতিল', fill: '#DC2626' },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-[2px] flex justify-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.28, ease: LUXURY_EASE }}
            className="w-full max-w-4xl h-full bg-[#F5F5F5] text-[#212121] flex flex-col shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-label="সেলার সেন্টার"
          >
            {/* Daraz Seller Center Header */}
            <header className="h-16 px-4 sm:px-6 bg-white border-b border-[#E5E7EB] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <BrandLogo size="xs" alt={storeName} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-[#212121] truncate">
                      সেলার সেন্টার
                    </h2>
                    <span className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide rounded bg-[#FFF1EA] text-[#F85606] border border-[#FFD1BA]">
                      Seller Hub
                    </span>
                  </div>
                  <p className="text-xs text-[#757575] truncate">{storeName}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {user && (
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-xs font-medium text-[#525252] cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">সাইন আউট</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="w-9 h-9 rounded-lg border border-[#E5E7EB] bg-[#F5F5F5] hover:bg-[#EAEAEA] flex items-center justify-center cursor-pointer"
                  aria-label="বন্ধ করুন"
                >
                  <X className="w-4 h-4 text-[#212121]" />
                </button>
              </div>
            </header>

            {/* Main Scroll Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
              {statusMsg && (
                <div className="p-3 rounded-lg bg-[#F0FDF4] border border-[#86EFAC] text-sm text-[#166534] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{statusMsg}</span>
                </div>
              )}
              {errorMsg && (
                <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* STATE 1: Not Logged In */}
              {!user ? (
                <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
                  <div className="bg-[#F85606] px-6 py-7 text-white">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                        <Store className="w-6 h-6 text-white" />
                      </div>
                      <div>
                        <h3 className="text-xl font-bold leading-tight">
                          {storeName}-এ আপনার ব্যবসা শুরু করুন
                        </h3>
                        <p className="text-xs sm:text-sm text-white/90 mt-0.5">
                          পেশাদার সেলার ড্যাশবোর্ডে পণ্য, অর্ডার ও আয় এক জায়গা থেকেই পরিচালনা করুন
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="p-6 space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[
                        {
                          title: 'নিজস্ব MallikaMall শপ পেজ',
                          desc: 'লোগো, ট্যাগলাইন ও ভেরিফাইড ব্যাজসহ ক্রেতাদের সামনে আপনার ব্র্যান্ড।',
                        },
                        {
                          title: 'সম্পূর্ণ ইনভেন্টরি ও লাভের হিসাব',
                          desc: 'কেনা দাম, বিক্রয় মূল্য, ছাড়ের % এবং স্টক স্ট্যাটাস রিয়েল-টাইমে নিয়ন্ত্রণ।',
                        },
                        {
                          title: 'ফ্ল্যাশ ডিল ও কিডস জোন সুবিধা',
                          desc: 'পণ্যে ফ্ল্যাশ ডিল এবং বাচ্চাদের বয়স গ্রুপ যোগ করে বিক্রি বাড়ান।',
                        },
                        {
                          title: 'লাইভ অর্ডার ও আয় ট্র্যাকিং',
                          desc: 'প্রতিটি অর্ডারে আপনার শপের আইটেম, ক্রেতার ফোন ও মোট আয় আলাদাভাবে দেখুন।',
                        },
                      ].map((benefit) => (
                        <div
                          key={benefit.title}
                          className="p-3.5 rounded-lg bg-[#FAFAFA] border border-[#EBEBEB]"
                        >
                          <p className="text-sm font-bold text-[#212121]">{benefit.title}</p>
                          <p className="text-xs text-[#666666] mt-1 leading-relaxed">
                            {benefit.desc}
                          </p>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={authLoading}
                      onClick={() => void handleGoogleLogin()}
                      className="w-full py-3 px-5 rounded-lg bg-[#F85606] hover:bg-[#E04D05] text-white text-sm font-bold transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      {authLoading ? 'লগইন হচ্ছে...' : 'Google অ্যাকাউন্ট দিয়ে সেলার শুরু করুন'}
                    </button>
                  </div>
                </div>
              ) : !sellerLoaded ? (
                <div className="py-16 text-center text-sm text-[#666666] flex items-center justify-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin text-[#F85606]" />
                  <span>আপনার শপের তথ্য লোড হচ্ছে...</span>
                </div>
              ) : !seller ? (
                /* STATE 2: Seller Registration Application */
                <form
                  onSubmit={(e) => void handleShopSubmit(e)}
                  className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-5"
                >
                  <div className="border-b border-[#EFEFEF] pb-4">
                    <h3 className="text-lg font-bold text-[#212121]">
                      নতুন সেলার শপের জন্য আবেদন করুন
                    </h3>
                    <p className="text-xs text-[#666666] mt-1">
                      সঠিক ব্যবসার তথ্য জমা দিন। অ্যাডমিন যাচাই করে অনুমোদন দিলে আপনার সেলার ড্যাশবোর্ড সম্পূর্ণ চালু হয়ে যাবে।
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-4 rounded-lg bg-[#FAFAFA] border border-[#EAEAEA]">
                    <div className="w-16 h-16 rounded-lg bg-white border border-[#E5E7EB] overflow-hidden flex items-center justify-center shrink-0">
                      {logoUrl ? (
                        <ResilientImage
                          src={logoUrl}
                          alt={shopName || 'Shop Logo'}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Store className="w-7 h-7 text-[#F85606]" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <p className="text-xs font-semibold text-[#212121]">শপের লোগো (ঐচ্ছিক)</p>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] cursor-pointer">
                          <ImagePlus className="w-3.5 h-3.5 text-[#F85606]" />
                          <span>{uploading ? 'আপলোড হচ্ছে...' : 'লোগো আপলোড'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={uploading}
                            onChange={(e) => void handleUploadImage(e.target.files, 'logo')}
                          />
                        </label>
                        {logoUrl && (
                          <button
                            type="button"
                            onClick={() => setLogoUrl('')}
                            className="text-xs text-[#B91C1C] hover:underline cursor-pointer"
                          >
                            সরান
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#374151] mb-1">
                        শপের নাম *
                      </label>
                      <input
                        value={shopName}
                        onChange={(e) => setShopName(e.target.value)}
                        placeholder="যেমন: আল-নূর ফ্যাশন"
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D1D5DB] bg-white focus:outline-none focus:border-[#F85606]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#374151] mb-1">
                        মূল ক্যাটাগরি
                      </label>
                      <select
                        value={categoryFocus}
                        onChange={(e) => setCategoryFocus(e.target.value as CategoryKey)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D1D5DB] bg-white focus:outline-none focus:border-[#F85606]"
                      >
                        <option value="all">সব ধরনের পণ্য</option>
                        {PRODUCT_CATEGORIES.map((cat) => (
                          <option key={cat.key} value={cat.key}>
                            {cat.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#374151] mb-1">
                        মোবাইল নম্বর *
                      </label>
                      <input
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="017XXXXXXXX"
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D1D5DB] bg-white focus:outline-none focus:border-[#F85606]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#374151] mb-1">
                        সংক্ষিপ্ত ট্যাগলাইন
                      </label>
                      <input
                        value={tagline}
                        onChange={(e) => setTagline(e.target.value)}
                        placeholder="যেমন: খাঁটি সুতি ও বাচ্চাদের পোশাক"
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D1D5DB] bg-white focus:outline-none focus:border-[#F85606]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#374151] mb-1">
                      দোকান / ব্যবসার ঠিকানা *
                    </label>
                    <input
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="মার্কেট, রোড, এলাকা, জেলা"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D1D5DB] bg-white focus:outline-none focus:border-[#F85606]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#374151] mb-1">
                      শপের বিবরণ
                    </label>
                    <textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="আপনি কোন ধরনের পণ্য বিক্রি করেন তা সংক্ষেপে লিখুন..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D1D5DB] bg-white focus:outline-none focus:border-[#F85606]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingShop}
                    className="w-full py-3 rounded-lg bg-[#F85606] hover:bg-[#E04D05] text-white text-sm font-bold disabled:opacity-60 cursor-pointer"
                  >
                    {savingShop ? 'জমা হচ্ছে...' : 'শপ খোলার আবেদন জমা দিন'}
                  </button>
                </form>
              ) : seller.status !== 'approved' ? (
                /* STATE 3: Pending or Suspended Seller */
                <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-5">
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                        seller.status === 'pending'
                          ? 'bg-[#FEF3C7] text-[#92400E]'
                          : 'bg-[#FEE2E2] text-[#991B1B]'
                      }`}
                    >
                      <Clock className="w-6 h-6" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-lg font-bold text-[#212121]">{seller.shopName}</h3>
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#757575]">
                        স্ট্যাটাস: {seller.status === 'pending' ? 'পর্যালোচনাধীন (Pending)' : 'স্থগিত (Suspended)'}
                      </p>
                      <p className="text-sm text-[#525252] leading-relaxed pt-1">
                        {seller.status === 'pending'
                          ? 'আপনার শপের আবেদনটি পর্যালোচনাধীন রয়েছে। অ্যাডমিন অনুমোদন দিলে এখান থেকেই পণ্য আপলোড, স্টক ব্যবস্থাপনা এবং অর্ডার ট্র্যাক করতে পারবেন।'
                          : 'আপনার শপটি বর্তমানে স্থগিত রয়েছে। পুনরায় চালু করতে মূল অ্যাডমিনের সাথে যোগাযোগ করুন।'}
                      </p>
                    </div>
                  </div>
                  <div className="p-3.5 rounded-lg bg-[#FAFAFA] border border-[#EAEAEA] text-xs text-[#525252] grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <span>মোবাইল: {seller.phone}</span>
                    <span>ঠিকানা: {seller.address}</span>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => void handleSignOut()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#D1D5DB] text-xs font-semibold text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>অন্য অ্যাকাউন্ট দিয়ে লগইন করুন</span>
                    </button>
                  </div>
                </div>
              ) : (
                /* STATE 4: Approved Seller Dashboard */
                <>
                  {/* Shop Header Strip */}
                  <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-14 h-14 rounded-xl bg-[#FFF1EA] border border-[#FFD1BA] overflow-hidden flex items-center justify-center shrink-0">
                        {seller.logoUrl ? (
                          <ResilientImage
                            src={seller.logoUrl}
                            alt={seller.shopName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Store className="w-6 h-6 text-[#F85606]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="text-base sm:text-lg font-bold text-[#212121] truncate">
                            {seller.shopName}
                          </h3>
                          {seller.verified ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded bg-[#FFF1EA] text-[#F85606] border border-[#FFD1BA]">
                              <BadgeCheck className="w-3 h-3" />
                              MallikaMall Verified
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-[#F3F4F6] text-[#525252]">
                              Active Seller
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#666666] truncate mt-0.5">
                          {seller.tagline || user.email}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {onSelectSeller && (
                        <button
                          type="button"
                          onClick={() => onSelectSeller(user.uid)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D1D5DB] bg-white hover:bg-[#F9FAFB] text-xs font-semibold text-[#212121] cursor-pointer whitespace-nowrap"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-[#F85606]" />
                          <span>আমার শপ দেখুন</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('products');
                          resetProductForm();
                          setShowProductForm(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F85606] hover:bg-[#E04D05] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-4 h-4" />
                        <span>নতুন পণ্য যোগ</span>
                      </button>
                    </div>
                  </div>

                  {/* 5-Tab Bar */}
                  <nav
                    className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2"
                    aria-label="সেলার নেভিগেশন"
                  >
                    {[
                      {
                        key: 'overview' as const,
                        label: 'ওভারভিউ',
                        icon: BarChart3,
                      },
                      {
                        key: 'products' as const,
                        label: `আমার পণ্য (${myProducts.length})`,
                        icon: Package,
                      },
                      {
                        key: 'orders' as const,
                        label: `অর্ডারসমূহ (${myOrders.length})`,
                        icon: ShoppingBag,
                      },
                      {
                        key: 'payouts' as const,
                        label: `লেজার ও পেআউট (${myLedgers.length})`,
                        icon: Wallet,
                      },
                      {
                        key: 'offers' as const,
                        label: `অফার ও ভাউচার`,
                        icon: Percent,
                      },
                      {
                        key: 'shop' as const,
                        label: 'শপ সেটিংস',
                        icon: Settings,
                      },
                    ].map((tab) => {
                      const Icon = tab.icon;
                      const isActive = activeTab === tab.key;
                      return (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setActiveTab(tab.key)}
                          className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                            isActive
                              ? 'bg-[#F85606] text-white border-[#F85606] shadow-xs'
                              : 'bg-white text-[#525252] border-[#E5E7EB] hover:border-[#F85606]/40 hover:text-[#212121]'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span>{tab.label}</span>
                        </button>
                      );
                    })}
                  </nav>

                  {/* TAB 1: OVERVIEW */}
                  {activeTab === 'overview' && (
                    <div className="space-y-4">
                      {/* 4 KPI Cards */}
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                        <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-medium text-[#757575]">মোট বিক্রি</span>
                            <TrendingUp className="w-4 h-4 text-[#16A34A]" />
                          </div>
                          <p className="text-xl font-bold text-[#212121] tabular-nums">
                            {formatBDT(sellerAnalytics.totalRevenue, langCode)}
                          </p>
                          <p className="text-[11px] text-[#757575] mt-1 tabular-nums">
                            {sellerAnalytics.totalUnits} টি পণ্য বিক্রিত (বাতিল বাদে)
                          </p>
                        </div>

                        <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-medium text-[#757575]">মোট অর্ডার</span>
                            <ShoppingBag className="w-4 h-4 text-[#F85606]" />
                          </div>
                          <p className="text-xl font-bold text-[#212121] tabular-nums">
                            {myOrders.length}
                          </p>
                          <p className="text-[11px] text-[#757575] mt-1 tabular-nums">
                            সম্পন্ন: {sellerAnalytics.statusCounts['সম্পন্ন'] || 0} টি
                          </p>
                        </div>

                        <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-medium text-[#757575]">লাইভ পণ্য</span>
                            <Package className="w-4 h-4 text-[#2563EB]" />
                          </div>
                          <p className="text-xl font-bold text-[#212121] tabular-nums">
                            {sellerAnalytics.liveCount}
                          </p>
                          <p className="text-[11px] text-[#757575] mt-1 tabular-nums">
                            ড্রাফট: {sellerAnalytics.draftCount} · ফ্ল্যাশ: {sellerAnalytics.flashCount}
                          </p>
                        </div>

                        <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-medium text-[#757575]">পেন্ডিং অর্ডার</span>
                            <Clock className="w-4 h-4 text-[#D97706]" />
                          </div>
                          <p className="text-xl font-bold text-[#212121] tabular-nums">
                            {sellerAnalytics.pendingOrders}
                          </p>
                          <p className="text-[11px] text-[#757575] mt-1 tabular-nums">
                            স্টক শেষ পণ্য: {sellerAnalytics.outCount} টি
                          </p>
                        </div>
                      </div>

                      {/* Order Status Breakdown + Alerts */}
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        <div className="lg:col-span-7 bg-white border border-[#E5E7EB] rounded-xl p-4 space-y-3">
                          <h4 className="text-sm font-bold text-[#212121]">
                            অর্ডার স্ট্যাটাস বিশ্লেষণ
                          </h4>
                          <div className="space-y-2.5">
                            {statusBreakdownRows.map((row) => {
                              const count = sellerAnalytics.statusCounts[row.key] || 0;
                              const pct =
                                myOrders.length > 0 ? (count / myOrders.length) * 100 : 0;
                              return (
                                <div key={row.key} className="space-y-1">
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="text-[#525252] font-medium">
                                      {row.label}
                                    </span>
                                    <span className="font-bold text-[#212121] tabular-nums">
                                      {count} ({Math.round(pct)}%)
                                    </span>
                                  </div>
                                  <ProgressBarSvg pct={pct} fill={row.fill} />
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        <div className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-xl p-4 flex flex-col justify-between gap-4">
                          <div className="space-y-3">
                            <h4 className="text-sm font-bold text-[#212121]">দ্রুত পদক্ষেপ</h4>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveTab('products');
                                  resetProductForm();
                                  setShowProductForm(true);
                                }}
                                className="px-3 py-2.5 rounded-lg bg-[#FFF1EA] border border-[#FFD1BA] text-[#F85606] text-xs font-bold hover:bg-[#FFE4D6] cursor-pointer text-center"
                              >
                                + নতুন পণ্য
                              </button>
                              <button
                                type="button"
                                onClick={() => setActiveTab('orders')}
                                className="px-3 py-2.5 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB] text-[#212121] text-xs font-semibold hover:bg-[#F3F4F6] cursor-pointer text-center"
                              >
                                অর্ডার দেখুন
                              </button>
                              <button
                                type="button"
                                onClick={() => setActiveTab('shop')}
                                className="px-3 py-2.5 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB] text-[#212121] text-xs font-semibold hover:bg-[#F3F4F6] cursor-pointer text-center"
                              >
                                শপ সেটিংস
                              </button>
                              {onSelectSeller ? (
                                <button
                                  type="button"
                                  onClick={() => onSelectSeller(user.uid)}
                                  className="px-3 py-2.5 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB] text-[#212121] text-xs font-semibold hover:bg-[#F3F4F6] cursor-pointer text-center"
                                >
                                  লাইভ শপ
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setActiveTab('products')}
                                  className="px-3 py-2.5 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB] text-[#212121] text-xs font-semibold hover:bg-[#F3F4F6] cursor-pointer text-center"
                                >
                                  সব পণ্য
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="space-y-2 pt-3 border-t border-[#F0F0F0]">
                            <p className="text-xs font-bold text-[#374151]">ইনভেন্টরি সতর্কতা</p>
                            {sellerAnalytics.outCount === 0 && sellerAnalytics.draftCount === 0 ? (
                              <p className="text-xs text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg px-3 py-2">
                                সব পণ্য স্টকে ও লাইভ আছে। দারুণ চলছে!
                              </p>
                            ) : (
                              <div className="space-y-1.5">
                                {sellerAnalytics.outCount > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setProductStatusFilter('out');
                                      setActiveTab('products');
                                    }}
                                    className="w-full text-left text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2 hover:bg-[#FEE2E2] cursor-pointer"
                                  >
                                    {sellerAnalytics.outCount} টি পণ্যের স্টক শেষ — দেখতে ক্লিক করুন
                                  </button>
                                )}
                                {sellerAnalytics.draftCount > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setProductStatusFilter('draft');
                                      setActiveTab('products');
                                    }}
                                    className="w-full text-left text-xs text-[#92400E] bg-[#FEF3C7] border border-[#FCD34D] rounded-lg px-3 py-2 hover:bg-[#FDE68A] cursor-pointer"
                                  >
                                    {sellerAnalytics.draftCount} টি পণ্য ড্রাফট অবস্থায় আছে
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Recent 3 Orders Preview */}
                      <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-bold text-[#212121]">সাম্প্রতিক অর্ডার</h4>
                          {myOrders.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setActiveTab('orders')}
                              className="text-xs font-semibold text-[#F85606] hover:underline cursor-pointer"
                            >
                              সব দেখুন ({myOrders.length})
                            </button>
                          )}
                        </div>
                        {myOrders.length === 0 ? (
                          <p className="text-xs text-[#757575] py-4 text-center">
                            এখনো কোনো অর্ডার আসেনি। আকর্ষণীয় ছবি ও সঠিক দাম দিয়ে পণ্য যুক্ত করুন!
                          </p>
                        ) : (
                          <div className="divide-y divide-[#F0F0F0]">
                            {myOrders.slice(0, 3).map((order) => {
                              const meta = getOrderStatusMeta(order.status);
                              const share = order.items
                                .filter((i) => i.sellerId === user.uid)
                                .reduce((s, i) => s + i.lineTotal, 0);
                              return (
                                <div
                                  key={order.docId}
                                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                                >
                                  <div className="min-w-0">
                                    <p className="font-bold text-[#212121] truncate">
                                      {order.orderId} · {order.customerName}
                                    </p>
                                    <p className="text-[#757575] truncate">
                                      {formatOrderTimestamp(order)} · {order.phone}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-2.5 shrink-0">
                                    <span
                                      className="px-2 py-0.5 rounded text-[11px] font-semibold border"
                                      style={{
                                        color: meta.color,
                                        backgroundColor: meta.bg,
                                        borderColor: meta.border,
                                      }}
                                    >
                                      {meta.label}
                                    </span>
                                    <span className="font-bold text-[#F85606] tabular-nums">
                                      {formatBDT(share, langCode)}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 2: INVENTORY / PRODUCTS */}
                  {activeTab === 'products' && (
                    <div className="space-y-4">
                      {showProductForm && (
                        <form
                          onSubmit={(e) => void handleProductSubmit(e)}
                          className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-4 shadow-xs"
                        >
                          <div className="flex items-center justify-between border-b border-[#F0F0F0] pb-3">
                            <h4 className="text-sm font-bold text-[#212121]">
                              {editingProduct ? `পণ্য সম্পাদনা: ${editingProduct.name}` : 'নতুন পণ্য যুক্ত করুন'}
                            </h4>
                            <button
                              type="button"
                              onClick={() => {
                                setShowProductForm(false);
                                resetProductForm();
                              }}
                              className="text-xs font-semibold text-[#757575] hover:text-[#212121] cursor-pointer"
                            >
                              বাতিল
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-semibold text-[#374151] mb-1">
                                পণ্যের নাম *
                              </label>
                              <input
                                value={pName}
                                onChange={(e) => setPName(e.target.value)}
                                placeholder="যেমন: ঢাকাই জামদানি শাড়ি"
                                className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#D1D5DB] focus:outline-none focus:border-[#F85606]"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-[#374151] mb-1">
                                ক্যাটাগরি
                              </label>
                              <select
                                value={pCategory}
                                onChange={(e) =>
                                  setPCategory(e.target.value as Exclude<CategoryKey, 'all'>)
                                }
                                className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#D1D5DB] bg-white focus:outline-none focus:border-[#F85606]"
                              >
                                {PRODUCT_CATEGORIES.map((c) => (
                                  <option key={c.key} value={c.key}>
                                    {c.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          {/* Pricing + Cost/Profit + Stock */}
                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                            <div>
                              <label className="block text-xs font-semibold text-[#374151] mb-1">
                                বিক্রয় মূল্য (৳) *
                              </label>
                              <input
                                type="number"
                                min={1}
                                value={pPrice}
                                onChange={(e) => setPPrice(e.target.value)}
                                placeholder="1250"
                                className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#D1D5DB] tabular-nums focus:outline-none focus:border-[#F85606]"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-[#374151] mb-1">
                                আগের মূল্য (ঐচ্ছিক)
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={pOriginalPrice}
                                onChange={(e) => setPOriginalPrice(e.target.value)}
                                placeholder="1600"
                                className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#D1D5DB] tabular-nums focus:outline-none focus:border-[#F85606]"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-[#374151] mb-1">
                                কেনা দাম (ব্যক্তিগত হিসাব)
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={pCostPrice}
                                onChange={(e) => setPCostPrice(e.target.value)}
                                placeholder="850"
                                className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#D1D5DB] tabular-nums focus:outline-none focus:border-[#F85606]"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-[#374151] mb-1">
                                স্টক স্ট্যাটাস
                              </label>
                              <select
                                value={pStockStatus}
                                onChange={(e) => setPStockStatus(e.target.value)}
                                className="w-full px-3 py-2 text-sm rounded-lg border border-[#D1D5DB] bg-white focus:outline-none focus:border-[#F85606]"
                              >
                                {STOCK_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          {/* Live Discount & Profit Preview Strip */}
                          {(previewDiscountPct > 0 || previewUnitProfit !== null) && (
                            <div className="flex flex-wrap items-center gap-3 px-3.5 py-2 rounded-lg bg-[#FAFAFA] border border-[#EAEAEA] text-xs">
                              {previewDiscountPct > 0 && (
                                <span className="font-bold text-[#F85606] tabular-nums">
                                  ছাড়: -{previewDiscountPct}%
                                </span>
                              )}
                              {previewUnitProfit !== null && (
                                <span
                                  className={`font-bold tabular-nums ${
                                    previewUnitProfit >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                                  }`}
                                >
                                  প্রতি পিসে লাভ: {formatBDT(previewUnitProfit, langCode)}
                                  {previewMarginPct !== null ? ` (${previewMarginPct}%)` : ''}
                                </span>
                              )}
                            </div>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-semibold text-[#374151] mb-1">
                                সাব-ক্যাটাগরি
                              </label>
                              <input
                                value={pSubCategory}
                                onChange={(e) => setPSubCategory(e.target.value)}
                                placeholder="যেমন: Cotton, Party Wear"
                                className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#D1D5DB] focus:outline-none focus:border-[#F85606]"
                              />
                            </div>
                            {pCategory === 'kids' && (
                              <div>
                                <label className="block text-xs font-semibold text-[#374151] mb-1">
                                  বাচ্চাদের বয়স গ্রুপ
                                </label>
                                <select
                                  value={pAgeGroup}
                                  onChange={(e) => setPAgeGroup(e.target.value)}
                                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#D1D5DB] bg-white focus:outline-none focus:border-[#F85606]"
                                >
                                  <option value="">নির্বাচন করুন</option>
                                  {KIDS_AGE_GROUPS.map((age) => (
                                    <option key={age} value={age}>
                                      {age}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </div>

                          {/* Image URL + Device Upload + Studio Quick Picks */}
                          <div className="space-y-2">
                            <label className="block text-xs font-semibold text-[#374151]">
                              পণ্যের ছবি
                            </label>
                            <div className="flex items-center gap-2.5">
                              <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#F5F5F5] border border-[#E5E7EB] shrink-0">
                                <ResilientImage
                                  src={pImage}
                                  alt="Preview"
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <input
                                value={pImage}
                                onChange={(e) => setPImage(e.target.value)}
                                placeholder="পণ্যের ছবির লিংক"
                                className="flex-1 min-w-0 px-3.5 py-2 text-sm rounded-lg border border-[#D1D5DB] focus:outline-none focus:border-[#F85606]"
                              />
                              <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#D1D5DB] bg-[#F9FAFB] hover:bg-[#F3F4F6] cursor-pointer whitespace-nowrap shrink-0">
                                <ImagePlus className="w-4 h-4 text-[#F85606]" />
                                <span>{uploading ? '...' : 'আপলোড'}</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  disabled={uploading}
                                  onChange={(e) => void handleUploadImage(e.target.files, 'product')}
                                />
                              </label>
                            </div>
                            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                              <span className="text-[11px] text-[#757575] shrink-0 mr-1">
                                স্টুডিও ছবি:
                              </span>
                              {AVAILABLE_STUDIO_IMAGES.slice(0, 8).map((img) => (
                                <button
                                  key={img.url}
                                  type="button"
                                  onClick={() => setPImage(img.url)}
                                  title={img.label}
                                  className={`w-10 h-10 rounded-md overflow-hidden border-2 shrink-0 cursor-pointer ${
                                    pImage === img.url
                                      ? 'border-[#F85606]'
                                      : 'border-transparent opacity-80 hover:opacity-100'
                                  }`}
                                >
                                  <img
                                    src={img.url}
                                    alt={img.label}
                                    className="w-full h-full object-cover"
                                  />
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 gap-3">
                            <input
                              value={pShortDesc}
                              onChange={(e) => setPShortDesc(e.target.value)}
                              placeholder="সংক্ষিপ্ত বিবরণ (কার্ড ও প্রিভিউ)"
                              className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#D1D5DB] focus:outline-none focus:border-[#F85606]"
                            />
                            <textarea
                              rows={2}
                              value={pDesc}
                              onChange={(e) => setPDesc(e.target.value)}
                              placeholder="বিস্তারিত বিবরণ (ক্রেতারা পণ্য খুলে দেখতে পাবেন)"
                              className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#D1D5DB] focus:outline-none focus:border-[#F85606]"
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <input
                              value={pFabric}
                              onChange={(e) => setPFabric(e.target.value)}
                              placeholder="কাপড় / উপাদান"
                              className="px-3.5 py-2 text-sm rounded-lg border border-[#D1D5DB] focus:outline-none focus:border-[#F85606]"
                            />
                            <input
                              value={pSizes}
                              onChange={(e) => setPSizes(e.target.value)}
                              placeholder="সাইজ (যেমন: S, M, L, XL)"
                              className="px-3.5 py-2 text-sm rounded-lg border border-[#D1D5DB] focus:outline-none focus:border-[#F85606]"
                            />
                            <div className="flex items-center gap-2">
                              <input
                                type="color"
                                value={pColorHex}
                                onChange={(e) => setPColorHex(e.target.value)}
                                aria-label="রঙ নির্বাচন"
                                className="w-10 h-9 p-0.5 rounded border border-[#D1D5DB] bg-white cursor-pointer shrink-0"
                              />
                              <input
                                value={pColorName}
                                onChange={(e) => setPColorName(e.target.value)}
                                placeholder="রঙের নাম"
                                className="flex-1 min-w-0 px-3 py-2 text-sm rounded-lg border border-[#D1D5DB] focus:outline-none focus:border-[#F85606]"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-5 text-xs font-semibold text-[#374151]">
                            <label className="inline-flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={pPublished}
                                onChange={(e) => setPPublished(e.target.checked)}
                                className="accent-[#F85606]"
                              />
                              <span>সরাসরি লাইভ পাবলিশ করুন</span>
                            </label>
                            <label className="inline-flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={pIsFlashDeal}
                                onChange={(e) => setPIsFlashDeal(e.target.checked)}
                                className="accent-[#F85606]"
                              />
                              <Zap className="w-3.5 h-3.5 text-[#F85606]" />
                              <span>ফ্ল্যাশ ডিলে দেখান</span>
                            </label>
                          </div>

                          <button
                            type="submit"
                            disabled={savingProduct}
                            className="w-full py-2.5 rounded-lg bg-[#F85606] hover:bg-[#E04D05] text-white text-sm font-bold disabled:opacity-60 cursor-pointer"
                          >
                            {savingProduct
                              ? 'সংরক্ষণ হচ্ছে...'
                              : editingProduct
                                ? 'পণ্য আপডেট করুন'
                                : 'মার্কেটপ্লেসে প্রকাশ করুন'}
                          </button>
                        </form>
                      )}

                      {/* Search & Filter Toolbar */}
                      <div className="bg-white border border-[#E5E7EB] rounded-xl p-3 space-y-2.5">
                        <div className="flex flex-col sm:flex-row gap-2">
                          <div className="relative flex-1">
                            <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              value={productSearch}
                              onChange={(e) => setProductSearch(e.target.value)}
                              placeholder="পণ্যের নাম বা SKU দিয়ে খুঁজুন..."
                              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-[#D1D5DB] focus:outline-none focus:border-[#F85606]"
                            />
                          </div>
                          <select
                            value={productCategoryFilter}
                            onChange={(e) =>
                              setProductCategoryFilter(e.target.value as 'all' | CategoryKey)
                            }
                            className="px-3 py-2 text-xs rounded-lg border border-[#D1D5DB] bg-white focus:outline-none focus:border-[#F85606]"
                          >
                            <option value="all">সব ক্যাটাগরি</option>
                            {PRODUCT_CATEGORIES.map((c) => (
                              <option key={c.key} value={c.key}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {[
                            { key: 'all' as const, label: `সব (${myProducts.length})` },
                            { key: 'live' as const, label: `লাইভ (${sellerAnalytics.liveCount})` },
                            { key: 'draft' as const, label: `ড্রাফট (${sellerAnalytics.draftCount})` },
                            { key: 'out' as const, label: `স্টক শেষ (${sellerAnalytics.outCount})` },
                          ].map((f) => (
                            <button
                              key={f.key}
                              type="button"
                              onClick={() => setProductStatusFilter(f.key)}
                              className={`px-2.5 py-1 rounded text-xs font-semibold border cursor-pointer ${
                                productStatusFilter === f.key
                                  ? 'bg-[#212121] text-white border-[#212121]'
                                  : 'bg-[#FAFAFA] text-[#525252] border-[#E5E7EB] hover:border-[#D1D5DB]'
                              }`}
                            >
                              {f.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Product List */}
                      {filteredProducts.length === 0 ? (
                        <div className="bg-white border border-[#E5E7EB] rounded-xl p-8 text-center text-sm text-[#757575]">
                          {myProducts.length === 0
                            ? 'এখনো কোনো পণ্য যোগ করেননি। উপরের "নতুন পণ্য যোগ" বাটনে ক্লিক করে শুরু করুন।'
                            : 'এই ফিল্টারে কোনো পণ্য পাওয়া যায়নি।'}
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {filteredProducts.map((p) => {
                            const isBusy = busyProductId === p.id;
                            const isLive = p.published !== false;
                            const discountPct =
                              p.originalPrice && p.originalPrice > p.price
                                ? Math.round(((p.originalPrice - p.price) / p.originalPrice) * 100)
                                : 0;
                            const unitProfit =
                              typeof p.costPrice === 'number' && p.costPrice >= 0
                                ? p.price - p.costPrice
                                : null;

                            return (
                              <div
                                key={p.id}
                                className="bg-white border border-[#E5E7EB] rounded-xl p-3 flex flex-col sm:flex-row sm:items-center gap-3"
                              >
                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                  <div className="w-16 h-16 rounded-lg overflow-hidden shrink-0 bg-[#F5F5F5] border border-[#EFEFEF]">
                                    <ResilientImage
                                      src={p.image}
                                      alt={p.name}
                                      className="w-full h-full object-cover"
                                    />
                                  </div>
                                  <div className="min-w-0 flex-1 space-y-1">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <p className="text-sm font-bold text-[#212121] truncate">
                                        {p.name}
                                      </p>
                                      {p.isFlashDeal && (
                                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-bold rounded bg-[#FFF1EA] text-[#F85606]">
                                          <Flame className="w-2.5 h-2.5" />
                                          ফ্ল্যাশ
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-2 flex-wrap text-xs tabular-nums">
                                      <span className="font-bold text-[#F85606]">
                                        {formatBDT(p.price, langCode)}
                                      </span>
                                      {discountPct > 0 && (
                                        <span className="text-[#9CA3AF] line-through">
                                          {formatBDT(p.originalPrice || 0, langCode)}
                                        </span>
                                      )}
                                      {discountPct > 0 && (
                                        <span className="text-[11px] font-semibold text-[#F85606]">
                                          -{discountPct}%
                                        </span>
                                      )}
                                      {unitProfit !== null && (
                                        <span
                                          className={`text-[11px] font-semibold ${
                                            unitProfit >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                                          }`}
                                        >
                                          লাভ: {formatBDT(unitProfit, langCode)}
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-2 flex-wrap text-[11px] text-[#757575]">
                                      <span>{p.categoryLabel}</span>
                                      {p.ageGroup && <span>· {p.ageGroup}</span>}
                                      <button
                                        type="button"
                                        onClick={() => void handleCopyText(p.id, 'SKU')}
                                        className="inline-flex items-center gap-1 text-[#525252] hover:text-[#F85606] cursor-pointer"
                                        title="SKU কপি করুন"
                                      >
                                        <span className="font-mono">SKU: {p.id.slice(-8)}</span>
                                        {copiedId === p.id ? (
                                          <Check className="w-3 h-3 text-[#15803D]" />
                                        ) : (
                                          <Copy className="w-3 h-3" />
                                        )}
                                      </button>
                                    </div>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#F3F4F6]">
                                  <select
                                    value={normalizeStockValue(p.stockStatus)}
                                    disabled={isBusy}
                                    onChange={(e) => void handleStockChange(p, e.target.value)}
                                    aria-label="স্টক স্ট্যাটাস"
                                    className="px-2 py-1.5 text-xs rounded-lg border border-[#D1D5DB] bg-white focus:outline-none focus:border-[#F85606] cursor-pointer disabled:opacity-50"
                                  >
                                    {STOCK_OPTIONS.map((opt) => (
                                      <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </select>

                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleTogglePublished(p)}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer disabled:opacity-50 ${
                                      isLive
                                        ? 'bg-[#F0FDF4] text-[#15803D] border-[#86EFAC]'
                                        : 'bg-[#F3F4F6] text-[#525252] border-[#D1D5DB]'
                                    }`}
                                    title={isLive ? 'ড্রাফটে রাখুন' : 'লাইভ করুন'}
                                  >
                                    {isLive ? (
                                      <>
                                        <Eye className="w-3.5 h-3.5" />
                                        <span>লাইভ</span>
                                      </>
                                    ) : (
                                      <>
                                        <EyeOff className="w-3.5 h-3.5" />
                                        <span>ড্রাফট</span>
                                      </>
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => startEditProduct(p)}
                                    className="p-2 rounded-lg border border-[#D1D5DB] hover:bg-[#F3F4F6] cursor-pointer disabled:opacity-50"
                                    aria-label="সম্পাদনা"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>

                                  {confirmDeleteId === p.id ? (
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => void handleDeleteProduct(p)}
                                        className="px-2 py-1.5 rounded-lg bg-[#DC2626] text-white text-xs font-bold cursor-pointer"
                                      >
                                        নিশ্চিত
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteId(null)}
                                        className="px-2 py-1.5 rounded-lg border border-[#D1D5DB] text-xs font-medium cursor-pointer"
                                      >
                                        না
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => setConfirmDeleteId(p.id)}
                                      className="p-2 rounded-lg border border-[#FECACA] text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer disabled:opacity-50"
                                      aria-label="ডিলিট"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 3: ORDERS */}
                  {activeTab === 'orders' && (
                    <div className="space-y-4">
                      <div className="bg-[#FFF8F5] border border-[#FFD1BA] rounded-xl px-4 py-2.5 text-xs text-[#9A3412]">
                        অর্ডারের স্ট্যাটাস কেন্দ্রীয়ভাবে মার্কেটপ্লেস অ্যাডমিন আপডেট করেন। আপনার শপের আইটেম, ক্রেতার ঠিকানা ও আয় এখানে রিয়েল-টাইমে দেখানো হয়।
                      </div>

                      {/* Search & Status Filters */}
                      <div className="bg-white border border-[#E5E7EB] rounded-xl p-3 space-y-2.5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="relative flex-1">
                            <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              value={orderSearch}
                              onChange={(e) => setOrderSearch(e.target.value)}
                              placeholder="অর্ডার নং, ক্রেতার নাম বা ফোন নম্বর দিয়ে খুঁজুন..."
                              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-[#D1D5DB] focus:outline-none focus:border-[#F85606]"
                            />
                          </div>
                          <div className="px-3 py-2 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-xs font-bold text-[#15803D] tabular-nums shrink-0">
                            ফিল্টারকৃত আয়: {formatBDT(filteredOrdersPayout, langCode)}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {[
                            { key: 'all', label: `সব (${myOrders.length})` },
                            ...statusBreakdownRows.map((s) => ({
                              key: s.key,
                              label: `${s.label} (${sellerAnalytics.statusCounts[s.key] || 0})`,
                            })),
                          ].map((chip) => (
                            <button
                              key={chip.key}
                              type="button"
                              onClick={() => setOrderStatusFilter(chip.key)}
                              className={`px-2.5 py-1 rounded text-xs font-semibold border cursor-pointer ${
                                orderStatusFilter === chip.key
                                  ? 'bg-[#F85606] text-white border-[#F85606]'
                                  : 'bg-[#FAFAFA] text-[#525252] border-[#E5E7EB] hover:border-[#D1D5DB]'
                              }`}
                            >
                              {chip.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {filteredOrders.length === 0 ? (
                        <div className="bg-white border border-[#E5E7EB] rounded-xl p-10 text-center">
                          <ShoppingBag className="w-8 h-8 text-[#D1D5DB] mx-auto mb-2" />
                          <p className="text-sm text-[#757575]">
                            {myOrders.length === 0
                              ? 'এখনো আপনার শপের কোনো অর্ডার আসেনি।'
                              : 'এই ফিল্টারে কোনো অর্ডার পাওয়া যায়নি।'}
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {filteredOrders.map((order) => {
                            const myItems = order.items.filter(
                              (i) => i.sellerId === user.uid,
                            );
                            const orderShare = myItems.reduce(
                              (sum, i) => sum + i.lineTotal,
                              0,
                            );
                            const meta = getOrderStatusMeta(order.status);
                            return (
                              <div
                                key={order.docId}
                                className="bg-white border border-[#E5E7EB] rounded-xl p-4 space-y-3"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className="text-sm font-bold text-[#212121] font-mono">
                                      {order.orderId}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleCopyText(order.orderId, 'অর্ডার নং')
                                      }
                                      className="p-1 rounded hover:bg-[#F3F4F6] text-[#757575] cursor-pointer"
                                      title="অর্ডার নং কপি করুন"
                                    >
                                      {copiedId === order.orderId ? (
                                        <Check className="w-3.5 h-3.5 text-[#15803D]" />
                                      ) : (
                                        <Copy className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                    <span className="text-xs text-[#757575]">
                                      {formatOrderTimestamp(order)}
                                    </span>
                                  </div>
                                  <span
                                    className="px-2.5 py-0.5 rounded text-xs font-bold border"
                                    style={{
                                      color: meta.color,
                                      backgroundColor: meta.bg,
                                      borderColor: meta.border,
                                    }}
                                  >
                                    {meta.label}
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#525252] bg-[#FAFAFA] border border-[#F0F0F0] rounded-lg px-3 py-2">
                                  <span>
                                    <strong className="text-[#212121]">{order.customerName}</strong> ·{' '}
                                    {order.address}
                                  </span>
                                  {sanitizeSafeTel(order.phone) ? (
                                    <a
                                      href={sanitizeSafeTel(order.phone)}
                                      className="inline-flex items-center gap-1 font-semibold text-[#F85606] hover:underline shrink-0"
                                    >
                                      <Phone className="w-3.5 h-3.5" />
                                      <span>{order.phone}</span>
                                    </a>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 font-semibold text-[#525252] shrink-0">
                                      <Phone className="w-3.5 h-3.5" />
                                      <span>{order.phone}</span>
                                    </span>
                                  )}
                                </div>

                                <div className="border-t border-[#F0F0F0] pt-2.5 space-y-1.5">
                                  {myItems.map((it, idx) => (
                                    <div
                                      key={`${it.productId}-${idx}`}
                                      className="flex items-center justify-between text-xs gap-2"
                                    >
                                      <span className="text-[#212121] truncate">
                                        {it.name} × {it.quantity}{' '}
                                        <span className="text-[#757575]">
                                          ({it.size}{it.colorName ? `, ${it.colorName}` : ''})
                                        </span>
                                      </span>
                                      <span className="tabular-nums font-semibold shrink-0">
                                        {formatBDT(it.lineTotal, langCode)}
                                      </span>
                                    </div>
                                  ))}
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F0F0F0]">
                                  <span className="text-[11px] text-[#757575]">
                                    পেমেন্ট: {order.paymentMethod}
                                  </span>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-bold text-[#15803D] tabular-nums">
                                      আপনার অংশ: {formatBDT(orderShare, langCode)}
                                    </span>
                                    {(() => {
                                      const ledger = myLedgers.find(
                                        (l) => l.orderDocId === order.docId,
                                      );
                                      if (ledger) {
                                        return (
                                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[11px] font-bold text-[#1D4ED8]">
                                            <Truck className="w-3.5 h-3.5" />
                                            <span>
                                              {ledger.trackingCode || 'Ready to Ship'}
                                            </span>
                                          </span>
                                        );
                                      }
                                      return (
                                        <button
                                          type="button"
                                          disabled={shippingOrderDocId === order.docId}
                                          onClick={() => void handleReadyToShip(order)}
                                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F85606] hover:bg-[#E04D05] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                                        >
                                          <Truck className="w-3.5 h-3.5" />
                                          <span>
                                            {shippingOrderDocId === order.docId
                                              ? 'পাঠানো হচ্ছে...'
                                              : 'Ready to Ship'}
                                          </span>
                                        </button>
                                      );
                                    })()}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 3.5: সেলার লেজার ও পেআউট (কমিশন, ৭ দিনের কাউন্টডাউন ও TxnID) */}
                  {activeTab === 'payouts' && (
                    <div className="space-y-4">
                      <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-3.5 text-xs text-[#92400E] leading-relaxed">
                        প্রতিটি অর্ডার থেকে প্ল্যাটফর্ম কমিশন ({commissionRate}%) কেটে বাকি টাকা আপনার লেজারে জমা থাকে। Steadfast ডেলিভারি নিশ্চিত করার পর ৭ দিন রিটার্ন পিরিয়ড শেষ হলে অ্যাডমিন বাইরে ব্যাংক/বিকাশে টাকা পাঠিয়ে এখানে TxnID যোগ করবেন।
                      </div>

                      {(() => {
                        let holding = 0;
                        let disputed = 0;
                        let ready = 0;
                        let paid = 0;
                        for (const l of myLedgers) {
                          const eff = computeEffectiveLedgerStatus(l);
                          if (eff === 'holding') holding += l.sellerNetAmount;
                          else if (eff === 'disputed') disputed += l.sellerNetAmount;
                          else if (eff === 'ready-for-payout') ready += l.sellerNetAmount;
                          else if (eff === 'paid') paid += l.sellerNetAmount;
                        }
                        return (
                          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                            {[
                              { label: '৭ দিনের হোল্ডে', val: holding, cls: 'text-[#B45309]' },
                              { label: 'লক / অভিযোগ', val: disputed, cls: 'text-[#B91C1C]' },
                              { label: 'টাকা পাওয়ার যোগ্য', val: ready, cls: 'text-[#1D4ED8]' },
                              { label: 'মোট প্রাপ্ত (Paid)', val: paid, cls: 'text-[#047857]' },
                            ].map((kpi) => (
                              <div key={kpi.label} className="bg-white border border-[#E5E7EB] rounded-xl p-3.5">
                                <p className="text-[11px] text-[#757575]">{kpi.label}</p>
                                <p className={`text-base font-bold mt-1 tabular-nums ${kpi.cls}`}>
                                  {formatBDT(kpi.val, langCode)}
                                </p>
                              </div>
                            ))}
                          </div>
                        );
                      })()}

                      {myLedgers.length === 0 ? (
                        <div className="bg-white border border-[#E5E7EB] rounded-xl p-10 text-center space-y-2">
                          <Wallet className="w-8 h-8 text-[#D1D5DB] mx-auto" />
                          <p className="text-sm text-[#757575]">
                            এখনো কোনো লেজার রেকর্ড তৈরি হয়নি। অর্ডার ট্যাবে গিয়ে &quot;Ready to Ship&quot; বাটনে ক্লিক করুন।
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {myLedgers.map((entry) => {
                            const eff = computeEffectiveLedgerStatus(entry);
                            const daysLeft = entry.holdUntilMs
                              ? Math.max(0, Math.ceil((entry.holdUntilMs - Date.now()) / (24 * 60 * 60 * 1000)))
                              : null;
                            return (
                              <div key={entry.id} className="bg-white border border-[#E5E7EB] rounded-xl p-4 space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono text-sm font-bold text-[#212121]">
                                      #{entry.orderId}
                                    </span>
                                    <span className="px-2 py-0.5 text-[11px] font-bold rounded bg-[#F5F5F5] text-[#525252]">
                                      {eff === 'paid'
                                        ? 'পরিশোধিত (Paid)'
                                        : eff === 'ready-for-payout'
                                          ? 'টাকা পাওয়ার যোগ্য'
                                          : eff === 'holding'
                                            ? `৭ দিনের হোল্ডে (বাকি ~${daysLeft} দিন)`
                                            : eff === 'disputed'
                                              ? 'অভিযোগের কারণে লক'
                                              : 'ডেলিভারির অপেক্ষায়'}
                                    </span>
                                  </div>
                                  <span className="text-xs font-bold text-[#15803D] tabular-nums">
                                    নিট প্রাপ্য: {formatBDT(entry.sellerNetAmount, langCode)}
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#757575] tabular-nums">
                                  <span>মোট: {formatBDT(entry.grossAmount, langCode)}</span>
                                  <span>কমিশন ({entry.commissionRate}%): -{formatBDT(entry.commissionAmount, langCode)}</span>
                                  {entry.trackingCode && (
                                    <span className="font-mono">ট্র্যাকিং: {entry.trackingCode}</span>
                                  )}
                                  {entry.payoutTxnId && (
                                    <span className="font-mono font-bold text-[#047857]">
                                      {entry.payoutMethod} TxnID: {entry.payoutTxnId}
                                    </span>
                                  )}
                                </div>
                                {entry.disputeLocked && entry.disputeReason && (
                                  <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-2.5 py-1.5">
                                    লকের কারণ: {entry.disputeReason}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 4: SPECIAL DISCOUNT CAMPAIGNS (OPT-IN) & QUESTION VOUCHERS (LOCKED) */}
                  {activeTab === 'offers' && (() => {
                    const nowMs = Date.now();
                    const visibleCampaigns = campaigns.filter((c) => {
                      const phase = getCampaignPhase(c, nowMs);
                      return c.active && (phase === 'live' || phase === 'upcoming');
                    });
                    const optedIds = new Set(
                      Array.isArray(seller.optedInCampaignIds)
                        ? seller.optedInCampaignIds
                        : [],
                    );
                    const liveSellerProductsCount = myProducts.filter(
                      (p) => p.published !== false && !isOutOfStock(p.stockStatus),
                    ).length;

                    return (
                      <div className="space-y-5">
                        {/* Section A: Optional Special Discount Campaigns */}
                        <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
                          <div className="px-5 py-4 border-b border-[#F0F0F0] flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <h4 className="text-sm font-bold text-[#212121] flex items-center gap-2">
                                <Flame className="w-4 h-4 text-[#F85606]" />
                                <span>বিশেষ ডিসকাউন্ট ক্যাম্পেইন (আপনার ঐচ্ছিক)</span>
                              </h4>
                              <p className="text-xs text-[#6B7280] mt-1">
                                অ্যাডমিন নির্ধারিত সময়ের জন্য বিশেষ ছাড়ের ক্যাম্পেইন চালু করলে আপনি চাইলে আপনার শপ যুক্ত করতে পারেন অথবা বন্ধ রাখতে পারেন।
                              </p>
                            </div>
                            <span className="px-2.5 py-1 rounded-full bg-[#FFF2EB] text-[#C2410C] border border-[#FED7AA] text-[11px] font-semibold">
                              সেলার ঐচ্ছিক
                            </span>
                          </div>

                          <div className="p-4 sm:p-5 space-y-3">
                            {visibleCampaigns.length === 0 ? (
                              <div className="py-8 text-center text-sm text-[#757575]">
                                <Flame className="w-8 h-8 mx-auto mb-2 text-[#D1D5DB]" />
                                বর্তমানে কোনো চলমান বা আসন্ন বিশেষ ডিসকাউন্ট ক্যাম্পেইন নেই।
                              </div>
                            ) : (
                              visibleCampaigns.map((camp) => {
                                const phase = getCampaignPhase(camp, nowMs);
                                const isOptedIn = optedIds.has(camp.id);
                                const isBusy = togglingCampaignId === camp.id;
                                return (
                                  <div
                                    key={camp.id}
                                    className={`rounded-xl border p-4 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                                      isOptedIn
                                        ? 'bg-[#F0FDF4] border-[#86EFAC]'
                                        : 'bg-[#FAFAFA] border-[#E5E7EB]'
                                    }`}
                                  >
                                    <div className="space-y-1.5 min-w-0">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="px-2 py-0.5 rounded bg-[#F85606] text-white text-xs font-extrabold tabular-nums">
                                          -{camp.discountPercent}%
                                        </span>
                                        <h5 className="text-sm font-bold text-[#1F2937]">
                                          {camp.title}
                                        </h5>
                                        <span
                                          className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                                            phase === 'live'
                                              ? 'bg-[#DCFCE7] text-[#15803D]'
                                              : 'bg-[#FEF3C7] text-[#92400E]'
                                          }`}
                                        >
                                          {phase === 'live' ? 'এখন চলছে' : 'আসন্ন'}
                                        </span>
                                      </div>
                                      {camp.description && (
                                        <p className="text-xs text-[#525252]">
                                          {camp.description}
                                        </p>
                                      )}
                                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#6B7280]">
                                        <span className="inline-flex items-center gap-1">
                                          <CalendarClock className="w-3.5 h-3.5 text-[#F85606]" />
                                          {formatScheduleWindow(camp.startAtMs, camp.endAtMs, langCode)}
                                        </span>
                                        <span>
                                          {isOptedIn
                                            ? `আপনার ${liveSellerProductsCount}টি পণ্যে এই ছাড় প্রযোজ্য হবে`
                                            : 'যোগ দিলে আপনার প্রকাশিত পণ্যে এই ছাড় দেখা যাবে'}
                                        </span>
                                      </div>
                                    </div>

                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleToggleCampaignOptIn(camp)}
                                      className={`shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 ${
                                        isOptedIn
                                          ? 'bg-white text-[#B91C1C] border border-[#FCA5A5] hover:bg-[#FEF2F2]'
                                          : 'bg-[#F85606] text-white hover:bg-[#E04D05]'
                                      }`}
                                    >
                                      {isBusy ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : isOptedIn ? (
                                        <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                                      ) : (
                                        <Plus className="w-3.5 h-3.5" />
                                      )}
                                      <span>
                                        {isOptedIn ? 'চালু আছে — বন্ধ করুন' : 'অফারে যোগ দিন'}
                                      </span>
                                    </button>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>

                        {/* Section B: Seller's Own Store Promo Codes */}
                        {user?.uid && (
                          <SellerPromoCodesCard
                            sellerUid={user.uid}
                            sellerName={seller.shopName}
                            langCode={langCode}
                            onStatus={setStatusMsg}
                            onError={setErrorMsg}
                          />
                        )}

                        {/* Section C: Platform-Mandatory Question Vouchers / Quiz Coupons (Locked) */}
                        <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
                          <div className="px-5 py-4 border-b border-[#F0F0F0] flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <h4 className="text-sm font-bold text-[#212121] flex items-center gap-2">
                                <Lock className="w-4 h-4 text-[#7A1C32]" />
                                <span>কোশ্চেন ভাউচার / কুইজ কুপন (প্ল্যাটফর্ম বাধ্যতামূলক)</span>
                              </h4>
                              <p className="text-xs text-[#6B7280] mt-1">
                                কোশ্চেন ভাউচারগুলো সম্পূর্ণ প্ল্যাটফর্ম অ্যাডমিন দ্বারা পরিচালিত হয়। এটি সকল শপের জন্য বাধ্যতামূলক এবং সেলার এখান থেকে বন্ধ করতে পারবে না।
                              </p>
                            </div>
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FDF2F8] text-[#7A1C32] border border-[#FBCFE8] text-[11px] font-semibold">
                              <Lock className="w-3 h-3" />
                              বন্ধ করা যাবে না
                            </span>
                          </div>

                          <div className="p-4 sm:p-5 space-y-2.5">
                            {quizzes.length === 0 ? (
                              <div className="py-6 text-center text-sm text-[#757575]">
                                বর্তমানে কোনো সক্রিয় কোশ্চেন ভাউচার চালু নেই।
                              </div>
                            ) : (
                              quizzes.map((qz) => {
                                const phase = getQuizPhase(qz, nowMs);
                                return (
                                  <div
                                    key={qz.id}
                                    className="rounded-xl border border-[#E5E7EB] bg-[#FAF8F5] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                  >
                                    <div className="space-y-1 min-w-0">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="px-2 py-0.5 rounded bg-[#7A1C32] text-white font-mono text-[11px] font-bold">
                                          {qz.couponCode}
                                        </span>
                                        <span className="text-xs font-bold text-[#1F2937]">
                                          {qz.rewardTitle}
                                        </span>
                                        <span
                                          className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                            phase === 'live'
                                              ? 'bg-[#DCFCE7] text-[#15803D]'
                                              : 'bg-[#FEF3C7] text-[#92400E]'
                                          }`}
                                        >
                                          {phase === 'live' ? 'সক্রিয়' : phase === 'upcoming' ? 'আসন্ন' : 'মেয়াদোত্তীর্ণ'}
                                        </span>
                                      </div>
                                      <p className="text-xs text-[#525252] line-clamp-2">
                                        {qz.question}
                                      </p>
                                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#6B7280]">
                                        <span>
                                          ছাড়:{' '}
                                          <strong className="text-[#1F2937]">
                                            {qz.discountType === 'percent'
                                              ? `${qz.discountValue}%`
                                              : formatBDT(qz.discountValue, langCode)}
                                          </strong>
                                        </span>
                                        <span>
                                          ন্যূনতম অর্ডার: {formatBDT(qz.minOrderAmount, langCode)}
                                        </span>
                                        {(qz.startAtMs || qz.endAtMs) && (
                                          <span className="inline-flex items-center gap-1">
                                            <CalendarClock className="w-3 h-3 text-[#7A1C32]" />
                                            {formatScheduleWindow(qz.startAtMs, qz.endAtMs, langCode)}
                                          </span>
                                        )}
                                      </div>
                                    </div>

                                    <div className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EFE6D8] border border-[#D9CDB8] text-[11px] font-semibold text-[#5C1A29]">
                                      <Lock className="w-3.5 h-3.5" />
                                      <span>প্ল্যাটফর্ম বাধ্যতামূলক</span>
                                    </div>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* TAB 5: SHOP SETTINGS + LIVE PREVIEW */}
                  {activeTab === 'shop' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                      <form
                        onSubmit={(e) => void handleShopSubmit(e)}
                        className="lg:col-span-7 bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-3.5"
                      >
                        <h4 className="text-sm font-bold text-[#212121] border-b border-[#F0F0F0] pb-2.5">
                          শপের তথ্য আপডেট করুন
                        </h4>
                        <div>
                          <label className="block text-xs font-semibold text-[#374151] mb-1">
                            শপের নাম *
                          </label>
                          <input
                            value={shopName}
                            onChange={(e) => setShopName(e.target.value)}
                            placeholder="শপের নাম"
                            className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#D1D5DB] focus:outline-none focus:border-[#F85606]"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-[#374151] mb-1">
                              মূল ক্যাটাগরি
                            </label>
                            <select
                              value={categoryFocus}
                              onChange={(e) => setCategoryFocus(e.target.value as CategoryKey)}
                              className="w-full px-3 py-2 text-sm rounded-lg border border-[#D1D5DB] bg-white focus:outline-none focus:border-[#F85606]"
                            >
                              <option value="all">সব ধরনের পণ্য</option>
                              {PRODUCT_CATEGORIES.map((cat) => (
                                <option key={cat.key} value={cat.key}>
                                  {cat.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#374151] mb-1">
                              মোবাইল নম্বর *
                            </label>
                            <input
                              value={phone}
                              onChange={(e) => setPhone(e.target.value)}
                              placeholder="017XXXXXXXX"
                              className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#D1D5DB] focus:outline-none focus:border-[#F85606]"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#374151] mb-1">
                            সংক্ষিপ্ত ট্যাগলাইন
                          </label>
                          <input
                            value={tagline}
                            onChange={(e) => setTagline(e.target.value)}
                            placeholder="যেমন: খাঁটি সুতি ও বাচ্চাদের পোশাক"
                            className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#D1D5DB] focus:outline-none focus:border-[#F85606]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#374151] mb-1">
                            লোগো ছবির লিংক বা আপলোড
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              value={logoUrl}
                              onChange={(e) => setLogoUrl(e.target.value)}
                              placeholder="https://..."
                              className="flex-1 min-w-0 px-3.5 py-2 text-sm rounded-lg border border-[#D1D5DB] focus:outline-none focus:border-[#F85606]"
                            />
                            <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#D1D5DB] bg-[#F9FAFB] hover:bg-[#F3F4F6] cursor-pointer whitespace-nowrap shrink-0">
                              <ImagePlus className="w-4 h-4 text-[#F85606]" />
                              <span>{uploading ? '...' : 'আপলোড'}</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                disabled={uploading}
                                onChange={(e) => void handleUploadImage(e.target.files, 'logo')}
                              />
                            </label>
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#374151] mb-1">
                            ব্যবসার ঠিকানা *
                          </label>
                          <input
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            placeholder="ব্যবসার ঠিকানা"
                            className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#D1D5DB] focus:outline-none focus:border-[#F85606]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#374151] mb-1">
                            শপের বিবরণ
                          </label>
                          <textarea
                            rows={3}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="ক্রেতাদের উদ্দেশ্যে আপনার শপ সম্পর্কে লিখুন..."
                            className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#D1D5DB] focus:outline-none focus:border-[#F85606]"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={savingShop}
                          className="w-full py-2.5 rounded-lg bg-[#F85606] hover:bg-[#E04D05] text-white text-sm font-bold disabled:opacity-60 cursor-pointer"
                        >
                          {savingShop ? 'আপডেট হচ্ছে...' : 'শপ তথ্য সংরক্ষণ করুন'}
                        </button>
                      </form>

                      {/* Live MallikaMall Store Card Preview */}
                      <div className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-3">
                        <p className="text-xs font-bold uppercase tracking-wide text-[#757575]">
                          MallikaMall লাইভ প্রিভিউ
                        </p>
                        <div className="border border-[#E5E7EB] rounded-lg overflow-hidden">
                          <div className="h-16 bg-gradient-to-r from-[#F85606] to-[#FF8A4C] relative" />
                          <div className="px-4 pb-4 -mt-8 flex flex-col items-center text-center">
                            <div className="w-16 h-16 rounded-lg bg-white border-2 border-white shadow-md overflow-hidden flex items-center justify-center mb-2">
                              {logoUrl ? (
                                <ResilientImage
                                  src={logoUrl}
                                  alt={shopName || 'Preview'}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <Store className="w-7 h-7 text-[#F85606]" />
                              )}
                            </div>
                            <div className="flex items-center gap-1 justify-center">
                              <h5 className="text-sm font-bold text-[#212121]">
                                {shopName || 'আপনার শপের নাম'}
                              </h5>
                              {seller.verified && (
                                <BadgeCheck className="w-4 h-4 text-[#F85606] shrink-0" />
                              )}
                            </div>
                            <p className="text-xs text-[#757575] mt-0.5 line-clamp-2">
                              {tagline || 'শপের সংক্ষিপ্ত ট্যাগলাইন এখানে দেখাবে'}
                            </p>
                            <span className="mt-2 px-2 py-0.5 text-[11px] font-medium rounded bg-[#F5F5F5] text-[#525252]">
                              {focusCatLabel}
                            </span>
                            <p className="mt-2.5 text-[11px] text-[#757575] tabular-nums">
                              {sellerAnalytics.liveCount} টি লাইভ পণ্য
                            </p>
                          </div>
                        </div>
                        {onSelectSeller && (
                          <button
                            type="button"
                            onClick={() => onSelectSeller(user.uid)}
                            className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-[#D1D5DB] hover:bg-[#F9FAFB] text-xs font-semibold text-[#212121] cursor-pointer"
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-[#F85606]" />
                            <span>স্টোরফ্রন্টে আমার শপ দেখুন</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
