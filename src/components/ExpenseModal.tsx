import { useEffect, useState, type FormEvent } from 'react';
import { Alert, BottomSheet, Button, InputField, SelectField } from '../design-system';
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
      title={editing ? 'Edit Expense' : 'Add Expense'}
      subtitle="List what you spent from your event contribution"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <InputField
          label="Item / Expense Description"
          type="text"
          required
          placeholder="e.g. Chairs & Tent, Snacks, Sound System"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />

        <div className="grid grid-cols-2 gap-3">
          <InputField
            label="Amount (₹)"
            type="number"
            inputMode="decimal"
            step="any"
            min="1"
            required
            placeholder="e.g. 450"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="text-base font-bold font-mono-num"
          />

          <InputField
            label="Date"
            type="date"
            required
            value={spentOn}
            onChange={(e) => setSpentOn(e.target.value)}
          />
        </div>

        <SelectField
          label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="min-h-[46px] text-sm font-medium"
        >
          {EXPENSE_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </SelectField>

        <InputField
          label="Spent By"
          type="text"
          required
          placeholder="e.g. Ali Abbas"
          value={spentBy}
          onChange={(e) => setSpentBy(e.target.value)}
        />

        <InputField
          label="Note / Vendor Details (Optional)"
          type="text"
          placeholder="e.g. Paid to vendor"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />

        {error && <Alert variant="error">{error}</Alert>}

        <Button type="submit" variant="primary" size="lg" fullWidth disabled={saving}>
          {saving ? 'Saving...' : editing ? 'Update Expense' : 'Save Expense'}
        </Button>
      </form>
    </BottomSheet>
  );
}
