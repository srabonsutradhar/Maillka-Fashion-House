import { OFFICIAL_SELLER_ID } from '../data/products';
import type {
  DiscountCampaign,
  Product,
  QuizPublic,
  SellerProfile,
} from '../types/store';

export type CampaignPhase = 'live' | 'upcoming' | 'ended' | 'paused';

export function getCampaignPhase(
  campaign: DiscountCampaign,
  nowMs: number = Date.now(),
): CampaignPhase {
  if (!campaign.active) return 'paused';
  if (nowMs < campaign.startAtMs) return 'upcoming';
  if (nowMs > campaign.endAtMs) return 'ended';
  return 'live';
}

export function isCampaignLiveNow(
  campaign: DiscountCampaign,
  nowMs: number = Date.now(),
): boolean {
  return (
    campaign.active &&
    nowMs >= campaign.startAtMs &&
    nowMs <= campaign.endAtMs &&
    campaign.discountPercent > 0
  );
}

export function isQuizLiveNow(
  quiz: Pick<QuizPublic, 'active' | 'startAtMs' | 'endAtMs'>,
  nowMs: number = Date.now(),
): boolean {
  if (!quiz.active) return false;
  if (typeof quiz.startAtMs === 'number' && quiz.startAtMs > 0 && nowMs < quiz.startAtMs) {
    return false;
  }
  if (typeof quiz.endAtMs === 'number' && quiz.endAtMs > 0 && nowMs > quiz.endAtMs) {
    return false;
  }
  return true;
}

export function getQuizPhase(
  quiz: Pick<QuizPublic, 'active' | 'startAtMs' | 'endAtMs'>,
  nowMs: number = Date.now(),
): CampaignPhase {
  if (!quiz.active) return 'paused';
  if (typeof quiz.startAtMs === 'number' && quiz.startAtMs > 0 && nowMs < quiz.startAtMs) {
    return 'upcoming';
  }
  if (typeof quiz.endAtMs === 'number' && quiz.endAtMs > 0 && nowMs > quiz.endAtMs) {
    return 'ended';
  }
  return 'live';
}

export function isProductEligibleForCampaign(
  product: Product,
  campaign: DiscountCampaign,
  sellerById: Map<string, SellerProfile>,
): boolean {
  const isOfficial = !product.sellerId || product.sellerId === OFFICIAL_SELLER_ID;
  if (isOfficial) {
    return campaign.includeOfficialStore;
  }
  const seller = sellerById.get(product.sellerId as string);
  if (!seller || seller.status !== 'approved') {
    return false;
  }
  return Array.isArray(seller.optedInCampaignIds)
    ? seller.optedInCampaignIds.includes(campaign.id)
    : false;
}

export function applyCampaignsToProduct(
  product: Product,
  liveCampaigns: DiscountCampaign[],
  sellerById: Map<string, SellerProfile>,
): { product: Product; appliedCampaign?: DiscountCampaign; appliedPercent: number } {
  if (liveCampaigns.length === 0) {
    return { product, appliedPercent: 0 };
  }

  let bestCampaign: DiscountCampaign | undefined;
  let bestPercent = 0;

  for (const camp of liveCampaigns) {
    if (
      camp.discountPercent > bestPercent &&
      isProductEligibleForCampaign(product, camp, sellerById)
    ) {
      bestPercent = camp.discountPercent;
      bestCampaign = camp;
    }
  }

  if (!bestCampaign || bestPercent <= 0) {
    return { product, appliedPercent: 0 };
  }

  const baseOriginal =
    typeof product.originalPrice === 'number' && product.originalPrice > product.price
      ? product.originalPrice
      : product.price;
  const discountedPrice = Math.max(
    1,
    Math.round(product.price * (1 - bestPercent / 100)),
  );

  if (discountedPrice >= product.price) {
    return { product, appliedPercent: 0 };
  }

  const badge = bestCampaign.badgeText?.trim() || bestCampaign.title;

  return {
    product: {
      ...product,
      price: discountedPrice,
      originalPrice: baseOriginal,
      featuredTag: product.featuredTag || badge.slice(0, 40),
    },
    appliedCampaign: bestCampaign,
    appliedPercent: bestPercent,
  };
}

export function formatDateTimeLocalValue(ms?: number): string {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function parseDateTimeLocalValue(raw: string): number | undefined {
  if (!raw || !raw.trim()) return undefined;
  const parsed = new Date(raw).getTime();
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

export function formatScheduleWindow(
  startAtMs?: number,
  endAtMs?: number,
  langCode: string = 'bn',
): string {
  const locale = langCode === 'bn' ? 'bn-BD' : 'en-US';
  const fmt = (ms: number) => {
    try {
      return new Date(ms).toLocaleString(locale, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return new Date(ms).toLocaleString();
    }
  };
  if (startAtMs && endAtMs) return `${fmt(startAtMs)} – ${fmt(endAtMs)}`;
  if (startAtMs) return `${langCode === 'bn' ? 'শুরু:' : 'Starts:'} ${fmt(startAtMs)}`;
  if (endAtMs) return `${langCode === 'bn' ? 'শেষ:' : 'Ends:'} ${fmt(endAtMs)}`;
  return langCode === 'bn' ? 'সর্বদা চালু' : 'Always active';
}

export function formatCountdownParts(endAtMs: number, nowMs: number = Date.now()) {
  const diffSec = Math.max(0, Math.floor((endAtMs - nowMs) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;
  return {
    days,
    dd: String(days).padStart(2, '0'),
    hh: String(hours).padStart(2, '0'),
    mm: String(minutes).padStart(2, '0'),
    ss: String(seconds).padStart(2, '0'),
    isEnded: diffSec <= 0,
  };
}

// =========================================================
// Daily Login Coins & Voucher Redemption Tiers
// (Strictly matched with firestore.rules!)
// =========================================================

export const COIN_DAILY_REWARD = 10;
export const COIN_STREAK7_BONUS = 30;
export const COIN_CLAIM_COOLDOWN_MS = 20 * 60 * 60 * 1000;

export interface CoinVoucherTier {
  id: 'tier-50' | 'tier-100' | 'tier-200';
  coinsCost: 50 | 100 | 200;
  discountValue: 50 | 110 | 240;
  minOrderAmount: 300 | 600 | 1200;
  labelBn: string;
  labelEn: string;
}

export const COIN_VOUCHER_TIERS: CoinVoucherTier[] = [
  {
    id: 'tier-50',
    coinsCost: 50,
    discountValue: 50,
    minOrderAmount: 300,
    labelBn: '৫০ টাকা ছাড় ভাউচার',
    labelEn: '৳50 Off Voucher',
  },
  {
    id: 'tier-100',
    coinsCost: 100,
    discountValue: 110,
    minOrderAmount: 600,
    labelBn: '১১০ টাকা ছাড় ভাউচার',
    labelEn: '৳110 Off Voucher',
  },
  {
    id: 'tier-200',
    coinsCost: 200,
    discountValue: 240,
    minOrderAmount: 1200,
    labelBn: '২৪০ টাকা ছাড় ভাউচার',
    labelEn: '৳240 Off Voucher',
  },
];

export function isSellerPromoLiveNow(
  promo: { active: boolean; startAtMs?: number; endAtMs?: number },
  nowMs: number = Date.now(),
): boolean {
  if (!promo.active) return false;
  if (typeof promo.startAtMs === 'number' && promo.startAtMs > 0 && nowMs < promo.startAtMs) {
    return false;
  }
  if (typeof promo.endAtMs === 'number' && promo.endAtMs > 0 && nowMs > promo.endAtMs) {
    return false;
  }
  return true;
}

export function getTodayUtcDayKey(ms: number = Date.now()): string {
  return new Date(ms).toISOString().slice(0, 10);
}

