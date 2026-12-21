import { useEffect, useState } from 'react';
import { Check, Coins, Gift, Loader2, Sparkles } from 'lucide-react';
import { formatBDT, formatCount } from '../../data/products';
import {
  COIN_CLAIM_COOLDOWN_MS,
  COIN_DAILY_REWARD,
  COIN_STREAK7_BONUS,
  COIN_VOUCHER_TIERS,
  type CoinVoucherTier,
} from '../../lib/campaigns';
import {
  claimDailyLoginCoins,
  redeemCoinsForVoucher,
} from '../../lib/storeSync';
import type { UserCoinsWallet } from '../../types/store';

interface DailyCoinsCardProps {
  uid: string;
  wallet: UserCoinsWallet | null;
  langCode: string;
  onStatus: (msg: string) => void;
  onError: (msg: string) => void;
}

export function DailyCoinsCard({
  uid,
  wallet,
  langCode,
  onStatus,
  onError,
}: DailyCoinsCardProps) {
  const [claiming, setClaiming] = useState(false);
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60000);
    return () => window.clearInterval(id);
  }, []);

  const balance = wallet?.coinsBalance ?? 0;
  const streak = wallet?.streak ?? 0;
  const lastClaimMs = wallet?.lastClaimAtMs ?? 0;
  const remainingCooldownMs = lastClaimMs
    ? Math.max(0, lastClaimMs + COIN_CLAIM_COOLDOWN_MS - nowMs)
    : 0;
  const canClaimToday = remainingCooldownMs === 0;
  const nextClaimHours = Math.ceil(remainingCooldownMs / (60 * 60 * 1000));

  const nextStreakDay = (() => {
    if (!wallet || !lastClaimMs) return 1;
    const isConsecutive = nowMs - lastClaimMs <= 48 * 60 * 60 * 1000;
    return isConsecutive ? ((streak % 7) + 1) : 1;
  })();
  const nextRewardAmount =
    nextStreakDay === 7 ? COIN_STREAK7_BONUS : COIN_DAILY_REWARD;

  const filledDaysInCycle = canClaimToday
    ? (streak === 0 ? 0 : streak % 7)
    : ((streak - 1) % 7) + 1;

  const handleClaim = async () => {
    if (!canClaimToday || claiming) return;
    setClaiming(true);
    onError('');
    onStatus('');
    try {
      const res = await claimDailyLoginCoins(uid, wallet);
      onStatus(
        langCode === 'bn'
          ? `অভিনন্দন! আপনি আজ +${formatCount(res.earned, langCode)} কয়েন সংগ্রহ করেছেন (মোট কয়েন: ${formatCount(res.newBalance, langCode)})।`
          : `Claimed +${res.earned} daily coins! New balance: ${res.newBalance} coins.`,
      );
    } catch {
      onError(
        langCode === 'bn'
          ? 'আজকের কয়েন ইতিমধ্যে সংগ্রহ করা হয়েছে অথবা নেটওয়ার্ক সমস্যা হয়েছে।'
          : 'Daily coins already claimed or network error occurred.',
      );
    } finally {
      setClaiming(false);
    }
  };

  const handleRedeem = async (tier: CoinVoucherTier) => {
    if (!wallet || wallet.coinsBalance < tier.coinsCost || redeemingId) return;
    setRedeemingId(tier.id);
    onError('');
    onStatus('');
    try {
      const res = await redeemCoinsForVoucher(uid, wallet, tier);
      onStatus(
        langCode === 'bn'
          ? `কয়েন ভাউচার তৈরি হয়েছে! কোড: ${res.couponCode} (${formatBDT(tier.discountValue, langCode)} ছাড়) — চেকআউটে ব্যবহার করুন।`
          : `Voucher created! Code: ${res.couponCode} (${formatBDT(tier.discountValue, langCode)} off).`,
      );
    } catch {
      onError(
        langCode === 'bn'
          ? 'কয়েন থেকে ভাউচার তৈরি করা যায়নি। পর্যাপ্ত কয়েন আছে কিনা দেখুন।'
          : 'Could not redeem coins into voucher.',
      );
    } finally {
      setRedeemingId(null);
    }
  };

  return (
    <div className="bg-gradient-to-br from-[#FFFBEB] via-white to-[#FFF7ED] border border-[#FCD34D] rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-full bg-[#F59E0B] text-white flex items-center justify-center shadow-xs">
              <Coins className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-base font-bold text-[#78350F]">
                {langCode === 'bn' ? 'দৈনিক লগইন কয়েন ও ভাউচার' : 'Daily Login Coins & Vouchers'}
              </h3>
              <p className="text-[11px] text-[#92400E]">
                {langCode === 'bn'
                  ? 'প্রতিদিন লগইন করে কয়েন সংগ্রহ করুন এবং তা দিয়ে ডিসকাউন্ট ভাউচার নিন'
                  : 'Check in daily to collect coins and redeem them into discount vouchers'}
              </p>
            </div>
          </div>
        </div>

        <div className="px-3.5 py-2 rounded-xl bg-white border border-[#FCD34D] text-right shadow-2xs">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#92400E]">
            {langCode === 'bn' ? 'আপনার কয়েন' : 'Your Coins'}
          </p>
          <p className="text-xl font-extrabold text-[#B45309] tabular-nums leading-tight">
            {formatCount(balance, langCode)}
          </p>
        </div>
      </div>

      {/* 7-Day Streak Check-in Bar */}
      <div className="grid grid-cols-7 gap-1.5">
        {[1, 2, 3, 4, 5, 6, 7].map((day) => {
          const isCollected = day <= filledDaysInCycle;
          const isTodayTarget = canClaimToday && day === nextStreakDay;
          const dayReward = day === 7 ? COIN_STREAK7_BONUS : COIN_DAILY_REWARD;
          return (
            <div
              key={day}
              className={`rounded-lg border px-1 py-2 text-center transition-colors ${
                isCollected
                  ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#78350F]'
                  : isTodayTarget
                    ? 'bg-[#F59E0B] border-[#D97706] text-white shadow-xs'
                    : 'bg-white border-[#E5E7EB] text-[#6B7280]'
              }`}
            >
              <p className="text-[10px] font-bold">
                {langCode === 'bn' ? `দিন ${formatCount(day, langCode)}` : `D${day}`}
              </p>
              <div className="my-0.5 flex items-center justify-center">
                {isCollected ? (
                  <Check className="w-3.5 h-3.5 text-[#D97706]" />
                ) : (
                  <span className="text-[11px] font-extrabold tabular-nums">
                    +{formatCount(dayReward, langCode)}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        disabled={!canClaimToday || claiming}
        onClick={() => void handleClaim()}
        className={`w-full py-2.5 px-4 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
          canClaimToday
            ? 'bg-[#D97706] hover:bg-[#B45309] text-white cursor-pointer'
            : 'bg-[#F3F4F6] text-[#6B7280] border border-[#E5E7EB] cursor-not-allowed'
        }`}
      >
        {claiming ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : canClaimToday ? (
          <Sparkles className="w-4 h-4" />
        ) : (
          <Check className="w-4 h-4 text-[#16A34A]" />
        )}
        <span>
          {canClaimToday
            ? langCode === 'bn'
              ? `আজকের +${formatCount(nextRewardAmount, langCode)} কয়েন সংগ্রহ করুন`
              : `Claim Today's +${nextRewardAmount} Coins`
            : langCode === 'bn'
              ? `আজকের কয়েন সংগ্রহ হয়েছে · পরবর্তী ${formatCount(nextClaimHours, langCode)} ঘণ্টা পর`
              : `Claimed for today · Next in ~${nextClaimHours}h`}
        </span>
      </button>

      {/* Convert Coins -> Voucher Tiers */}
      <div className="pt-2 border-t border-[#FDE68A] space-y-2.5">
        <p className="text-xs font-bold text-[#78350F] flex items-center gap-1.5">
          <Gift className="w-3.5 h-3.5 text-[#D97706]" />
          <span>
            {langCode === 'bn'
              ? 'কয়েন দিয়ে ডিসকাউন্ট ভাউচার নিন (১ বার ব্যবহারযোগ্য)'
              : 'Redeem Coins into Single-Use Vouchers'}
          </span>
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {COIN_VOUCHER_TIERS.map((tier) => {
            const affordable = Boolean(wallet && wallet.coinsBalance >= tier.coinsCost);
            const busy = redeemingId === tier.id;
            return (
              <div
                key={tier.id}
                className="bg-white border border-[#FDE68A] rounded-lg p-3 flex flex-col justify-between gap-2"
              >
                <div>
                  <p className="text-sm font-extrabold text-[#7A1C32] tabular-nums">
                    {formatBDT(tier.discountValue, langCode)}{' '}
                    <span className="text-[11px] font-semibold text-[#57534E]">
                      {langCode === 'bn' ? 'ছাড়' : 'OFF'}
                    </span>
                  </p>
                  <p className="text-[10px] text-[#6B7280] mt-0.5">
                    {langCode === 'bn'
                      ? `ন্যূনতম অর্ডার ${formatBDT(tier.minOrderAmount, langCode)}`
                      : `Min order ${formatBDT(tier.minOrderAmount, langCode)}`}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!affordable || busy}
                  onClick={() => void handleRedeem(tier)}
                  className={`w-full py-1.5 rounded-md text-[11px] font-bold flex items-center justify-center gap-1 transition-colors ${
                    affordable
                      ? 'bg-[#7A1C32] hover:bg-[#5E1425] text-white cursor-pointer'
                      : 'bg-[#F3F4F6] text-[#9CA3AF] cursor-not-allowed'
                  }`}
                >
                  {busy ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Coins className="w-3 h-3" />
                  )}
                  <span>
                    {formatCount(tier.coinsCost, langCode)}{' '}
                    {langCode === 'bn' ? 'কয়েন' : 'coins'}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
