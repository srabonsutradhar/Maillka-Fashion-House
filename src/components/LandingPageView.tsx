import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Package,
  ShieldCheck,
  Star,
  Truck,
} from 'lucide-react';
import { formatBDT } from '../data/products';
import { trackEvent } from '../lib/analytics';
import {
  createOrderInFirestore,
  saveIncompleteOrderDraft,
} from '../lib/storeSync';
import type {
  CustomerReview,
  LandingPageConfig,
  OpsPublicConfig,
  OrderConfirmation,
  Product,
  ProductColor,
} from '../types/store';
import { BrandLogo } from './BrandLogo';
import { ResilientImage } from './ResilientImage';

interface LandingPageViewProps {
  page: LandingPageConfig;
  product: Product | null;
  reviews: CustomerReview[];
  opsPublic: OpsPublicConfig;
  storeName: string;
  storePhone: string;
  langCode: string;
  user: User | null;
  onBackToStore: () => void;
  onOpenTracking: () => void;
}

function getSafeYouTubeEmbedUrl(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    let videoId = '';
    if (host === 'youtu.be') {
      videoId = parsed.pathname.replace(/^\//, '').split('/')[0] || '';
    } else if (
      host === 'youtube.com' ||
      host === 'www.youtube.com' ||
      host === 'm.youtube.com'
    ) {
      if (parsed.pathname.startsWith('/embed/')) {
        videoId = parsed.pathname.split('/')[2] || '';
      } else if (parsed.pathname.startsWith('/shorts/')) {
        videoId = parsed.pathname.split('/')[2] || '';
      } else {
        videoId = parsed.searchParams.get('v') || '';
      }
    }
    if (!videoId || !/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) return null;
    return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`;
  } catch {
    return null;
  }
}

export function LandingPageView({
  page,
  product,
  reviews,
  opsPublic,
  storeName,
  storePhone,
  langCode,
  user,
  onBackToStore,
  onOpenTracking,
}: LandingPageViewProps) {
  const isBn = langCode === 'bn';
  const [selectedSize, setSelectedSize] = useState<string>(
    product?.sizes[0] || 'Standard',
  );
  const [selectedColor, setSelectedColor] = useState<ProductColor>(
    product?.colors[0] || { name: 'Default', hex: '#7A1C32' },
  );
  const [quantity, setQuantity] = useState<number>(1);
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [area, setArea] = useState<'dhaka' | 'outside'>('dhaka');
  const [address, setAddress] = useState('');
  const [deliveryNote, setDeliveryNote] = useState('');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);
  const [draftId] = useState(() => `lp-${page.slug}-${Date.now()}`);

  useEffect(() => {
    if (product) {
      setSelectedSize(product.sizes[0] || 'Standard');
      setSelectedColor(product.colors[0] || { name: 'Default', hex: '#7A1C32' });
    }
  }, [product]);

  useEffect(() => {
    if (product) {
      trackEvent('ViewContent', {
        value: product.price,
        contentName: product.name,
        contentIds: [product.id],
      });
    }
  }, [product]);

  const unitPrice = product?.price || 0;
  const subtotal = unitPrice * quantity;
  const freeThreshold = opsPublic.freeDeliveryThreshold || 2500;
  const baseDelivery =
    area === 'outside'
      ? opsPublic.outsideDhakaDelivery || 130
      : opsPublic.insideDhakaDelivery || 70;
  const deliveryFee = subtotal >= freeThreshold && subtotal > 0 ? 0 : baseDelivery;
  const totalBill = subtotal + deliveryFee;

  useEffect(() => {
    if (!product || confirmation) return;
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) return;
    const timer = window.setTimeout(() => {
      void saveIncompleteOrderDraft({
        id: draftId,
        customerName: customerName.trim(),
        phone: phone.trim(),
        area,
        address: address.trim(),
        items: [
          {
            productId: product.id,
            name: product.name,
            size: selectedSize,
            colorName: selectedColor.name,
            quantity,
            unitPrice: product.price,
            lineTotal: subtotal,
            unitCost: product.costPrice,
            sellerId: product.sellerId,
            sellerName: product.sellerName,
          },
        ],
        cartTotal: totalBill,
      }).catch(() => {
        // Non-blocking draft capture
      });
    }, 900);
    return () => window.clearTimeout(timer);
  }, [
    product,
    confirmation,
    draftId,
    customerName,
    phone,
    area,
    address,
    selectedSize,
    selectedColor.name,
    quantity,
    subtotal,
    totalBill,
  ]);

  const embedUrl = useMemo(() => getSafeYouTubeEmbedUrl(page.videoUrl), [page.videoUrl]);
  const visibleReviews = useMemo(
    () => (page.showReviews ? reviews.filter((r) => r.published).slice(0, 6) : []),
    [page.showReviews, reviews],
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setError('');
    if (!customerName.trim()) {
      setError(isBn ? 'Enter your name.' : 'Please enter your name.');
      return;
    }
    if (phone.replace(/\D/g, '').length < 10) {
      setError(
        isBn ? 'Enter a valid mobile number.' : 'Please enter a valid mobile number.',
      );
      return;
    }
    if (address.trim().length < 5) {
      setError(
        isBn ? 'Enter complete address.' : 'Please enter your full delivery address.',
      );
      return;
    }

    setSubmitting(true);
    try {
      try {
        const limitRes = await fetch('/api/orders/check-limit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phone: phone.trim(),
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
            setError(
              limitData.message ||
                (isBn
                  ? 'Too many orders placed in a short time. Please try again later.'
                  : 'Too many orders submitted recently. Please try again later.'),
            );
            setSubmitting(false);
            return;
          }
        }
      } catch {
        // Proceed if rate limit endpoint is temporarily unreachable
      }

      const receipt = await createOrderInFirestore(
        {
          customerName: customerName.trim(),
          phone: phone.trim(),
          area,
          address: address.trim(),
          deliveryNote: deliveryNote.trim(),
        },
        [
          {
            productId: product.id,
            name: product.name,
            size: selectedSize,
            colorName: selectedColor.name,
            quantity,
            unitPrice: product.price,
            unitCost: product.costPrice,
            sellerId: product.sellerId,
            sellerName: product.sellerName,
          },
        ],
        {
          userId: user?.emailVerified ? user.uid : undefined,
          source: 'landing-page',
          deliveryCharges: {
            insideDhaka: opsPublic.insideDhakaDelivery || 70,
            outsideDhaka: opsPublic.outsideDhakaDelivery || 130,
            freeThreshold,
          },
        },
      );

      trackEvent('Purchase', {
        value: receipt.total,
        orderId: receipt.orderId,
        contentName: product.name,
        contentIds: [product.id],
      });

      void fetch('/api/orders/check-limit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: phone.trim(),
          maxOrdersPerHour: opsPublic.maxOrdersPerHour || 5,
          record: true,
        }),
      }).catch(() => {});

      void fetch('/api/orders/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: receipt.orderId,
          customerName: receipt.customerName,
          phone: receipt.phone,
          area: receipt.areaLabel,
          total: receipt.total,
          itemCount: quantity,
          source: 'landing-page',
        }),
      }).catch(() => {});

      setConfirmation(receipt);
    } catch {
      setError(
        isBn
          ? 'There was an issue submitting your order. Please try again.'
          : 'Could not place order right now. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1C1917] font-sans">
      <header className="sticky top-0 z-40 bg-white border-b border-[#E5DEC9]">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToStore}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#57534E] hover:text-[#7A1C32] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isBn ? 'Return to main store' : 'Back to Store'}</span>
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <BrandLogo size="xs" alt={storeName} />
            <span className="text-sm font-bold text-[#1C1917] truncate">
              {storeName}
            </span>
          </div>
          <a
            href="#order-now"
            className="px-3 py-1.5 rounded-lg bg-[#F85606] hover:bg-[#E04A00] text-white text-xs font-bold whitespace-nowrap"
          >
            {page.ctaText || (isBn ? 'Place order' : 'Order Now')}
          </a>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 sm:py-12 space-y-10">
        {/* Hero Split */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            {page.badgeText && (
              <span className="inline-block px-3 py-1 rounded-md bg-[#FEF3C7] text-[#92400E] text-xs font-bold border border-[#FCD34D]">
                {page.badgeText}
              </span>
            )}
            <h1 className="text-2xl sm:text-4xl font-extrabold text-[#1C1917] leading-tight">
              {page.headline || page.title}
            </h1>
            {page.subheadline && (
              <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
                {page.subheadline}
              </p>
            )}

            {product && (
              <div className="flex items-baseline gap-3 pt-1">
                <span className="text-3xl font-extrabold text-[#F85606] tabular-nums">
                  {formatBDT(product.price, langCode)}
                </span>
                {product.originalPrice && product.originalPrice > product.price && (
                  <span className="text-base text-[#78716C] line-through tabular-nums">
                    {formatBDT(product.originalPrice, langCode)}
                  </span>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href="#order-now"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#7A1C32] hover:bg-[#5E1425] text-white text-sm font-bold shadow-sm"
              >
                <Package className="w-4 h-4" />
                <span>{page.ctaText || (isBn ? 'Order with Cash on Delivery' : 'Order Cash on Delivery')}</span>
              </a>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#166534]">
                <ShieldCheck className="w-4 h-4" />
                <span>{isBn ? 'Pay upon receiving the product' : 'Pay on Delivery'}</span>
              </span>
            </div>
          </div>

          <div className="rounded-2xl overflow-hidden border border-[#E5DEC9] bg-white shadow-sm aspect-square sm:aspect-[4/3]">
            <ResilientImage
              src={page.heroImage || product?.image || ''}
              alt={page.title}
              className="w-full h-full object-cover"
            />
          </div>
        </section>

        {/* Optional YouTube Video */}
        {embedUrl && (
          <section className="space-y-3">
            <h2 className="text-xl font-bold text-[#1C1917] text-center">
              {isBn ? 'Watch product video reviews' : 'Watch Product Showcase'}
            </h2>
            <div className="aspect-video rounded-2xl overflow-hidden border border-[#E5DEC9] bg-black shadow-sm">
              <iframe
                src={embedUrl}
                title={page.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full"
              />
            </div>
          </section>
        )}

        {/* Benefits */}
        {page.benefits.length > 0 && (
          <section className="bg-white border border-[#E5DEC9] rounded-2xl p-6 sm:p-8 space-y-4">
            <h2 className="text-xl font-bold text-[#1C1917]">
              {isBn ? 'Why shop with us?' : 'Why Choose This Offer?'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {page.benefits.map((b, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FAF8F4] border border-[#EFE9DF] text-sm font-medium text-[#1C1917]"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#166534] mt-0.5 shrink-0" />
                  <span>{b}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 1-Page Direct COD Order Form */}
        <section
          id="order-now"
          className="bg-white border-2 border-[#7A1C32]/30 rounded-2xl p-6 sm:p-8 shadow-sm space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#1C1917]">
                {isBn ? 'Fill out the form below to place your order' : 'Complete Your Order'}
              </h2>
              <p className="text-xs sm:text-sm text-[#57534E] mt-1">
                {isBn
                  ? 'No advance payment required — pay upon receiving your product.'
                  : 'No advance payment required. Pay Cash on Delivery.'}
              </p>
            </div>
            {storePhone && (
              <span className="text-xs font-semibold text-[#7A1C32] tabular-nums">
                {isBn ? 'Helpline:' : 'Help:'} {storePhone}
              </span>
            )}
          </div>

          {!product ? (
            <div className="p-5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]">
              {isBn
                ? 'This offer item is currently unavailable.'
                : 'The featured product for this offer is currently unavailable.'}
            </div>
          ) : confirmation ? (
            <div className="p-6 rounded-xl bg-[#F0FDF4] border border-[#86EFAC] space-y-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-[#166534] shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-lg font-bold text-[#14532D]">
                    {isBn ? 'Your order has been successfully placed!' : 'Order Placed Successfully!'}
                  </h3>
                  <p className="text-sm text-[#166534] mt-1">
                    {isBn ? 'Order number:' : 'Order ID:'}{' '}
                    <strong className="font-mono">{confirmation.orderId}</strong> ·{' '}
                    {formatBDT(confirmation.total, langCode)}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={onOpenTracking}
                  className="px-4 py-2.5 rounded-xl bg-[#166534] text-white text-sm font-semibold cursor-pointer"
                >
                  {isBn ? 'Track your order' : 'Track This Order'}
                </button>
                <button
                  type="button"
                  onClick={onBackToStore}
                  className="px-4 py-2.5 rounded-xl bg-white border border-[#86EFAC] text-[#166534] text-sm font-semibold cursor-pointer"
                >
                  {isBn ? 'Explore more products' : 'Continue Shopping'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-5 gap-6">
              <div className="lg:col-span-3 space-y-4">
                {error && (
                  <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm text-[#991B1B] flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      {isBn ? 'Your name *' : 'Your Name *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder={isBn ? 'E.g., Md. Karim' : 'Full name'}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      {isBn ? 'Mobile Number *' : 'Mobile Number *'}
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="01711-000000"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {isBn ? 'Delivery area *' : 'Delivery Area *'}
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setArea('dhaka')}
                      className={`px-3 py-2.5 text-xs sm:text-sm font-semibold rounded-xl border cursor-pointer ${
                        area === 'dhaka'
                          ? 'border-[#7A1C32] bg-[#FDF2F4] text-[#7A1C32]'
                          : 'border-[#DFD7CA] bg-[#FAF8F4] text-[#57534E]'
                      }`}
                    >
                      {isBn ? 'Inside Dhaka' : 'Inside Dhaka'} (
                      {formatBDT(opsPublic.insideDhakaDelivery || 70, langCode)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setArea('outside')}
                      className={`px-3 py-2.5 text-xs sm:text-sm font-semibold rounded-xl border cursor-pointer ${
                        area === 'outside'
                          ? 'border-[#7A1C32] bg-[#FDF2F4] text-[#7A1C32]'
                          : 'border-[#DFD7CA] bg-[#FAF8F4] text-[#57534E]'
                      }`}
                    >
                      {isBn ? 'Outside Dhaka' : 'Outside Dhaka'} (
                      {formatBDT(opsPublic.outsideDhakaDelivery || 130, langCode)})
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {isBn ? 'Complete address *' : 'Full Delivery Address *'}
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder={
                      isBn ? 'Enter house, road, area, and city name' : 'House, Road, Thana, District'
                    }
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {isBn ? 'Note (optional)' : 'Delivery Note (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={deliveryNote}
                    onChange={(e) => setDeliveryNote(e.target.value)}
                    placeholder={isBn ? 'Enter any special instructions' : 'Any special instructions'}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl"
                  />
                </div>
              </div>

              <div className="lg:col-span-2 bg-[#FAF8F4] border border-[#E5DEC9] rounded-xl p-4 space-y-4 flex flex-col">
                <div className="flex gap-3">
                  <div className="w-16 h-16 rounded-lg overflow-hidden border border-[#E5DEC9] shrink-0">
                    <ResilientImage
                      src={product.image}
                      alt={product.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#1C1917] line-clamp-2">
                      {product.name}
                    </p>
                    <p className="text-sm font-bold text-[#F85606] mt-0.5 tabular-nums">
                      {formatBDT(product.price, langCode)}
                    </p>
                  </div>
                </div>

                {product.sizes.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold mb-1.5">
                      {isBn ? 'Size' : 'Size'}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {product.sizes.map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setSelectedSize(sz)}
                          className={`px-2.5 py-1 text-xs font-semibold rounded-lg border cursor-pointer ${
                            selectedSize === sz
                              ? 'bg-[#171310] text-white border-[#171310]'
                              : 'bg-white text-[#57534E] border-[#DFD7CA]'
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {product.colors.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold mb-1.5">
                      {isBn ? 'Color:' : 'Color:'} {selectedColor.name}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {product.colors.map((c) => (
                        <button
                          key={c.name}
                          type="button"
                          onClick={() => setSelectedColor(c)}
                          title={c.name}
                          className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                            selectedColor.name === c.name
                              ? 'border-[#7A1C32] scale-110'
                              : 'border-white'
                          }`}
                          style={{ backgroundColor: c.hex }}
                        />
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold">{isBn ? 'Qty' : 'Quantity'}</span>
                  <div className="inline-flex items-center border border-[#DFD7CA] bg-white rounded-lg">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="w-8 h-8 font-bold cursor-pointer"
                    >
                      −
                    </button>
                    <span className="w-8 text-center font-bold tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                      className="w-8 h-8 font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E5DEC9] space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#57534E]">
                    <span>{isBn ? 'Subtotal' : 'Subtotal'}</span>
                    <span className="tabular-nums">{formatBDT(subtotal, langCode)}</span>
                  </div>
                  <div className="flex justify-between text-[#57534E]">
                    <span className="inline-flex items-center gap-1">
                      <Truck className="w-3.5 h-3.5" />
                      {isBn ? 'Delivery Fee' : 'Delivery'}
                    </span>
                    <span className="tabular-nums">
                      {deliveryFee === 0
                        ? isBn
                          ? 'Free'
                          : 'FREE'
                        : formatBDT(deliveryFee, langCode)}
                    </span>
                  </div>
                  <div className="flex justify-between text-base font-extrabold text-[#1C1917] pt-2 border-t border-[#E5DEC9]">
                    <span>{isBn ? 'Total Bill' : 'Total Payable'}</span>
                    <span className="text-[#7A1C32] tabular-nums">
                      {formatBDT(totalBill, langCode)}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-auto w-full py-3 rounded-xl bg-[#7A1C32] hover:bg-[#5E1425] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
                >
                  {submitting
                    ? isBn
                      ? 'Submitting order...'
                      : 'Placing Order...'
                    : `${page.ctaText || (isBn ? 'Confirm order' : 'Confirm Order')} — ${formatBDT(totalBill, langCode)}`}
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Optional Reviews */}
        {visibleReviews.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#1C1917]">
              {isBn ? 'Customer reviews' : 'Customer Reviews'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="bg-white border border-[#E5DEC9] rounded-xl p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#1C1917] truncate">
                      {rev.authorName}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-amber-500 text-xs font-bold">
                      <Star className="w-3.5 h-3.5 fill-amber-400" />
                      {rev.rating}
                    </span>
                  </div>
                  <p className="text-xs text-[#57534E] leading-relaxed">
                    {rev.comment}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* FAQs */}
        {page.faqs.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-xl font-bold text-[#1C1917]">
              {isBn ? 'FAQ (FAQ)' : 'Frequently Asked Questions'}
            </h2>
            <div className="space-y-2">
              {page.faqs.map((faq, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div
                    key={idx}
                    className="bg-white border border-[#E5DEC9] rounded-xl overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left text-sm font-semibold text-[#1C1917] cursor-pointer"
                    >
                      <span>{faq.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-3 text-sm text-[#57534E] leading-relaxed border-t border-[#F5F1EA] pt-2">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
