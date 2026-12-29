import { useState, type FormEvent } from 'react';
import { type User } from 'firebase/auth';
import { Award, CalendarClock, Edit3, Globe, Lock, Plus, Sparkles, Trash2 } from 'lucide-react';
import { formatBDT, type QuizSeedInput } from '../../data/products';
import {
  formatDateTimeLocalValue,
  formatScheduleWindow,
  getQuizPhase,
  parseDateTimeLocalValue,
} from '../../lib/campaigns';
import {
  deleteQuizAdmin,
  saveQuizAdmin,
  seedStarterQuizzesIfEmpty,
} from '../../lib/storeSync';
import type { QuizAdminItem } from '../../types/store';

interface AdminQuizzesTabProps {
  user: User;
  quizzes: QuizAdminItem[];
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AdminQuizzesTab({
  user,
  quizzes,
  onSuccess,
  onError,
}: AdminQuizzesTabProps) {
  const [editingQuiz, setEditingQuiz] = useState<QuizSeedInput | null>(null);
  const [startInput, setStartInput] = useState('');
  const [endInput, setEndInput] = useState('');
  const [savingQuiz, setSavingQuiz] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingQuiz) return;

    const cleanOpts = editingQuiz.options.map((o) => o.trim()).filter(Boolean);
    if (editingQuiz.question.trim().length < 4) {
      onError('Please write a quiz question with at least 4 characters.');
      return;
    }
    if (cleanOpts.length < 2) {
      onError('Please enter at least 2 answer options.');
      return;
    }

    const startAtMs = parseDateTimeLocalValue(startInput);
    const endAtMs = parseDateTimeLocalValue(endInput);
    if (startAtMs && endAtMs && endAtMs <= startAtMs) {
      onError('Quiz end time must be after the start time.');
      return;
    }

    setSavingQuiz(true);
    onError('');
    try {
      await saveQuizAdmin(
        {
          ...editingQuiz,
          options: cleanOpts,
          startAtMs,
          endAtMs,
        },
        user.uid,
      );
      setEditingQuiz(null);
      setStartInput('');
      setEndInput('');
      onSuccess('Quiz and coupon reward saved live!');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save quiz.');
    } finally {
      setSavingQuiz(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="bg-white border border-[#E6DFD3] rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-[#1C1917]">
            Customer Quiz and Discount Coupon Studio
          </h3>
          <p className="text-sm text-[#57534E]">
            Quizzes created here will appear on the customer profile. Correct answers automatically grant verified discount coupons.
          </p>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-[#FAF4EC] text-[#7A1C32] border border-[#D4AF37]/40 mt-1">
            <Lock className="w-3 h-3" />
            <span>Platform-driven — no seller can disable this quiz voucher</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {quizzes.length === 0 && (
            <button
              type="button"
              onClick={async () => {
                try {
                  const count = await seedStarterQuizzesIfEmpty(user.uid);
                  if (count > 0) {
                    onSuccess(`${count}Sample quizzes created.`);
                  }
                } catch (err) {
                  onError(
                    err instanceof Error ? err.message : 'Failed to create sample quiz.',
                  );
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold bg-[#FAF4EC] hover:bg-[#EFE6D8] border border-[#D4AF37]/50 text-[#7A1C32] rounded-xl transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Add Sample Quiz</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setEditingQuiz({
                id: `quiz-${Date.now().toString().slice(-6)}`,
                question: '',
                options: ['', '', '', ''],
                correctOptionIndex: 0,
                rewardTitle: 'Special Quiz Reward: ৳ 100 Off',
                couponCode: `QUIZ${Date.now().toString().slice(-4)}`,
                discountType: 'fixed',
                discountValue: 100,
                minOrderAmount: 1000,
                active: true,
                sortOrder: quizzes.length + 1,
              });
              setStartInput('');
              setEndInput('');
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] bg-[#7A1C32] hover:bg-[#5E1425] text-white text-sm font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create New Quiz</span>
          </button>
        </div>
      </div>

      {/* Quiz Builder Form */}
      {editingQuiz && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border-2 border-[#7A1C32]/25 rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm"
        >
          <div className="flex items-center justify-between border-b border-[#EFE9DF] pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#FAF4EC] text-[#7A1C32] flex items-center justify-center">
                <Award className="w-4 h-4" />
              </div>
              <h4 className="text-base font-bold text-[#1C1917]">
                Edit Quiz and Coupon Reward
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setEditingQuiz(null)}
              className="px-3 py-1.5 text-sm font-medium text-[#57534E] hover:text-[#1C1917] bg-[#FAF8F4] rounded-lg cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
              Quiz Question *
            </label>
            <input
              type="text"
              required
              maxLength={300}
              value={editingQuiz.question}
              onChange={(e) =>
                setEditingQuiz({ ...editingQuiz, question: e.target.value })
              }
              placeholder="Example: In which region are traditional Jamdani sarees primarily woven?"
              className="w-full px-4 py-3 text-[15px] text-[#1C1917] bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl focus:outline-none focus:border-[#7A1C32]"
            />
          </div>

          <div className="space-y-2.5">
            <span className="block text-sm font-semibold text-[#1C1917]">
              Answer Options (select the correct answer in the adjacent circle))
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {editingQuiz.options.map((opt, idx) => (
                <div
                  key={idx}
                  className={`flex items-center gap-2.5 p-2 rounded-xl border transition-colors ${
                    editingQuiz.correctOptionIndex === idx
                      ? 'bg-[#F0FDF4] border-[#86EFAC]'
                      : 'bg-[#FAF8F4] border-[#DFD7CA]'
                  }`}
                >
                  <input
                    type="radio"
                    name="correctOptionIndex"
                    checked={editingQuiz.correctOptionIndex === idx}
                    onChange={() =>
                      setEditingQuiz({
                        ...editingQuiz,
                        correctOptionIndex: idx,
                      })
                    }
                    aria-label={`Correct Answer Option ${idx + 1}`}
                    className="w-4 h-4 ml-1.5 accent-[#166534] cursor-pointer"
                  />
                  <input
                    type="text"
                    maxLength={150}
                    value={opt}
                    onChange={(e) => {
                      const nextOpts = [...editingQuiz.options];
                      nextOpts[idx] = e.target.value;
                      setEditingQuiz({ ...editingQuiz, options: nextOpts });
                    }}
                    placeholder={`Option ${idx + 1}${idx < 2 ? ' *' : ' (Optional)'}`}
                    className="flex-1 px-2.5 py-2 text-sm bg-transparent focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                Coupon Code (uppercase letters/numbers)) *
              </label>
              <input
                type="text"
                required
                maxLength={40}
                value={editingQuiz.couponCode}
                onChange={(e) =>
                  setEditingQuiz({
                    ...editingQuiz,
                    couponCode: e.target.value.toUpperCase(),
                  })
                }
                placeholder="JAMDANI150"
                className="w-full px-4 py-2.5 text-[15px] font-mono bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl uppercase focus:outline-none focus:border-[#7A1C32]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                Reward Title *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={editingQuiz.rewardTitle}
                onChange={(e) =>
                  setEditingQuiz({
                    ...editingQuiz,
                    rewardTitle: e.target.value,
                  })
                }
                placeholder="Heritage Coupon: ৳ 150 Off"
                className="w-full px-4 py-2.5 text-[15px] bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl focus:outline-none focus:border-[#7A1C32]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                Discount Type
              </label>
              <select
                value={editingQuiz.discountType}
                onChange={(e) =>
                  setEditingQuiz({
                    ...editingQuiz,
                    discountType: e.target.value as 'fixed' | 'percent',
                  })
                }
                className="w-full px-3.5 py-2.5 text-[15px] bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl"
              >
                <option value="fixed">Fixed Amount (৳)</option>
                <option value="percent">Percentage (%)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                Discount Value ({editingQuiz.discountType === 'percent' ? '%' : '৳'})
              </label>
              <input
                type="number"
                min={1}
                max={editingQuiz.discountType === 'percent' ? 80 : 100000}
                required
                value={editingQuiz.discountValue}
                onChange={(e) =>
                  setEditingQuiz({
                    ...editingQuiz,
                    discountValue: Number(e.target.value),
                  })
                }
                className="w-full px-4 py-2.5 text-[15px] tabular-nums bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                Minimum Order (৳)
              </label>
              <input
                type="number"
                min={0}
                max={1000000}
                required
                value={editingQuiz.minOrderAmount}
                onChange={(e) =>
                  setEditingQuiz({
                    ...editingQuiz,
                    minOrderAmount: Number(e.target.value),
                  })
                }
                className="w-full px-4 py-2.5 text-[15px] tabular-nums bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                Start Date & Time (Optional))
              </label>
              <input
                type="datetime-local"
                value={startInput}
                onChange={(e) => setStartInput(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl focus:outline-none focus:border-[#7A1C32]"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                End Date & Time (Optional))
              </label>
              <input
                type="datetime-local"
                value={endInput}
                onChange={(e) => setEndInput(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl focus:outline-none focus:border-[#7A1C32]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EFE9DF]">
            <label className="inline-flex items-center gap-2.5 text-sm font-semibold text-[#1C1917] cursor-pointer">
              <input
                type="checkbox"
                checked={editingQuiz.active}
                onChange={(e) =>
                  setEditingQuiz({ ...editingQuiz, active: e.target.checked })
                }
                className="w-4 h-4 accent-[#7A1C32]"
              />
              <span>Keep active on customer profiles</span>
            </label>

            <button
              type="submit"
              disabled={savingQuiz}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] bg-[#7A1C32] hover:bg-[#5E1425] disabled:opacity-60 text-white text-sm font-semibold rounded-xl cursor-pointer"
            >
              <Globe className="w-4 h-4" />
                          <span>{savingQuiz ? 'Saving...' : 'Save and Publish Quiz'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Quizzes List */}
      {quizzes.length === 0 ? (
        <div className="bg-white border border-[#E6DFD3] rounded-2xl p-10 text-center text-sm text-[#57534E]">
          No quizzes created yet. Click the &ldquo;Create New Quiz&rdquo; or &ldquo;Add Sample Quiz&rdquo; click the button.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {quizzes.map((q) => (
            <div
              key={q.id}
              className="bg-white border border-[#E6DFD3] rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-xs hover:border-[#C4B5A0] transition-colors"
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-[#FAF4EC] text-[#7A1C32] border border-[#D4AF37]/40">
                      {q.couponCode}
                    </span>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-[#DCFCE7] text-[#166534]">
                      {q.discountType === 'percent'
                        ? `${q.discountValue}% Discount`
                        : `${formatBDT(q.discountValue, 'bn')} Discount`}
                    </span>
                  </div>
                  <span
                    className={`text-xs px-2.5 py-0.5 rounded-lg font-semibold ${
                      getQuizPhase(q) === 'live'
                        ? 'bg-[#F0FDF4] text-[#166534] border border-[#BBF7D0]'
                        : getQuizPhase(q) === 'upcoming'
                          ? 'bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]'
                          : getQuizPhase(q) === 'ended'
                            ? 'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]'
                            : 'bg-[#F2F0EC] text-[#57534E]'
                    }`}
                  >
                    {getQuizPhase(q) === 'live'
                      ? 'Active'
                      : getQuizPhase(q) === 'upcoming'
                        ? 'Upcoming'
                        : getQuizPhase(q) === 'ended'
                          ? 'Expired'
                          : 'Off'}
                  </span>
                </div>

                <h4 className="text-base font-bold text-[#1C1917] leading-snug">
                  {q.question}
                </h4>

                <p className="text-sm text-[#57534E]">
                  Correct Answer:{' '}
                  <strong className="text-[#166534]">
                    {q.options[q.correctOptionIndex] || '—'}
                  </strong>
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#78716C] tabular-nums">
                  <span>Minimum Order: {formatBDT(q.minOrderAmount, 'bn')}</span>
                  {(q.startAtMs || q.endAtMs) && (
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock className="w-3.5 h-3.5 text-[#7A1C32]" />
                      {formatScheduleWindow(q.startAtMs, q.endAtMs, 'bn')}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#EFE9DF]">
                <button
                  type="button"
                  onClick={() => {
                    setEditingQuiz({
                      ...q,
                      options: [
                        q.options[0] || '',
                        q.options[1] || '',
                        q.options[2] || '',
                        q.options[3] || '',
                      ],
                    });
                    setStartInput(formatDateTimeLocalValue(q.startAtMs));
                    setEndInput(formatDateTimeLocalValue(q.endAtMs));
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FAF8F4] hover:bg-[#EFE9DF] border border-[#DFD7CA] rounded-xl cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await deleteQuizAdmin(q.id);
                      onSuccess('Quiz has been deleted.');
                    } catch (err) {
                      onError(
                        err instanceof Error ? err.message : 'Failed to delete quiz.',
                      );
                    }
                  }}
                  aria-label="Delete Quiz"
                  className="p-2 text-[#78716C] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded-xl transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
