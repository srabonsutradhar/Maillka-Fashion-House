import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, ArrowRight, Loader2, ShoppingBag } from 'lucide-react';
import { formatBDT, formatCount } from '../data/products';
import type { UITranslationKeys } from '../lib/i18n';
import type {
  Product,
  ProductColor,
  StyleAdviceResponse,
} from '../types/store';
import { BrandLogo } from './BrandLogo';
import { EditorialReveal, LUXURY_EASE } from './MotionPrimitives';
import { ResilientImage } from './ResilientImage';

interface StyleAdvisorSectionProps {
  products: Product[];
  langCode: string;
  langPromptName: string;
  t: UITranslationKeys;
  onViewDetails: (product: Product) => void;
  onAddToCart: (
    product: Product,
    size: string,
    color: ProductColor,
    quantity: number,
  ) => void;
}

export function StyleAdvisorSection({
  products,
  langCode,
  langPromptName,
  t,
  onViewDetails,
  onAddToCart,
}: StyleAdvisorSectionProps) {
  const [occasion, setOccasion] = useState<string>('');
  const [budget, setBudget] = useState<string>('');
  const [preference, setPreference] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [advice, setAdvice] = useState<StyleAdviceResponse | null>(null);

  const productMap = new Map(products.map((p) => [p.id, p]));
  const presets = [
    {
      label: t.advisorPreset1Label,
      occasion: t.advisorPreset1Occasion,
      budget: t.advisorPreset1Budget,
      preference: t.advisorPreset1Pref,
    },
    {
      label: t.advisorPreset2Label,
      occasion: t.advisorPreset2Occasion,
      budget: t.advisorPreset2Budget,
      preference: t.advisorPreset2Pref,
    },
    {
      label: t.advisorPreset3Label,
      occasion: t.advisorPreset3Occasion,
      budget: t.advisorPreset3Budget,
      preference: t.advisorPreset3Pref,
    },
    {
      label: t.advisorPreset4Label,
      occasion: t.advisorPreset4Occasion,
      budget: t.advisorPreset4Budget,
      preference: t.advisorPreset4Pref,
    },
  ];

  const applyPreset = (preset: (typeof presets)[number]) => {
    setOccasion(preset.occasion);
    setBudget(preset.budget);
    setPreference(preset.preference);
    setError('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!occasion.trim() && !preference.trim()) {
      setError(t.advisorInputError);
      return;
    }

    setLoading(true);
    try {
      const liveCatalog = products.map((p) => ({
        id: p.id,
        name: p.name,
        category: p.categoryLabel,
        subCategory: p.subCategory,
        priceBDT: p.price,
        fabric: p.fabric,
        colors: p.colors.map((c) => c.name),
        shortDescription: p.shortDescription,
      }));

      const response = await fetch('/api/style-advice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          occasion,
          budget,
          preference,
          catalog: liveCatalog,
          languageName: langPromptName,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data.error || t.advisorFailError);
        return;
      }

      setAdvice(data as StyleAdviceResponse);
    } catch {
      setError(t.advisorFailError);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      id="style-advisor"
      className="border-t py-16 lg:py-20 overflow-hidden"
      style={{
        backgroundColor: 'var(--brand-surface, #E7DCC8)',
        borderColor: 'var(--brand-border, #D9CDB8)',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left: Form */}
          <EditorialReveal direction="up" className="lg:col-span-5">
            <div className="inline-flex items-center gap-2 mb-2">
              <BrandLogo size="xs" alt="Mallika Fashion House A to Z" />
              <p
                className="text-sm font-semibold"
                style={{ color: 'var(--brand-accent, #7A1C32)' }}
              >
                {t.advisorEyebrow}
              </p>
            </div>
            <h2
              className="text-3xl sm:text-4xl font-bold leading-snug mb-3 text-balance"
              style={{ color: 'var(--brand-ink, #1C1917)' }}
            >
              {t.advisorHeading}
            </h2>
            <p
              className="text-base leading-relaxed mb-5"
              style={{ color: 'var(--brand-muted, #57534E)' }}
            >
              {t.advisorSubheading}
            </p>

            {/* Quick Presets */}
            <div className="mb-5">
              <span
                className="block text-xs font-medium mb-2"
                style={{ color: 'var(--brand-muted, #57534E)' }}
              >
                {t.advisorSamplesLabel}
              </span>
              <div className="flex flex-wrap gap-2">
                {presets.map((preset) => (
                  <motion.button
                    key={preset.label}
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => applyPreset(preset)}
                    style={{
                      backgroundColor: 'var(--brand-card, #FAF6EE)',
                      color: 'var(--brand-ink, #1C1917)',
                      borderColor: 'var(--brand-border, #D9CDB8)',
                    }}
                    className="px-3 py-1.5 text-xs font-medium border hover:opacity-85 rounded-lg transition-opacity cursor-pointer"
                  >
                    {preset.label}
                  </motion.button>
                ))}
              </div>
            </div>

            <EditorialReveal delay={0.1} direction="up">
              <form
                onSubmit={handleSubmit}
                style={{
                  backgroundColor: 'var(--brand-card, #FAF6EE)',
                  borderColor: 'var(--brand-border, #D9CDB8)',
                }}
                className="border rounded-xl p-5 sm:p-6 space-y-4 shadow-sm"
              >
              <div>
                <label
                  htmlFor="advisor-occasion"
                  className="block text-sm font-medium mb-1.5"
                >
                  {t.advisorOccasionLabel}
                </label>
                <input
                  id="advisor-occasion"
                  type="text"
                  value={occasion}
                  onChange={(e) => setOccasion(e.target.value)}
                  placeholder={t.advisorOccasionPlaceholder}
                  style={{
                    backgroundColor: 'var(--brand-card-alt, #EFE6D8)',
                    borderColor: 'var(--brand-border, #D9CDB8)',
                    color: 'var(--brand-ink, #1C1917)',
                  }}
                  className="w-full px-3.5 py-2.5 min-h-[42px] text-sm border rounded-lg focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="advisor-budget"
                  className="block text-sm font-medium mb-1.5"
                >
                  {t.advisorBudgetLabel}
                </label>
                <input
                  id="advisor-budget"
                  type="text"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  placeholder={t.advisorBudgetPlaceholder}
                  style={{
                    backgroundColor: 'var(--brand-card-alt, #EFE6D8)',
                    borderColor: 'var(--brand-border, #D9CDB8)',
                    color: 'var(--brand-ink, #1C1917)',
                  }}
                  className="w-full px-3.5 py-2.5 min-h-[42px] text-sm border rounded-lg focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="advisor-preference"
                  className="block text-sm font-medium mb-1.5"
                >
                  {t.advisorPrefLabel}
                </label>
                <textarea
                  id="advisor-preference"
                  rows={2}
                  value={preference}
                  onChange={(e) => setPreference(e.target.value)}
                  placeholder={t.advisorPrefPlaceholder}
                  style={{
                    backgroundColor: 'var(--brand-card-alt, #EFE6D8)',
                    borderColor: 'var(--brand-border, #D9CDB8)',
                    color: 'var(--brand-ink, #1C1917)',
                  }}
                  className="w-full px-3.5 py-2.5 text-sm border rounded-lg focus:outline-none"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <motion.button
                type="submit"
                disabled={loading}
                whileTap={{ scale: 0.98 }}
                style={{
                  backgroundColor: 'var(--brand-accent, #7A1C32)',
                  color: 'var(--brand-accent-ink, #FFFFFF)',
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold hover:opacity-90 disabled:opacity-60 rounded-lg transition-opacity cursor-pointer group"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{t.advisorLoading}</span>
                  </>
                ) : (
                  <>
                    <span>{t.advisorSubmit}</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </>
                )}
              </motion.button>
              </form>
            </EditorialReveal>
          </EditorialReveal>

          {/* Right: Advice Output */}
          <EditorialReveal direction="up" delay={0.14} className="lg:col-span-7">
            <div
              style={{
                backgroundColor: 'var(--brand-card, #FAF6EE)',
                borderColor: 'var(--brand-border, #D9CDB8)',
              }}
              className="border rounded-xl p-6 sm:p-8 min-h-[380px] flex flex-col justify-center shadow-sm"
            >
              <AnimatePresence mode="wait">
                {loading ? (
                  <motion.div
                    key="loading"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="py-12 text-center space-y-3"
                  >
                    <div className="relative inline-flex items-center justify-center">
                      <BrandLogo size="md" alt="Mallika Fashion House A to Z" />
                      <Loader2
                        className="w-16 h-16 animate-spin absolute"
                        style={{ color: 'var(--brand-accent, #7A1C32)' }}
                      />
                    </div>
                    <p className="text-sm font-medium pt-2">{t.advisorLoadingTitle}</p>
                    <p className="text-xs" style={{ color: 'var(--brand-muted, #57534E)' }}>
                      {t.advisorLoadingSub}
                    </p>
                  </motion.div>
                ) : advice ? (
                  <motion.div
                    key="advice"
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={{ duration: 0.45, ease: LUXURY_EASE }}
                    className="space-y-6"
                  >
                    <div>
                      <h3 className="font-display text-xl sm:text-2xl font-bold mb-2">
                        {t.advisorResultTitle}
                      </h3>
                      <p
                        className="text-sm sm:text-[15px] leading-relaxed"
                        style={{ color: 'var(--brand-muted, #57534E)' }}
                      >
                        {advice.summary}
                      </p>
                    </div>

                    {advice.stylingTips.length > 0 && (
                      <div
                        className="pt-4 border-t"
                        style={{ borderColor: 'var(--brand-border, #D9CDB8)' }}
                      >
                        <h4 className="text-sm font-semibold mb-2.5">
                          {t.advisorTipsTitle}
                        </h4>
                        <ol
                          className="space-y-2 text-sm"
                          style={{ color: 'var(--brand-muted, #57534E)' }}
                        >
                          {advice.stylingTips.map((tip, index) => (
                            <motion.li
                              key={index}
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: index * 0.08, duration: 0.35, ease: LUXURY_EASE }}
                              className="flex items-start gap-2.5"
                            >
                              <span
                                className="font-semibold tabular-nums shrink-0"
                                style={{ color: 'var(--brand-accent, #7A1C32)' }}
                              >
                                {formatCount(index + 1, langCode)}.
                              </span>
                              <span>{tip}</span>
                            </motion.li>
                          ))}
                        </ol>
                      </div>
                    )}

                    {advice.recommendations.length > 0 && (
                      <div
                        className="pt-4 border-t"
                        style={{ borderColor: 'var(--brand-border, #D9CDB8)' }}
                      >
                        <h4 className="text-sm font-semibold mb-3">
                          {t.advisorRecTitle}
                        </h4>
                        <div className="space-y-3">
                          {advice.recommendations.map((rec, rIdx) => {
                            const product = productMap.get(rec.productId);
                            if (!product) return null;
                            return (
                              <motion.div
                                key={product.id}
                                initial={{ opacity: 0, y: 12 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.1 + rIdx * 0.09, duration: 0.4, ease: LUXURY_EASE }}
                                style={{
                                  backgroundColor: 'var(--brand-card-alt, #EFE6D8)',
                                  borderColor: 'var(--brand-border, #D9CDB8)',
                                }}
                                className="flex flex-col sm:flex-row gap-4 p-3.5 rounded-lg border"
                              >
                                <div className="w-full sm:w-28 aspect-[4/3] rounded-md overflow-hidden shrink-0">
                                  <ResilientImage
                                    src={product.image}
                                    alt={product.name}
                                    className="w-full h-full object-cover"
                                  />
                                </div>

                                <div className="flex-1 min-w-0 flex flex-col justify-between">
                                  <div>
                                    <div className="flex items-start justify-between gap-2">
                                      <h5 className="text-base font-bold">
                                        {product.name}
                                      </h5>
                                      <span
                                        className="text-base font-bold tabular-nums shrink-0"
                                        style={{ color: 'var(--brand-accent, #7A1C32)' }}
                                      >
                                        {formatBDT(product.price, langCode)}
                                      </span>
                                    </div>
                                    <p
                                      className="text-sm mt-1 leading-relaxed"
                                      style={{ color: 'var(--brand-muted, #57534E)' }}
                                    >
                                      {rec.reason}
                                    </p>
                                  </div>

                                  <div className="mt-3 flex flex-wrap gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onAddToCart(
                                          product,
                                          product.sizes[0],
                                          product.colors[0],
                                          1,
                                        )
                                      }
                                      style={{
                                        backgroundColor: 'var(--brand-accent, #7A1C32)',
                                        color: 'var(--brand-accent-ink, #FFFFFF)',
                                      }}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium hover:opacity-90 rounded-md transition-opacity cursor-pointer"
                                    >
                                      <ShoppingBag className="w-3.5 h-3.5" />
                                      <span>{t.addToCart}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onViewDetails(product)}
                                      style={{
                                        backgroundColor: 'var(--brand-card, #FAF6EE)',
                                        color: 'var(--brand-ink, #1C1917)',
                                        borderColor: 'var(--brand-border, #D9CDB8)',
                                      }}
                                      className="px-3 py-1.5 min-h-[36px] text-xs font-medium border hover:opacity-85 rounded-md transition-opacity cursor-pointer"
                                    >
                                      {t.viewDetails}
                                    </button>
                                  </div>
                                </div>
                              </motion.div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </motion.div>
                ) : (
                  <motion.div
                    key="empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="py-8 text-center max-w-md mx-auto space-y-3"
                  >
                    <div className="flex justify-center mb-1">
                      <BrandLogo size="md" alt="Mallika Fashion House A to Z" />
                    </div>
                    <p className="font-display text-xl font-semibold">
                      {t.advisorEmptyTitle}
                    </p>
                    <p
                      className="text-sm leading-relaxed"
                      style={{ color: 'var(--brand-muted, #57534E)' }}
                    >
                      {t.advisorEmptyDesc}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </EditorialReveal>
        </div>
      </div>
    </section>
  );
}
