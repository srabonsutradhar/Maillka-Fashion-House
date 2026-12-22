import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { formatBDT, formatCount } from '../data/products';
import { trackEvent } from '../lib/analytics';
import { isSellerPromoLiveNow } from '../lib/campaigns';
import type { UITranslationKeys } from '../lib/i18n';
import {
  DEFAULT_OPS_PUBLIC_CONFIG,
  createOrderInFirestore,
  saveIncompleteOrderDraft,
  saveUserProfileToFirestore,
} from '../lib/storeSync';
import type {
  CartItem,
  CheckoutFormData,
  OpsPublicConfig,
  OrderConfirmation,
  Product,
  SellerPromoCode,
  UserCoupon,
  UserProfile,
} from '../types/store';
import { BrandLogo } from './BrandLogo';
import { LUXURY_EASE } from './MotionPrimitives';
import { ResilientImage } from './ResilientImage';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  localizedProducts?: Product[];
  langCode: string;
  t: UITranslationKeys;
  user: User | null;
  userProfile: UserProfile | null;
  userCoupons: UserCoupon[];
  sellerPromos?: SellerPromoCode[];
  opsPublic?: OpsPublicConfig;
  onOpenProfile: (tab?: 'profile' | 'quizzes' | 'orders') => void;
  onOpenTracking?: () => void;
  onClose: () => void;
  onUpdateQuantity: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onClearCart: () => void;
}

type DrawerStep = 'cart' | 'checkout' | 'confirmation';

export function CartDrawer({
  isOpen,
  items,
  localizedProducts = [],
  langCode,
  t,
  user,
  userProfile,
  userCoupons,
  sellerPromos = [],
  opsPublic = DEFAULT_OPS_PUBLIC_CONFIG,
  onOpenProfile,
  onOpenTracking,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
}: CartDrawerProps) {
  const localizedProductMap = new Map(localizedProducts.map((p) => [p.id, p]));
  const resolveCartItem = (item: CartItem) => {
    const live = localizedProductMap.get(item.product.id) || item.product;
    const colorIdx = item.product.colors.findIndex(
      (c) => c.hex === item.selectedColor.hex || c.name === item.selectedColor.name,
    );
    const sizeIdx = item.product.sizes.indexOf(item.selectedSize);
    return {
      product: live,
      colorName:
        colorIdx >= 0 && live.colors[colorIdx]
          ? live.colors[colorIdx].name
          : item.selectedColor.name,
      size:
        sizeIdx >= 0 && live.sizes[sizeIdx]
          ? live.sizes[sizeIdx]
          : item.selectedSize,
    };
  };
  const [step, setStep] = useState<DrawerStep>('cart');
  const [form, setForm] = useState<CheckoutFormData>({
    customerName: '',
    phone: '',
    area: 'dhaka',
    address: '',
    deliveryNote: '',
  });
  const [saveToProfile, setSaveToProfile] = useState<boolean>(true);
  const [selectedCouponId, setSelectedCouponId] = useState<string>('');
  const [selectedSellerPromoCode, setSelectedSellerPromoCode] = useState<string>('');
  const [couponInput, setCouponInput] = useState<string>('');
  const [couponFeedback, setCouponFeedback] = useState<string>('');
  const [formError, setFormError] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);
  const [draftSessionId] = useState<string>(() => `cart-${Date.now()}-${Math.floor(Math.random() * 1000)}`);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen && items.length === 0 && step === 'checkout') {
      setStep('cart');
    }
  }, [isOpen, items.length, step]);

  useEffect(() => {
    if (!userProfile) return;
    setForm((prev) => ({
      customerName: prev.customerName || userProfile.fullName,
      phone: prev.phone || userProfile.phone,
      area: prev.address ? prev.area : userProfile.defaultArea,
      address: prev.address || userProfile.defaultAddress,
      deliveryNote: prev.deliveryNote || userProfile.defaultNote || '',
    }));
  }, [userProfile]);

  useEffect(() => {
    if (!user) {
      setSelectedCouponId('');
      setCouponFeedback('');
    }
  }, [user]);

  const subtotal = items.reduce(
    (sum, item) => sum + resolveCartItem(item).product.price * item.quantity,
    0,
  );
  const sellerSubtotals = new Map<string, number>();
  items.forEach((item) => {
    const resolved = resolveCartItem(item);
    const sid = resolved.product.sellerId || '';
    if (sid) {
      sellerSubtotals.set(
        sid,
        (sellerSubtotals.get(sid) || 0) + resolved.product.price * item.quantity,
      );
    }
  });

  const applicableSellerPromos = sellerPromos.filter(
    (p) => isSellerPromoLiveNow(p) && sellerSubtotals.has(p.sellerId),
  );

  const unusedCoupons = userCoupons.filter((c) => !c.used);
  const activeCoupon =
    unusedCoupons.find(
      (c) => c.quizId === selectedCouponId && subtotal >= c.minOrderAmount,
    ) || null;
  const activeSellerPromo = !activeCoupon
    ? applicableSellerPromos.find(
        (p) =>
          p.code === selectedSellerPromoCode &&
          (sellerSubtotals.get(p.sellerId) || 0) >= p.minOrderAmount,
      ) || null
    : null;

  const activeSellerPromoSubtotal = activeSellerPromo
    ? sellerSubtotals.get(activeSellerPromo.sellerId) || 0
    : 0;

  const discountAmount = activeCoupon
    ? activeCoupon.discountType === 'fixed'
      ? Math.min(subtotal, Math.round(activeCoupon.discountValue))
      : Math.min(subtotal, Math.round((subtotal * activeCoupon.discountValue) / 100))
    : activeSellerPromo
      ? activeSellerPromo.discountType === 'fixed'
        ? Math.min(activeSellerPromoSubtotal, Math.round(activeSellerPromo.discountValue))
        : Math.min(
            activeSellerPromoSubtotal,
            Math.round((activeSellerPromoSubtotal * activeSellerPromo.discountValue) / 100),
          )
      : 0;

  const appliedCodeLabel = activeCoupon
    ? activeCoupon.couponCode
    : activeSellerPromo
      ? activeSellerPromo.code
      : '';

  const freeDeliveryThreshold = opsPublic.freeDeliveryThreshold || 2500;
  const insideFee = opsPublic.insideDhakaDelivery || 70;
  const outsideFee = opsPublic.outsideDhakaDelivery || 130;
  const baseDeliveryFee = form.area === 'outside' ? outsideFee : insideFee;
  const deliveryFee =
    subtotal === 0 ? 0 : subtotal >= freeDeliveryThreshold ? 0 : baseDeliveryFee;
  const totalBill = Math.max(0, subtotal - discountAmount + deliveryFee);
  const remainingForFreeDelivery = Math.max(0, freeDeliveryThreshold - subtotal);

  // Debounced incomplete order draft capture once customer enters a valid phone
  useEffect(() => {
    if (!isOpen || step !== 'checkout' || items.length === 0) return;
    const digits = form.phone.replace(/\D/g, '');
    if (digits.length < 10) return;

    const timer = window.setTimeout(() => {
      const mappedItems = items.map((item) => {
        const resolved = resolveCartItem(item);
        return {
          productId: resolved.product.id,
          name: resolved.product.name,
          size: resolved.size,
          colorName: resolved.colorName,
          quantity: item.quantity,
          unitPrice: resolved.product.price,
          lineTotal: resolved.product.price * item.quantity,
          unitCost: resolved.product.costPrice,
          sellerId: resolved.product.sellerId,
          sellerName: resolved.product.sellerName,
        };
      });
      void saveIncompleteOrderDraft({
        id: draftSessionId,
        customerName: form.customerName.trim(),
        phone: form.phone.trim(),
        area: form.area,
        address: form.address.trim(),
        items: mappedItems,
        cartTotal: totalBill,
      }).catch(() => {
        // Non-blocking incomplete order capture
      });
    }, 900);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, step, form.customerName, form.phone, form.area, form.address, totalBill, items.length, draftSessionId]);

  const handleApplyCouponCode = () => {
    setCouponFeedback('');
    const code = couponInput.trim().toUpperCase();
    if (!code) return;

    // 1. Check user's already-used single-use Question/Coin vouchers first
    const alreadyUsed = userCoupons.find(
      (c) => c.used && c.couponCode.toUpperCase() === code,
    );
    if (alreadyUsed) {
      setCouponFeedback(
        langCode === 'bn'
          ? 'এই ভাউচারটি আপনি ইতিমধ্যে ব্যবহার করেছেন (একজন গ্রাহক একবারই ব্যবহার করতে পারবেন)।'
          : 'You have already used this voucher (single use per customer).',
      );
      return;
    }

    // 2. Check unused Question/Coin vouchers
    const match = unusedCoupons.find((c) => c.couponCode.toUpperCase() === code);
    if (match) {
      if (subtotal < match.minOrderAmount) {
        setCouponFeedback(
          `${t.couponMinOrderError} ${formatBDT(match.minOrderAmount, langCode)}`,
        );
        return;
      }
      setSelectedSellerPromoCode('');
      setSelectedCouponId(match.quizId);
      setCouponFeedback('');
      return;
    }

    // 3. Check Seller Promo Codes (scoped strictly to that seller's items in cart)
    const sellerMatch = sellerPromos.find(
      (p) => isSellerPromoLiveNow(p) && p.code.toUpperCase() === code,
    );
    if (sellerMatch) {
      const sellerCartTotal = sellerSubtotals.get(sellerMatch.sellerId) || 0;
      if (sellerCartTotal <= 0) {
        setCouponFeedback(
          langCode === 'bn'
            ? `এই প্রমো কোডটি শুধুমাত্র "${sellerMatch.sellerName}" শপের পণ্যের জন্য প্রযোজ্য।`
            : `This promo code applies only to items from ${sellerMatch.sellerName}.`,
        );
        return;
      }
      if (sellerCartTotal < sellerMatch.minOrderAmount) {
        setCouponFeedback(
          langCode === 'bn'
            ? `${sellerMatch.sellerName} শপের পণ্যে ন্যূনতম ${formatBDT(sellerMatch.minOrderAmount, langCode)} অর্ডার করতে হবে।`
            : `Minimum ${formatBDT(sellerMatch.minOrderAmount, langCode)} from ${sellerMatch.sellerName} required.`,
        );
        return;
      }
      setSelectedCouponId('');
      setSelectedSellerPromoCode(sellerMatch.code);
      setCouponFeedback('');
      return;
    }

    setCouponFeedback(t.couponNotFoundError);
  };

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!form.customerName.trim()) {
      setFormError(t.cartErrName);
      return;
    }
    if (!form.phone.trim() || form.phone.trim().length < 6) {
      setFormError(t.cartErrPhone);
      return;
    }
    if (!form.address.trim() || form.address.trim().length < 4) {
      setFormError(t.cartErrAddress);
      return;
    }

    setIsSubmitting(true);
    try {
      // Check hourly spam/rate limit before creating order
      try {
        const limitRes = await fetch('/api/orders/check-limit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phone: form.phone.trim(),
            maxOrdersPerHour: opsPublic.maxOrdersPerHour || 5,
            record: false,
          }),
        });
        if (limitRes.ok) {
          const limitData = (await limitRes.json()) as {
            allowed?: boolean;
            message?: string;
          };
          if (limitData.allowed === false) {
            setFormError(
              limitData.message ||
                (langCode === 'bn'
                  ? 'অল্প সময়ে অনেক অর্ডার করা হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর চেষ্টা করুন।'
                  : 'Too many orders placed recently. Please try again later.'),
            );
            setIsSubmitting(false);
            return;
          }
        }
      } catch {
        // Allow checkout if rate-limit endpoint is temporarily unreachable
      }

      const mappedOrderItems = items.map((item) => {
        const resolved = resolveCartItem(item);
        return {
          productId: resolved.product.id,
          name: resolved.product.name,
          size: resolved.size,
          colorName: resolved.colorName,
          quantity: item.quantity,
          unitPrice: resolved.product.price,
          unitCost: resolved.product.costPrice,
          sellerId: resolved.product.sellerId,
          sellerName: resolved.product.sellerName,
        };
      });

      const orderReceipt = await createOrderInFirestore(form, mappedOrderItems, {
        userId: user?.emailVerified ? user.uid : undefined,
        coupon: activeCoupon,
        sellerPromo: activeSellerPromo,
        source: 'website',
        deliveryCharges: {
          insideDhaka: insideFee,
          outsideDhaka: outsideFee,
          freeThreshold: freeDeliveryThreshold,
        },
      });

      trackEvent('Purchase', {
        value: orderReceipt.total,
        orderId: orderReceipt.orderId,
        contentIds: mappedOrderItems.map((i) => i.productId),
      });

      void fetch('/api/orders/check-limit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: form.phone.trim(),
          maxOrdersPerHour: opsPublic.maxOrdersPerHour || 5,
          record: true,
        }),
      }).catch(() => {});

      void fetch('/api/orders/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: orderReceipt.orderId,
          customerName: orderReceipt.customerName,
          phone: orderReceipt.phone,
          area: orderReceipt.areaLabel,
          total: orderReceipt.total,
          itemCount: mappedOrderItems.reduce((s, i) => s + i.quantity, 0),
          source: 'website',
        }),
      }).catch(() => {});

      if (user?.emailVerified && saveToProfile) {
        try {
          await saveUserProfileToFirestore(
            user.uid,
            {
              fullName: form.customerName,
              phone: form.phone,
              defaultArea: form.area,
              defaultAddress: form.address,
              defaultNote: form.deliveryNote,
            },
            userProfile?.createdAt,
          );
        } catch {
          // Non-blocking profile sync after successful order
        }
      }

      setConfirmation(orderReceipt);
      setSelectedCouponId('');
      setSelectedSellerPromoCode('');
      setCouponInput('');
      setStep('confirmation');
      onClearCart();
    } catch {
      setFormError(t.cartErrOrder);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCloseDrawer = () => {
    if (step === 'confirmation') {
      setStep('cart');
      setConfirmation(null);
    }
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="cart-drawer-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: LUXURY_EASE }}
          className="fixed inset-0 z-[60] flex justify-end bg-black/55 backdrop-blur-[3px]"
          role="dialog"
          aria-modal="true"
          aria-label={t.cartTitle}
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseDrawer();
          }}
        >
          <motion.div
            key="cart-drawer-panel"
            initial={{ x: '100%' }}
            animate={{ x: '0%' }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.42, ease: LUXURY_EASE }}
            style={{
              backgroundColor: 'var(--brand-card, #FAF6EE)',
              borderColor: 'var(--brand-border, #D9CDB8)',
              color: 'var(--brand-ink, #1C1917)',
            }}
            className="w-full max-w-lg h-full flex flex-col shadow-2xl border-l"
          >
            {/* Drawer Header */}
            <div
              className="px-6 py-4 border-b flex items-center justify-between gap-4"
              style={{ borderColor: 'var(--brand-border, #D9CDB8)' }}
            >
              <div className="flex items-center gap-2.5">
                {step === 'checkout' && (
                  <button
                    type="button"
                    onClick={() => {
                      setFormError('');
                      setStep('cart');
                    }}
                    aria-label="Back"
                    className="w-9 h-9 flex items-center justify-center rounded-lg hover:opacity-75 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                )}
                <BrandLogo size="xs" alt="Mallika Fashion House A to Z" />
                <h2 className="font-display text-lg font-bold">
                  {step === 'cart' && t.cartTitle}
                  {step === 'checkout' && t.checkoutTitle}
                  {step === 'confirmation' && t.confirmTitle}
                </h2>
              </div>

              <button
                type="button"
                onClick={handleCloseDrawer}
                aria-label="Close"
                className="w-9 h-9 flex items-center justify-center rounded-lg hover:opacity-75 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5">
              {step === 'cart' && (
                <>
                  {items.length === 0 ? (
                    <div className="py-16 text-center">
                      <div
                        style={{
                          backgroundColor: 'var(--brand-card-alt, #EFE6D8)',
                          color: 'var(--brand-muted, #57534E)',
                        }}
                        className="w-14 h-14 mx-auto mb-4 rounded-full flex items-center justify-center"
                      >
                        <ShoppingBag className="w-6 h-6" strokeWidth={1.5} />
                      </div>
                      <p className="font-display text-lg font-semibold mb-1.5">
                        {t.cartEmptyTitle}
                      </p>
                      <p
                        className="text-sm mb-6 max-w-xs mx-auto"
                        style={{ color: 'var(--brand-muted, #57534E)' }}
                      >
                        {t.cartEmptyDesc}
                      </p>
                      <button
                        type="button"
                        onClick={handleCloseDrawer}
                        style={{
                          backgroundColor: 'var(--brand-accent, #7A1C32)',
                          color: 'var(--brand-accent-ink, #FFFFFF)',
                        }}
                        className="px-5 py-2.5 min-h-[42px] text-sm font-medium rounded-lg hover:opacity-90 transition-opacity cursor-pointer"
                      >
                        {t.exploreCollection}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div
                        style={{
                          backgroundColor: 'var(--brand-card-alt, #EFE6D8)',
                          borderColor: 'var(--brand-border, #D9CDB8)',
                          color: 'var(--brand-muted, #57534E)',
                        }}
                        className="px-4 py-3 rounded-lg border text-xs"
                      >
                        {remainingForFreeDelivery > 0 ? (
                          <span>
                            {t.freeDeliveryAddPrefix}{' '}
                            <strong
                              className="tabular-nums"
                              style={{ color: 'var(--brand-ink, #1C1917)' }}
                            >
                              {formatBDT(remainingForFreeDelivery, langCode)}
                            </strong>{' '}
                            {t.freeDeliveryAddSuffix}
                          </span>
                        ) : (
                          <span
                            className="font-medium"
                            style={{ color: 'var(--brand-success, #166534)' }}
                          >
                            {t.freeDeliveryCongrats}
                          </span>
                        )}
                      </div>

                      <ul
                        className="divide-y"
                        style={{ borderColor: 'var(--brand-border, #D9CDB8)' }}
                      >
                        <AnimatePresence initial={false}>
                          {items.map((item) => {
                            const resolved = resolveCartItem(item);
                            return (
                            <motion.li
                              key={item.key}
                              layout
                              initial={{ opacity: 0, y: 12 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, x: 24 }}
                              transition={{ duration: 0.28, ease: LUXURY_EASE }}
                              className="py-4 flex gap-4"
                            >
                              <div
                                style={{ borderColor: 'var(--brand-border, #D9CDB8)' }}
                                className="w-20 h-20 rounded-lg overflow-hidden border shrink-0"
                              >
                                <ResilientImage
                                  src={resolved.product.image}
                                  alt={resolved.product.name}
                                  className="w-full h-full object-cover"
                                />
                              </div>

                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between gap-2">
                                  <h3 className="text-sm font-semibold leading-snug line-clamp-2">
                                    {resolved.product.name}
                                  </h3>
                                  <button
                                    type="button"
                                    onClick={() => onRemoveItem(item.key)}
                                    aria-label="Remove item"
                                    className="p-1 opacity-70 hover:text-[#B91C1C] transition-colors shrink-0 cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>

                                <p
                                  className="text-xs mt-1"
                                  style={{ color: 'var(--brand-muted, #57534E)' }}
                                >
                                  {resolved.size} · {resolved.colorName}
                                </p>

                                <div className="mt-3 flex items-center justify-between gap-3">
                                  <div
                                    style={{
                                      borderColor: 'var(--brand-border, #D9CDB8)',
                                      backgroundColor: 'var(--brand-card-alt, #EFE6D8)',
                                    }}
                                    className="inline-flex items-center border rounded-md"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => onUpdateQuantity(item.key, -1)}
                                      aria-label="Decrease"
                                      className="w-8 h-8 flex items-center justify-center rounded-l-md cursor-pointer"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <span className="w-8 text-center text-xs font-semibold tabular-nums">
                                      {formatCount(item.quantity, langCode)}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => onUpdateQuantity(item.key, 1)}
                                      aria-label="Increase"
                                      className="w-8 h-8 flex items-center justify-center rounded-r-md cursor-pointer"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>

                                  <span className="text-sm font-bold tabular-nums">
                                    {formatBDT(resolved.product.price * item.quantity, langCode)}
                                  </span>
                                </div>
                              </div>
                            </motion.li>
                            );
                          })}
                        </AnimatePresence>
                      </ul>
                    </div>
                  )}
                </>
              )}

              {step === 'checkout' && (
                <form
                  id="checkout-form"
                  onSubmit={handleCheckoutSubmit}
                  className="space-y-4"
                >
                  {/* Profile Fast-Checkout Banner */}
                  {user ? (
                    <div
                      style={{
                        backgroundColor: 'var(--brand-card-alt, #EFE6D8)',
                        borderColor: 'var(--brand-border, #D9CDB8)',
                      }}
                      className="p-3 rounded-lg border flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <UserIcon
                          className="w-4 h-4 shrink-0"
                          style={{ color: 'var(--brand-accent, #7A1C32)' }}
                        />
                        <span>
                          {userProfile
                            ? t.profileAutoFillNote
                            : t.profileSaveAfterOrderPrompt}
                        </span>
                      </div>
                      <label className="inline-flex items-center gap-1.5 font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={saveToProfile}
                          onChange={(e) => setSaveToProfile(e.target.checked)}
                          className="w-3.5 h-3.5 accent-[#7A1C32]"
                        />
                        <span>{t.saveToProfileLabel}</span>
                      </label>
                    </div>
                  ) : (
                    <div
                      style={{
                        backgroundColor: 'var(--brand-card-alt, #EFE6D8)',
                        borderColor: 'var(--brand-border, #D9CDB8)',
                      }}
                      className="p-3 rounded-lg border flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <span>{t.profileCouponPrompt}</span>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenProfile('quizzes');
                        }}
                        style={{ color: 'var(--brand-accent, #7A1C32)' }}
                        className="font-semibold underline underline-offset-2 cursor-pointer"
                      >
                        {t.openProfileQuizLink}
                      </button>
                    </div>
                  )}

                  {formError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm text-[#991B1B]"
                    >
                      <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                      <span>{formError}</span>
                    </div>
                  )}

                  <div>
                    <label htmlFor="checkout-name" className="block text-sm font-medium mb-1.5">
                      {t.customerNameLabel} *
                    </label>
                    <input
                      id="checkout-name"
                      type="text"
                      required
                      value={form.customerName}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, customerName: e.target.value }))
                      }
                      placeholder={t.customerNamePlaceholder}
                      style={{
                        backgroundColor: 'var(--brand-card-alt, #EFE6D8)',
                        borderColor: 'var(--brand-border, #D9CDB8)',
                        color: 'var(--brand-ink, #1C1917)',
                      }}
                      className="w-full px-3.5 py-2.5 min-h-[42px] text-sm border rounded-lg focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="checkout-phone" className="block text-sm font-medium mb-1.5">
                      {t.phoneLabel} *
                    </label>
                    <input
                      id="checkout-phone"
                      type="tel"
                      required
                      value={form.phone}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, phone: e.target.value }))
                      }
                      placeholder="01711-000000"
                      style={{
                        backgroundColor: 'var(--brand-card-alt, #EFE6D8)',
                        borderColor: 'var(--brand-border, #D9CDB8)',
                        color: 'var(--brand-ink, #1C1917)',
                      }}
                      className="w-full px-3.5 py-2.5 min-h-[42px] text-sm border rounded-lg focus:outline-none tabular-nums"
                    />
                  </div>

                  <div>
                    <span className="block text-sm font-medium mb-1.5">
                      {t.deliveryAreaLabel}
                    </span>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, area: 'dhaka' }))}
                        style={{
                          borderColor:
                            form.area === 'dhaka'
                              ? 'var(--brand-accent, #7A1C32)'
                              : 'var(--brand-border, #D9CDB8)',
                          backgroundColor:
                            form.area === 'dhaka'
                              ? 'var(--brand-card-alt, #EFE6D8)'
                              : 'var(--brand-card, #FAF6EE)',
                        }}
                        className="px-3 py-2.5 min-h-[42px] text-xs sm:text-sm font-medium rounded-lg border transition-colors cursor-pointer"
                      >
                        {t.insideDhaka} ({formatBDT(insideFee, langCode)})
                      </button>
                      <button
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, area: 'outside' }))}
                        style={{
                          borderColor:
                            form.area === 'outside'
                              ? 'var(--brand-accent, #7A1C32)'
                              : 'var(--brand-border, #D9CDB8)',
                          backgroundColor:
                            form.area === 'outside'
                              ? 'var(--brand-card-alt, #EFE6D8)'
                              : 'var(--brand-card, #FAF6EE)',
                        }}
                        className="px-3 py-2.5 min-h-[42px] text-xs sm:text-sm font-medium rounded-lg border transition-colors cursor-pointer"
                      >
                        {t.outsideDhaka} ({formatBDT(outsideFee, langCode)})
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="checkout-address" className="block text-sm font-medium mb-1.5">
                      {t.addressLabel} *
                    </label>
                    <textarea
                      id="checkout-address"
                      required
                      rows={2}
                      value={form.address}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, address: e.target.value }))
                      }
                      placeholder={t.addressPlaceholder}
                      style={{
                        backgroundColor: 'var(--brand-card-alt, #EFE6D8)',
                        borderColor: 'var(--brand-border, #D9CDB8)',
                        color: 'var(--brand-ink, #1C1917)',
                      }}
                      className="w-full px-3.5 py-2.5 text-sm border rounded-lg focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="checkout-note" className="block text-sm font-medium mb-1.5">
                      {t.deliveryNoteLabel}
                    </label>
                    <input
                      id="checkout-note"
                      type="text"
                      value={form.deliveryNote}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, deliveryNote: e.target.value }))
                      }
                      placeholder={t.deliveryNotePlaceholder}
                      style={{
                        backgroundColor: 'var(--brand-card-alt, #EFE6D8)',
                        borderColor: 'var(--brand-border, #D9CDB8)',
                        color: 'var(--brand-ink, #1C1917)',
                      }}
                      className="w-full px-3.5 py-2.5 min-h-[42px] text-sm border rounded-lg focus:outline-none"
                    />
                  </div>

                  {/* Earned Quiz/Coin Vouchers & Seller Promo Codes Section */}
                  {(user || applicableSellerPromos.length > 0) && (
                    <div
                      style={{
                        backgroundColor: 'var(--brand-card-alt, #EFE6D8)',
                        borderColor: 'var(--brand-border, #D9CDB8)',
                      }}
                      className="p-3.5 rounded-xl border space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold flex items-center gap-1.5">
                          <Tag
                            className="w-3.5 h-3.5"
                            style={{ color: 'var(--brand-accent, #7A1C32)' }}
                          />
                          <span>
                            {langCode === 'bn'
                              ? `ভাউচার ও শপ প্রমো কোড (${formatCount(unusedCoupons.length + applicableSellerPromos.length, langCode)})`
                              : `Vouchers & Shop Promos (${unusedCoupons.length + applicableSellerPromos.length})`}
                          </span>
                        </span>
                        {user && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenProfile('quizzes');
                            }}
                            style={{ color: 'var(--brand-accent, #7A1C32)' }}
                            className="text-[11px] font-semibold underline cursor-pointer"
                          >
                            {langCode === 'bn' ? 'কয়েন ও কুইজ' : t.playNewQuizzesLink}
                          </button>
                        )}
                      </div>

                      {unusedCoupons.length > 0 && (
                        <div className="space-y-1.5">
                          {unusedCoupons.map((c) => {
                            const eligible = subtotal >= c.minOrderAmount;
                            const isPicked = activeCoupon?.quizId === c.quizId;
                            return (
                              <button
                                key={c.quizId}
                                type="button"
                                disabled={!eligible}
                                onClick={() =>
                                  setSelectedCouponId(isPicked ? '' : c.quizId)
                                }
                                style={{
                                  borderColor: isPicked
                                    ? 'var(--brand-accent, #7A1C32)'
                                    : 'var(--brand-border, #D9CDB8)',
                                  backgroundColor: 'var(--brand-card, #FAF6EE)',
                                }}
                                className={`w-full px-3 py-2 rounded-lg border text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                                  eligible
                                    ? 'cursor-pointer'
                                    : 'opacity-55 cursor-not-allowed'
                                }`}
                              >
                                <div>
                                  <span className="font-mono font-bold mr-2">
                                    {c.couponCode}
                                  </span>
                                  <span>
                                    (
                                    {c.discountType === 'percent'
                                      ? `${c.discountValue}%`
                                      : formatBDT(c.discountValue, langCode)}{' '}
                                    {t.offWord})
                                  </span>
                                  {!eligible && (
                                    <p className="text-[10px] text-[#991B1B] mt-0.5">
                                      {t.minOrderPrefix} {formatBDT(c.minOrderAmount, langCode)}
                                    </p>
                                  )}
                                </div>
                                <span
                                  className="text-[11px] font-semibold"
                                  style={{ color: 'var(--brand-accent, #7A1C32)' }}
                                >
                                  {isPicked
                                    ? t.selectedLabel
                                    : eligible
                                      ? t.useCouponLabel
                                      : t.ineligibleLabel}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {applicableSellerPromos.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          <p className="text-[10px] font-semibold text-[#0F766E]">
                            {langCode === 'bn'
                              ? 'কার্টে থাকা শপের প্রমো কোড:'
                              : 'Shop promo codes for items in your cart:'}
                          </p>
                          {applicableSellerPromos.map((sp) => {
                            const sTotal = sellerSubtotals.get(sp.sellerId) || 0;
                            const eligible = sTotal >= sp.minOrderAmount;
                            const isPicked = activeSellerPromo?.code === sp.code;
                            return (
                              <button
                                key={sp.code}
                                type="button"
                                disabled={!eligible}
                                onClick={() => {
                                  setSelectedCouponId('');
                                  setSelectedSellerPromoCode(isPicked ? '' : sp.code);
                                }}
                                style={{
                                  borderColor: isPicked ? '#0F766E' : 'var(--brand-border, #D9CDB8)',
                                  backgroundColor: isPicked ? '#F0FDFA' : 'var(--brand-card, #FAF6EE)',
                                }}
                                className={`w-full px-3 py-2 rounded-lg border text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                                  eligible ? 'cursor-pointer' : 'opacity-55 cursor-not-allowed'
                                }`}
                              >
                                <div>
                                  <span className="font-mono font-bold text-[#0F766E] mr-2">
                                    {sp.code}
                                  </span>
                                  <span>
                                    ({sp.discountType === 'percent' ? `${sp.discountValue}%` : formatBDT(sp.discountValue, langCode)} {t.offWord} · {sp.sellerName})
                                  </span>
                                  {!eligible && (
                                    <p className="text-[10px] text-[#991B1B] mt-0.5">
                                      {t.minOrderPrefix} {formatBDT(sp.minOrderAmount, langCode)} ({sp.sellerName})
                                    </p>
                                  )}
                                </div>
                                <span className="text-[11px] font-semibold text-[#0F766E]">
                                  {isPicked ? t.selectedLabel : eligible ? t.useCouponLabel : t.ineligibleLabel}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={couponInput}
                          onChange={(e) => setCouponInput(e.target.value)}
                          placeholder={t.enterCouponPlaceholder}
                          style={{
                            backgroundColor: 'var(--brand-card, #FAF6EE)',
                            borderColor: 'var(--brand-border, #D9CDB8)',
                            color: 'var(--brand-ink, #1C1917)',
                          }}
                          className="flex-1 min-w-0 px-3 py-1.5 text-xs border rounded-lg uppercase"
                        />
                        <button
                          type="button"
                          onClick={handleApplyCouponCode}
                          style={{
                            backgroundColor: 'var(--brand-accent, #7A1C32)',
                            color: 'var(--brand-accent-ink, #FFFFFF)',
                          }}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          {t.applyCouponButton}
                        </button>
                      </div>
                      {couponFeedback && (
                        <p className="text-[11px] text-[#991B1B]">{couponFeedback}</p>
                      )}
                      <p
                        className="text-[10px]"
                        style={{ color: 'var(--brand-muted, #57534E)' }}
                      >
                        {langCode === 'bn'
                          ? 'কোশ্চেন ও কয়েন ভাউচার সকল শপে ১ বার ব্যবহারযোগ্য। সেলার প্রমো কোড শুধু ওই শপের পণ্যে প্রযোজ্য।'
                          : 'Question & coin vouchers apply once across all stores; seller promos apply to that shop only.'}
                      </p>
                    </div>
                  )}

                  <div
                    className="pt-3 border-t text-xs"
                    style={{
                      borderColor: 'var(--brand-border, #D9CDB8)',
                      color: 'var(--brand-muted, #57534E)',
                    }}
                  >
                    {t.paymentMethodLabel}{' '}
                    <strong style={{ color: 'var(--brand-ink, #1C1917)' }}>
                      {t.codFullLabel}
                    </strong>
                  </div>
                </form>
              )}

              {step === 'confirmation' && confirmation && (
                <div className="space-y-5">
                  <div className="p-4 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] flex items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-[#166534] mt-0.5 shrink-0" />
                      <div>
                        <h3 className="text-sm font-bold text-[#14532D]">
                          {t.orderSuccessHeading}
                        </h3>
                        <p className="text-xs text-[#166534] mt-1">
                          {t.orderNoLabel}{' '}
                          <span className="font-bold tabular-nums">
                            #{confirmation.orderId}
                          </span>{' '}
                          · {confirmation.createdAt}
                        </p>
                        <p className="text-[11px] text-[#15803D] mt-1">
                          {langCode === 'bn'
                            ? 'অর্ডার নম্বর ও ফোন নম্বর দিয়ে যেকোনো সময় স্ট্যাটাস ট্র্যাক করতে পারবেন।'
                            : 'Save this Order ID and your phone number to track delivery anytime.'}
                        </p>
                      </div>
                    </div>
                    <BrandLogo size="sm" alt="Mallika Fashion House A to Z" />
                  </div>

                  <div
                    style={{
                      backgroundColor: 'var(--brand-card-alt, #EFE6D8)',
                      borderColor: 'var(--brand-border, #D9CDB8)',
                    }}
                    className="p-4 rounded-xl border space-y-2 text-sm"
                  >
                    <div className="flex justify-between gap-4">
                      <span style={{ color: 'var(--brand-muted, #57534E)' }}>
                        {t.customerNameLabel}
                      </span>
                      <span className="font-medium text-right">
                        {confirmation.customerName}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span style={{ color: 'var(--brand-muted, #57534E)' }}>
                        {t.phoneLabel}
                      </span>
                      <span className="font-medium tabular-nums text-right">
                        {confirmation.phone}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span style={{ color: 'var(--brand-muted, #57534E)' }}>
                        {t.addressLabel}
                      </span>
                      <span className="text-right">{confirmation.address}</span>
                    </div>
                    {confirmation.deliveryNote && (
                      <div className="flex justify-between gap-4">
                        <span style={{ color: 'var(--brand-muted, #57534E)' }}>
                          {t.deliveryNoteLabel}
                        </span>
                        <span className="text-right">{confirmation.deliveryNote}</span>
                      </div>
                    )}
                  </div>

                  <div>
                    <h4 className="text-sm font-semibold mb-2.5">{t.orderItemsTitle}</h4>
                    <ul
                      style={{ borderColor: 'var(--brand-border, #D9CDB8)' }}
                      className="divide-y border rounded-xl px-4"
                    >
                      {confirmation.items.map((item, idx) => (
                        <li
                          key={`${item.productId}-${idx}`}
                          className="py-3 flex items-start justify-between gap-3 text-sm"
                        >
                          <div>
                            <p className="font-medium">{item.name}</p>
                            <p
                              className="text-xs mt-0.5"
                              style={{ color: 'var(--brand-muted, #57534E)' }}
                            >
                              {item.size} · {item.colorName} · ×{' '}
                              <span className="tabular-nums">
                                {formatCount(item.quantity, langCode)}
                              </span>
                            </p>
                          </div>
                          <span className="font-semibold tabular-nums shrink-0">
                            {formatBDT(item.lineTotal, langCode)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div
                    style={{ backgroundColor: 'var(--brand-card-alt, #EFE6D8)' }}
                    className="p-4 rounded-xl space-y-2 text-sm"
                  >
                    <div
                      className="flex justify-between"
                      style={{ color: 'var(--brand-muted, #57534E)' }}
                    >
                      <span>{t.subtotal}</span>
                      <span className="tabular-nums">
                        {formatBDT(confirmation.subtotal, langCode)}
                      </span>
                    </div>
                    {confirmation.discountAmount && confirmation.discountAmount > 0 && (
                      <div
                        className="flex justify-between font-medium"
                        style={{ color: 'var(--brand-success, #166534)' }}
                      >
                        <span>
                          {t.couponDiscountLabel} ({confirmation.couponCode})
                        </span>
                        <span className="tabular-nums">
                          - {formatBDT(confirmation.discountAmount, langCode)}
                        </span>
                      </div>
                    )}
                    <div
                      className="flex justify-between"
                      style={{ color: 'var(--brand-muted, #57534E)' }}
                    >
                      <span>{t.deliveryCharge}</span>
                      <span className="tabular-nums">
                        {confirmation.deliveryFee === 0
                          ? t.freeWord
                          : formatBDT(confirmation.deliveryFee, langCode)}
                      </span>
                    </div>
                    <div
                      className="flex justify-between font-bold text-base pt-2 border-t"
                      style={{ borderColor: 'var(--brand-border, #D9CDB8)' }}
                    >
                      <span>{t.totalPayable}</span>
                      <span
                        className="tabular-nums"
                        style={{ color: 'var(--brand-accent, #7A1C32)' }}
                      >
                        {formatBDT(confirmation.total, langCode)}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Drawer Footer */}
            {(step === 'cart' && items.length > 0) || step === 'checkout' ? (
              <div
                style={{
                  backgroundColor: 'var(--brand-card-alt, #EFE6D8)',
                  borderColor: 'var(--brand-border, #D9CDB8)',
                }}
                className="px-6 py-4 border-t space-y-3"
              >
                <div className="space-y-1.5 text-sm">
                  <div
                    className="flex justify-between"
                    style={{ color: 'var(--brand-muted, #57534E)' }}
                  >
                    <span>{t.subtotal}</span>
                    <span className="tabular-nums font-medium">
                      {formatBDT(subtotal, langCode)}
                    </span>
                  </div>
                  {discountAmount > 0 && appliedCodeLabel && (
                    <div
                      className="flex justify-between font-medium"
                      style={{ color: 'var(--brand-success, #166534)' }}
                    >
                      <span>
                        {t.couponDiscountLabel} ({appliedCodeLabel})
                      </span>
                      <span className="tabular-nums">
                        - {formatBDT(discountAmount, langCode)}
                      </span>
                    </div>
                  )}
                  <div
                    className="flex justify-between"
                    style={{ color: 'var(--brand-muted, #57534E)' }}
                  >
                    <span>
                      {t.deliveryCharge} (
                      {form.area === 'outside' ? t.outsideDhaka : t.insideDhaka})
                    </span>
                    <span className="tabular-nums font-medium">
                      {deliveryFee === 0
                        ? t.freeWord
                        : formatBDT(deliveryFee, langCode)}
                    </span>
                  </div>
                  <div
                    className="flex justify-between text-base font-bold pt-1.5 border-t"
                    style={{ borderColor: 'var(--brand-border, #D9CDB8)' }}
                  >
                    <span>{t.totalBill}</span>
                    <span
                      className="tabular-nums"
                      style={{ color: 'var(--brand-accent, #7A1C32)' }}
                    >
                      {formatBDT(totalBill, langCode)}
                    </span>
                  </div>
                </div>

                {step === 'cart' ? (
                  <button
                    type="button"
                    onClick={() => {
                      trackEvent('InitiateCheckout', {
                        value: totalBill,
                        contentIds: items.map((i) => i.product.id),
                      });
                      setStep('checkout');
                    }}
                    style={{
                      backgroundColor: 'var(--brand-accent, #7A1C32)',
                      color: 'var(--brand-accent-ink, #FFFFFF)',
                    }}
                    className="w-full py-3 min-h-[44px] text-sm font-semibold hover:opacity-90 rounded-lg transition-opacity cursor-pointer"
                  >
                    {t.proceedCheckout}
                  </button>
                ) : (
                  <button
                    type="submit"
                    form="checkout-form"
                    disabled={isSubmitting}
                    style={{
                      backgroundColor: 'var(--brand-accent, #7A1C32)',
                      color: 'var(--brand-accent-ink, #FFFFFF)',
                    }}
                    className="w-full py-3 min-h-[44px] text-sm font-semibold hover:opacity-90 disabled:opacity-60 rounded-lg transition-opacity cursor-pointer"
                  >
                    {isSubmitting ? t.processingOrder : t.confirmOrder}
                  </button>
                )}
              </div>
            ) : step === 'confirmation' ? (
              <div
                style={{
                  backgroundColor: 'var(--brand-card-alt, #EFE6D8)',
                  borderColor: 'var(--brand-border, #D9CDB8)',
                }}
                className="px-6 py-4 border-t space-y-2"
              >
                {onOpenTracking && (
                  <button
                    type="button"
                    onClick={() => {
                      handleCloseDrawer();
                      onOpenTracking();
                    }}
                    className="w-full py-2.5 min-h-[42px] text-sm font-semibold rounded-lg border border-[#166534] text-[#166534] bg-[#F0FDF4] hover:bg-[#DCFCE7] transition-colors cursor-pointer"
                  >
                    {t.trackOrder}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCloseDrawer}
                  style={{
                    backgroundColor: 'var(--brand-accent, #7A1C32)',
                    color: 'var(--brand-accent-ink, #FFFFFF)',
                  }}
                  className="w-full py-3 min-h-[44px] text-sm font-semibold rounded-lg hover:opacity-90 transition-opacity cursor-pointer"
                >
                  {t.continueShopping}
                </button>
              </div>
            ) : null}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
