import { useEffect, useState, type FormEvent } from 'react';
import { BottomSheet } from './BottomSheet';
import { saveExpense } from '../lib/api';
import { todayISO } from '../lib/format';
import { EXPENSE_CATEGORIES, type Expense } from '../types/database';

interface ExpenseModalProps {
  open: boolean;
  onClose: () => void;
  eventId: string;
  targetUserId: string;
  defaultSpentBy: string;
  editing: Expense | null;
  onSaved: () => Promise<void>;
}

export function ExpenseModal({
  open,
  onClose,
  eventId,
  targetUserId,
  defaultSpentBy,
  editing,
  onSaved,
}: ExpenseModalProps) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [spentBy, setSpentBy] = useState('');
  const [spentOn, setSpentOn] = useState(todayISO());
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setTitle(editing.title);
      setAmount(String(editing.amount));
      setCategory(editing.category || EXPENSE_CATEGORIES[0]);
      setSpentBy(editing.spent_by || defaultSpentBy);
      setSpentOn(editing.spent_on || todayISO());
      setNote(editing.note || '');
    } else {
      setTitle('');
      setAmount('');
      setCategory(EXPENSE_CATEGORIES[0]);
      setSpentBy(defaultSpentBy);
      setSpentOn(todayISO());
      setNote('');
    }
  }, [open, editing, defaultSpentBy]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!title.trim()) {
      setError('Please enter what was purchased or spent on.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Please enter a valid amount greater than 0.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await saveExpense({
        id: editing?.id,
        event_id: eventId,
        user_id: editing?.user_id ?? targetUserId,
        title,
        amount: numericAmount,
        category,
        spent_by: spentBy || defaultSpentBy,
        note,
        spent_on: spentOn,
      });
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save expense.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={editing ? 'Edit Expense' : 'Add Expense (Kharch)'}
      subtitle="List what you spent out of your event contro"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
            Item / Kya Kharch Kiya
          </label>
          <input
            type="text"
            required
            placeholder="e.g. Chairs & Tent, Snacks, Sound System"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-900 focus:bg-white focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
              Amount (₹)
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="any"
              min="1"
              required
              placeholder="e.g. 450"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-base font-bold font-mono-num text-slate-900 focus:bg-white focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
              Date
            </label>
            <input
              type="date"
              required
              value={spentOn}
              onChange={(e) => setSpentOn(e.target.value)}
              className="w-full min-h-[46px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-900 focus:bg-white focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
            Category
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-900 focus:bg-white focus:border-slate-900 focus:outline-none"
          >
            {EXPENSE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
            Spent By (Kisne Kharch Kiya)
          </label>
          <input
            type="text"
            required
            placeholder="e.g. Ali Abbas"
            value={spentBy}
            onChange={(e) => setSpentBy(e.target.value)}
            className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-900 focus:bg-white focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
            Note / Vendor Details (Optional)
          </label>
          <input
            type="text"
            placeholder="e.g. Paid to Raju Tent House"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-900 focus:bg-white focus:border-slate-900 focus:outline-none"
          />
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[48px] rounded-2xl bg-slate-900 text-white font-bold text-sm hover:bg-slate-800 transition disabled:opacity-60"
        >
          {saving ? 'Saving...' : editing ? 'Update Expense' : 'Save Expense'}
        </button>
      </form>
    </BottomSheet>
  );
}
