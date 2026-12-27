import { useEffect, useState, type FormEvent } from 'react';
import {
  Alert,
  BottomSheet,
  Button,
  Collapsible,
  InputField,
  SelectField,
  TextareaField,
} from '../design-system';
import { saveExpense } from '../lib/api';
import { formatShortDate, todayISO } from '../lib/format';
import type { Expense, Profile } from '../types/database';

interface ExpenseModalProps {
  open: boolean;
  onClose: () => void;
  eventId: string;
  targetUserId: string;
  defaultSpentBy: string;
  memberOptions?: Profile[];
  editing: Expense | null;
  onSaved: () => Promise<void>;
}

export function ExpenseModal({
  open,
  onClose,
  eventId,
  targetUserId,
  defaultSpentBy,
  memberOptions,
  editing,
  onSaved,
}: ExpenseModalProps) {
  const [selectedUserId, setSelectedUserId] = useState(targetUserId);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [spentBy, setSpentBy] = useState('');
  const [spentOn, setSpentOn] = useState(todayISO());
  const [note, setNote] = useState('');
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const isAdminOrEdit = Boolean(editing || (memberOptions && memberOptions.length > 0));
    setShowMoreDetails(isAdminOrEdit);

    if (editing) {
      setSelectedUserId(editing.user_id);
      setTitle(editing.title);
      setAmount(String(editing.amount));
      setSpentBy(editing.spent_by || defaultSpentBy);
      setSpentOn(editing.spent_on || todayISO());
      setNote(editing.note || '');
    } else {
      const initialMember =
        memberOptions?.find((m) => m.id === targetUserId) ?? memberOptions?.[0];
      setSelectedUserId(initialMember?.id ?? targetUserId);
      setTitle('');
      setAmount('');
      setSpentBy(initialMember?.name ?? defaultSpentBy);
      setSpentOn(todayISO());
      setNote('');
    }
  }, [open, editing, defaultSpentBy, targetUserId, memberOptions]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!title.trim()) {
      setError('Please enter what you spent on.');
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
        user_id: editing?.user_id ?? selectedUserId,
        title,
        amount: numericAmount,
        category: editing?.category || 'General',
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
      subtitle="Record what you spent for this event"
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        {!editing && memberOptions && memberOptions.length > 0 && (
          <SelectField
            label="Member"
            value={selectedUserId}
            onChange={(e) => {
              const nextId = e.target.value;
              setSelectedUserId(nextId);
              const matched = memberOptions.find((m) => m.id === nextId);
              if (matched) setSpentBy(matched.name);
            }}
            className="font-medium"
          >
            {memberOptions.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} (@{m.username})
              </option>
            ))}
          </SelectField>
        )}

        <InputField
          label="What did you spend on?"
          type="text"
          required
          placeholder="e.g. Snacks, Chairs, Sound System"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />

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

        <TextareaField
          label="Notes (optional)"
          rows={3}
          placeholder="Add any details or description..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />

        <Collapsible
          title="Details"
          summary={`By ${spentBy || defaultSpentBy} • ${
            spentOn === todayISO() ? 'Today' : formatShortDate(spentOn)
          }`}
          open={showMoreDetails}
          onToggle={() => setShowMoreDetails((prev) => !prev)}
        >
          <div className="grid grid-cols-2 gap-3">
            <InputField
              label="Date"
              type="date"
              required
              value={spentOn}
              onChange={(e) => setSpentOn(e.target.value)}
            />
            <InputField
              label="Spent By"
              type="text"
              required
              placeholder="e.g. Ali Abbas"
              value={spentBy}
              onChange={(e) => setSpentBy(e.target.value)}
            />
          </div>
        </Collapsible>

        {error && <Alert variant="error">{error}</Alert>}

        <Button type="submit" variant="primary" size="lg" fullWidth disabled={saving}>
          {saving ? 'Saving...' : editing ? 'Update Expense' : 'Save Expense'}
        </Button>
      </form>
    </BottomSheet>
  );
}
