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
  | 'ডেলিভারির পথে'
  | 'সম্পন্ন'
  | 'বাতিল';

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
}

export interface StoredOrder extends OrderConfirmation {
  docId: string;
  userId?: string;
  area: 'dhaka' | 'outside';
  status: OrderStatus;
  createdAtMs?: number;
  monthKey?: string;
}

export interface PurchaseEntry {
  id: string;
  monthKey: string;
  date: string;
  title: string;
  supplier?: string;
  category: 'stock-purchase' | 'other-expense';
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

export interface AdminEmailAccess {
  email: string;
  note?: string;
  role: 'admin';
  addedByUid: string;
  addedByEmail: string;
  createdAtText?: string;
}
