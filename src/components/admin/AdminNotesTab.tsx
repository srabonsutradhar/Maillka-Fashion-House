import { useMemo, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  Circle,
  Edit3,
  Link2,
  NotebookPen,
  Plus,
  RotateCcw,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_CONNECTION_NOTES,
  deleteAdminNote,
  saveAdminNote,
  seedDefaultConnectionNotesAdmin,
  toggleAdminNoteDone,
} from '../../lib/storeSync';
import type { AdminNoteCategory, AdminNoteItem } from '../../types/store';

interface AdminNotesTabProps {
  user: User;
  notes: AdminNoteItem[];
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

const CATEGORY_META: Record<
  AdminNoteCategory,
  { label: string; badgeClass: string }
> = {
  connection: {
    label: 'To be connected later',
    badgeClass: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
  },
  todo: {
    label: 'Task List',
    badgeClass: 'bg-[#DBEAFE] text-[#1E40AF] border-[#BFDBFE]',
  },
  general: {
    label: 'General Notes',
    badgeClass: 'bg-[#F3EFE6] text-[#57534E] border-[#E5DEC9]',
  },
};

export function AdminNotesTab({
  user,
  notes,
  onSuccess,
  onError,
}: AdminNotesTabProps) {
  const [filter, setFilter] = useState<'all' | 'pending' | 'done'>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<AdminNoteCategory>('connection');
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const pendingCount = useMemo(
    () => notes.filter((n) => !n.done).length,
    [notes],
  );
  const doneCount = useMemo(() => notes.filter((n) => n.done).length, [notes]);

  const missingDefaultsCount = useMemo(() => {
    const existingIds = new Set(notes.map((n) => n.id));
    return DEFAULT_CONNECTION_NOTES.filter((d) => !existingIds.has(d.id)).length;
  }, [notes]);

  const filteredNotes = useMemo(() => {
    if (filter === 'pending') return notes.filter((n) => !n.done);
    if (filter === 'done') return notes.filter((n) => n.done);
    return notes;
  }, [notes, filter]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setContent('');
    setCategory('connection');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2) {
      onError('Note title must be at least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      const existing = editingId ? notes.find((n) => n.id === editingId) : undefined;
      await saveAdminNote(
        {
          id: editingId || undefined,
          title: title.trim(),
          content: content.trim(),
          category,
          done: existing?.done ?? false,
        },
        user.uid,
      );
      resetForm();
      onSuccess(
        editingId ? 'Note updated.' : 'New note saved.',
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save note.');
    } finally {
      setSaving(false);
    }
  };

  const handleStartEdit = (note: AdminNoteItem) => {
    setEditingId(note.id);
    setTitle(note.title);
    setContent(note.content);
    setCategory(note.category);
  };

  const handleToggleDone = async (note: AdminNoteItem) => {
    try {
      await toggleAdminNoteDone(note.id, !note.done);
      onSuccess(
        !note.done ? 'Note marked as completed.' : 'Note moved back to pending list.',
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not be updated.');
    }
  };

  const handleDelete = async (note: AdminNoteItem) => {
    try {
      await deleteAdminNote(note.id);
      if (editingId === note.id) resetForm();
      onSuccess('Note deleted.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not delete.');
    }
  };

  const handleSeedDefaults = async () => {
    setSeeding(true);
    try {
      const existingIds = new Set(notes.map((n) => n.id));
      const added = await seedDefaultConnectionNotesAdmin(user.uid, existingIds);
      if (added > 0) {
        onSuccess(`${added}Default connection reminder notes added.`);
      } else {
        onSuccess('All default connection notes are already added.');
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to add default notes.');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-xl font-bold text-[#1C1917] flex items-center gap-2">
            <NotebookPen className="w-5 h-5 text-[#7A1C32]" />
            <span>Notes and Reminders (Pending Connection List)</span>
          </h3>
          <p className="text-sm text-[#57534E] mt-1">
            Items to API, Note down tracking or setup items you wish to add later here. Mark tasks as complete by ticking them when finished.
          </p>
        </div>

        {missingDefaultsCount > 0 && (
          <button
            type="button"
            disabled={seeding}
            onClick={() => void handleSeedDefaults()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#7A1C32] bg-[#FAF0F2] hover:bg-[#F3E1E5] border border-[#E6C5CC] rounded-xl cursor-pointer disabled:opacity-60"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>
              {seeding
                ? 'Adding...'
                : `Add Default Connection Notes (${missingDefaultsCount})`}
            </span>
          </button>
        )}
      </div>

      {/* Security reminder */}
      <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FFF8EB] border border-[#F5DDA7] text-xs text-[#78350F]">
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
        <p className="leading-relaxed">
          <strong>Security Advice:</strong> Keep reminders of what needs to be connected only. Actual secret API keys, Bot Token or passwords should never be pasted inside notes.
        </p>
      </div>

      {/* Add / Edit Note Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E5DEC9] rounded-2xl p-5 space-y-3.5"
      >
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-[#1C1917]">
                        {editingId ? 'Edit Note' : 'Write New Note or Reminder'}
          </h4>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#57534E] hover:text-[#1C1917] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Cancel</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (e.g.: Telegram Bot Must be added) *"
            className="md:col-span-2 px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl focus:outline-none focus:border-[#7A1C32]"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as AdminNoteCategory)}
            className="px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl cursor-pointer focus:outline-none focus:border-[#7A1C32]"
          >
            <option value="connection">To be connected later</option>
            <option value="todo">Task List</option>
            <option value="general">General Notes</option>
          </select>
        </div>

        <textarea
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Write detailed notes (e.g., source of collection, page to add to)..."
          className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#DED6C8] rounded-xl focus:outline-none focus:border-[#7A1C32]"
        />

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#7A1C32] hover:bg-[#5E1425] disabled:opacity-60 text-white text-sm font-semibold rounded-xl cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>
            {saving
              ? 'Saving...'
              : editingId
                ? 'Save Changes'
                : 'Save Note'}
          </span>
        </button>
      </form>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: 'all', label: `All (${notes.length})` },
            { key: 'pending', label: `Due (${pendingCount})` },
            { key: 'done', label: `Completed (${doneCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
              filter === tab.key
                ? 'bg-[#171310] text-white border-[#171310]'
                : 'bg-white text-[#57534E] border-[#DED6C8] hover:border-[#7A1C32]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Notes list */}
      {filteredNotes.length === 0 ? (
        <div className="bg-white border border-[#E5DEC9] rounded-2xl p-8 text-center space-y-3">
          <Link2 className="w-8 h-8 mx-auto text-[#A8A29E]" />
          <p className="text-sm font-semibold text-[#1C1917]">
            No notes in this list.
          </p>
          {notes.length === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedDefaults()}
              className="px-4 py-2 text-xs font-semibold bg-[#7A1C32] text-white rounded-xl cursor-pointer"
            >
              Auto-add notes for pending connections
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredNotes.map((note) => {
            const meta = CATEGORY_META[note.category];
            return (
              <div
                key={note.id}
                className={`bg-white border rounded-2xl p-4 sm:p-5 transition-colors ${
                  note.done ? 'border-[#DCFCE7] bg-[#F7FDF9]' : 'border-[#E5DEC9]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => void handleToggleDone(note)}
                    className="flex items-start gap-2.5 text-left flex-1 min-w-0 cursor-pointer"
                  >
                    {note.done ? (
                      <CheckCircle2 className="w-5 h-5 text-[#16A34A] shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-5 h-5 text-[#A8A29E] shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h5
                          className={`text-sm font-bold ${
                            note.done
                              ? 'line-through text-[#6B7280]'
                              : 'text-[#1C1917]'
                          }`}
                        >
                          {note.title}
                        </h5>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-semibold rounded border ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                      {note.content && (
                        <p
                          className={`text-xs leading-relaxed whitespace-pre-line ${
                            note.done ? 'text-[#9CA3AF]' : 'text-[#57534E]'
                          }`}
                        >
                          {note.content}
                        </p>
                      )}
                      {note.updatedAtMs ? (
                        <p className="text-[11px] text-[#9CA3AF] tabular-nums">
                          Update:{' '}
                          {new Date(note.updatedAtMs).toLocaleString('en-US', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </p>
                      ) : null}
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleStartEdit(note)}
                      aria-label="Edit"
                      className="p-2 text-[#57534E] hover:text-[#7A1C32] hover:bg-[#FAF8F4] rounded-lg cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(note)}
                      aria-label="Delete"
                      className="p-2 text-[#78716C] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
