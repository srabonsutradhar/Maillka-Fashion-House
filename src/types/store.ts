export type CategoryKey =
  | 'all'
  | 'saree-threepiece'
  | 'tshirt-pant'
  | 'apparel-orna'
  | 'kids'
  | 'bedsheet'
  | 'electronics'
  | 'beauty-care'
  | 'accessories'
  | 'home-living'
  | 'other';

export type SellerStatus = 'pending' | 'approved' | 'suspended';

export interface SellerProfile {
  id: string;
  ownerUid: string;
  ownerEmail: string;
  shopName: string;
  shopSlug: string;
  tagline?: string;
  description?: string;
  categoryFocus: CategoryKey;
  phone: string;
  address: string;
  logoUrl?: string;
  status: SellerStatus;
  verified: boolean;
  createdAtText?: string;
  isOfficial?: boolean;
  optedInCampaignIds?: string[];
}

export interface ProductColor {
  name: string;
  hex: string;
}

export interface Product {
  id: string;
  name: string;
  englishKeywords: string;
  category: Exclude<CategoryKey, 'all'>;
  categoryLabel: string;
  subCategory: string;
  price: number;
  originalPrice?: number | null;
  costPrice?: number;
  image: string;
  galleryImages?: string[];
  shortDescription: string;
  description: string;
  fabric: string;
  careNote: string;
  sizes: string[];
  colors: ProductColor[];
  stockStatus: string;
  featuredTag?: string;
  published?: boolean;
  sortOrder?: number;
  sellerId?: string;
  sellerName?: string;
  sellerVerified?: boolean;
  isFlashDeal?: boolean;
  ageGroup?: string;
}

export type CardRadiusOption = 'sharp' | 'balanced' | 'soft';
export type CardImageRatioOption = '4:3' | '1:1' | '3:4';

export type BannerSpeedOption = 'slow' | 'normal' | 'fast';

export interface StoreDesignSettings {
  storeName: string;
  storeAddress: string;
  storePhone: string;
  storeEmail: string;
  whatsappNumber?: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImage: string;
  accentColor: string;
  canvasColor: string;
  surfaceColor: string;
  cardRadius: CardRadiusOption;
  gridColumns: number;
  cardImageRatio: CardImageRatioOption;
  bannerEnabled: boolean;
  bannerMessages: string[];
  bannerSpeed: BannerSpeedOption;
  runwayEnabled?: boolean;
  runwayMessages?: string[];
  runwaySpeed?: BannerSpeedOption;
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string;
  googleSiteVerification?: string;
  googleVerificationFile?: string;
  lookbookEnabled?: boolean;
  lookbookTitle?: string;
  lookbookSubtitle?: string;
  lookbookItems?: LookbookDollItem[];
}

export interface LookbookDollItem {
  id: string;
  productId: string;
  labelEn: string;
  labelBn: string;
  dollImage: string;
  accentColor: string;
  enabled: boolean;
}

export interface CartItem {
  key: string;
  product: Product;
  selectedSize: string;
  selectedColor: ProductColor;
  quantity: number;
}

export interface CheckoutFormData {
  customerName: string;
  phone: string;
  area: 'dhaka' | 'outside';
  address: string;
  deliveryNote: string;
}

export interface OrderItemSummary {
  productId: string;
  name: string;
  size: string;
  colorName: string;
  quantity: number;
  unitPrice: number;
  unitCost?: number;
  lineTotal: number;
  sellerId?: string;
  sellerName?: string;
}

export type OrderStatus =
  | 'নতুন অর্ডার'
  | 'প্রসেসিং'
  | 'রেডি টু শিপ'
  | 'হোল্ড'
  | 'ডেলিভারির পথে'
  | 'সম্পন্ন'
  | 'বাতিল'
  | 'রিটার্ন';

export type OrderSource = 'website' | 'manual' | 'landing-page' | 'incomplete-recovery';

export interface OrderTimelineEvent {
  atMs: number;
  label: string;
  actor?: string;
}

export type DiscountType = 'fixed' | 'percent';

export interface UserProfile {
  uid: string;
  fullName: string;
  phone: string;
  defaultArea: 'dhaka' | 'outside';
  defaultAddress: string;
  defaultNote: string;
  createdAt?: unknown;
}

export interface QuizPublic {
  id: string;
  question: string;
  options: string[];
  optionSalt: string;
  optionDigest: string;
  rewardTitle: string;
  couponCode: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderAmount: number;
  active: boolean;
  sortOrder: number;
  startAtMs?: number;
  endAtMs?: number;
}

export interface DiscountCampaign {
  id: string;
  title: string;
  description?: string;
  badgeText?: string;
  discountPercent: number;
  startAtMs: number;
  endAtMs: number;
  active: boolean;
  includeOfficialStore: boolean;
}

export interface QuizAdminItem extends QuizPublic {
  correctOptionIndex: number;
}

export interface UserCoupon {
  quizId: string;
  couponCode: string;
  rewardTitle: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderAmount: number;
  selectedOption: number;
  used: boolean;
  usedInOrderId?: string;
  claimedAtText?: string;
  source?: 'quiz' | 'coin';
  coinsSpent?: number;
}

export interface UserCoinsWallet {
  uid: string;
  coinsBalance: number;
  totalEarned: number;
  streak: number;
  lastClaimDayKey: string;
  lastClaimAtMs?: number;
}

export interface SellerPromoCode {
  code: string;
  sellerId: string;
  sellerName: string;
  title?: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderAmount: number;
  active: boolean;
  startAtMs?: number;
  endAtMs?: number;
}

export interface OrderConfirmation {
  orderId: string;
  createdAt: string;
  customerName: string;
  phone: string;
  areaLabel: string;
  address: string;
  deliveryNote: string;
  paymentMethod: string;
  subtotal: number;
  discountAmount?: number;
  couponCode?: string;
  promoSellerId?: string;
  deliveryFee: number;
  total: number;
  items: OrderItemSummary[];
  sellerIds?: string[];
  trackingHash?: string;
}

export interface StoredOrder extends OrderConfirmation {
  docId: string;
  userId?: string;
  area: 'dhaka' | 'outside';
  status: OrderStatus;
  createdAtMs?: number;
  monthKey?: string;
  courierName?: string;
  trackingCode?: string;
  parcelWeightKg?: number;
  internalNote?: string;
  courierCost?: number;
  packagingCost?: number;
  codCharge?: number;
  timeline?: OrderTimelineEvent[];
  deletedAtMs?: number;
  source?: OrderSource;
}

export interface OrderTrackingRecord {
  orderId: string;
  status: OrderStatus;
  areaLabel: string;
  itemCount: number;
  total: number;
  courierName?: string;
  trackingCode?: string;
  timeline?: OrderTimelineEvent[];
  createdAtText?: string;
  updatedAtMs?: number;
}

export interface IncompleteOrder {
  id: string;
  customerName: string;
  phone: string;
  area: 'dhaka' | 'outside';
  address: string;
  itemsSummary: string;
  cartTotal: number;
  status: 'open' | 'contacted' | 'converted';
  createdAtMs: number;
  createdAtText?: string;
  items?: OrderItemSummary[];
}

export interface BlockedPhoneEntry {
  phoneKey: string;
  phone: string;
  reason?: string;
  createdAtMs?: number;
  createdAtText?: string;
}

export interface SearchSynonymEntry {
  id: string;
  keyword: string;
  matches: string[];
}

export interface MissingSearchLog {
  id: string;
  query: string;
  count: number;
  lastSearchedAtMs: number;
}

export interface LandingPageConfig {
  slug: string;
  title: string;
  headline: string;
  subheadline: string;
  productId: string;
  heroImage: string;
  videoUrl?: string;
  benefits: string[];
  faqs: { q: string; a: string }[];
  showReviews: boolean;
  pixelIdOverride?: string;
  badgeText?: string;
  ctaText?: string;
  published: boolean;
  updatedAtMs?: number;
}

export interface AdsCollectionConfig {
  slug: string;
  title: string;
  subtitle?: string;
  productIds: string[];
  categoryFilter?: CategoryKey;
  bannerImage?: string;
  published: boolean;
  updatedAtMs?: number;
}

export interface OpsPublicConfig {
  fbPixelId: string;
  ga4MeasurementId: string;
  insideDhakaDelivery: number;
  outsideDhakaDelivery: number;
  freeDeliveryThreshold: number;
  maxOrdersPerHour: number;
}

export interface OpsAdminConfig {
  defaultCourierCost: number;
  defaultPackagingCost: number;
  defaultCodPercent: number;
  telegramEnabled: boolean;
  smsTemplates: {
    received: string;
    shipped: string;
    delivered: string;
  };
  defaultCourierName: string;
  // Default platform commission rate (%) — e.g. 10%
  defaultCommissionRate?: number;
}

export interface PurchaseEntry {
  id: string;
  monthKey: string;
  date: string;
  title: string;
  supplier?: string;
  category: 'stock-purchase' | 'other-expense' | 'ad-spend' | 'rent' | 'salary' | 'packaging' | 'courier-subsidy';
  quantity: number;
  amount: number;
  createdByUid: string;
  createdAtText?: string;
}

export interface CustomerReview {
  id: string;
  userId?: string;
  authorName: string;
  rating: number;
  feedbackType: 'review' | 'feedback';
  topicLabel?: string;
  comment: string;
  verifiedMember?: boolean;
  published: boolean;
  adminReply?: string;
  createdAtText?: string;
  createdAtMs?: number;
}

export interface StyleAdviceRecommendation {
  productId: string;
  reason: string;
}

export interface StyleAdviceResponse {
  summary: string;
  stylingTips: string[];
  recommendations: StyleAdviceRecommendation[];
}

export type StaffRole = 'administrator' | 'admin' | 'moderator';

export interface AdminEmailAccess {
  email: string;
  note?: string;
  role: StaffRole;
  addedByUid: string;
  addedByEmail: string;
  createdAtText?: string;
}

export type AdminNoteCategory = 'connection' | 'todo' | 'general';

export interface AdminNoteItem {
  id: string;
  title: string;
  content: string;
  category: AdminNoteCategory;
  done: boolean;
  createdByUid: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

// ===== Seller Ledger & Payout System (ledger-only accounting; no real funds stored in app) =====

export type SellerLedgerShipmentStatus =
  | 'pending'
  | 'ready-to-ship'
  | 'in-transit'
  | 'delivered'
  | 'returned'
  | 'cancelled';

export type SellerLedgerPayoutStatus =
  | 'awaiting-delivery'
  | 'holding'
  | 'disputed'
  | 'ready-for-payout'
  | 'paid';

export type PayoutMethod = 'bKash' | 'Nagad' | 'Bank' | 'Rocket';

export interface SellerLedgerEntry {
  // Composite key `${orderDocId}__${sellerId}` prevents duplicate payouts
  id: string;
  orderDocId: string;
  orderId: string;
  sellerId: string;
  sellerName: string;
  customerName: string;
  customerPhone: string;
  // Gross order value, platform commission (e.g. 10%), and seller net payable
  grossAmount: number;
  commissionRate: number;
  commissionAmount: number;
  sellerNetAmount: number;
  // Steadfast courier and shipment metadata
  shipmentStatus: SellerLedgerShipmentStatus;
  courierName: string;
  trackingCode: string;
  consignmentId: string;
  pickupAddress: string;
  shippedAtMs?: number;
  // 7-day post-delivery return hold window
  deliveredAtMs?: number;
  holdUntilMs?: number;
  // Admin dispute lock freezes seller payout when a return or complaint is filed
  disputeLocked: boolean;
  disputeReason?: string;
  disputeLockedAtMs?: number;
  // Payout status and external Bank/bKash Transaction ID (TxnID)
  payoutStatus: SellerLedgerPayoutStatus;
  payoutTxnId?: string;
  payoutMethod?: PayoutMethod;
  payoutNote?: string;
  paidAtMs?: number;
  paidByUid?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}
