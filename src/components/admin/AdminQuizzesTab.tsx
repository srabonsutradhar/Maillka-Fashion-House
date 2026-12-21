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
      onError('কমপক্ষে ৪ অক্ষরের কুইজ প্রশ্ন লিখুন।');
      return;
    }
    if (cleanOpts.length < 2) {
      onError('কমপক্ষে ২টি উত্তর অপশন লিখুন।');
      return;
    }

    const startAtMs = parseDateTimeLocalValue(startInput);
    const endAtMs = parseDateTimeLocalValue(endInput);
    if (startAtMs && endAtMs && endAtMs <= startAtMs) {
      onError('কুইজ শেষ হওয়ার সময় শুরুর সময়ের পরে হতে হবে।');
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
      onSuccess('কুইজ ও কুপন পুরস্কার লাইভ সেভ হয়েছে!');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'কুইজ সেভ করা যায়নি।');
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
            ক্রেতাদের কুইজ ও ডিসকাউন্ট কুপন স্টুডিও
          </h3>
          <p className="text-sm text-[#57534E]">
            এখানে তৈরি করা কুইজ ক্রেতার প্রোফাইলে দেখা যাবে। সঠিক উত্তর দিলে তারা স্বয়ংক্রিয়ভাবে ভেরিফাইড ডিসকাউন্ট কুপন পাবেন।
          </p>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-[#FAF4EC] text-[#7A1C32] border border-[#D4AF37]/40 mt-1">
            <Lock className="w-3 h-3" />
            <span>প্ল্যাটফর্ম-চালিত — কোনো সেলার এই কুইজ ভাউচার বন্ধ করতে পারবে না</span>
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
                    onSuccess(`${count}টি নমুনা কুইজ তৈরি হয়েছে।`);
                  }
                } catch (err) {
                  onError(
                    err instanceof Error ? err.message : 'নমুনা কুইজ তৈরি করা যায়নি।',
                  );
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold bg-[#FAF4EC] hover:bg-[#EFE6D8] border border-[#D4AF37]/50 text-[#7A1C32] rounded-xl transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>নমুনা কুইজ যোগ করুন</span>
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
                rewardTitle: 'বিশেষ কুইজ পুরস্কার: ৳ ১০০ ছাড়',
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
            <span>নতুন কুইজ তৈরি</span>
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
                কুইজ ও কুপন পুরস্কার সম্পাদনা
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setEditingQuiz(null)}
              className="px-3 py-1.5 text-sm font-medium text-[#57534E] hover:text-[#1C1917] bg-[#FAF8F4] rounded-lg cursor-pointer"
            >
              বাতিল করুন
            </button>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
              কুইজের প্রশ্ন *
            </label>
            <input
              type="text"
              required
              maxLength={300}
              value={editingQuiz.question}
              onChange={(e) =>
                setEditingQuiz({ ...editingQuiz, question: e.target.value })
              }
              placeholder="যেমন: ঢাকাই জামদানি শাড়ি মূলত কোন অঞ্চলে বোনা হয়?"
              className="w-full px-4 py-3 text-[15px] text-[#1C1917] bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl focus:outline-none focus:border-[#7A1C32]"
            />
          </div>

          <div className="space-y-2.5">
            <span className="block text-sm font-semibold text-[#1C1917]">
              উত্তর অপশনসমূহ (পাশের বৃত্তে সঠিক উত্তর চিহ্নিত করুন)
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
                    aria-label={`সঠিক উত্তর অপশন ${idx + 1}`}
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
                    placeholder={`অপশন ${idx + 1}${idx < 2 ? ' *' : ' (ঐচ্ছিক)'}`}
                    className="flex-1 px-2.5 py-2 text-sm bg-transparent focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                কুপন কোড (ইংরেজি বড় অক্ষর/সংখ্যা) *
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
                পুরস্কারের শিরোনাম *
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
                placeholder="ঐতিহ্য কুপন: ৳ ১৫০ ছাড়"
                className="w-full px-4 py-2.5 text-[15px] bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl focus:outline-none focus:border-[#7A1C32]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                ডিসকাউন্ট ধরন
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
                <option value="fixed">নির্দিষ্ট টাকা (৳)</option>
                <option value="percent">শতাংশ (%)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                ছাড়ের পরিমাণ ({editingQuiz.discountType === 'percent' ? '%' : '৳'})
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
                সর্বনিম্ন অর্ডার (৳)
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
                শুরুর তারিখ ও সময় (ঐচ্ছিক)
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
                শেষ হওয়ার তারিখ ও সময় (ঐচ্ছিক)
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
              <span>ক্রেতাদের প্রোফাইলে চালু রাখুন</span>
            </label>

            <button
              type="submit"
              disabled={savingQuiz}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] bg-[#7A1C32] hover:bg-[#5E1425] disabled:opacity-60 text-white text-sm font-semibold rounded-xl cursor-pointer"
            >
              <Globe className="w-4 h-4" />
              <span>{savingQuiz ? 'সেভ হচ্ছে...' : 'কুইজ সেভ ও লাইভ করুন'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Quizzes List */}
      {quizzes.length === 0 ? (
        <div className="bg-white border border-[#E6DFD3] rounded-2xl p-10 text-center text-sm text-[#57534E]">
          এখনো কোনো কুইজ তৈরি করা হয়নি। ওপরের &ldquo;নতুন কুইজ তৈরি&rdquo; বা &ldquo;নমুনা কুইজ যোগ করুন&rdquo; বাটনে ক্লিক করুন।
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
                        ? `${q.discountValue}% ছাড়`
                        : `${formatBDT(q.discountValue, 'bn')} ছাড়`}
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
                      ? 'সক্রিয়'
                      : getQuizPhase(q) === 'upcoming'
                        ? 'আসন্ন'
                        : getQuizPhase(q) === 'ended'
                          ? 'মেয়াদোত্তীর্ণ'
                          : 'বন্ধ'}
                  </span>
                </div>

                <h4 className="text-base font-bold text-[#1C1917] leading-snug">
                  {q.question}
                </h4>

                <p className="text-sm text-[#57534E]">
                  সঠিক উত্তর:{' '}
                  <strong className="text-[#166534]">
                    {q.options[q.correctOptionIndex] || '—'}
                  </strong>
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#78716C] tabular-nums">
                  <span>সর্বনিম্ন অর্ডার: {formatBDT(q.minOrderAmount, 'bn')}</span>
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
                  <span>এডিট</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await deleteQuizAdmin(q.id);
                      onSuccess('কুইজটি মুছে ফেলা হয়েছে।');
                    } catch (err) {
                      onError(
                        err instanceof Error ? err.message : 'কুইজ মুছা যায়নি।',
                      );
                    }
                  }}
                  aria-label="কুইজ মুছুন"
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
