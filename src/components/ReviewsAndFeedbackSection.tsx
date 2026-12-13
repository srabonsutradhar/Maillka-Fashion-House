import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  BadgeCheck,
  CheckCircle2,
  Eye,
  MessageSquareHeart,
  Send,
  Star,
} from 'lucide-react';
import { formatCount } from '../data/products';
import type { UITranslationKeys } from '../lib/i18n';
import { submitCustomerReviewToFirestore } from '../lib/storeSync';
import type { CustomerReview, Product, UserProfile } from '../types/store';
import { EditorialReveal, LUXURY_EASE } from './MotionPrimitives';

interface ReviewsAndFeedbackSectionProps {
  reviews: CustomerReview[];
  visitorCount: number;
  localizedProducts: Product[];
  user: User | null;
  userProfile: UserProfile | null;
  langCode: string;
  t: UITranslationKeys;
}

export function ReviewsAndFeedbackSection({
  reviews,
  visitorCount,
  localizedProducts,
  user,
  userProfile,
  langCode,
  t,
}: ReviewsAndFeedbackSectionProps) {
  const [authorName, setAuthorName] = useState('');
  const [feedbackType, setFeedbackType] = useState<'review' | 'feedback'>('review');
  const [topicLabel, setTopicLabel] = useState('');
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'review' | 'feedback'>('all');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState(false);

  useEffect(() => {
    const defaultName =
      userProfile?.fullName || (user?.emailVerified ? user.displayName || '' : '');
    if (defaultName && !authorName) {
      setAuthorName(defaultName);
    }
  }, [userProfile, user, authorName]);

  const stats = useMemo(() => {
    const total = reviews.length;
    if (total === 0) {
      return { total: 0, avgLabel: '—' };
    }
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    const avg = (sum / total).toFixed(1);
    return { total, avgLabel: `${avg} / 5` };
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    if (filterType === 'all') return reviews;
    return reviews.filter((r) => r.feedbackType === filterType);
  }, [reviews, filterType]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitSuccess(false);

    const cleanName = authorName.trim();
    const cleanComment = comment.trim();

    if (cleanName.length < 2) {
      setSubmitError(t.reviewsErrName);
      return;
    }
    if (cleanComment.length < 3) {
      setSubmitError(t.reviewsErrComment);
      return;
    }

    setSubmitting(true);
    try {
      const selectedTopic = topicLabel.trim() || t.reviewsTopicGeneral;
      await submitCustomerReviewToFirestore({
        authorName: cleanName,
        rating,
        feedbackType,
        topicLabel: selectedTopic,
        comment: cleanComment,
        userId: user?.emailVerified ? user.uid : undefined,
        verifiedMember: Boolean(user?.emailVerified),
      });
      setComment('');
      setRating(5);
      setSubmitSuccess(true);
      window.setTimeout(() => setSubmitSuccess(false), 5000);
    } catch {
      setSubmitError(t.reviewsErrSubmit);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="reviews"
      className="py-14 lg:py-16 border-t"
      style={{
        borderColor: 'var(--brand-border, #D9CDB8)',
        backgroundColor: 'var(--brand-canvas, #F3ECE1)',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Heading & Live Visitor Counter */}
        <EditorialReveal className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p
              className="text-sm font-semibold mb-2 flex items-center gap-2"
              style={{ color: 'var(--brand-gold, #A67C33)' }}
            >
              <MessageSquareHeart className="w-4 h-4 shrink-0" />
              <span>{t.reviewsEyebrow}</span>
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold mb-2.5 leading-snug">
              {t.reviewsTitle}
            </h2>
            <p
              className="text-base leading-relaxed"
              style={{ color: 'var(--brand-muted, #57534E)' }}
            >
              {t.reviewsSubtitle}
            </p>
          </div>

          {/* 3 Compact Public Trust Metrics (Visitors, Average Rating, Reviews) */}
          <div className="grid grid-cols-3 gap-3 sm:gap-4 shrink-0">
            <div
              style={{
                backgroundColor: 'var(--brand-card, #FAF6EE)',
                borderColor: 'var(--brand-border, #D9CDB8)',
              }}
              className="px-4 py-3.5 rounded-xl border"
            >
              <div className="flex items-center gap-1.5 text-xs font-medium mb-1" style={{ color: 'var(--brand-muted, #57534E)' }}>
                <Eye className="w-3.5 h-3.5" style={{ color: 'var(--brand-accent, #7A1C32)' }} />
                <span>{t.visitorsLabel}</span>
              </div>
              <p className="text-xl sm:text-2xl font-bold tabular-nums">
                {formatCount(visitorCount, langCode)}
              </p>
              <p className="text-[11px] mt-0.5 truncate" style={{ color: 'var(--brand-muted, #57534E)' }}>
                {t.visitorsSuffix}
              </p>
            </div>

            <div
              style={{
                backgroundColor: 'var(--brand-card, #FAF6EE)',
                borderColor: 'var(--brand-border, #D9CDB8)',
              }}
              className="px-4 py-3.5 rounded-xl border"
            >
              <div className="flex items-center gap-1.5 text-xs font-medium mb-1" style={{ color: 'var(--brand-muted, #57534E)' }}>
                <Star className="w-3.5 h-3.5 fill-[#D97706] text-[#D97706]" />
                <span>{t.reviewsAvgLabel}</span>
              </div>
              <p className="text-xl sm:text-2xl font-bold tabular-nums">
                {stats.avgLabel}
              </p>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--brand-muted, #57534E)' }}>
                ★ 1–5
              </p>
            </div>

            <div
              style={{
                backgroundColor: 'var(--brand-card, #FAF6EE)',
                borderColor: 'var(--brand-border, #D9CDB8)',
              }}
              className="px-4 py-3.5 rounded-xl border"
            >
              <div className="flex items-center gap-1.5 text-xs font-medium mb-1" style={{ color: 'var(--brand-muted, #57534E)' }}>
                <MessageSquareHeart className="w-3.5 h-3.5" style={{ color: 'var(--brand-accent, #7A1C32)' }} />
                <span>{t.reviewsTotalLabel}</span>
              </div>
              <p className="text-xl sm:text-2xl font-bold tabular-nums">
                {formatCount(stats.total, langCode)}
              </p>
              <p className="text-[11px] mt-0.5 truncate" style={{ color: 'var(--brand-muted, #57534E)' }}>
                {t.reviewsTypeReview}
              </p>
            </div>
          </div>
        </EditorialReveal>

        {/* Two-Column Interactive Feedback Form + Public Review Feed */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left 5 Cols: Write Review / Feedback Form */}
          <EditorialReveal delay={0.08} className="lg:col-span-5">
            <form
              onSubmit={handleSubmit}
              style={{
                backgroundColor: 'var(--brand-card, #FAF6EE)',
                borderColor: 'var(--brand-border, #D9CDB8)',
              }}
              className="rounded-2xl border p-6 space-y-4 shadow-xs"
            >
              <h3 className="font-display text-xl font-bold">
                {t.reviewsWriteHeading}
              </h3>

              {submitError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm text-[#991B1B] flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}

              {submitSuccess && (
                <div
                  role="status"
                  className="p-3 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-xs sm:text-sm text-[#166534] flex items-start gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{t.reviewsSuccessMsg}</span>
                </div>
              )}

              {/* Type Switcher */}
              <div>
                <span className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--brand-muted, #57534E)' }}>
                  {t.reviewsTypeLabel}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(['review', 'feedback'] as const).map((tp) => {
                    const active = feedbackType === tp;
                    return (
                      <button
                        key={tp}
                        type="button"
                        onClick={() => setFeedbackType(tp)}
                        style={
                          active
                            ? {
                                backgroundColor: 'var(--brand-accent, #7A1C32)',
                                color: 'var(--brand-accent-ink, #FFFFFF)',
                                borderColor: 'var(--brand-accent, #7A1C32)',
                              }
                            : {
                                backgroundColor: 'var(--brand-card-alt, #EFE6D8)',
                                color: 'var(--brand-ink, #1C1917)',
                                borderColor: 'var(--brand-border, #D9CDB8)',
                              }
                        }
                        className="px-3 py-2.5 text-xs sm:text-sm font-semibold rounded-xl border transition-colors cursor-pointer"
                      >
                        {tp === 'review' ? t.reviewsTypeReview : t.reviewsTypeFeedback}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Interactive Star Rating Picker */}
              <div>
                <span className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--brand-muted, #57534E)' }}>
                  {t.reviewsRatingLabel}
                </span>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((starVal) => {
                    const filled = starVal <= rating;
                    return (
                      <button
                        key={starVal}
                        type="button"
                        onClick={() => setRating(starVal)}
                        aria-label={`${starVal} stars`}
                        className="p-1.5 rounded-lg hover:scale-110 transition-transform cursor-pointer"
                      >
                        <Star
                          className={`w-6 h-6 ${
                            filled
                              ? 'fill-[#D97706] text-[#D97706]'
                              : 'text-[#C4B5A0]'
                          }`}
                        />
                      </button>
                    );
                  })}
                  <span className="ml-2 text-sm font-bold tabular-nums">
                    {formatCount(rating, langCode)} / {formatCount(5, langCode)}
                  </span>
                </div>
              </div>

              <div>
                <label htmlFor="review-author-name" className="block text-sm font-medium mb-1.5">
                  {t.reviewsNameLabel} *
                </label>
                <input
                  id="review-author-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder={t.reviewsNamePlaceholder}
                  style={{
                    backgroundColor: 'var(--brand-card-alt, #EFE6D8)',
                    borderColor: 'var(--brand-border, #D9CDB8)',
                    color: 'var(--brand-ink, #1C1917)',
                  }}
                  className="w-full px-3.5 py-2.5 min-h-[42px] text-sm border rounded-xl focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="review-topic-select" className="block text-sm font-medium mb-1.5">
                  {t.reviewsTopicLabel}
                </label>
                <select
                  id="review-topic-select"
                  value={topicLabel}
                  onChange={(e) => setTopicLabel(e.target.value)}
                  style={{
                    backgroundColor: 'var(--brand-card-alt, #EFE6D8)',
                    borderColor: 'var(--brand-border, #D9CDB8)',
                    color: 'var(--brand-ink, #1C1917)',
                  }}
                  className="w-full px-3.5 py-2.5 min-h-[42px] text-sm border rounded-xl focus:outline-none cursor-pointer"
                >
                  <option value="">{t.reviewsTopicGeneral}</option>
                  {localizedProducts.map((p) => (
                    <option key={p.id} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="review-comment-input" className="block text-sm font-medium mb-1.5">
                  {t.reviewsCommentLabel} *
                </label>
                <textarea
                  id="review-comment-input"
                  rows={3}
                  required
                  minLength={3}
                  maxLength={600}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={t.reviewsCommentPlaceholder}
                  style={{
                    backgroundColor: 'var(--brand-card-alt, #EFE6D8)',
                    borderColor: 'var(--brand-border, #D9CDB8)',
                    color: 'var(--brand-ink, #1C1917)',
                  }}
                  className="w-full px-3.5 py-2.5 text-sm border rounded-xl focus:outline-none"
                />
              </div>

              <motion.button
                type="submit"
                disabled={submitting}
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                style={{
                  backgroundColor: 'var(--brand-accent, #7A1C32)',
                  color: 'var(--brand-accent-ink, #FFFFFF)',
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold rounded-xl hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
              >
                <Send className="w-4 h-4 shrink-0" />
                <span>{submitting ? t.reviewsSubmittingBtn : t.reviewsSubmitBtn}</span>
              </motion.button>
            </form>
          </EditorialReveal>

          {/* Right 7 Cols: Public Customer Reviews & Feedback Wall */}
          <EditorialReveal delay={0.14} className="lg:col-span-7 space-y-4">
            {/* Filter Tabs */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { key: 'all', label: t.catAll },
                  { key: 'review', label: t.reviewsTypeReview },
                  { key: 'feedback', label: t.reviewsTypeFeedback },
                ] as const
              ).map((tab) => {
                const active = filterType === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilterType(tab.key)}
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--brand-accent, #7A1C32)',
                            color: 'var(--brand-accent-ink, #FFFFFF)',
                            borderColor: 'var(--brand-accent, #7A1C32)',
                          }
                        : {
                            backgroundColor: 'var(--brand-card, #FAF6EE)',
                            color: 'var(--brand-muted, #57534E)',
                            borderColor: 'var(--brand-border, #D9CDB8)',
                          }
                    }
                    className="px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-lg border transition-colors cursor-pointer"
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {filteredReviews.length === 0 ? (
              <div
                style={{
                  backgroundColor: 'var(--brand-card, #FAF6EE)',
                  borderColor: 'var(--brand-border, #D9CDB8)',
                }}
                className="rounded-2xl border p-10 text-center space-y-2"
              >
                <MessageSquareHeart
                  className="w-8 h-8 mx-auto opacity-70"
                  style={{ color: 'var(--brand-gold, #A67C33)' }}
                />
                <h3 className="font-display text-lg font-bold">
                  {t.reviewsEmptyTitle}
                </h3>
                <p
                  className="text-sm max-w-md mx-auto leading-relaxed"
                  style={{ color: 'var(--brand-muted, #57534E)' }}
                >
                  {t.reviewsEmptyDesc}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {filteredReviews.map((item, idx) => (
                  <motion.article
                    key={item.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.35,
                      delay: Math.min(idx * 0.04, 0.25),
                      ease: LUXURY_EASE,
                    }}
                    style={{
                      backgroundColor: 'var(--brand-card, #FAF6EE)',
                      borderColor: 'var(--brand-border, #D9CDB8)',
                    }}
                    className="rounded-2xl border p-5 flex flex-col justify-between gap-3 shadow-xs"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-0.5" aria-label={`${item.rating} of 5 stars`}>
                          {[1, 2, 3, 4, 5].map((st) => (
                            <Star
                              key={st}
                              className={`w-4 h-4 ${
                                st <= item.rating
                                  ? 'fill-[#D97706] text-[#D97706]'
                                  : 'text-[#D6CEC2]'
                              }`}
                            />
                          ))}
                        </div>
                        <span
                          style={{
                            backgroundColor: 'var(--brand-card-alt, #EFE6D8)',
                            color: 'var(--brand-muted, #57534E)',
                          }}
                          className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold"
                        >
                          {item.feedbackType === 'feedback'
                            ? t.reviewsTypeFeedback
                            : t.reviewsTypeReview}
                        </span>
                      </div>

                      {item.topicLabel && (
                        <p
                          className="text-xs font-semibold line-clamp-1"
                          style={{ color: 'var(--brand-accent, #7A1C32)' }}
                        >
                          {item.topicLabel}
                        </p>
                      )}

                      <p className="text-sm leading-relaxed">
                        {item.comment}
                      </p>
                    </div>

                    <div
                      className="pt-3 border-t flex items-center justify-between gap-2 text-xs"
                      style={{
                        borderColor: 'var(--brand-border, #D9CDB8)',
                        color: 'var(--brand-muted, #57534E)',
                      }}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="font-bold truncate"
                          style={{ color: 'var(--brand-ink, #1C1917)' }}
                        >
                          {item.authorName}
                        </span>
                        {item.verifiedMember && (
                          <span
                            title={t.reviewsVerifiedBadge}
                            className="inline-flex items-center gap-0.5 text-[11px] text-[#166534] font-semibold shrink-0"
                          >
                            <BadgeCheck className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                      {item.createdAtText && (
                        <span className="shrink-0 tabular-nums">{item.createdAtText}</span>
                      )}
                    </div>
                  </motion.article>
                ))}
              </div>
            )}
          </EditorialReveal>
        </div>
      </div>
    </section>
  );
}
