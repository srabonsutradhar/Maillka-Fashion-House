import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  DEFAULT_DESIGN_SETTINGS,
  DEFAULT_QUIZ_SEEDS,
  OFFICIAL_SELLER_ID,
  PRODUCTS,
  type QuizSeedInput,
} from '../data/products';
import type {
  AdminEmailAccess,
  AdminNoteCategory,
  AdminNoteItem,
  AdsCollectionConfig,
  BlockedPhoneEntry,
  CategoryKey,
  CheckoutFormData,
  CustomerReview,
  DiscountCampaign,
  IncompleteOrder,
  LandingPageConfig,
  LookbookDollItem,
  MissingSearchLog,
  OpsAdminConfig,
  OpsPublicConfig,
  OrderConfirmation,
  OrderItemSummary,
  OrderSource,
  OrderStatus,
  OrderTimelineEvent,
  OrderTrackingRecord,
  PayoutMethod,
  Product,
  PurchaseEntry,
  QuizAdminItem,
  QuizPublic,
  SearchSynonymEntry,
  SellerLedgerEntry,
  SellerLedgerPayoutStatus,
  SellerLedgerShipmentStatus,
  SellerProfile,
  SellerPromoCode,
  SellerStatus,
  StaffRole,
  StoreDesignSettings,
  StoredOrder,
  UserCoinsWallet,
  UserCoupon,
  UserProfile,
} from '../types/store';
import {
  db,
  handleFirestoreError,
  isTransientFirestoreError,
  OperationType,
} from './firebase';
import {
  COIN_DAILY_REWARD,
  COIN_STREAK7_BONUS,
  getTodayUtcDayKey,
  type CoinVoucherTier,
} from './campaigns';
import { computeTrackingHash, normalizeOrderId, normalizePhoneKey } from './orderTracking';
import { computeQuizOptionDigest, generateQuizSalt } from './quizCrypto';
import { sanitizeSafeImageUrl } from './urlSafety';

const MAX_LISTENER_RETRIES = 5;
const BASE_RETRY_DELAY_MS = 1500;

function subscribeWithRetry(
  operationType: OperationType,
  path: string,
  attach: (
    onResetRetry: () => void,
    onStreamError: (error: unknown) => void,
    isDisposed: () => boolean,
  ) => Unsubscribe,
  onError?: (err: Error) => void,
): Unsubscribe {
  let disposed = false;
  let retryCount = 0;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let activeUnsub: Unsubscribe | null = null;

  const cleanupCurrent = () => {
    if (retryTimer !== null) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    if (activeUnsub) {
      try {
        activeUnsub();
      } catch {
        // Ignore teardown errors during disconnect
      }
      activeUnsub = null;
    }
  };

  const handleStreamError = (error: unknown) => {
    if (disposed) return;

    if (isTransientFirestoreError(error)) {
      if (activeUnsub) {
        try {
          activeUnsub();
        } catch {
          // Ignore teardown errors
        }
        activeUnsub = null;
      }

      if (retryCount < MAX_LISTENER_RETRIES) {
        const delay = Math.min(24000, BASE_RETRY_DELAY_MS * 2 ** retryCount);
        retryCount += 1;
        console.warn(
          `Firestore stream interrupted for "${path}". Reconnecting in ${Math.round(delay / 1000)}s (attempt ${retryCount}/${MAX_LISTENER_RETRIES}).`,
        );
        retryTimer = setTimeout(() => {
          retryTimer = null;
          if (!disposed) {
            start();
          }
        }, delay);
        return;
      }

      console.warn(
        `Firestore stream for "${path}" remained unreachable after ${MAX_LISTENER_RETRIES} retries.`,
      );
      if (onError) {
        onError(error instanceof Error ? error : new Error(String(error)));
      }
      return;
    }

    try {
      handleFirestoreError(error, operationType, path);
    } catch (wrapped) {
      if (onError && wrapped instanceof Error) {
        onError(wrapped);
      }
    }
  };

  const onResetRetry = () => {
    retryCount = 0;
  };

  const start = () => {
    if (disposed) return;
    cleanupCurrent();
    activeUnsub = attach(onResetRetry, handleStreamError, () => disposed);
  };

  start();

  return () => {
    disposed = true;
    cleanupCurrent();
  };
}

const FALLBACK_SAFE_IMAGE = '/assets/aistudio/FB_IMG_1796660949185_70f0e639.jpg';

function randomIntInclusive(min: number, max: number): number {
  const range = max - min + 1;
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return min + (buf[0] % range);
}

function sanitizeId(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '-');
  return cleaned.length >= 2 ? cleaned.slice(0, 128) : `mfh-${Date.now()}`;
}

function sanitizeHex(raw: string, fallback: string): string {
  return /^#[0-9A-Fa-f]{6}$/.test(raw) ? raw.toUpperCase() : fallback;
}

function mapDocToProduct(data: Record<string, unknown>, docId: string): Product {
  return {
    id: String(data.id || docId),
    name: String(data.name || ''),
    englishKeywords: String(data.englishKeywords || ''),
    category: (data.category as Product['category']) || 'apparel-orna',
    categoryLabel: String(data.categoryLabel || ''),
    subCategory: String(data.subCategory || ''),
    price: Number(data.price || 0),
    originalPrice:
      typeof data.originalPrice === 'number' && data.originalPrice > 0
        ? data.originalPrice
        : undefined,
    costPrice:
      typeof data.costPrice === 'number' && data.costPrice >= 0
        ? data.costPrice
        : undefined,
    image: String(data.image || ''),
    galleryImages: Array.isArray(data.galleryImages)
      ? data.galleryImages
          .map(String)
          .filter(Boolean)
          .slice(0, 5)
      : [],
    shortDescription: String(data.shortDescription || ''),
    description: String(data.description || ''),
    fabric: String(data.fabric || ''),
    careNote: String(data.careNote || ''),
    sizes: Array.isArray(data.sizes) && data.sizes.length > 0
      ? data.sizes.map(String)
      : ['Standard'],
    colors:
      Array.isArray(data.colors) && data.colors.length > 0
        ? (data.colors as { name?: string; hex?: string }[]).map((c) => ({
            name: String(c.name || 'Default'),
            hex: sanitizeHex(String(c.hex || '#1C1917'), '#1C1917'),
          }))
        : [{ name: 'Default', hex: '#1C1917' }],
    stockStatus: String(data.stockStatus || 'In Stock'),
    featuredTag: data.featuredTag ? String(data.featuredTag) : undefined,
    published: data.published !== false,
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 100,
    sellerId: data.sellerId ? String(data.sellerId) : undefined,
    sellerName: data.sellerName ? String(data.sellerName) : undefined,
    sellerVerified: Boolean(data.sellerVerified),
    isFlashDeal: Boolean(data.isFlashDeal),
    ageGroup: data.ageGroup ? String(data.ageGroup) : undefined,
  };
}

function mapDocToDesign(data: Record<string, unknown>): StoreDesignSettings {
  const gridCols = Number(data.gridColumns);
  const cardRadius = String(data.cardRadius);
  const ratio = String(data.cardImageRatio);
  const speed = String(data.bannerSpeed);
  const runwaySpeed = String(data.runwaySpeed);

  const parsedMessages = Array.isArray(data.bannerMessages)
    ? data.bannerMessages
        .map((m) => String(m || '').trim())
        .filter(Boolean)
        .slice(0, 8)
    : DEFAULT_DESIGN_SETTINGS.bannerMessages;

  const parsedRunwayMessages = Array.isArray(data.runwayMessages)
    ? data.runwayMessages
        .map((m) => String(m || '').trim())
        .filter(Boolean)
        .slice(0, 10)
    : DEFAULT_DESIGN_SETTINGS.runwayMessages || [];

  return {
    storeName: String(data.storeName || DEFAULT_DESIGN_SETTINGS.storeName),
    storeAddress: String(
      data.storeAddress || DEFAULT_DESIGN_SETTINGS.storeAddress,
    ),
    storePhone: String(data.storePhone || DEFAULT_DESIGN_SETTINGS.storePhone),
    storeEmail: String(data.storeEmail || DEFAULT_DESIGN_SETTINGS.storeEmail),
    whatsappNumber: String(
      data.whatsappNumber || DEFAULT_DESIGN_SETTINGS.whatsappNumber || '',
    ),
    heroEyebrow: String(data.heroEyebrow || DEFAULT_DESIGN_SETTINGS.heroEyebrow),
    heroTitle: String(data.heroTitle || DEFAULT_DESIGN_SETTINGS.heroTitle),
    heroSubtitle: String(
      data.heroSubtitle || DEFAULT_DESIGN_SETTINGS.heroSubtitle,
    ),
    heroImage: String(data.heroImage || DEFAULT_DESIGN_SETTINGS.heroImage),
    accentColor: sanitizeHex(
      String(data.accentColor || ''),
      DEFAULT_DESIGN_SETTINGS.accentColor,
    ),
    canvasColor: sanitizeHex(
      String(data.canvasColor || ''),
      DEFAULT_DESIGN_SETTINGS.canvasColor,
    ),
    surfaceColor: sanitizeHex(
      String(data.surfaceColor || ''),
      DEFAULT_DESIGN_SETTINGS.surfaceColor,
    ),
    cardRadius:
      cardRadius === 'sharp' || cardRadius === 'soft' ? cardRadius : 'balanced',
    gridColumns: gridCols === 2 || gridCols === 4 ? gridCols : 3,
    cardImageRatio: ratio === '1:1' || ratio === '3:4' ? ratio : '4:3',
    bannerEnabled:
      typeof data.bannerEnabled === 'boolean'
        ? data.bannerEnabled
        : DEFAULT_DESIGN_SETTINGS.bannerEnabled,
    bannerMessages:
      parsedMessages.length > 0
        ? parsedMessages
        : DEFAULT_DESIGN_SETTINGS.bannerMessages,
    bannerSpeed:
      speed === 'slow' || speed === 'fast' ? speed : 'normal',
    runwayEnabled:
      typeof data.runwayEnabled === 'boolean'
        ? data.runwayEnabled
        : true,
    runwayMessages:
      parsedRunwayMessages.length > 0
        ? parsedRunwayMessages
        : DEFAULT_DESIGN_SETTINGS.runwayMessages,
    runwaySpeed:
      runwaySpeed === 'slow' || runwaySpeed === 'fast' ? runwaySpeed : 'normal',
    seoTitle: String(data.seoTitle || DEFAULT_DESIGN_SETTINGS.seoTitle || ''),
    seoDescription: String(
      data.seoDescription || DEFAULT_DESIGN_SETTINGS.seoDescription || '',
    ),
    seoKeywords: String(
      data.seoKeywords || DEFAULT_DESIGN_SETTINGS.seoKeywords || '',
    ),
    googleSiteVerification: String(data.googleSiteVerification || ''),
    googleVerificationFile: String(data.googleVerificationFile || ''),
    lookbookEnabled:
      typeof data.lookbookEnabled === 'boolean' ? data.lookbookEnabled : true,
    lookbookTitle: String(data.lookbookTitle || ''),
    lookbookSubtitle: String(data.lookbookSubtitle || ''),
    lookbookItems: Array.isArray(data.lookbookItems)
      ? data.lookbookItems
          .map((raw): LookbookDollItem | null => {
            if (!raw || typeof raw !== 'object') return null;
            const item = raw as Record<string, unknown>;
            const id = String(item.id || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
            const dollImage = String(item.dollImage || '').trim().slice(0, 500);
            if (!id || !dollImage) return null;
            return {
              id,
              productId: String(item.productId || '').trim().slice(0, 80),
              labelEn: String(item.labelEn || 'Outfit Look').trim().slice(0, 60),
              labelBn: String(item.labelBn || 'পোশাক লুক').trim().slice(0, 60),
              dollImage,
              accentColor: sanitizeHex(String(item.accentColor || ''), '#F85606'),
              enabled: item.enabled !== false,
            };
          })
          .filter((x): x is LookbookDollItem => x !== null)
          .slice(0, 8)
      : undefined,
  };
}

function buildProductPayload(
  product: Product,
  uid: string,
  publishNow: boolean,
) {
  const safeId = sanitizeId(product.id);
  const ensureMinLen = (raw: string, fallback: string, maxLen: number) => {
    const cleaned = (raw || '').trim().slice(0, maxLen);
    return cleaned.length >= 2 ? cleaned : fallback;
  };
  const cleanName = ensureMinLen(product.name, 'Signature Piece', 120);
  const cleanShortDesc = ensureMinLen(product.shortDescription, cleanName, 240);
  const cleanDesc = ensureMinLen(product.description, cleanShortDesc, 1500);

  const payload: Record<string, unknown> = {
    id: safeId,
    name: cleanName,
    englishKeywords: (product.englishKeywords || '').trim().slice(0, 200),
    category: product.category,
    categoryLabel: ensureMinLen(product.categoryLabel, 'Apparel', 60),
    subCategory: ensureMinLen(product.subCategory, 'Special Collection', 60),
    price: Math.max(1, Math.min(1000000, Math.round(Number(product.price) || 1))),
    image: sanitizeSafeImageUrl(product.image).slice(0, 500) || FALLBACK_SAFE_IMAGE,
    shortDescription: cleanShortDesc,
    description: cleanDesc,
    fabric: ensureMinLen(product.fabric, 'Pure cotton and handloom', 120),
    careNote: ensureMinLen(product.careNote, 'Wash separately using mild detergent.', 240),
    sizes: (product.sizes.length > 0 ? product.sizes : ['Standard'])
      .slice(0, 10)
      .map((s) => s.trim().slice(0, 50))
      .filter(Boolean),
    colors: (product.colors.length > 0
      ? product.colors
      : [{ name: 'Default', hex: '#1C1917' }]
    )
      .slice(0, 10)
      .map((c) => ({
        name: c.name.trim().slice(0, 40) || 'Color',
        hex: sanitizeHex(c.hex, '#1C1917'),
      })),
    stockStatus: ensureMinLen(product.stockStatus || 'In Stock', 'In Stock', 40),
    published: publishNow,
    sortOrder: Math.max(0, Math.min(10000, Number(product.sortOrder ?? 100))),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  };

  if (
    typeof product.originalPrice === 'number' &&
    product.originalPrice > 0
  ) {
    payload.originalPrice = Math.max(
      1,
      Math.min(1000000, Math.round(product.originalPrice)),
    );
  }
  if (typeof product.costPrice === 'number' && product.costPrice >= 0) {
    payload.costPrice = Math.max(
      0,
      Math.min(1000000, Math.round(product.costPrice)),
    );
  }
  if (product.featuredTag && product.featuredTag.trim()) {
    payload.featuredTag = product.featuredTag.trim().slice(0, 40);
  }
  if (Array.isArray(product.galleryImages)) {
    const cleanGallery = product.galleryImages
      .map((u) => sanitizeSafeImageUrl(u).slice(0, 500))
      .filter(Boolean)
      .slice(0, 5);
    if (cleanGallery.length > 0) {
      payload.galleryImages = cleanGallery;
    }
  }
  if (product.sellerId && product.sellerId.trim()) {
    payload.sellerId = sanitizeId(product.sellerId);
  }
  if (product.sellerName && product.sellerName.trim()) {
    payload.sellerName = ensureMinLen(product.sellerName, 'Mallika Official', 80);
  }
  if (typeof product.sellerVerified === 'boolean') {
    payload.sellerVerified = product.sellerVerified;
  }
  if (typeof product.isFlashDeal === 'boolean') {
    payload.isFlashDeal = product.isFlashDeal;
  }
  if (product.ageGroup && product.ageGroup.trim()) {
    payload.ageGroup = product.ageGroup.trim().slice(0, 40);
  }

  return { safeId, payload };
}

function buildDesignPayload(settings: StoreDesignSettings, uid: string) {
  const cleanBannerMessages = (
    Array.isArray(settings.bannerMessages) ? settings.bannerMessages : []
  )
    .map((m) => m.trim().slice(0, 160))
    .filter(Boolean)
    .slice(0, 8);

  const cleanRunwayMessages = (
    Array.isArray(settings.runwayMessages)
      ? settings.runwayMessages
      : DEFAULT_DESIGN_SETTINGS.runwayMessages || []
  )
    .map((m) => m.trim().slice(0, 120))
    .filter(Boolean)
    .slice(0, 10);

  const cleanWhatsapp =
    (settings.whatsappNumber || '').trim().slice(0, 30) ||
    DEFAULT_DESIGN_SETTINGS.whatsappNumber ||
    '+880 1711-004455';

  const rawVerification = (settings.googleSiteVerification || '').trim();
  const metaContentMatch = /content\s*=\s*["']([^"']+)["']/i.exec(rawVerification);
  const cleanVerificationCode = (metaContentMatch ? metaContentMatch[1] : rawVerification)
    .trim()
    .slice(0, 120);

  const rawFile = (settings.googleVerificationFile || '').trim().replace(/^\/+/, '');
  const cleanVerificationFile = /^google[a-zA-Z0-9_-]{1,64}\.html$/.test(rawFile)
    ? rawFile.slice(0, 80)
    : '';

  return {
    storeName: settings.storeName.trim().slice(0, 80) || DEFAULT_DESIGN_SETTINGS.storeName,
    storeAddress:
      (settings.storeAddress || '').trim().slice(0, 240) ||
      DEFAULT_DESIGN_SETTINGS.storeAddress,
    storePhone:
      (settings.storePhone || '').trim().slice(0, 100) ||
      DEFAULT_DESIGN_SETTINGS.storePhone,
    storeEmail:
      (settings.storeEmail || '').trim().slice(0, 120) ||
      DEFAULT_DESIGN_SETTINGS.storeEmail,
    whatsappNumber: cleanWhatsapp.length >= 6 ? cleanWhatsapp : '+880 1711-004455',
    heroEyebrow: settings.heroEyebrow.trim().slice(0, 80) || DEFAULT_DESIGN_SETTINGS.heroEyebrow,
    heroTitle: settings.heroTitle.trim().slice(0, 140) || DEFAULT_DESIGN_SETTINGS.heroTitle,
    heroSubtitle: settings.heroSubtitle.trim().slice(0, 360) || DEFAULT_DESIGN_SETTINGS.heroSubtitle,
    heroImage: sanitizeSafeImageUrl(settings.heroImage).slice(0, 500) || DEFAULT_DESIGN_SETTINGS.heroImage,
    accentColor: sanitizeHex(settings.accentColor, DEFAULT_DESIGN_SETTINGS.accentColor),
    canvasColor: sanitizeHex(settings.canvasColor, DEFAULT_DESIGN_SETTINGS.canvasColor),
    surfaceColor: sanitizeHex(settings.surfaceColor, DEFAULT_DESIGN_SETTINGS.surfaceColor),
    cardRadius: settings.cardRadius,
    gridColumns: Math.max(2, Math.min(4, Math.round(settings.gridColumns))),
    cardImageRatio: settings.cardImageRatio,
    bannerEnabled: Boolean(settings.bannerEnabled),
    bannerMessages: cleanBannerMessages,
    bannerSpeed:
      settings.bannerSpeed === 'slow' || settings.bannerSpeed === 'fast'
        ? settings.bannerSpeed
        : 'normal',
    runwayEnabled: settings.runwayEnabled !== false,
    runwayMessages: cleanRunwayMessages,
    runwaySpeed:
      settings.runwaySpeed === 'slow' || settings.runwaySpeed === 'fast'
        ? settings.runwaySpeed
        : 'normal',
    seoTitle: (settings.seoTitle || '').trim().slice(0, 90),
    seoDescription: (settings.seoDescription || '').trim().slice(0, 220),
    seoKeywords: (settings.seoKeywords || '').trim().slice(0, 300),
    googleSiteVerification: cleanVerificationCode,
    googleVerificationFile: cleanVerificationFile,
    lookbookEnabled: settings.lookbookEnabled !== false,
    lookbookTitle: (settings.lookbookTitle || '').trim().slice(0, 80),
    lookbookSubtitle: (settings.lookbookSubtitle || '').trim().slice(0, 180),
    lookbookItems: (Array.isArray(settings.lookbookItems) ? settings.lookbookItems : [])
      .slice(0, 8)
      .map((item, idx) => {
        const cleanId =
          (item.id || `doll-${idx + 1}`).trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) ||
          `doll-${idx + 1}`;
        const safeImg = sanitizeSafeImageUrl(item.dollImage || '').slice(0, 500) || '/dolls/jamdani';
        return {
          id: cleanId,
          productId: (item.productId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80),
          labelEn: (item.labelEn || 'Outfit Look').trim().slice(0, 60) || 'Outfit Look',
          labelBn: (item.labelBn || 'পোশাক লুক').trim().slice(0, 60) || 'পোশাক লুক',
          dollImage: safeImg,
          accentColor: sanitizeHex(item.accentColor || '', '#F85606'),
          enabled: item.enabled !== false,
        };
      }),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  };
}

export function subscribePublishedProducts(
  onData: (products: Product[], hasRemoteData: boolean) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'products';
  const q = query(collection(db, path), where('published', '==', true), limit(200));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snapshot) => {
          if (isDisposed()) return;
          resetRetry();
          if (snapshot.empty) {
            onData([], false);
            return;
          }
          const list = snapshot.docs
            .map((d) => mapDocToProduct(d.data() as Record<string, unknown>, d.id))
            .sort((a, b) => (a.sortOrder ?? 100) - (b.sortOrder ?? 100));
          onData(list, true);
        },
        onStreamError,
      ),
    onError,
  );
}

export function subscribeAllProductsAdmin(
  onData: (products: Product[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'products';
  const q = query(collection(db, path), limit(300));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snapshot) => {
          if (isDisposed()) return;
          resetRetry();
          const list = snapshot.docs
            .map((d) => mapDocToProduct(d.data() as Record<string, unknown>, d.id))
            .sort((a, b) => (a.sortOrder ?? 100) - (b.sortOrder ?? 100));
          onData(list);
        },
        onStreamError,
      ),
    onError,
  );
}

export function subscribePublishedDesign(
  onData: (settings: StoreDesignSettings | null) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'storeSettings/published';
  return subscribeWithRetry(
    OperationType.GET,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        doc(db, 'storeSettings', 'published'),
        (snap) => {
          if (isDisposed()) return;
          resetRetry();
          if (!snap.exists()) {
            onData(null);
            return;
          }
          onData(mapDocToDesign(snap.data() as Record<string, unknown>));
        },
        onStreamError,
      ),
    onError,
  );
}

export function subscribeDraftDesign(
  onData: (settings: StoreDesignSettings | null) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'storeSettings/draft';
  return subscribeWithRetry(
    OperationType.GET,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        doc(db, 'storeSettings', 'draft'),
        (snap) => {
          if (isDisposed()) return;
          resetRetry();
          if (!snap.exists()) {
            onData(null);
            return;
          }
          onData(mapDocToDesign(snap.data() as Record<string, unknown>));
        },
        onStreamError,
      ),
    onError,
  );
}

export function subscribeOrdersAdmin(
  onData: (orders: StoredOrder[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'orders';
  const q = query(collection(db, path), limit(300));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snapshot) => {
          if (isDisposed()) return;
          resetRetry();
          const orders: StoredOrder[] = snapshot.docs.map((d) => {
            const data = d.data() as Record<string, unknown>;
            const ts = data.createdAt as { toDate?: () => Date } | undefined;
            const createdDate = ts?.toDate ? ts.toDate() : new Date();
            return {
              docId: d.id,
              userId: data.userId ? String(data.userId) : undefined,
              orderId: String(data.orderId || d.id),
              createdAt: createdDate.toLocaleString('en-US', {
                dateStyle: 'medium',
                timeStyle: 'short',
              }),
              customerName: String(data.customerName || ''),
              phone: String(data.phone || ''),
              area: data.area === 'outside' ? 'outside' : 'dhaka',
              areaLabel: String(data.areaLabel || ''),
              address: String(data.address || ''),
              deliveryNote: String(data.deliveryNote || ''),
              paymentMethod: String(data.paymentMethod || 'Cash on Delivery'),
              subtotal: Number(data.subtotal || 0),
              discountAmount:
                typeof data.discountAmount === 'number' ? data.discountAmount : 0,
              couponCode: data.couponCode ? String(data.couponCode) : undefined,
              deliveryFee: Number(data.deliveryFee || 0),
              total: Number(data.total || 0),
              status: (data.status as OrderStatus) || 'নতুন অর্ডার',
              createdAtMs: createdDate.getTime(),
              monthKey: `${createdDate.getFullYear()}-${String(createdDate.getMonth() + 1).padStart(2, '0')}`,
              items: Array.isArray(data.items)
                ? (data.items as OrderItemSummary[])
                : [],
              sellerIds: Array.isArray(data.sellerIds)
                ? data.sellerIds.map(String).filter(Boolean)
                : [],
              trackingHash: data.trackingHash ? String(data.trackingHash) : undefined,
              courierName: data.courierName ? String(data.courierName) : undefined,
              trackingCode: data.trackingCode ? String(data.trackingCode) : undefined,
              parcelWeightKg:
                typeof data.parcelWeightKg === 'number' ? data.parcelWeightKg : undefined,
              internalNote: data.internalNote ? String(data.internalNote) : undefined,
              courierCost:
                typeof data.courierCost === 'number' ? data.courierCost : undefined,
              packagingCost:
                typeof data.packagingCost === 'number' ? data.packagingCost : undefined,
              codCharge:
                typeof data.codCharge === 'number' ? data.codCharge : undefined,
              timeline: Array.isArray(data.timeline)
                ? (data.timeline as OrderTimelineEvent[])
                : undefined,
              deletedAtMs:
                typeof data.deletedAtMs === 'number' ? data.deletedAtMs : undefined,
              source: (data.source as OrderSource) || 'website',
            };
          });
          orders.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0) || b.docId.localeCompare(a.docId));
          onData(orders);
        },
        onStreamError,
      ),
    onError,
  );
}

export async function seedInitialCatalogIfEmpty(uid: string): Promise<void> {
  try {
    const existingProducts = await getDocs(collection(db, 'products'));
    if (existingProducts.empty) {
      const batch = writeBatch(db);
      PRODUCTS.forEach((product, idx) => {
        const { safeId, payload } = buildProductPayload(
          { ...product, sortOrder: idx + 1 },
          uid,
          true,
        );
        batch.set(doc(db, 'products', safeId), payload);
      });
      await batch.commit();
    }

    const publishedDesignSnap = await getDoc(
      doc(db, 'storeSettings', 'published'),
    );
    if (!publishedDesignSnap.exists()) {
      const designPayload = buildDesignPayload(DEFAULT_DESIGN_SETTINGS, uid);
      await setDoc(doc(db, 'storeSettings', 'published'), designPayload);
      await setDoc(doc(db, 'storeSettings', 'draft'), designPayload);
    }
    const existingQuizzes = await getDocs(collection(db, 'quizzes'));
    if (existingQuizzes.empty) {
      await seedStarterQuizzesIfEmpty(uid);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

export async function seedStarterQuizzesIfEmpty(uid: string): Promise<number> {
  try {
    const existing = await getDocs(collection(db, 'quizzes'));
    if (!existing.empty) return 0;

    for (const seed of DEFAULT_QUIZ_SEEDS) {
      await saveQuizAdmin(seed, uid);
    }
    return DEFAULT_QUIZ_SEEDS.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'quizzes');
  }
}

export async function saveProductToFirestore(
  product: Product,
  uid: string,
  publishNow: boolean,
): Promise<void> {
  const { safeId, payload } = buildProductPayload(product, uid, publishNow);
  const path = `products/${safeId}`;
  try {
    await setDoc(doc(db, 'products', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function publishAllDraftProducts(
  products: Product[],
  uid: string,
): Promise<number> {
  const drafts = products.filter((p) => p.published === false);
  if (drafts.length === 0) return 0;

  try {
    const batch = writeBatch(db);
    for (const p of drafts) {
      const { safeId, payload } = buildProductPayload(p, uid, true);
      batch.set(doc(db, 'products', safeId), payload);
    }
    await batch.commit();
    return drafts.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

export async function deleteProductFromFirestore(
  productId: string,
): Promise<void> {
  const safeId = sanitizeId(productId);
  const path = `products/${safeId}`;
  try {
    await deleteDoc(doc(db, 'products', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveDesignSettings(
  settings: StoreDesignSettings,
  uid: string,
  target: 'draft' | 'published',
): Promise<void> {
  const path = `storeSettings/${target}`;
  const payload = buildDesignPayload(settings, uid);
  try {
    await setDoc(doc(db, 'storeSettings', target), payload);
    if (target === 'published') {
      await setDoc(doc(db, 'storeSettings', 'draft'), payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createOrderInFirestore(
  form: CheckoutFormData,
  items: {
    productId: string;
    name: string;
    size: string;
    colorName: string;
    quantity: number;
    unitPrice: number;
    unitCost?: number;
    sellerId?: string;
    sellerName?: string;
  }[],
  options?: {
    userId?: string;
    coupon?: UserCoupon | null;
    sellerPromo?: SellerPromoCode | null;
    deliveryCharges?: {
      insideDhaka: number;
      outsideDhaka: number;
      freeThreshold: number;
    };
    source?: OrderSource;
  },
): Promise<OrderConfirmation> {
  const orderNum = randomIntInclusive(1000, 9999);
  const orderId = `MFH-${orderNum}`;
  const docId = `${Date.now()}-${orderId}`;
  const path = `orders/${docId}`;

  const verifiedItems: OrderItemSummary[] = items.slice(0, 25).map((item) => {
    const qty = Math.max(1, Math.min(50, Math.floor(item.quantity)));
    const unitPrice = Math.max(1, Math.round(item.unitPrice));
    const unitCost =
      typeof item.unitCost === 'number' && item.unitCost >= 0
        ? Math.round(item.unitCost)
        : undefined;
    return {
      productId: item.productId,
      name: item.name.slice(0, 120),
      size: item.size.slice(0, 50),
      colorName: item.colorName.slice(0, 40),
      quantity: qty,
      unitPrice,
      ...(unitCost !== undefined ? { unitCost } : {}),
      ...(item.sellerId ? { sellerId: sanitizeId(item.sellerId) } : {}),
      ...(item.sellerName ? { sellerName: item.sellerName.trim().slice(0, 80) } : {}),
      lineTotal: unitPrice * qty,
    };
  });

  const sellerIds = Array.from(
    new Set(
      verifiedItems
        .map((i) => i.sellerId)
        .filter((s): s is string => Boolean(s && s.length >= 2)),
    ),
  ).slice(0, 25);

  const subtotal = verifiedItems.reduce((sum, i) => sum + i.lineTotal, 0);
  const coupon = options?.coupon || null;
  const sellerPromo = !coupon ? options?.sellerPromo || null : null;

  let discountAmount = 0;
  let usedCouponQuiz = false;
  let usedSellerPromo = false;

  if (
    coupon &&
    !coupon.used &&
    options?.userId &&
    subtotal >= coupon.minOrderAmount
  ) {
    discountAmount =
      coupon.discountType === 'fixed'
        ? Math.min(subtotal, Math.round(coupon.discountValue))
        : Math.min(subtotal, Math.round((subtotal * coupon.discountValue) / 100));
    usedCouponQuiz = discountAmount > 0;
  } else if (sellerPromo && sellerPromo.active) {
    const promoSellerSubtotal = verifiedItems
      .filter((i) => i.sellerId === sellerPromo.sellerId)
      .reduce((sum, i) => sum + i.lineTotal, 0);
    if (promoSellerSubtotal > 0 && promoSellerSubtotal >= sellerPromo.minOrderAmount) {
      discountAmount =
        sellerPromo.discountType === 'fixed'
          ? Math.min(promoSellerSubtotal, Math.round(sellerPromo.discountValue))
          : Math.min(
              promoSellerSubtotal,
              Math.round((promoSellerSubtotal * sellerPromo.discountValue) / 100),
            );
      usedSellerPromo = discountAmount > 0;
    }
  }

  const insideFee = options?.deliveryCharges?.insideDhaka ?? 70;
  const outsideFee = options?.deliveryCharges?.outsideDhaka ?? 130;
  const freeThreshold = options?.deliveryCharges?.freeThreshold ?? 2500;
  const baseDeliveryFee = form.area === 'outside' ? outsideFee : insideFee;
  const deliveryFee = freeThreshold > 0 && subtotal >= freeThreshold ? 0 : baseDeliveryFee;
  const total = Math.max(0, subtotal - discountAmount + deliveryFee);
  const areaLabel = form.area === 'outside' ? 'Outside Dhaka' : 'Inside Dhaka';
  const cleanPhone = form.phone.trim().slice(0, 24);
  const trackingHash = await computeTrackingHash(orderId, cleanPhone);
  const nowMs = Date.now();
  const initialTimeline: OrderTimelineEvent[] = [
    { atMs: nowMs, label: 'New order accepted' },
  ];
  const itemCount = verifiedItems.reduce((s, i) => s + i.quantity, 0);

  const payload: Record<string, unknown> = {
    orderId,
    customerName: form.customerName.trim().slice(0, 100),
    phone: cleanPhone,
    area: form.area,
    areaLabel,
    address: form.address.trim().slice(0, 300),
    paymentMethod: 'Cash on Delivery',
    subtotal,
    deliveryFee,
    total,
    status: 'নতুন অর্ডার',
    items: verifiedItems,
    trackingHash,
    timeline: initialTimeline,
    source: options?.source || 'website',
    createdAt: serverTimestamp(),
  };

  if (sellerIds.length > 0) {
    payload.sellerIds = sellerIds;
  }
  if (options?.userId) {
    payload.userId = options.userId;
  }
  if (usedCouponQuiz && coupon && options?.userId) {
    payload.discountAmount = discountAmount;
    payload.couponCode = coupon.couponCode.slice(0, 40);
    payload.couponQuizId = sanitizeId(coupon.quizId);
  } else if (usedSellerPromo && sellerPromo) {
    payload.discountAmount = discountAmount;
    payload.couponCode = sellerPromo.code.toUpperCase().slice(0, 24);
    payload.promoSellerId = sanitizeId(sellerPromo.sellerId);
  }
  if (form.deliveryNote.trim()) {
    payload.deliveryNote = form.deliveryNote.trim().slice(0, 240);
  }

  const trackingPayload: Record<string, unknown> = {
    orderId,
    status: 'নতুন অর্ডার',
    areaLabel,
    itemCount: Math.max(1, Math.min(100, itemCount)),
    total,
    timeline: initialTimeline,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', docId), payload);
    batch.set(doc(db, 'orderTracking', trackingHash), trackingPayload);
    if (usedCouponQuiz && coupon && options?.userId) {
      batch.update(
        doc(db, 'users', options.userId, 'coupons', sanitizeId(coupon.quizId)),
        {
          used: true,
          usedInOrderId: orderId,
          usedAt: serverTimestamp(),
        },
      );
    }
    await batch.commit();

    return {
      orderId,
      createdAt: new Date().toLocaleString('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
      customerName: form.customerName.trim(),
      phone: cleanPhone,
      areaLabel,
      address: form.address.trim(),
      deliveryNote: form.deliveryNote.trim(),
      paymentMethod: 'Cash on Delivery',
      subtotal,
      discountAmount: discountAmount > 0 ? discountAmount : undefined,
      couponCode: usedCouponQuiz && coupon
        ? coupon.couponCode
        : usedSellerPromo && sellerPromo
          ? sellerPromo.code
          : undefined,
      promoSellerId: usedSellerPromo && sellerPromo ? sellerPromo.sellerId : undefined,
      deliveryFee,
      total,
      items: verifiedItems,
      sellerIds,
      trackingHash,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOrderStatusInFirestore(
  docId: string,
  status: OrderStatus,
  trackingHash?: string,
  currentTimeline?: OrderTimelineEvent[],
): Promise<void> {
  const path = `orders/${docId}`;
  const nextTimeline = [
    { atMs: Date.now(), label: `Status: ${status}` },
    ...(Array.isArray(currentTimeline) ? currentTimeline : []),
  ].slice(0, 35);
  try {
    await updateDoc(doc(db, 'orders', docId), { status, timeline: nextTimeline });
    if (trackingHash && /^[a-f0-9]{64}$/.test(trackingHash)) {
      await updateDoc(doc(db, 'orderTracking', trackingHash), {
        status,
        timeline: nextTimeline,
        updatedAt: serverTimestamp(),
      }).catch(() => {
        // Non-blocking sync for legacy orders without a tracking doc
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// =========================================================
// Customer Profile, Quiz & Coupon Sync Functions
// =========================================================

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}`;
  return subscribeWithRetry(
    OperationType.GET,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        doc(db, 'users', uid),
        (snap) => {
          if (isDisposed()) return;
          resetRetry();
          if (!snap.exists()) {
            onData(null);
            return;
          }
          const d = snap.data() as Record<string, unknown>;
          onData({
            uid: String(d.uid || uid),
            fullName: String(d.fullName || ''),
            phone: String(d.phone || ''),
            defaultArea: d.defaultArea === 'outside' ? 'outside' : 'dhaka',
            defaultAddress: String(d.defaultAddress || ''),
            defaultNote: String(d.defaultNote || ''),
            createdAt: d.createdAt,
          });
        },
        onStreamError,
      ),
    onError,
  );
}

export async function saveUserProfileToFirestore(
  uid: string,
  data: {
    fullName: string;
    phone: string;
    defaultArea: 'dhaka' | 'outside';
    defaultAddress: string;
    defaultNote: string;
  },
  existingCreatedAt?: unknown,
): Promise<void> {
  const path = `users/${uid}`;
  const cleanNote = data.defaultNote.trim().slice(0, 240);
  try {
    if (existingCreatedAt) {
      const updatePayload: Record<string, unknown> = {
        fullName: data.fullName.trim().slice(0, 100),
        phone: data.phone.trim().slice(0, 24),
        defaultArea: data.defaultArea,
        defaultAddress: data.defaultAddress.trim().slice(0, 300),
        defaultNote: cleanNote,
        updatedAt: serverTimestamp(),
      };
      await updateDoc(doc(db, 'users', uid), updatePayload);
    } else {
      const createPayload: Record<string, unknown> = {
        uid,
        fullName: data.fullName.trim().slice(0, 100),
        phone: data.phone.trim().slice(0, 24),
        defaultArea: data.defaultArea,
        defaultAddress: data.defaultAddress.trim().slice(0, 300),
        defaultNote: cleanNote,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'users', uid), createPayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserCoupons(
  uid: string,
  onData: (coupons: UserCoupon[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}/coupons`;
  const q = query(collection(db, 'users', uid, 'coupons'), limit(100));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snapshot) => {
          if (isDisposed()) return;
          resetRetry();
          const list: UserCoupon[] = snapshot.docs.map((d) => {
            const data = d.data() as Record<string, unknown>;
            const ts = data.claimedAt as { toDate?: () => Date } | undefined;
            return {
              quizId: String(data.quizId || d.id),
              couponCode: String(data.couponCode || ''),
              rewardTitle: String(data.rewardTitle || ''),
              discountType: data.discountType === 'percent' ? 'percent' : 'fixed',
              discountValue: Number(data.discountValue || 0),
              minOrderAmount: Number(data.minOrderAmount || 0),
              selectedOption: Number(data.selectedOption ?? 0),
              used: Boolean(data.used),
              usedInOrderId: data.usedInOrderId
                ? String(data.usedInOrderId)
                : undefined,
              source: data.source === 'coin' ? 'coin' : 'quiz',
              coinsSpent:
                typeof data.coinsSpent === 'number' ? data.coinsSpent : undefined,
              claimedAtText: ts?.toDate
                ? ts.toDate().toLocaleDateString('en-US', { dateStyle: 'medium' })
                : undefined,
            };
          });
          onData(list);
        },
        onStreamError,
      ),
    onError,
  );
}

export function subscribeUserOrders(
  uid: string,
  onData: (orders: StoredOrder[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'orders';
  const q = query(collection(db, path), where('userId', '==', uid), limit(100));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snapshot) => {
          if (isDisposed()) return;
          resetRetry();
          const orders: StoredOrder[] = snapshot.docs.map((d) => {
            const data = d.data() as Record<string, unknown>;
            const ts = data.createdAt as { toDate?: () => Date } | undefined;
            const createdDate = ts?.toDate ? ts.toDate() : new Date();
            return {
              docId: d.id,
              userId: data.userId ? String(data.userId) : undefined,
              orderId: String(data.orderId || d.id),
              createdAt: createdDate.toLocaleString('en-US', {
                dateStyle: 'medium',
                timeStyle: 'short',
              }),
              customerName: String(data.customerName || ''),
              phone: String(data.phone || ''),
              area: data.area === 'outside' ? 'outside' : 'dhaka',
              areaLabel: String(data.areaLabel || ''),
              address: String(data.address || ''),
              deliveryNote: String(data.deliveryNote || ''),
              paymentMethod: String(data.paymentMethod || 'Cash on Delivery'),
              subtotal: Number(data.subtotal || 0),
              discountAmount:
                typeof data.discountAmount === 'number' ? data.discountAmount : 0,
              couponCode: data.couponCode ? String(data.couponCode) : undefined,
              deliveryFee: Number(data.deliveryFee || 0),
              total: Number(data.total || 0),
              status: (data.status as OrderStatus) || 'নতুন অর্ডার',
              items: Array.isArray(data.items)
                ? (data.items as OrderItemSummary[])
                : [],
            };
          });
          orders.sort((a, b) => b.docId.localeCompare(a.docId));
          onData(orders);
        },
        onStreamError,
      ),
    onError,
  );
}

function mapDocToQuizPublic(
  data: Record<string, unknown>,
  docId: string,
): QuizPublic {
  return {
    id: String(data.id || docId),
    question: String(data.question || ''),
    options: Array.isArray(data.options)
      ? data.options.map(String).slice(0, 4)
      : [],
    optionSalt: String(data.optionSalt || ''),
    optionDigest: String(data.optionDigest || ''),
    rewardTitle: String(data.rewardTitle || ''),
    couponCode: String(data.couponCode || ''),
    discountType: data.discountType === 'percent' ? 'percent' : 'fixed',
    discountValue: Number(data.discountValue || 0),
    minOrderAmount: Number(data.minOrderAmount || 0),
    active: data.active !== false,
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 10,
    startAtMs:
      typeof data.startAtMs === 'number' && data.startAtMs > 0
        ? data.startAtMs
        : undefined,
    endAtMs:
      typeof data.endAtMs === 'number' && data.endAtMs > 0
        ? data.endAtMs
        : undefined,
  };
}

export function subscribeActiveQuizzes(
  onData: (quizzes: QuizPublic[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'quizzes';
  const q = query(collection(db, path), where('active', '==', true), limit(50));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snapshot) => {
          if (isDisposed()) return;
          resetRetry();
          const list = snapshot.docs
            .map((d) => mapDocToQuizPublic(d.data() as Record<string, unknown>, d.id))
            .sort((a, b) => a.sortOrder - b.sortOrder);
          onData(list);
        },
        onStreamError,
      ),
    onError,
  );
}

export function subscribeAdminQuizzes(
  onData: (quizzes: QuizAdminItem[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'quizzes';
  const q = query(collection(db, path), limit(100));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        async (snapshot) => {
          if (isDisposed()) return;
          resetRetry();
          try {
            const answerDocs = await getDocs(query(collection(db, 'quizAnswers'), limit(100)));
            if (isDisposed()) return;
            const answerMap = new Map<string, number>();
            answerDocs.docs.forEach((ad) => {
              const val = (ad.data() as Record<string, unknown>).correctOptionIndex;
              if (typeof val === 'number') {
                answerMap.set(ad.id, val);
              }
            });

            const list: QuizAdminItem[] = snapshot.docs
              .map((d) => {
                const pub = mapDocToQuizPublic(
                  d.data() as Record<string, unknown>,
                  d.id,
                );
                return {
                  ...pub,
                  correctOptionIndex: answerMap.get(pub.id) ?? 0,
                };
              })
              .sort((a, b) => a.sortOrder - b.sortOrder);
            onData(list);
          } catch (err) {
            if (isDisposed()) return;
            if (isTransientFirestoreError(err)) {
              console.warn('Temporary error loading quiz answers:', err);
              return;
            }
            if (onError && err instanceof Error) onError(err);
          }
        },
        onStreamError,
      ),
    onError,
  );
}

export async function saveQuizAdmin(
  quiz: QuizSeedInput,
  uid: string,
): Promise<void> {
  const safeId = sanitizeId(quiz.id);
  const cleanOptions = quiz.options
    .map((o) => o.trim().slice(0, 150))
    .filter(Boolean)
    .slice(0, 4);
  const safeCorrectIdx = Math.max(
    0,
    Math.min(cleanOptions.length - 1, Math.floor(quiz.correctOptionIndex)),
  );
  const cleanCode =
    quiz.couponCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 40) || `MFH${Date.now().toString().slice(-4)}`;
  const discountType = quiz.discountType === 'percent' ? 'percent' : 'fixed';
  const discountValue =
    discountType === 'percent'
      ? Math.max(1, Math.min(80, Math.round(Number(quiz.discountValue) || 10)))
      : Math.max(1, Math.min(100000, Math.round(Number(quiz.discountValue) || 50)));
  const minOrderAmount = Math.max(
    0,
    Math.min(1000000, Math.round(Number(quiz.minOrderAmount) || 0)),
  );

  const optionSalt = generateQuizSalt();
  const optionDigest = await computeQuizOptionDigest(
    safeId,
    safeCorrectIdx,
    optionSalt,
  );

  const publicPayload: Record<string, unknown> = {
    id: safeId,
    question: quiz.question.trim().slice(0, 300),
    options: cleanOptions,
    optionSalt,
    optionDigest,
    rewardTitle: quiz.rewardTitle.trim().slice(0, 120),
    couponCode: cleanCode,
    discountType,
    discountValue,
    minOrderAmount,
    active: Boolean(quiz.active),
    sortOrder: Math.max(0, Math.min(10000, Number(quiz.sortOrder ?? 1))),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  };

  const secretPayload: Record<string, unknown> = {
    quizId: safeId,
    correctOptionIndex: safeCorrectIdx,
    couponCode: cleanCode,
    discountType,
    discountValue,
    minOrderAmount,
    active: Boolean(quiz.active),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  };

  if (typeof quiz.startAtMs === 'number' && quiz.startAtMs > 0) {
    publicPayload.startAtMs = Math.round(quiz.startAtMs);
    secretPayload.startAtMs = Math.round(quiz.startAtMs);
  }
  if (typeof quiz.endAtMs === 'number' && quiz.endAtMs > 0) {
    publicPayload.endAtMs = Math.round(quiz.endAtMs);
    secretPayload.endAtMs = Math.round(quiz.endAtMs);
  }

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'quizzes', safeId), publicPayload);
    batch.set(doc(db, 'quizAnswers', safeId), secretPayload);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `quizzes/${safeId}`);
  }
}

export async function deleteQuizAdmin(quizId: string): Promise<void> {
  const safeId = sanitizeId(quizId);
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'quizzes', safeId));
    batch.delete(doc(db, 'quizAnswers', safeId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `quizzes/${safeId}`);
  }
}

export async function claimQuizCouponInFirestore(
  uid: string,
  quiz: QuizPublic,
  selectedOption: number,
): Promise<void> {
  const safeQuizId = sanitizeId(quiz.id);
  const path = `users/${uid}/coupons/${safeQuizId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'coupons', safeQuizId), {
      quizId: safeQuizId,
      couponCode: quiz.couponCode,
      rewardTitle: quiz.rewardTitle,
      discountType: quiz.discountType,
      discountValue: quiz.discountValue,
      minOrderAmount: quiz.minOrderAmount,
      selectedOption,
      used: false,
      claimedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// =========================================================
// Admin Email Access Registry (Main Owner + Delegated Admins)
// =========================================================

export function normalizeAdminEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidAdminEmailFormat(email: string): boolean {
  const clean = normalizeAdminEmail(email);
  return (
    clean.length >= 5 &&
    clean.length <= 150 &&
    /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(clean)
  );
}

export function subscribeAdminEmails(
  onData: (admins: AdminEmailAccess[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'adminEmails';
  const q = query(collection(db, path), limit(100));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snapshot) => {
          if (isDisposed()) return;
          resetRetry();
          const list: AdminEmailAccess[] = snapshot.docs
            .map((d) => {
              const data = d.data() as Record<string, unknown>;
              const ts = data.createdAt as { toDate?: () => Date } | undefined;
              return {
                email: normalizeAdminEmail(String(data.email || d.id)),
                note: data.note ? String(data.note) : undefined,
                role:
                  data.role === 'administrator' || data.role === 'moderator'
                    ? (data.role as StaffRole)
                    : ('admin' as const),
                addedByUid: String(data.addedByUid || ''),
                addedByEmail: String(data.addedByEmail || ''),
                createdAtText: ts?.toDate
                  ? ts.toDate().toLocaleDateString('en-US', { dateStyle: 'medium' })
                  : undefined,
              };
            })
            .sort((a, b) => a.email.localeCompare(b.email));
          onData(list);
        },
        onStreamError,
      ),
    onError,
  );
}

export async function addAdminEmailToFirestore(
  emailRaw: string,
  noteRaw: string,
  actor: { uid: string; email?: string | null },
  role: StaffRole = 'admin',
): Promise<void> {
  const cleanEmail = normalizeAdminEmail(emailRaw);
  const cleanNote = noteRaw.trim().slice(0, 80);
  const actorEmail =
    normalizeAdminEmail(actor.email || '') || 'main-owner@admin';
  const path = `adminEmails/${cleanEmail}`;

  const payload: Record<string, unknown> = {
    email: cleanEmail,
    role,
    addedByUid: actor.uid,
    addedByEmail: actorEmail.slice(0, 150),
    createdAt: serverTimestamp(),
  };
  if (cleanNote) {
    payload.note = cleanNote;
  }

  try {
    await setDoc(doc(db, 'adminEmails', cleanEmail), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAdminEmailRoleInFirestore(
  emailRaw: string,
  role: StaffRole,
  note?: string,
): Promise<void> {
  const cleanEmail = normalizeAdminEmail(emailRaw);
  const path = `adminEmails/${cleanEmail}`;
  const patch: Record<string, unknown> = { role };
  if (typeof note === 'string') patch.note = note.trim().slice(0, 80);
  try {
    await updateDoc(doc(db, 'adminEmails', cleanEmail), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function replaceDelegatedAdminEmailsInFirestore(
  newEmailRaw: string,
  noteRaw: string,
  existingAdmins: AdminEmailAccess[],
  mainOwnerEmail: string,
  actor: { uid: string; email?: string | null },
): Promise<void> {
  const cleanEmail = normalizeAdminEmail(newEmailRaw);
  const cleanMain = normalizeAdminEmail(mainOwnerEmail);
  const cleanNote = noteRaw.trim().slice(0, 80);
  const actorEmail =
    normalizeAdminEmail(actor.email || '') || 'main-owner@admin';

  const payload: Record<string, unknown> = {
    email: cleanEmail,
    role: 'admin',
    addedByUid: actor.uid,
    addedByEmail: actorEmail.slice(0, 150),
    createdAt: serverTimestamp(),
  };
  if (cleanNote) {
    payload.note = cleanNote;
  }

  try {
    const alreadyExists = existingAdmins.some((item) => item.email === cleanEmail);
    const batch = writeBatch(db);
    for (const item of existingAdmins) {
      if (item.email !== cleanEmail && item.email !== cleanMain) {
        batch.delete(doc(db, 'adminEmails', item.email));
      }
    }
    if (!alreadyExists && cleanEmail !== cleanMain) {
      batch.set(doc(db, 'adminEmails', cleanEmail), payload);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `adminEmails/${cleanEmail}`);
  }
}

export async function removeAdminEmailFromFirestore(
  emailRaw: string,
): Promise<void> {
  const cleanEmail = normalizeAdminEmail(emailRaw);
  const path = `adminEmails/${cleanEmail}`;
  try {
    await deleteDoc(doc(db, 'adminEmails', cleanEmail));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =========================================================
// Monthly Purchase & Expense Ledger (Admin Only)
// =========================================================

export function subscribePurchaseEntriesAdmin(
  onData: (entries: PurchaseEntry[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'purchaseEntries';
  const q = query(collection(db, path), limit(300));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snapshot) => {
          if (isDisposed()) return;
          resetRetry();
          const list: PurchaseEntry[] = snapshot.docs
            .map((d) => {
              const data = d.data() as Record<string, unknown>;
              const ts = data.createdAt as { toDate?: () => Date } | undefined;
              return {
                id: String(data.id || d.id),
                monthKey: String(data.monthKey || ''),
                date: String(data.date || ''),
                title: String(data.title || ''),
                supplier: data.supplier ? String(data.supplier) : undefined,
                category: (['stock-purchase', 'other-expense', 'ad-spend', 'rent', 'salary', 'packaging', 'courier-subsidy'].includes(
                  String(data.category),
                )
                  ? String(data.category)
                  : 'stock-purchase') as PurchaseEntry['category'],
                quantity: Math.max(1, Number(data.quantity || 1)),
                amount: Math.max(0, Number(data.amount || 0)),
                createdByUid: String(data.createdByUid || ''),
                createdAtText: ts?.toDate
                  ? ts.toDate().toLocaleDateString('en-US', { dateStyle: 'medium' })
                  : undefined,
              };
            })
            .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
          onData(list);
        },
        onStreamError,
      ),
    onError,
  );
}

export async function addPurchaseEntryToFirestore(
  entry: {
    date: string;
    title: string;
    supplier?: string;
    category: PurchaseEntry['category'];
    quantity: number;
    amount: number;
  },
  uid: string,
): Promise<void> {
  const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(entry.date)
    ? entry.date
    : new Date().toISOString().slice(0, 10);
  const monthKey = cleanDate.slice(0, 7);
  const id = `pur-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
  const path = `purchaseEntries/${id}`;

  const payload: Record<string, unknown> = {
    id,
    monthKey,
    date: cleanDate,
    title: entry.title.trim().slice(0, 160),
    category: entry.category,
    quantity: Math.max(1, Math.min(100000, Math.round(entry.quantity || 1))),
    amount: Math.max(1, Math.min(100000000, Math.round(entry.amount || 0))),
    createdByUid: uid,
    createdAt: serverTimestamp(),
  };

  if (entry.supplier && entry.supplier.trim()) {
    payload.supplier = entry.supplier.trim().slice(0, 120);
  }

  try {
    await setDoc(doc(db, 'purchaseEntries', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deletePurchaseEntryFromFirestore(
  entryId: string,
): Promise<void> {
  const safeId = sanitizeId(entryId);
  const path = `purchaseEntries/${safeId}`;
  try {
    await deleteDoc(doc(db, 'purchaseEntries', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =========================================================
// Store Visitor Counter (1 increment per browser session)
// =========================================================

export function subscribeVisitorCount(
  onData: (totalVisits: number) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'storeMetrics/visitors';
  return subscribeWithRetry(
    OperationType.GET,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        doc(db, 'storeMetrics', 'visitors'),
        (snap) => {
          if (isDisposed()) return;
          resetRetry();
          if (!snap.exists()) {
            onData(0);
            return;
          }
          const data = snap.data() as Record<string, unknown>;
          onData(Math.max(0, Number(data.totalVisits || 0)));
        },
        onStreamError,
      ),
    onError,
  );
}

export async function recordStoreVisitOncePerSession(): Promise<void> {
  try {
    if (window.sessionStorage.getItem('mfh_visit_recorded') === '1') {
      return;
    }
    window.sessionStorage.setItem('mfh_visit_recorded', '1');
  } catch {
    // Proceed even if sessionStorage is restricted
  }

  try {
    const ref = doc(db, 'storeMetrics', 'visitors');
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        totalVisits: 1,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        totalVisits: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Non-blocking visitor metric increment
  }
}

// =========================================================
// Public Customer Reviews & Feedback
// =========================================================

function mapDocToCustomerReview(
  data: Record<string, unknown>,
  docId: string,
): CustomerReview {
  const ts = data.createdAt as { toDate?: () => Date } | undefined;
  const createdDate = ts?.toDate ? ts.toDate() : new Date();
  return {
    id: String(data.id || docId),
    userId: data.userId ? String(data.userId) : undefined,
    authorName: String(data.authorName || ''),
    rating: Math.max(1, Math.min(5, Math.round(Number(data.rating || 5)))),
    feedbackType:
      data.feedbackType === 'feedback' ? ('feedback' as const) : ('review' as const),
    topicLabel: data.topicLabel ? String(data.topicLabel) : undefined,
    comment: String(data.comment || ''),
    verifiedMember: Boolean(data.verifiedMember),
    published: data.published !== false,
    adminReply: data.adminReply ? String(data.adminReply) : undefined,
    createdAtText: createdDate.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }),
    createdAtMs: createdDate.getTime(),
  };
}

export function subscribePublishedReviews(
  onData: (reviews: CustomerReview[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'reviews';
  const q = query(collection(db, path), where('published', '==', true), limit(100));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snapshot) => {
          if (isDisposed()) return;
          resetRetry();
          const list = snapshot.docs
            .map((d) => mapDocToCustomerReview(d.data() as Record<string, unknown>, d.id))
            .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
          onData(list);
        },
        onStreamError,
      ),
    onError,
  );
}

export function subscribeAllReviewsAdmin(
  onData: (reviews: CustomerReview[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'reviews';
  const q = query(collection(db, path), limit(250));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snapshot) => {
          if (isDisposed()) return;
          resetRetry();
          const list = snapshot.docs
            .map((d) => mapDocToCustomerReview(d.data() as Record<string, unknown>, d.id))
            .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
          onData(list);
        },
        onStreamError,
      ),
    onError,
  );
}

export async function submitCustomerReviewToFirestore(input: {
  authorName: string;
  rating: number;
  feedbackType: 'review' | 'feedback';
  topicLabel?: string;
  comment: string;
  userId?: string;
  verifiedMember?: boolean;
}): Promise<void> {
  const id = `rev-${Date.now()}-${randomIntInclusive(100, 999)}`;
  const path = `reviews/${id}`;

  const payload: Record<string, unknown> = {
    id,
    authorName: input.authorName.trim().slice(0, 80),
    rating: Math.max(1, Math.min(5, Math.round(input.rating || 5))),
    feedbackType: input.feedbackType === 'feedback' ? 'feedback' : 'review',
    comment: input.comment.trim().slice(0, 600),
    published: true,
    createdAt: serverTimestamp(),
  };

  if (input.topicLabel && input.topicLabel.trim()) {
    payload.topicLabel = input.topicLabel.trim().slice(0, 120);
  }
  if (input.userId) {
    payload.userId = input.userId;
  }
  if (input.verifiedMember) {
    payload.verifiedMember = true;
  }

  try {
    await setDoc(doc(db, 'reviews', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleReviewPublishedInFirestore(
  reviewId: string,
  published: boolean,
): Promise<void> {
  const safeId = sanitizeId(reviewId);
  const path = `reviews/${safeId}`;
  try {
    await updateDoc(doc(db, 'reviews', safeId), { published });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteReviewFromFirestore(reviewId: string): Promise<void> {
  const safeId = sanitizeId(reviewId);
  const path = `reviews/${safeId}`;
  try {
    await deleteDoc(doc(db, 'reviews', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =========================================================
// Multi-Vendor Marketplace Sellers & Shops
// =========================================================

export function slugifyShopName(raw: string): string {
  const ascii = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (ascii.length >= 2) return ascii.slice(0, 72);
  return `shop-${Date.now().toString(36)}`;
}

function mapDocToSellerProfile(
  data: Record<string, unknown>,
  docId: string,
): SellerProfile {
  const ts = data.createdAt as { toDate?: () => Date } | undefined;
  const statusRaw = String(data.status || 'pending');
  const status: SellerStatus =
    statusRaw === 'approved' || statusRaw === 'suspended' ? statusRaw : 'pending';
  return {
    id: String(data.id || docId),
    ownerUid: String(data.ownerUid || docId),
    ownerEmail: String(data.ownerEmail || ''),
    shopName: String(data.shopName || ''),
    shopSlug: String(data.shopSlug || docId),
    tagline: data.tagline ? String(data.tagline) : undefined,
    description: data.description ? String(data.description) : undefined,
    categoryFocus: (data.categoryFocus as CategoryKey) || 'all',
    phone: String(data.phone || ''),
    address: String(data.address || ''),
    logoUrl: data.logoUrl ? String(data.logoUrl) : undefined,
    status,
    verified: Boolean(data.verified),
    optedInCampaignIds: Array.isArray(data.optedInCampaignIds)
      ? data.optedInCampaignIds.map(String).filter(Boolean).slice(0, 50)
      : [],
    createdAtText: ts?.toDate
      ? ts.toDate().toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        })
      : undefined,
  };
}

export function subscribeApprovedSellers(
  onData: (sellers: SellerProfile[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'sellers';
  const q = query(collection(db, path), where('status', '==', 'approved'), limit(100));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snapshot) => {
          if (isDisposed()) return;
          resetRetry();
          const list = snapshot.docs
            .map((d) => mapDocToSellerProfile(d.data() as Record<string, unknown>, d.id))
            .sort((a, b) => Number(b.verified) - Number(a.verified) || a.shopName.localeCompare(b.shopName));
          onData(list);
        },
        onStreamError,
      ),
    onError,
  );
}

export function subscribeAllSellersAdmin(
  onData: (sellers: SellerProfile[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'sellers';
  const q = query(collection(db, path), limit(250));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snapshot) => {
          if (isDisposed()) return;
          resetRetry();
          const list = snapshot.docs
            .map((d) => mapDocToSellerProfile(d.data() as Record<string, unknown>, d.id))
            .sort((a, b) => {
              const rank = (s: SellerStatus) => (s === 'pending' ? 0 : s === 'approved' ? 1 : 2);
              return rank(a.status) - rank(b.status) || a.shopName.localeCompare(b.shopName);
            });
          onData(list);
        },
        onStreamError,
      ),
    onError,
  );
}

export function subscribeMySellerProfile(
  uid: string,
  onData: (seller: SellerProfile | null) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = `sellers/${uid}`;
  return subscribeWithRetry(
    OperationType.GET,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        doc(db, 'sellers', uid),
        (snap) => {
          if (isDisposed()) return;
          resetRetry();
          if (!snap.exists()) {
            onData(null);
            return;
          }
          onData(mapDocToSellerProfile(snap.data() as Record<string, unknown>, snap.id));
        },
        onStreamError,
      ),
    onError,
  );
}

export async function saveSellerProfileToFirestore(
  uid: string,
  email: string,
  input: {
    shopName: string;
    tagline?: string;
    description?: string;
    categoryFocus: CategoryKey;
    phone: string;
    address: string;
    logoUrl?: string;
  },
  isUpdate: boolean,
): Promise<void> {
  const safeId = sanitizeId(uid);
  const path = `sellers/${safeId}`;
  const cleanShopName = input.shopName.trim().slice(0, 80);
  const cleanSlug = slugifyShopName(cleanShopName);

  try {
    if (isUpdate) {
      const updatePayload: Record<string, unknown> = {
        shopName: cleanShopName,
        shopSlug: cleanSlug,
        tagline: (input.tagline || '').trim().slice(0, 140),
        description: (input.description || '').trim().slice(0, 600),
        categoryFocus: input.categoryFocus,
        phone: input.phone.trim().slice(0, 24),
        address: input.address.trim().slice(0, 240),
        logoUrl: sanitizeSafeImageUrl(input.logoUrl).slice(0, 500),
        updatedAt: serverTimestamp(),
      };
      await updateDoc(doc(db, 'sellers', safeId), updatePayload);
    } else {
      const createPayload: Record<string, unknown> = {
        id: safeId,
        ownerUid: safeId,
        ownerEmail: email.trim().toLowerCase().slice(0, 150),
        shopName: cleanShopName,
        shopSlug: cleanSlug,
        tagline: (input.tagline || '').trim().slice(0, 140),
        description: (input.description || '').trim().slice(0, 600),
        categoryFocus: input.categoryFocus,
        phone: input.phone.trim().slice(0, 24),
        address: input.address.trim().slice(0, 240),
        logoUrl: sanitizeSafeImageUrl(input.logoUrl).slice(0, 500),
        status: 'pending',
        verified: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'sellers', safeId), createPayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateSellerStatusAdmin(
  sellerId: string,
  updates: { status: SellerStatus; verified: boolean },
): Promise<void> {
  const safeId = sanitizeId(sellerId);
  const path = `sellers/${safeId}`;
  try {
    await updateDoc(doc(db, 'sellers', safeId), {
      status: updates.status,
      verified: updates.verified,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeSellerProducts(
  sellerUid: string,
  onData: (products: Product[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'products';
  const q = query(collection(db, path), where('sellerId', '==', sellerUid), limit(200));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snapshot) => {
          if (isDisposed()) return;
          resetRetry();
          const list = snapshot.docs
            .map((d) => mapDocToProduct(d.data() as Record<string, unknown>, d.id))
            .sort((a, b) => (a.sortOrder ?? 100) - (b.sortOrder ?? 100));
          onData(list);
        },
        onStreamError,
      ),
    onError,
  );
}

export function subscribeSellerOrders(
  sellerUid: string,
  onData: (orders: StoredOrder[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'orders';
  const q = query(
    collection(db, path),
    where('sellerIds', 'array-contains', sellerUid),
    limit(150),
  );
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snapshot) => {
          if (isDisposed()) return;
          resetRetry();
          const orders: StoredOrder[] = snapshot.docs.map((d) => {
            const data = d.data() as Record<string, unknown>;
            const ts = data.createdAt as { toDate?: () => Date } | undefined;
            const createdDate = ts?.toDate ? ts.toDate() : new Date();
            return {
              docId: d.id,
              userId: data.userId ? String(data.userId) : undefined,
              orderId: String(data.orderId || d.id),
              createdAt: createdDate.toLocaleString('en-US', {
                dateStyle: 'medium',
                timeStyle: 'short',
              }),
              customerName: String(data.customerName || ''),
              phone: String(data.phone || ''),
              area: data.area === 'outside' ? 'outside' : 'dhaka',
              areaLabel: String(data.areaLabel || ''),
              address: String(data.address || ''),
              deliveryNote: String(data.deliveryNote || ''),
              paymentMethod: String(data.paymentMethod || 'Cash on Delivery'),
              subtotal: Number(data.subtotal || 0),
              discountAmount:
                typeof data.discountAmount === 'number' ? data.discountAmount : 0,
              couponCode: data.couponCode ? String(data.couponCode) : undefined,
              deliveryFee: Number(data.deliveryFee || 0),
              total: Number(data.total || 0),
              status: (data.status as OrderStatus) || 'নতুন অর্ডার',
              createdAtMs: createdDate.getTime(),
              items: Array.isArray(data.items)
                ? (data.items as OrderItemSummary[])
                : [],
              sellerIds: Array.isArray(data.sellerIds)
                ? data.sellerIds.map(String)
                : [],
            };
          });
          orders.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
          onData(orders);
        },
        onStreamError,
      ),
    onError,
  );
}

// =========================================================
// Time-Limited Special Discount Campaigns (Seller Opt-In/Out)
// =========================================================

function mapDocToDiscountCampaign(
  data: Record<string, unknown>,
  docId: string,
): DiscountCampaign {
  return {
    id: String(data.id || docId),
    title: String(data.title || ''),
    description: data.description ? String(data.description) : undefined,
    badgeText: data.badgeText ? String(data.badgeText) : undefined,
    discountPercent: Math.max(1, Math.min(80, Math.round(Number(data.discountPercent || 10)))),
    startAtMs: Number(data.startAtMs || 0),
    endAtMs: Number(data.endAtMs || 0),
    active: data.active !== false,
    includeOfficialStore: data.includeOfficialStore !== false,
  };
}

export function subscribeActiveCampaigns(
  onData: (campaigns: DiscountCampaign[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'campaigns';
  const q = query(collection(db, path), where('active', '==', true), limit(50));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snapshot) => {
          if (isDisposed()) return;
          resetRetry();
          const list = snapshot.docs
            .map((d) => mapDocToDiscountCampaign(d.data() as Record<string, unknown>, d.id))
            .sort((a, b) => a.endAtMs - b.endAtMs);
          onData(list);
        },
        onStreamError,
      ),
    onError,
  );
}

export function subscribeAllCampaignsAdmin(
  onData: (campaigns: DiscountCampaign[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'campaigns';
  const q = query(collection(db, path), limit(100));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snapshot) => {
          if (isDisposed()) return;
          resetRetry();
          const list = snapshot.docs
            .map((d) => mapDocToDiscountCampaign(d.data() as Record<string, unknown>, d.id))
            .sort((a, b) => b.endAtMs - a.endAtMs);
          onData(list);
        },
        onStreamError,
      ),
    onError,
  );
}

export async function saveCampaignAdmin(
  campaign: DiscountCampaign,
  uid: string,
): Promise<void> {
  const safeId = sanitizeId(campaign.id);
  const path = `campaigns/${safeId}`;
  const startAtMs = Math.round(Number(campaign.startAtMs) || Date.now());
  const rawEndAtMs = Math.round(Number(campaign.endAtMs) || startAtMs + 86400000);
  const endAtMs = rawEndAtMs > startAtMs ? rawEndAtMs : startAtMs + 3600000;

  const payload: Record<string, unknown> = {
    id: safeId,
    title: campaign.title.trim().slice(0, 100),
    discountPercent: Math.max(1, Math.min(80, Math.round(Number(campaign.discountPercent) || 10))),
    startAtMs,
    endAtMs,
    active: Boolean(campaign.active),
    includeOfficialStore: Boolean(campaign.includeOfficialStore),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  };

  if (campaign.description && campaign.description.trim()) {
    payload.description = campaign.description.trim().slice(0, 240);
  }
  if (campaign.badgeText && campaign.badgeText.trim()) {
    payload.badgeText = campaign.badgeText.trim().slice(0, 40);
  }

  try {
    await setDoc(doc(db, 'campaigns', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCampaignAdmin(campaignId: string): Promise<void> {
  const safeId = sanitizeId(campaignId);
  const path = `campaigns/${safeId}`;
  try {
    await deleteDoc(doc(db, 'campaigns', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function toggleSellerCampaignOptIn(
  sellerUid: string,
  currentIds: string[] | undefined,
  campaignId: string,
  optIn: boolean,
): Promise<string[]> {
  const safeSellerId = sanitizeId(sellerUid);
  const safeCampaignId = sanitizeId(campaignId);
  const base = Array.isArray(currentIds)
    ? currentIds.map(sanitizeId).filter(Boolean)
    : [];
  const nextSet = new Set(base);
  if (optIn) {
    nextSet.add(safeCampaignId);
  } else {
    nextSet.delete(safeCampaignId);
  }
  const nextIds = Array.from(nextSet).slice(0, 50);
  const path = `sellers/${safeSellerId}`;
  try {
    await updateDoc(doc(db, 'sellers', safeSellerId), {
      optedInCampaignIds: nextIds,
      updatedAt: serverTimestamp(),
    });
    return nextIds;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// =========================================================
// Daily Login Coins Wallet & Atomic Coin-to-Voucher Redemption
// =========================================================

export function subscribeUserCoinsWallet(
  uid: string,
  onData: (wallet: UserCoinsWallet | null) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}/rewards/coins`;
  const ref = doc(db, 'users', uid, 'rewards', 'coins');
  return subscribeWithRetry(
    OperationType.GET,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        ref,
        (snap) => {
          if (isDisposed()) return;
          resetRetry();
          if (!snap.exists()) {
            onData(null);
            return;
          }
          const data = snap.data() as Record<string, unknown>;
          const ts = data.lastClaimAt as { toMillis?: () => number } | undefined;
          onData({
            uid: String(data.uid || uid),
            coinsBalance: Math.max(0, Number(data.coinsBalance || 0)),
            totalEarned: Math.max(0, Number(data.totalEarned || 0)),
            streak: Math.max(1, Number(data.streak || 1)),
            lastClaimDayKey: String(data.lastClaimDayKey || ''),
            lastClaimAtMs: ts?.toMillis ? ts.toMillis() : undefined,
          });
        },
        onStreamError,
      ),
    onError,
  );
}

export async function claimDailyLoginCoins(
  uid: string,
  current: UserCoinsWallet | null,
): Promise<{ earned: number; newStreak: number; newBalance: number }> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}/rewards/coins`;
  const ref = doc(db, 'users', safeUid, 'rewards', 'coins');
  const todayKey = getTodayUtcDayKey();

  try {
    if (!current) {
      await setDoc(ref, {
        uid: safeUid,
        coinsBalance: COIN_DAILY_REWARD,
        totalEarned: COIN_DAILY_REWARD,
        streak: 1,
        lastClaimDayKey: todayKey,
        lastClaimAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        earned: COIN_DAILY_REWARD,
        newStreak: 1,
        newBalance: COIN_DAILY_REWARD,
      };
    }

    const elapsedMs = current.lastClaimAtMs ? Date.now() - current.lastClaimAtMs : 999999999;
    const isConsecutive = elapsedMs <= 48 * 60 * 60 * 1000;
    const nextStreak = isConsecutive ? Math.min(3650, current.streak + 1) : 1;
    const earned =
      nextStreak % 7 === 0 ? COIN_STREAK7_BONUS : COIN_DAILY_REWARD;
    const nextBalance = current.coinsBalance + earned;
    const nextTotal = current.totalEarned + earned;

    await updateDoc(ref, {
      coinsBalance: nextBalance,
      totalEarned: nextTotal,
      streak: nextStreak,
      lastClaimDayKey: todayKey,
      lastClaimAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return { earned, newStreak: nextStreak, newBalance: nextBalance };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function redeemCoinsForVoucher(
  uid: string,
  current: UserCoinsWallet,
  tier: CoinVoucherTier,
): Promise<{ couponId: string; couponCode: string }> {
  const safeUid = sanitizeId(uid);
  const suffix = `${Date.now().toString(36)}-${randomIntInclusive(100, 999)}`;
  const couponId = `coin-${suffix}`;
  const couponCode = `COIN${tier.discountValue}-${randomIntInclusive(1000, 9999)}`;
  const path = `users/${safeUid}/coupons/${couponId}`;

  const walletRef = doc(db, 'users', safeUid, 'rewards', 'coins');
  const couponRef = doc(db, 'users', safeUid, 'coupons', couponId);

  try {
    const batch = writeBatch(db);
    batch.update(walletRef, {
      coinsBalance: current.coinsBalance - tier.coinsCost,
      updatedAt: serverTimestamp(),
    });
    batch.set(couponRef, {
      quizId: couponId,
      couponCode,
      rewardTitle: tier.labelBn,
      discountType: 'fixed',
      discountValue: tier.discountValue,
      minOrderAmount: tier.minOrderAmount,
      selectedOption: 0,
      used: false,
      source: 'coin',
      coinsSpent: tier.coinsCost,
      claimedAt: serverTimestamp(),
    });
    await batch.commit();
    return { couponId, couponCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// =========================================================
// Seller-Owned Store Promo Codes (/sellerPromos/{promoCode})
// =========================================================

function sanitizePromoCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 24);
}

function mapDocToSellerPromo(
  data: Record<string, unknown>,
  docId: string,
): SellerPromoCode {
  return {
    code: String(data.code || docId).toUpperCase(),
    sellerId: String(data.sellerId || ''),
    sellerName: String(data.sellerName || ''),
    title: data.title ? String(data.title) : undefined,
    discountType: data.discountType === 'percent' ? 'percent' : 'fixed',
    discountValue: Math.max(1, Number(data.discountValue || 10)),
    minOrderAmount: Math.max(0, Number(data.minOrderAmount || 0)),
    active: data.active !== false,
    startAtMs: typeof data.startAtMs === 'number' ? data.startAtMs : undefined,
    endAtMs: typeof data.endAtMs === 'number' ? data.endAtMs : undefined,
  };
}

export function subscribeActiveSellerPromos(
  onData: (promos: SellerPromoCode[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'sellerPromos';
  const q = query(collection(db, path), where('active', '==', true), limit(100));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snapshot) => {
          if (isDisposed()) return;
          resetRetry();
          onData(
            snapshot.docs.map((d) =>
              mapDocToSellerPromo(d.data() as Record<string, unknown>, d.id),
            ),
          );
        },
        onStreamError,
      ),
    onError,
  );
}

export function subscribeMySellerPromos(
  sellerUid: string,
  onData: (promos: SellerPromoCode[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const safeUid = sanitizeId(sellerUid);
  const path = 'sellerPromos';
  const q = query(
    collection(db, path),
    where('sellerId', '==', safeUid),
    limit(50),
  );
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snapshot) => {
          if (isDisposed()) return;
          resetRetry();
          onData(
            snapshot.docs.map((d) =>
              mapDocToSellerPromo(d.data() as Record<string, unknown>, d.id),
            ),
          );
        },
        onStreamError,
      ),
    onError,
  );
}

export async function saveSellerPromo(
  promo: SellerPromoCode,
  actorUid: string,
): Promise<string> {
  const cleanCode = sanitizePromoCode(promo.code);
  if (cleanCode.length < 3) {
    throw new Error('Promo code must be at least 3 characters (A-Z, 0-9) Long.');
  }
  const path = `sellerPromos/${cleanCode}`;
  const discountType = promo.discountType === 'percent' ? 'percent' : 'fixed';
  const maxVal = discountType === 'percent' ? 60 : 100000;
  const payload: Record<string, unknown> = {
    code: cleanCode,
    sellerId: sanitizeId(promo.sellerId),
    sellerName: promo.sellerName.trim().slice(0, 80),
    discountType,
    discountValue: Math.max(1, Math.min(maxVal, Math.round(Number(promo.discountValue) || 10))),
    minOrderAmount: Math.max(0, Math.min(1000000, Math.round(Number(promo.minOrderAmount) || 0))),
    active: Boolean(promo.active),
    updatedAt: serverTimestamp(),
    updatedBy: actorUid,
  };
  if (promo.title && promo.title.trim()) {
    payload.title = promo.title.trim().slice(0, 80);
  }
  if (typeof promo.startAtMs === 'number' && promo.startAtMs > 0) {
    payload.startAtMs = Math.round(promo.startAtMs);
  }
  if (
    typeof promo.endAtMs === 'number' &&
    promo.endAtMs > 0 &&
    (!payload.startAtMs || promo.endAtMs > (payload.startAtMs as number))
  ) {
    payload.endAtMs = Math.round(promo.endAtMs);
  }

  try {
    await setDoc(doc(db, 'sellerPromos', cleanCode), payload);
    return cleanCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSellerPromo(promoCode: string): Promise<void> {
  const cleanCode = sanitizePromoCode(promoCode);
  const path = `sellerPromos/${cleanCode}`;
  try {
    await deleteDoc(doc(db, 'sellerPromos', cleanCode));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =========================================================
// Review Admin Reply
// =========================================================

export async function replyToReviewAdmin(
  reviewId: string,
  adminReply: string,
): Promise<void> {
  const safeId = sanitizeId(reviewId);
  const path = `reviews/${safeId}`;
  try {
    await updateDoc(doc(db, 'reviews', safeId), {
      adminReply: adminReply.trim().slice(0, 500),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// =========================================================
// Staff Role Check (own email doc)
// =========================================================

export async function fetchMyStaffRole(email: string | null | undefined, mainOwnerEmail: string): Promise<StaffRole> {
  const clean = normalizeAdminEmail(email || '');
  if (!clean) return 'moderator';
  if (clean === normalizeAdminEmail(mainOwnerEmail)) return 'administrator';
  try {
    const snap = await getDoc(doc(db, 'adminEmails', clean));
    if (snap.exists()) {
      const role = (snap.data() as Record<string, unknown>).role;
      if (role === 'administrator' || role === 'admin' || role === 'moderator') {
        return role;
      }
    }
  } catch {
    // Fallback to admin if authenticated via /admins/{uid}
  }
  return 'admin';
}

// =========================================================
// Login-Free Self-Service Order Tracking (SHA-256 non-enumerable)
// =========================================================

export async function lookupOrderTrackingPublic(
  orderId: string,
  phone: string,
): Promise<OrderTrackingRecord | null> {
  const normalizedId = normalizeOrderId(orderId);
  const normalizedPhone = normalizePhoneKey(phone);
  if (!normalizedId || normalizedPhone.length < 6) return null;
  const hash = await computeTrackingHash(normalizedId, normalizedPhone);
  const snap = await getDoc(doc(db, 'orderTracking', hash));
  if (!snap.exists()) return null;
  const d = snap.data() as Record<string, unknown>;
  const ts = d.createdAt as { toDate?: () => Date } | undefined;
  const upd = d.updatedAt as { toMillis?: () => number } | undefined;
  return {
    orderId: String(d.orderId || normalizedId),
    status: (d.status as OrderStatus) || 'নতুন অর্ডার',
    areaLabel: String(d.areaLabel || ''),
    itemCount: Math.max(1, Number(d.itemCount || 1)),
    total: Number(d.total || 0),
    courierName: d.courierName ? String(d.courierName) : undefined,
    trackingCode: d.trackingCode ? String(d.trackingCode) : undefined,
    timeline: Array.isArray(d.timeline) ? (d.timeline as OrderTimelineEvent[]) : undefined,
    createdAtText: ts?.toDate
      ? ts.toDate().toLocaleDateString('en-US', { dateStyle: 'medium' })
      : undefined,
    updatedAtMs: upd?.toMillis ? upd.toMillis() : undefined,
  };
}

// =========================================================
// Extended Order Management (Admin Details, Courier, Trash, Manual Create)
// =========================================================

export async function updateOrderDetailsAdmin(
  docId: string,
  patch: {
    status?: OrderStatus;
    courierName?: string;
    trackingCode?: string;
    parcelWeightKg?: number;
    internalNote?: string;
    courierCost?: number;
    packagingCost?: number;
    codCharge?: number;
    address?: string;
    deliveryNote?: string;
    area?: 'dhaka' | 'outside';
    areaLabel?: string;
    deletedAtMs?: number | null;
    timeline?: OrderTimelineEvent[];
  },
  trackingHash?: string,
): Promise<void> {
  const path = `orders/${docId}`;
  const cleanPatch: Record<string, unknown> = {};
  if (patch.status !== undefined) cleanPatch.status = patch.status;
  if (patch.courierName !== undefined) cleanPatch.courierName = patch.courierName.trim().slice(0, 60);
  if (patch.trackingCode !== undefined) cleanPatch.trackingCode = patch.trackingCode.trim().slice(0, 80);
  if (patch.parcelWeightKg !== undefined) cleanPatch.parcelWeightKg = Math.max(0, Math.min(100, Number(patch.parcelWeightKg) || 0));
  if (patch.internalNote !== undefined) cleanPatch.internalNote = patch.internalNote.trim().slice(0, 500);
  if (patch.courierCost !== undefined) cleanPatch.courierCost = Math.max(0, Math.min(10000, Math.round(Number(patch.courierCost) || 0)));
  if (patch.packagingCost !== undefined) cleanPatch.packagingCost = Math.max(0, Math.min(10000, Math.round(Number(patch.packagingCost) || 0)));
  if (patch.codCharge !== undefined) cleanPatch.codCharge = Math.max(0, Math.min(50000, Math.round(Number(patch.codCharge) || 0)));
  if (patch.address !== undefined) cleanPatch.address = patch.address.trim().slice(0, 300);
  if (patch.deliveryNote !== undefined) cleanPatch.deliveryNote = patch.deliveryNote.trim().slice(0, 240);
  if (patch.area !== undefined) cleanPatch.area = patch.area;
  if (patch.areaLabel !== undefined) cleanPatch.areaLabel = patch.areaLabel.trim().slice(0, 40);
  if (patch.deletedAtMs !== undefined) cleanPatch.deletedAtMs = patch.deletedAtMs;
  if (patch.timeline !== undefined) cleanPatch.timeline = patch.timeline.slice(0, 35);

  try {
    await updateDoc(doc(db, 'orders', docId), cleanPatch);
    if (
      trackingHash &&
      /^[a-f0-9]{64}$/.test(trackingHash) &&
      (patch.status !== undefined ||
        patch.courierName !== undefined ||
        patch.trackingCode !== undefined ||
        patch.timeline !== undefined)
    ) {
      const tPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (patch.status !== undefined) tPatch.status = patch.status;
      if (patch.courierName !== undefined) tPatch.courierName = cleanPatch.courierName;
      if (patch.trackingCode !== undefined) tPatch.trackingCode = cleanPatch.trackingCode;
      if (patch.timeline !== undefined) tPatch.timeline = cleanPatch.timeline;
      await updateDoc(doc(db, 'orderTracking', trackingHash), tPatch).catch(() => {});
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOrderPermanentlyAdmin(docId: string, trackingHash?: string): Promise<void> {
  const path = `orders/${docId}`;
  try {
    await deleteDoc(doc(db, 'orders', docId));
    if (trackingHash && /^[a-f0-9]{64}$/.test(trackingHash)) {
      await deleteDoc(doc(db, 'orderTracking', trackingHash)).catch(() => {});
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createManualOrderAdmin(input: {
  customerName: string;
  phone: string;
  area: 'dhaka' | 'outside';
  address: string;
  deliveryNote?: string;
  internalNote?: string;
  deliveryFee: number;
  discountAmount?: number;
  source?: OrderSource;
  status?: OrderStatus;
  items: OrderItemSummary[];
}): Promise<OrderConfirmation> {
  const orderNum = randomIntInclusive(1000, 9999);
  const orderId = `MFH-${orderNum}`;
  const docId = `${Date.now()}-${orderId}`;
  const cleanPhone = input.phone.trim().slice(0, 24);
  const areaLabel = input.area === 'outside' ? 'Outside Dhaka' : 'Inside Dhaka';
  const safeItems = input.items.slice(0, 25);
  const subtotal = safeItems.reduce((s, i) => s + i.lineTotal, 0);
  const discountAmount = Math.max(0, Math.min(subtotal, Math.round(input.discountAmount || 0)));
  const deliveryFee = Math.max(0, Math.min(5000, Math.round(input.deliveryFee || 0)));
  const total = Math.max(0, subtotal - discountAmount + deliveryFee);
  const trackingHash = await computeTrackingHash(orderId, cleanPhone);
  const status: OrderStatus = input.status || 'নতুন অর্ডার';
  const timeline: OrderTimelineEvent[] = [
    { atMs: Date.now(), label: input.source === 'incomplete-recovery' ? 'Confirmed from incomplete order' : 'Manual order entry' },
  ];

  const payload: Record<string, unknown> = {
    orderId,
    customerName: input.customerName.trim().slice(0, 100),
    phone: cleanPhone,
    area: input.area,
    areaLabel,
    address: input.address.trim().slice(0, 300),
    paymentMethod: 'Cash on Delivery',
    subtotal,
    deliveryFee,
    total,
    status,
    items: safeItems,
    trackingHash,
    timeline,
    source: input.source || 'manual',
    createdAt: serverTimestamp(),
  };
  if (discountAmount > 0) payload.discountAmount = discountAmount;
  if (input.deliveryNote?.trim()) payload.deliveryNote = input.deliveryNote.trim().slice(0, 240);
  if (input.internalNote?.trim()) payload.internalNote = input.internalNote.trim().slice(0, 500);

  const itemCount = safeItems.reduce((s, i) => s + i.quantity, 0);
  const trackingPayload: Record<string, unknown> = {
    orderId,
    status,
    areaLabel,
    itemCount: Math.max(1, Math.min(100, itemCount)),
    total,
    timeline,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', docId), payload);
    batch.set(doc(db, 'orderTracking', trackingHash), trackingPayload);
    await batch.commit();
    return {
      orderId,
      createdAt: new Date().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }),
      customerName: input.customerName.trim(),
      phone: cleanPhone,
      areaLabel,
      address: input.address.trim(),
      deliveryNote: input.deliveryNote?.trim() || '',
      paymentMethod: 'Cash on Delivery',
      subtotal,
      discountAmount: discountAmount > 0 ? discountAmount : undefined,
      deliveryFee,
      total,
      items: safeItems,
      trackingHash,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${docId}`);
  }
}

// =========================================================
// Incomplete Orders (Abandoned Cart Recovery)
// =========================================================

export async function saveIncompleteOrderDraft(draft: {
  id: string;
  customerName: string;
  phone: string;
  area: 'dhaka' | 'outside';
  address: string;
  items: OrderItemSummary[];
  cartTotal: number;
}): Promise<void> {
  const safeId = sanitizeId(draft.id);
  const cleanPhone = draft.phone.trim().slice(0, 24);
  if (normalizePhoneKey(cleanPhone).length < 10) return;
  const itemsSummary = draft.items
    .map((i) => `${i.name} ×${i.quantity}`)
    .join(', ')
    .slice(0, 400);
  const payload: Record<string, unknown> = {
    id: safeId,
    customerName: (draft.customerName || '').trim().slice(0, 100),
    phone: cleanPhone,
    area: draft.area,
    address: (draft.address || '').trim().slice(0, 300),
    itemsSummary: itemsSummary || 'Items in cart',
    cartTotal: Math.max(0, Math.round(draft.cartTotal || 0)),
    status: 'open',
    items: draft.items.slice(0, 25),
    createdAtMs: Date.now(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'incompleteOrders', safeId), payload);
  } catch {
    // Non-blocking draft capture
  }
}

export function subscribeIncompleteOrdersAdmin(
  onData: (list: IncompleteOrder[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'incompleteOrders';
  const q = query(collection(db, path), limit(200));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snap) => {
          if (isDisposed()) return;
          resetRetry();
          const list: IncompleteOrder[] = snap.docs
            .map((d) => {
              const data = d.data() as Record<string, unknown>;
              const createdAtMs = Number(data.createdAtMs || Date.now());
              return {
                id: String(data.id || d.id),
                customerName: String(data.customerName || ''),
                phone: String(data.phone || ''),
                area: (data.area === 'outside' ? 'outside' : 'dhaka') as 'dhaka' | 'outside',
                address: String(data.address || ''),
                itemsSummary: String(data.itemsSummary || ''),
                cartTotal: Number(data.cartTotal || 0),
                status:
                  data.status === 'contacted' || data.status === 'converted'
                    ? (data.status as IncompleteOrder['status'])
                    : 'open',
                items: Array.isArray(data.items) ? (data.items as OrderItemSummary[]) : undefined,
                createdAtMs,
                createdAtText: new Date(createdAtMs).toLocaleString('en-US', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                }),
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          onData(list);
        },
        onStreamError,
      ),
    onError,
  );
}

export async function updateIncompleteOrderStatus(
  id: string,
  status: IncompleteOrder['status'],
): Promise<void> {
  const safeId = sanitizeId(id);
  try {
    await updateDoc(doc(db, 'incompleteOrders', safeId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `incompleteOrders/${safeId}`);
  }
}

export async function deleteIncompleteOrder(id: string): Promise<void> {
  const safeId = sanitizeId(id);
  try {
    await deleteDoc(doc(db, 'incompleteOrders', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `incompleteOrders/${safeId}`);
  }
}

// =========================================================
// Blocked Phones (Fake Order Protection)
// =========================================================

export function subscribeBlockedPhonesAdmin(
  onData: (list: BlockedPhoneEntry[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'blockedPhones';
  const q = query(collection(db, path), limit(300));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snap) => {
          if (isDisposed()) return;
          resetRetry();
          const list: BlockedPhoneEntry[] = snap.docs
            .map((d) => {
              const data = d.data() as Record<string, unknown>;
              const ts = data.createdAt as { toMillis?: () => number; toDate?: () => Date } | undefined;
              return {
                phoneKey: String(data.phoneKey || d.id),
                phone: String(data.phone || d.id),
                reason: data.reason ? String(data.reason) : undefined,
                createdAtMs: ts?.toMillis ? ts.toMillis() : 0,
                createdAtText: ts?.toDate
                  ? ts.toDate().toLocaleDateString('en-US', { dateStyle: 'medium' })
                  : undefined,
              };
            })
            .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
          onData(list);
        },
        onStreamError,
      ),
    onError,
  );
}

export async function addBlockedPhoneAdmin(phone: string, reason?: string): Promise<void> {
  const phoneKey = normalizePhoneKey(phone);
  if (phoneKey.length < 8) {
    throw new Error('Provide a valid phone number (at least 8 digits).');
  }
  const payload: Record<string, unknown> = {
    phoneKey,
    phone: phone.trim().slice(0, 24),
    createdAt: serverTimestamp(),
  };
  if (reason?.trim()) payload.reason = reason.trim().slice(0, 200);
  try {
    await setDoc(doc(db, 'blockedPhones', phoneKey), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `blockedPhones/${phoneKey}`);
  }
}

export async function removeBlockedPhoneAdmin(phoneKey: string): Promise<void> {
  const key = normalizePhoneKey(phoneKey);
  try {
    await deleteDoc(doc(db, 'blockedPhones', key));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `blockedPhones/${key}`);
  }
}

// =========================================================
// Smart Search Synonyms & Missing Searches Log
// =========================================================

export function subscribeSearchSynonyms(
  onData: (list: SearchSynonymEntry[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'searchSynonyms';
  const q = query(collection(db, path), limit(150));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snap) => {
          if (isDisposed()) return;
          resetRetry();
          const list: SearchSynonymEntry[] = snap.docs
            .map((d) => {
              const data = d.data() as Record<string, unknown>;
              return {
                id: String(data.id || d.id),
                keyword: String(data.keyword || ''),
                matches: Array.isArray(data.matches) ? data.matches.map(String).filter(Boolean) : [],
              };
            })
            .filter((s) => s.keyword && s.matches.length > 0);
          onData(list);
        },
        onStreamError,
      ),
    onError,
  );
}

export async function saveSearchSynonymAdmin(entry: {
  id?: string;
  keyword: string;
  matches: string[];
}): Promise<void> {
  const safeId = entry.id ? sanitizeId(entry.id) : `syn-${Date.now()}-${randomIntInclusive(100, 999)}`;
  const cleanMatches = entry.matches.map((m) => m.trim().slice(0, 60)).filter(Boolean).slice(0, 30);
  if (!entry.keyword.trim() || cleanMatches.length === 0) {
    throw new Error('Provide a main keyword and at least one synonym.');
  }
  try {
    await setDoc(doc(db, 'searchSynonyms', safeId), {
      id: safeId,
      keyword: entry.keyword.trim().slice(0, 80),
      matches: cleanMatches,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `searchSynonyms/${safeId}`);
  }
}

export async function deleteSearchSynonymAdmin(id: string): Promise<void> {
  const safeId = sanitizeId(id);
  try {
    await deleteDoc(doc(db, 'searchSynonyms', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `searchSynonyms/${safeId}`);
  }
}

export async function logMissingSearchQuery(rawQuery: string): Promise<void> {
  const clean = rawQuery.trim().toLowerCase().slice(0, 100);
  if (clean.length < 2) return;
  const id = sanitizeId(
    `ms-${clean.replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'q'}-${Math.abs(
      Array.from(clean).reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) | 0, 7),
    ).toString(36)}`,
  );
  try {
    await setDoc(
      doc(db, 'missingSearches', id),
      {
        id,
        query: clean,
        count: increment(1),
        lastSearchedAtMs: Date.now(),
      },
      { merge: true },
    );
  } catch {
    // Non-blocking demand tracking
  }
}

export function subscribeMissingSearchesAdmin(
  onData: (list: MissingSearchLog[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'missingSearches';
  const q = query(collection(db, path), limit(200));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snap) => {
          if (isDisposed()) return;
          resetRetry();
          const list: MissingSearchLog[] = snap.docs
            .map((d) => {
              const data = d.data() as Record<string, unknown>;
              return {
                id: String(data.id || d.id),
                query: String(data.query || ''),
                count: Number(data.count || 1),
                lastSearchedAtMs: Number(data.lastSearchedAtMs || 0),
              };
            })
            .sort((a, b) => b.count - a.count || b.lastSearchedAtMs - a.lastSearchedAtMs);
          onData(list);
        },
        onStreamError,
      ),
    onError,
  );
}

export async function deleteMissingSearchAdmin(id: string): Promise<void> {
  const safeId = sanitizeId(id);
  try {
    await deleteDoc(doc(db, 'missingSearches', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `missingSearches/${safeId}`);
  }
}

// =========================================================
// No-Code Landing Pages (/?lp=<slug>) & Ads Collections (/?ads=<slug>)
// =========================================================

export function sanitizeSlug(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  return cleaned.length >= 2 ? cleaned : `page-${Date.now().toString(36)}`;
}

function mapDocToLandingPage(data: Record<string, unknown>, docId: string): LandingPageConfig {
  return {
    slug: String(data.slug || docId),
    title: String(data.title || ''),
    headline: String(data.headline || ''),
    subheadline: String(data.subheadline || ''),
    productId: String(data.productId || ''),
    heroImage: String(data.heroImage || FALLBACK_SAFE_IMAGE),
    videoUrl: data.videoUrl ? String(data.videoUrl) : undefined,
    benefits: Array.isArray(data.benefits) ? data.benefits.map(String).filter(Boolean) : [],
    faqs: Array.isArray(data.faqs)
      ? (data.faqs as { q?: string; a?: string }[]).map((f) => ({ q: String(f.q || ''), a: String(f.a || '') })).filter((f) => f.q)
      : [],
    showReviews: data.showReviews !== false,
    pixelIdOverride: data.pixelIdOverride ? String(data.pixelIdOverride) : undefined,
    badgeText: data.badgeText ? String(data.badgeText) : undefined,
    ctaText: data.ctaText ? String(data.ctaText) : undefined,
    published: data.published !== false,
    updatedAtMs: typeof data.updatedAtMs === 'number' ? data.updatedAtMs : undefined,
  };
}

export function subscribePublishedLandingPages(
  onData: (list: LandingPageConfig[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'landingPages';
  const q = query(collection(db, path), where('published', '==', true), limit(50));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snap) => {
          if (isDisposed()) return;
          resetRetry();
          onData(snap.docs.map((d) => mapDocToLandingPage(d.data() as Record<string, unknown>, d.id)));
        },
        onStreamError,
      ),
    onError,
  );
}

export function subscribeAllLandingPagesAdmin(
  onData: (list: LandingPageConfig[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'landingPages';
  const q = query(collection(db, path), limit(100));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snap) => {
          if (isDisposed()) return;
          resetRetry();
          onData(
            snap.docs
              .map((d) => mapDocToLandingPage(d.data() as Record<string, unknown>, d.id))
              .sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0)),
          );
        },
        onStreamError,
      ),
    onError,
  );
}

export async function saveLandingPageAdmin(config: LandingPageConfig): Promise<string> {
  const slug = sanitizeSlug(config.slug || config.title);
  const payload: Record<string, unknown> = {
    slug,
    title: config.title.trim().slice(0, 120),
    headline: config.headline.trim().slice(0, 160),
    subheadline: (config.subheadline || '').trim().slice(0, 360),
    productId: sanitizeId(config.productId),
    heroImage: sanitizeSafeImageUrl(config.heroImage).slice(0, 500) || FALLBACK_SAFE_IMAGE,
    videoUrl: config.videoUrl?.trim() ? sanitizeSafeImageUrl(config.videoUrl).slice(0, 500) : '',
    benefits: config.benefits.map((b) => b.trim().slice(0, 160)).filter(Boolean).slice(0, 12),
    faqs: config.faqs.map((f) => ({ q: f.q.trim().slice(0, 160), a: f.a.trim().slice(0, 300) })).filter((f) => f.q).slice(0, 12),
    showReviews: Boolean(config.showReviews),
    badgeText: (config.badgeText || '').trim().slice(0, 60),
    ctaText: (config.ctaText || '').trim().slice(0, 60),
    published: Boolean(config.published),
    updatedAtMs: Date.now(),
  };
  if (config.pixelIdOverride?.trim()) payload.pixelIdOverride = config.pixelIdOverride.trim().slice(0, 40);
  try {
    await setDoc(doc(db, 'landingPages', slug), payload);
    return slug;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `landingPages/${slug}`);
  }
}

export async function deleteLandingPageAdmin(slug: string): Promise<void> {
  const safeSlug = sanitizeSlug(slug);
  try {
    await deleteDoc(doc(db, 'landingPages', safeSlug));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `landingPages/${safeSlug}`);
  }
}

function mapDocToAdsCollection(data: Record<string, unknown>, docId: string): AdsCollectionConfig {
  return {
    slug: String(data.slug || docId),
    title: String(data.title || ''),
    subtitle: data.subtitle ? String(data.subtitle) : undefined,
    productIds: Array.isArray(data.productIds) ? data.productIds.map(String).filter(Boolean) : [],
    categoryFilter: data.categoryFilter ? (data.categoryFilter as CategoryKey) : undefined,
    bannerImage: data.bannerImage ? String(data.bannerImage) : undefined,
    published: data.published !== false,
    updatedAtMs: typeof data.updatedAtMs === 'number' ? data.updatedAtMs : undefined,
  };
}

export function subscribePublishedAdsCollections(
  onData: (list: AdsCollectionConfig[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'adsCollections';
  const q = query(collection(db, path), where('published', '==', true), limit(50));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snap) => {
          if (isDisposed()) return;
          resetRetry();
          onData(snap.docs.map((d) => mapDocToAdsCollection(d.data() as Record<string, unknown>, d.id)));
        },
        onStreamError,
      ),
    onError,
  );
}

export function subscribeAllAdsCollectionsAdmin(
  onData: (list: AdsCollectionConfig[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'adsCollections';
  const q = query(collection(db, path), limit(100));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snap) => {
          if (isDisposed()) return;
          resetRetry();
          onData(
            snap.docs
              .map((d) => mapDocToAdsCollection(d.data() as Record<string, unknown>, d.id))
              .sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0)),
          );
        },
        onStreamError,
      ),
    onError,
  );
}

export async function saveAdsCollectionAdmin(config: AdsCollectionConfig): Promise<string> {
  const slug = sanitizeSlug(config.slug || config.title);
  const payload: Record<string, unknown> = {
    slug,
    title: config.title.trim().slice(0, 120),
    subtitle: (config.subtitle || '').trim().slice(0, 240),
    productIds: config.productIds.map(sanitizeId).slice(0, 60),
    bannerImage: config.bannerImage?.trim() ? sanitizeSafeImageUrl(config.bannerImage).slice(0, 500) : '',
    published: Boolean(config.published),
    updatedAtMs: Date.now(),
  };
  if (config.categoryFilter) payload.categoryFilter = config.categoryFilter;
  try {
    await setDoc(doc(db, 'adsCollections', slug), payload);
    return slug;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `adsCollections/${slug}`);
  }
}

export async function deleteAdsCollectionAdmin(slug: string): Promise<void> {
  const safeSlug = sanitizeSlug(slug);
  try {
    await deleteDoc(doc(db, 'adsCollections', safeSlug));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `adsCollections/${safeSlug}`);
  }
}

// =========================================================
// Split Operations Config (public vs admin-only)
// =========================================================

export const DEFAULT_OPS_PUBLIC_CONFIG: OpsPublicConfig = {
  fbPixelId: '',
  ga4MeasurementId: '',
  insideDhakaDelivery: 70,
  outsideDhakaDelivery: 130,
  freeDeliveryThreshold: 2500,
  maxOrdersPerHour: 5,
};

export const DEFAULT_OPS_ADMIN_CONFIG: OpsAdminConfig = {
  defaultCourierCost: 65,
  defaultPackagingCost: 20,
  defaultCodPercent: 1,
  telegramEnabled: true,
  defaultCourierName: 'Steadfast',
  // Default platform commission 10%
  defaultCommissionRate: 10,
  smsTemplates: {
    received: 'Assalamu Alaikum {name}, Your order #{orderId} Has been accepted. Total Bill ৳{total}।',
    shipped: 'Your order #{orderId} Sent to courier. Tracking code: {tracking}।',
    delivered: 'Thank you {name}! Your order #{orderId} Successfully delivered.',
  },
};

export function subscribeOpsPublicConfig(
  onData: (cfg: OpsPublicConfig) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'opsConfig/public';
  return subscribeWithRetry(
    OperationType.GET,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        doc(db, 'opsConfig', 'public'),
        (snap) => {
          if (isDisposed()) return;
          resetRetry();
          if (!snap.exists()) {
            onData(DEFAULT_OPS_PUBLIC_CONFIG);
            return;
          }
          const d = snap.data() as Record<string, unknown>;
          onData({
            fbPixelId: String(d.fbPixelId || ''),
            ga4MeasurementId: String(d.ga4MeasurementId || ''),
            insideDhakaDelivery: typeof d.insideDhakaDelivery === 'number' ? d.insideDhakaDelivery : 70,
            outsideDhakaDelivery: typeof d.outsideDhakaDelivery === 'number' ? d.outsideDhakaDelivery : 130,
            freeDeliveryThreshold: typeof d.freeDeliveryThreshold === 'number' ? d.freeDeliveryThreshold : 2500,
            maxOrdersPerHour: typeof d.maxOrdersPerHour === 'number' ? d.maxOrdersPerHour : 5,
          });
        },
        onStreamError,
      ),
    onError,
  );
}

export async function saveOpsPublicConfig(cfg: OpsPublicConfig): Promise<void> {
  try {
    await setDoc(doc(db, 'opsConfig', 'public'), {
      fbPixelId: (cfg.fbPixelId || '').replace(/[^0-9]/g, '').slice(0, 30),
      ga4MeasurementId: (cfg.ga4MeasurementId || '').trim().toUpperCase().slice(0, 30),
      insideDhakaDelivery: Math.max(0, Math.min(5000, Math.round(Number(cfg.insideDhakaDelivery) || 0))),
      outsideDhakaDelivery: Math.max(0, Math.min(5000, Math.round(Number(cfg.outsideDhakaDelivery) || 0))),
      freeDeliveryThreshold: Math.max(0, Math.min(1000000, Math.round(Number(cfg.freeDeliveryThreshold) || 0))),
      maxOrdersPerHour: Math.max(1, Math.min(20, Math.round(Number(cfg.maxOrdersPerHour) || 5))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'opsConfig/public');
  }
}

export function subscribeOpsAdminConfig(
  onData: (cfg: OpsAdminConfig) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'opsConfig/admin';
  return subscribeWithRetry(
    OperationType.GET,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        doc(db, 'opsConfig', 'admin'),
        (snap) => {
          if (isDisposed()) return;
          resetRetry();
          if (!snap.exists()) {
            onData(DEFAULT_OPS_ADMIN_CONFIG);
            return;
          }
          const d = snap.data() as Record<string, unknown>;
          const tpl = (d.smsTemplates as Partial<OpsAdminConfig['smsTemplates']> | undefined) || {};
          onData({
            defaultCourierCost: typeof d.defaultCourierCost === 'number' ? d.defaultCourierCost : 65,
            defaultPackagingCost: typeof d.defaultPackagingCost === 'number' ? d.defaultPackagingCost : 20,
            defaultCodPercent: typeof d.defaultCodPercent === 'number' ? d.defaultCodPercent : 1,
            telegramEnabled: d.telegramEnabled !== false,
            defaultCourierName: String(d.defaultCourierName || 'Steadfast'),
            defaultCommissionRate:
              typeof d.defaultCommissionRate === 'number'
                ? Math.max(0, Math.min(50, d.defaultCommissionRate))
                : 10,
            smsTemplates: {
              received: String(tpl.received || DEFAULT_OPS_ADMIN_CONFIG.smsTemplates.received),
              shipped: String(tpl.shipped || DEFAULT_OPS_ADMIN_CONFIG.smsTemplates.shipped),
              delivered: String(tpl.delivered || DEFAULT_OPS_ADMIN_CONFIG.smsTemplates.delivered),
            },
          });
        },
        onStreamError,
      ),
    onError,
  );
}

export async function saveOpsAdminConfig(cfg: OpsAdminConfig): Promise<void> {
  try {
    await setDoc(doc(db, 'opsConfig', 'admin'), {
      defaultCourierCost: Math.max(0, Math.min(5000, Math.round(Number(cfg.defaultCourierCost) || 0))),
      defaultPackagingCost: Math.max(0, Math.min(5000, Math.round(Number(cfg.defaultPackagingCost) || 0))),
      defaultCodPercent: Math.max(0, Math.min(20, Number(cfg.defaultCodPercent) || 0)),
      defaultCommissionRate: Math.max(0, Math.min(50, Number(cfg.defaultCommissionRate ?? 10) || 0)),
      telegramEnabled: Boolean(cfg.telegramEnabled),
      defaultCourierName: (cfg.defaultCourierName || 'Steadfast').trim().slice(0, 60),
      smsTemplates: {
        received: (cfg.smsTemplates?.received || '').trim().slice(0, 300),
        shipped: (cfg.smsTemplates?.shipped || '').trim().slice(0, 300),
        delivered: (cfg.smsTemplates?.delivered || '').trim().slice(0, 300),
      },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'opsConfig/admin');
  }
}

// =========================================================
// Admin Notes & Pending Connection Reminders (Full Admin Only)
// =========================================================

export interface DefaultAdminNoteSeed {
  id: string;
  title: string;
  content: string;
  category: AdminNoteCategory;
}

export const DEFAULT_CONNECTION_NOTES: DefaultAdminNoteSeed[] = [
  {
    id: 'conn-telegram-bot',
    title: 'Telegram Bot Order alert connection',
    content:
      'To receive instant notifications on mobile/group upon new orders Settings > Secrets-The following 2 names must be added:\n• TELEGRAM_BOT_TOKEN (@BotFather Must be taken from)\n• TELEGRAM_CHAT_ID (Your Telegram Group or chat ID)\nCaution: Never enter your actual token or secret key here.',
    category: 'connection',
  },
  {
    id: 'conn-steadfast-courier',
    title: 'Steadfast Courier auto-booking API',
    content:
      'One-click from the admin panel Steadfast Can book parcels with the courier Settings > Secrets-The following 2 names must be added:\n• STEADFAST_API_KEY (Steadfast From the merchant panel)\n• STEADFAST_SECRET_KEY (Steadfast From the merchant panel)\nOperations are currently active by manually entering the courier name and tracking code in the orders tab.',
    category: 'connection',
  },
  {
    id: 'conn-meta-pixel',
    title: 'Meta / Facebook Pixel ID connection',
    content:
      'Of Facebook ad tracking (ViewContent, AddToCart, Purchase) for Facebook Events Manager / Ads Manager from Pixel ID To be added later.',
    category: 'connection',
  },
  {
    id: 'conn-google-analytics',
    title: 'Google Analytics 4 (GA4) Connection',
    content:
      'To track visitor and sales reports Google Analytics from Measurement ID (G-XXXXXXXXXX Format) to be added later.',
    category: 'connection',
  },
  {
    id: 'conn-steadfast-webhook',
    title: 'Steadfast Delivery Webhook Token (7-day countdown)',
    content:
      'Steadfast To receive auto-delivery signal from and start the 7-day return countdown Render / Settings > Secrets-To STEADFAST_WEBHOOK_TOKEN and DEFAULT_COMMISSION_PERCENT=10 Add. Webhook URL: /api/webhooks/steadfast',
    category: 'connection',
  },
  {
    id: 'conn-search-console',
    title: 'Google Search Console Verification (optional)',
    content:
      'To index the website quickly on Google Search Console from Verification Meta Token To “SEO And Google Search” Can be placed in the tab.',
    category: 'connection',
  },
];

export function subscribeAdminNotes(
  onData: (notes: AdminNoteItem[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'adminNotes';
  const q = query(collection(db, path), limit(200));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snap) => {
          if (isDisposed()) return;
          resetRetry();
          const list: AdminNoteItem[] = snap.docs
            .map((d) => {
              const data = d.data() as Record<string, unknown>;
              const createdTs = data.createdAt as { toMillis?: () => number } | undefined;
              const updatedTs = data.updatedAt as { toMillis?: () => number } | undefined;
              const rawCat = String(data.category || 'general');
              const category: AdminNoteCategory =
                rawCat === 'connection' || rawCat === 'todo' || rawCat === 'general'
                  ? rawCat
                  : 'general';
              return {
                id: String(data.id || d.id),
                title: String(data.title || ''),
                content: String(data.content || ''),
                category,
                done: Boolean(data.done),
                createdByUid: String(data.createdByUid || ''),
                createdAtMs: createdTs?.toMillis ? createdTs.toMillis() : 0,
                updatedAtMs: updatedTs?.toMillis ? updatedTs.toMillis() : 0,
              };
            })
            .sort((a, b) => {
              if (a.done !== b.done) return a.done ? 1 : -1;
              return (b.updatedAtMs || 0) - (a.updatedAtMs || 0);
            });
          onData(list);
        },
        onStreamError,
      ),
    onError,
  );
}

export async function saveAdminNote(
  note: {
    id?: string;
    title: string;
    content: string;
    category: AdminNoteCategory;
    done?: boolean;
  },
  ownerUid: string,
): Promise<string> {
  const isUpdate = Boolean(note.id);
  const safeId = note.id
    ? sanitizeId(note.id)
    : `note-${Date.now().toString(36)}-${randomIntInclusive(100, 999)}`;
  const cleanTitle = note.title.trim().slice(0, 140);
  const cleanContent = note.content.trim().slice(0, 2000);
  if (cleanTitle.length < 2) {
    throw new Error('Note title must be at least 2 characters.');
  }

  try {
    if (isUpdate) {
      await updateDoc(doc(db, 'adminNotes', safeId), {
        title: cleanTitle,
        content: cleanContent,
        category: note.category,
        done: Boolean(note.done),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'adminNotes', safeId), {
        id: safeId,
        title: cleanTitle,
        content: cleanContent,
        category: note.category,
        done: Boolean(note.done),
        createdByUid: sanitizeId(ownerUid),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return safeId;
  } catch (error) {
    handleFirestoreError(
      error,
      isUpdate ? OperationType.UPDATE : OperationType.CREATE,
      `adminNotes/${safeId}`,
    );
  }
}

export async function toggleAdminNoteDone(
  noteId: string,
  done: boolean,
): Promise<void> {
  const safeId = sanitizeId(noteId);
  try {
    await updateDoc(doc(db, 'adminNotes', safeId), {
      done: Boolean(done),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `adminNotes/${safeId}`);
  }
}

export async function deleteAdminNote(noteId: string): Promise<void> {
  const safeId = sanitizeId(noteId);
  try {
    await deleteDoc(doc(db, 'adminNotes', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `adminNotes/${safeId}`);
  }
}

export async function seedDefaultConnectionNotesAdmin(
  ownerUid: string,
  existingIds: Set<string>,
): Promise<number> {
  const missing = DEFAULT_CONNECTION_NOTES.filter((item) => !existingIds.has(item.id));
  if (missing.length === 0) return 0;

  const batch = writeBatch(db);
  const safeUid = sanitizeId(ownerUid);
  for (const item of missing) {
    batch.set(doc(db, 'adminNotes', item.id), {
      id: item.id,
      title: item.title,
      content: item.content,
      category: item.category,
      done: false,
      createdByUid: safeUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
    return missing.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'adminNotes');
  }
}

// =========================================================
// Seller ledger and payout system (actual funds are not held on the website)
// 1. Commission (default 10%) is deducted to calculate the seller's net receivable amount
// 2. A 7-day return period countdown runs after delivery
// 3. In case of disputes Dispute Lock Payments can be held using
// 4. Paid Permanently locked once completed — duplicate payment is impossible
// =========================================================

export const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function makeSellerLedgerId(orderDocId: string, sellerId: string): string {
  return `${sanitizeId(orderDocId)}__${sanitizeId(sellerId)}`;
}

// Function to deduct commission (e.g., 10%) and calculate the seller's net receivable
export function calculateLedgerAmounts(
  grossAmount: number,
  commissionRate: number,
): { grossAmount: number; commissionRate: number; commissionAmount: number; sellerNetAmount: number } {
  const safeGross = Math.max(0, Math.round(Number(grossAmount) || 0));
  const safeRate = Math.max(0, Math.min(50, Number(commissionRate) || 0));
  const commissionAmount = Math.round((safeGross * safeRate) / 100);
  const sellerNetAmount = Math.max(0, safeGross - commissionAmount);
  return {
    grossAmount: safeGross,
    commissionRate: safeRate,
    commissionAmount,
    sellerNetAmount,
  };
}

// Determines whether an order is currently under a 7-day hold or eligible for payout based on current time
export function computeEffectiveLedgerStatus(
  entry: SellerLedgerEntry,
  nowMs: number = Date.now(),
): SellerLedgerPayoutStatus {
  if (entry.payoutStatus === 'paid') return 'paid';
  if (entry.disputeLocked || entry.payoutStatus === 'disputed') return 'disputed';
  if (entry.holdUntilMs && entry.holdUntilMs > 0) {
    return nowMs >= entry.holdUntilMs ? 'ready-for-payout' : 'holding';
  }
  return entry.payoutStatus || 'awaiting-delivery';
}

function mapSellerLedgerDoc(docId: string, data: Record<string, unknown>): SellerLedgerEntry {
  const createdTs = data.createdAt as { toMillis?: () => number } | undefined;
  const updatedTs = data.updatedAt as { toMillis?: () => number } | undefined;
  const rawShip = String(data.shipmentStatus || 'pending');
  const shipmentStatus: SellerLedgerShipmentStatus =
    rawShip === 'pending' ||
    rawShip === 'ready-to-ship' ||
    rawShip === 'in-transit' ||
    rawShip === 'delivered' ||
    rawShip === 'returned' ||
    rawShip === 'cancelled'
      ? rawShip
      : 'pending';
  const rawPayout = String(data.payoutStatus || 'awaiting-delivery');
  const payoutStatus: SellerLedgerPayoutStatus =
    rawPayout === 'awaiting-delivery' ||
    rawPayout === 'holding' ||
    rawPayout === 'disputed' ||
    rawPayout === 'ready-for-payout' ||
    rawPayout === 'paid'
      ? rawPayout
      : 'awaiting-delivery';
  const rawMethod = String(data.payoutMethod || '');
  const payoutMethod: PayoutMethod | undefined =
    rawMethod === 'bKash' || rawMethod === 'Nagad' || rawMethod === 'Bank' || rawMethod === 'Rocket'
      ? rawMethod
      : undefined;

  return {
    id: String(data.id || docId),
    orderDocId: String(data.orderDocId || ''),
    orderId: String(data.orderId || ''),
    sellerId: String(data.sellerId || ''),
    sellerName: String(data.sellerName || ''),
    customerName: String(data.customerName || ''),
    customerPhone: String(data.customerPhone || ''),
    grossAmount: Number(data.grossAmount) || 0,
    commissionRate: Number(data.commissionRate) || 0,
    commissionAmount: Number(data.commissionAmount) || 0,
    sellerNetAmount: Number(data.sellerNetAmount) || 0,
    shipmentStatus,
    courierName: String(data.courierName || 'Steadfast'),
    trackingCode: String(data.trackingCode || ''),
    consignmentId: String(data.consignmentId || ''),
    pickupAddress: String(data.pickupAddress || ''),
    shippedAtMs: typeof data.shippedAtMs === 'number' ? data.shippedAtMs : undefined,
    deliveredAtMs: typeof data.deliveredAtMs === 'number' ? data.deliveredAtMs : undefined,
    holdUntilMs: typeof data.holdUntilMs === 'number' ? data.holdUntilMs : undefined,
    disputeLocked: Boolean(data.disputeLocked),
    disputeReason: typeof data.disputeReason === 'string' ? data.disputeReason : undefined,
    disputeLockedAtMs: typeof data.disputeLockedAtMs === 'number' ? data.disputeLockedAtMs : undefined,
    payoutStatus,
    payoutTxnId: typeof data.payoutTxnId === 'string' ? data.payoutTxnId : undefined,
    payoutMethod,
    payoutNote: typeof data.payoutNote === 'string' ? data.payoutNote : undefined,
    paidAtMs: typeof data.paidAtMs === 'number' ? data.paidAtMs : undefined,
    paidByUid: typeof data.paidByUid === 'string' ? data.paidByUid : undefined,
    createdAtMs: createdTs?.toMillis ? createdTs.toMillis() : 0,
    updatedAtMs: updatedTs?.toMillis ? updatedTs.toMillis() : 0,
  };
}

// Real-time loading of all seller ledgers for the admin panel
export function subscribeSellerLedgersAdmin(
  onData: (entries: SellerLedgerEntry[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'sellerLedgers';
  const q = query(collection(db, path), limit(500));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snap) => {
          if (isDisposed()) return;
          resetRetry();
          const list = snap.docs
            .map((d) => mapSellerLedgerDoc(d.id, d.data() as Record<string, unknown>))
            .sort((a, b) => (b.updatedAtMs || b.shippedAtMs || 0) - (a.updatedAtMs || a.shippedAtMs || 0));
          onData(list);
        },
        onStreamError,
      ),
    onError,
  );
}

// Loading only the seller's own ledger records for their personal panel
export function subscribeMySellerLedgers(
  sellerUid: string,
  onData: (entries: SellerLedgerEntry[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const safeUid = sanitizeId(sellerUid);
  const path = 'sellerLedgers';
  const q = query(collection(db, path), where('sellerId', '==', safeUid), limit(300));
  return subscribeWithRetry(
    OperationType.LIST,
    path,
    (resetRetry, onStreamError, isDisposed) =>
      onSnapshot(
        q,
        (snap) => {
          if (isDisposed()) return;
          resetRetry();
          const list = snap.docs
            .map((d) => mapSellerLedgerDoc(d.id, d.data() as Record<string, unknown>))
            .sort((a, b) => (b.updatedAtMs || b.shippedAtMs || 0) - (a.updatedAtMs || a.shippedAtMs || 0));
          onData(list);
        },
        onStreamError,
      ),
    onError,
  );
}

// Seller "Ready to Ship" Clicking the button to create a ledger or update shipment information
export async function upsertSellerLedgerOnReadyToShip(input: {
  orderDocId: string;
  orderId: string;
  sellerId: string;
  sellerName: string;
  customerName: string;
  customerPhone: string;
  grossAmount: number;
  commissionRate: number;
  courierName: string;
  trackingCode: string;
  consignmentId: string;
  pickupAddress: string;
}): Promise<string> {
  const ledgerId = makeSellerLedgerId(input.orderDocId, input.sellerId);
  const ref = doc(db, 'sellerLedgers', ledgerId);
  const amounts = calculateLedgerAmounts(input.grossAmount, input.commissionRate);
  const nowMs = Date.now();

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existing = snap.data() as Record<string, unknown>;
      // From before Paid or Dispute Lock Cannot be changed if present
      if (existing.payoutStatus === 'paid' || existing.disputeLocked === true) {
        return ledgerId;
      }
      await updateDoc(ref, {
        shipmentStatus: 'ready-to-ship',
        courierName: (input.courierName || 'Steadfast').slice(0, 60),
        trackingCode: (input.trackingCode || '').slice(0, 100),
        consignmentId: (input.consignmentId || '').slice(0, 100),
        pickupAddress: (input.pickupAddress || '').slice(0, 300),
        shippedAtMs: nowMs,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: ledgerId,
        orderDocId: sanitizeId(input.orderDocId),
        orderId: input.orderId.trim().slice(0, 64),
        sellerId: sanitizeId(input.sellerId),
        sellerName: input.sellerName.trim().slice(0, 140),
        customerName: input.customerName.trim().slice(0, 140),
        customerPhone: input.customerPhone.trim().slice(0, 32),
        grossAmount: amounts.grossAmount,
        commissionRate: amounts.commissionRate,
        commissionAmount: amounts.commissionAmount,
        sellerNetAmount: amounts.sellerNetAmount,
        shipmentStatus: 'ready-to-ship',
        courierName: (input.courierName || 'Steadfast').slice(0, 60),
        trackingCode: (input.trackingCode || '').slice(0, 100),
        consignmentId: (input.consignmentId || '').slice(0, 100),
        pickupAddress: (input.pickupAddress || '').slice(0, 300),
        shippedAtMs: nowMs,
        disputeLocked: false,
        payoutStatus: 'awaiting-delivery',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return ledgerId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `sellerLedgers/${ledgerId}`);
  }
}

// If the admin wishes to manually create a ledger for any order
export async function createLedgerFromOrderAdmin(input: {
  order: StoredOrder;
  sellerId: string;
  sellerName: string;
  commissionRate: number;
}): Promise<string> {
  const { order, sellerId, sellerName, commissionRate } = input;
  const safeSellerId = sanitizeId(sellerId || OFFICIAL_SELLER_ID);
  const ledgerId = makeSellerLedgerId(order.docId, safeSellerId);
  // In older order items sellerId If absent, they will be treated as official store items
  const matchedItems = order.items.filter((i) => {
    const itemSeller = i.sellerId ? sanitizeId(i.sellerId) : OFFICIAL_SELLER_ID;
    return itemSeller === safeSellerId;
  });
  const grossFromItems = matchedItems.reduce((sum, i) => sum + (Number(i.lineTotal) || 0), 0);
  const gross =
    grossFromItems > 0
      ? grossFromItems
      : matchedItems.length === order.items.length || order.items.length === 0
        ? Math.max(0, Number(order.subtotal || order.total || 0))
        : 0;
  const amounts = calculateLedgerAmounts(gross, commissionRate);

  try {
    const ref = doc(db, 'sellerLedgers', ledgerId);
    const snap = await getDoc(ref);
    if (snap.exists()) return ledgerId;
    await setDoc(ref, {
      id: ledgerId,
      orderDocId: sanitizeId(order.docId),
      orderId: (order.orderId || order.docId).trim().slice(0, 64),
      sellerId: safeSellerId,
      sellerName: (sellerName || 'Mallika Fashion House').trim().slice(0, 140),
      customerName: (order.customerName || '').trim().slice(0, 140),
      customerPhone: (order.phone || '').trim().slice(0, 32),
      grossAmount: amounts.grossAmount,
      commissionRate: amounts.commissionRate,
      commissionAmount: amounts.commissionAmount,
      sellerNetAmount: amounts.sellerNetAmount,
      shipmentStatus: order.status === 'সম্পন্ন' ? 'delivered' : 'pending',
      courierName: (order.courierName || 'Steadfast').slice(0, 60),
      trackingCode: (order.trackingCode || '').slice(0, 100),
      consignmentId: '',
      pickupAddress: '',
      disputeLocked: false,
      payoutStatus: 'awaiting-delivery',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ledgerId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `sellerLedgers/${ledgerId}`);
  }
}

// Steadfast Delivery Signal (Webhook) Starting the 7-day return period countdown upon arrival
export async function recordLedgerDeliveryAndStartHold(
  ledgerId: string,
  deliveredAtMs: number = Date.now(),
  shipmentStatus: SellerLedgerShipmentStatus = 'delivered',
): Promise<void> {
  const ref = doc(db, 'sellerLedgers', ledgerId);
  const holdUntilMs = deliveredAtMs + SEVEN_DAYS_MS;

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const data = snap.data() as Record<string, unknown>;
    // From before Paid No changes will be made if already completed
    if (data.payoutStatus === 'paid') return;

    if (shipmentStatus === 'returned' || shipmentStatus === 'cancelled') {
      await updateDoc(ref, {
        shipmentStatus,
        disputeLocked: true,
        disputeReason:
          shipmentStatus === 'returned'
            ? 'Parcel marked as returned by courier.'
            : 'Order marked as cancelled by courier.',
        disputeLockedAtMs: Date.now(),
        payoutStatus: 'disputed',
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const isLocked = Boolean(data.disputeLocked);
    await updateDoc(ref, {
      shipmentStatus: 'delivered',
      deliveredAtMs,
      holdUntilMs,
      payoutStatus: isLocked ? 'disputed' : 'holding',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `sellerLedgers/${ledgerId}`);
  }
}

// In case of returns/disputes within 7 days, the admin will lock/unlock the order using this function
export async function toggleLedgerDisputeLock(
  ledgerId: string,
  lock: boolean,
  reason: string,
): Promise<void> {
  const ref = doc(db, 'sellerLedgers', ledgerId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Ledger record not found.');
    const data = snap.data() as Record<string, unknown>;
    if (data.payoutStatus === 'paid') {
      throw new Error('This order\'s payment has already been disbursed, cannot be locked.');
    }

    if (lock) {
      await updateDoc(ref, {
        disputeLocked: true,
        disputeReason: reason.trim().slice(0, 500) || 'Customer return or dispute is under review.',
        disputeLockedAtMs: Date.now(),
        payoutStatus: 'disputed',
        updatedAt: serverTimestamp(),
      });
    } else {
      const holdUntilMs = typeof data.holdUntilMs === 'number' ? data.holdUntilMs : 0;
      const nextStatus: SellerLedgerPayoutStatus =
        holdUntilMs > 0
          ? Date.now() >= holdUntilMs
            ? 'ready-for-payout'
            : 'holding'
          : 'awaiting-delivery';
      await updateDoc(ref, {
        disputeLocked: false,
        disputeReason: '',
        payoutStatus: nextStatus,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `sellerLedgers/${ledgerId}`);
  }
}

// After 7 days, send funds via bank/bKash and TxnID Enter to permanently Paid Do
export async function markSellerLedgerPaid(input: {
  ledgerId: string;
  txnId: string;
  method: PayoutMethod;
  note?: string;
  adminUid: string;
}): Promise<void> {
  const cleanTxn = input.txnId.trim().slice(0, 120);
  if (cleanTxn.length < 4) {
    throw new Error('Valid transaction ID (TxnID) Enter (at least 4 characters).');
  }

  const ref = doc(db, 'sellerLedgers', input.ledgerId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Ledger record not found.');
    const data = snap.data() as Record<string, unknown>;
    // Prevent duplicate payments: UI and Firestore Rule — This security is active in both places
    if (data.payoutStatus === 'paid') {
      throw new Error('This order\'s payment has already been processed (duplicate payment blocked).');
    }
    if (data.disputeLocked === true) {
      throw new Error('Order is locked due to a dispute! Please unlock first.');
    }

    await updateDoc(ref, {
      payoutStatus: 'paid',
      payoutTxnId: cleanTxn,
      payoutMethod: input.method,
      payoutNote: (input.note || '').trim().slice(0, 300),
      paidAtMs: Date.now(),
      paidByUid: sanitizeId(input.adminUid),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `sellerLedgers/${input.ledgerId}`);
  }
}

// All seller ledger calculations in one click CSV Download as file (for Bengali text UTF-8 BOM With)
export function exportSellerLedgersCsv(
  entries: SellerLedgerEntry[],
  lang: 'bn' | 'en' = 'bn',
): void {
  const escapeCell = (val: string | number | undefined): string => {
    const s = String(val ?? '');
    if (s.includes('"') || s.includes(',') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const headers =
    lang === 'bn'
      ? [
          'Order ID',
          'Seller Name',
          'Customer Name',
          'Customer Phone',
          'Total Price)',
          'Commission Rate (%)',
          'Commission Amount)',
          'Seller Net Receivable)',
          'Shipment Status',
          'Tracking code',
          'Delivery Date',
          '7-Day Completion Date',
          'Dispute Lock',
          'Reason for Lock',
          'Payout Status',
          'Payment Method',
          'TxnID',
          'Payment Date',
        ]
      : [
          'Order ID',
          'Seller Name',
          'Customer Name',
          'Customer Phone',
          'Gross Amount (BDT)',
          'Commission Rate (%)',
          'Commission Amount (BDT)',
          'Seller Net Payable (BDT)',
          'Shipment Status',
          'Tracking Code',
          'Delivered At',
          '7-Day Hold Ends',
          'Dispute Locked',
          'Dispute Reason',
          'Payout Status',
          'Payout Method',
          'TxnID',
          'Paid At',
        ];

  const fmtDate = (ms?: number) => (ms ? new Date(ms).toLocaleString('en-GB') : '');

  const rows = entries.map((e) => {
    const effStatus = computeEffectiveLedgerStatus(e);
    return [
      e.orderId,
      e.sellerName,
      e.customerName,
      e.customerPhone,
      e.grossAmount,
      e.commissionRate,
      e.commissionAmount,
      e.sellerNetAmount,
      e.shipmentStatus,
      e.trackingCode,
      fmtDate(e.deliveredAtMs),
      fmtDate(e.holdUntilMs),
      e.disputeLocked ? (lang === 'bn' ? 'Yes (Locked)' : 'YES') : lang === 'bn' ? 'No' : 'NO',
      e.disputeReason || '',
      effStatus,
      e.payoutMethod || '',
      e.payoutTxnId || '',
      fmtDate(e.paidAtMs),
    ]
      .map(escapeCell)
      .join(',');
  });

  // \uFEFF (UTF-8 BOM) Added so that Microsoft Excel-Bengali text does not break
  const csvContent = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `mallika-seller-ledger-${stamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
