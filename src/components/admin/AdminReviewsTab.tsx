import { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Eye,
  EyeOff,
  MessageSquareQuote,
  Star,
  Trash2,
} from 'lucide-react';
import {
  deleteReviewFromFirestore,
  replyToReviewAdmin,
  toggleReviewPublishedInFirestore,
} from '../../lib/storeSync';
import type { CustomerReview } from '../../types/store';

interface AdminReviewsTabProps {
  reviews: CustomerReview[];
  visitorCount: number;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AdminReviewsTab({
  reviews,
  visitorCount,
  onSuccess,
  onError,
}: AdminReviewsTabProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const summary = useMemo(() => {
    const published = reviews.filter((r) => r.published);
    const hiddenCount = reviews.length - published.length;
    const avg =
      published.length > 0
        ? (published.reduce((s, r) => s + r.rating, 0) / published.length).toFixed(1)
        : '—';
    return { publishedCount: published.length, hiddenCount, avg };
  }, [reviews]);

  const handleTogglePublished = async (review: CustomerReview) => {
    setBusyId(review.id);
    try {
      await toggleReviewPublishedInFirestore(review.id, !review.published);
      onSuccess(
        !review.published
          ? 'Review has been republished to the website.'
          : 'Review has been hidden from the website.',
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to update review status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (reviewId: string) => {
    setBusyId(reviewId);
    try {
      await deleteReviewFromFirestore(reviewId);
      setConfirmDeleteId(null);
      onSuccess('Review has been permanently deleted.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to delete review.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-xl font-bold text-[#1C1917]">
          Total Visitors and Customer Reviews / Feedback
        </h3>
        <p className="text-sm text-[#57534E] mt-1">
          Monitor website visits and manage customer-submitted reviews and feedback.
        </p>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-[#E5DEC9] space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#78716C]">
            <Eye className="w-4 h-4 text-[#7A1C32]" />
            <span>Total Visitors</span>
          </div>
          <p className="text-2xl font-bold text-[#1C1917] tabular-nums">
            {visitorCount.toLocaleString('en-US')} people
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#E5DEC9] space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#78716C]">
            <Star className="w-4 h-4 fill-[#D97706] text-[#D97706]" />
            <span>Average Rating</span>
          </div>
          <p className="text-2xl font-bold text-[#1C1917] tabular-nums">
            {summary.avg} / 5
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#E5DEC9] space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#78716C]">
            <MessageSquareQuote className="w-4 h-4 text-[#166534]" />
            <span>Published Reviews</span>
          </div>
          <p className="text-2xl font-bold text-[#166534] tabular-nums">
            {summary.publishedCount.toLocaleString('en-US')}items
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#E5DEC9] space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#78716C]">
            <EyeOff className="w-4 h-4 text-[#78716C]" />
            <span>Hidden Reviews</span>
          </div>
          <p className="text-2xl font-bold text-[#57534E] tabular-nums">
            {summary.hiddenCount.toLocaleString('en-US')}items
          </p>
        </div>
      </div>

      {reviews.length === 0 ? (
        <div className="bg-white border border-[#E5DEC9] rounded-2xl p-12 text-center space-y-2">
          <MessageSquareQuote className="w-8 h-8 mx-auto text-[#A89E91]" />
          <p className="text-base font-bold text-[#1C1917]">
            No reviews or feedback submitted yet
          </p>
          <p className="text-sm text-[#57534E]">
            Customer feedback in the store review section will appear here instantly.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {reviews.map((rev) => (
            <div
              key={rev.id}
              className={`bg-white border rounded-2xl p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
                rev.published ? 'border-[#E5DEC9]' : 'border-[#FCA5A5] bg-[#FEF2F2]/40'
              }`}
            >
              <div className="space-y-2 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold text-sm text-[#1C1917]">
                    {rev.authorName}
                  </span>
                  {rev.verifiedMember && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#DCFCE7] text-[#166534] font-semibold">
                      <BadgeCheck className="w-3.5 h-3.5" />
                      <span>Verified Member</span>
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded-md bg-[#FAF4EC] border border-[#E5DEC9] text-[#7A1C32] font-semibold">
                                          {rev.feedbackType === 'feedback' ? 'Feedback' : 'Product Review'}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md font-semibold ${
                      rev.published
                        ? 'bg-[#F0FDF4] text-[#166534]'
                        : 'bg-[#FEE2E2] text-[#991B1B]'
                    }`}
                  >
                                          {rev.published ? 'Published' : 'Hidden'}
                  </span>
                  {rev.createdAtText && (
                    <span className="text-[#78716C]">{rev.createdAtText}</span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((st) => (
                    <Star
                      key={st}
                      className={`w-4 h-4 ${
                        st <= rev.rating
                          ? 'fill-[#D97706] text-[#D97706]'
                          : 'text-[#D6CEC2]'
                      }`}
                    />
                  ))}
                  {rev.topicLabel && (
                    <span className="ml-2 text-xs font-medium text-[#7A1C32]">
                      — {rev.topicLabel}
                    </span>
                  )}
                </div>

                <p className="text-sm text-[#1C1917] leading-relaxed">
                  {rev.comment}
                </p>

                {rev.adminReply && (
                  <div className="p-2.5 rounded-xl bg-[#FAF8F4] border border-[#E5DEC9] text-xs text-[#57534E]">
                    <strong className="text-[#7A1C32]">Reply:</strong> {rev.adminReply}
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={replyDrafts[rev.id] ?? rev.adminReply ?? ''}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [rev.id]: e.target.value }))
                    }
                    placeholder="Write a reply to the review..."
                    className="flex-1 px-3 py-1.5 text-xs bg-[#FAF8F4] border border-[#DED6C8] rounded-lg"
                  />
                  <button
                    type="button"
                    disabled={busyId === rev.id}
                    onClick={() => {
                      const text = (replyDrafts[rev.id] ?? '').trim();
                      if (!text) return;
                      setBusyId(rev.id);
                      void replyToReviewAdmin(rev.id, text)
                        .then(() => onSuccess('Review reply published.'))
                        .catch((err) => onError(err instanceof Error ? err.message : 'Failed to send reply'))
                        .finally(() => setBusyId(null));
                    }}
                    className="px-3 py-1.5 text-xs font-semibold bg-[#7A1C32] text-white rounded-lg cursor-pointer"
                  >
                    Reply
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={busyId === rev.id}
                  onClick={() => void handleTogglePublished(rev)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-[#DED6C8] bg-[#FAF8F4] hover:bg-[#EFE9DF] text-[#1C1917] cursor-pointer"
                >
                  {rev.published ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Hide</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>Publish</span>
                    </>
                  )}
                </button>

                {confirmDeleteId === rev.id ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={busyId === rev.id}
                      onClick={() => void handleDelete(rev.id)}
                      className="px-3 py-2 text-xs font-bold bg-[#B91C1C] text-white rounded-xl cursor-pointer"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2 py-2 text-xs font-semibold text-[#57534E] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(rev.id)}
                    aria-label="Delete Review"
                    className="p-2 text-[#78716C] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded-xl transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
