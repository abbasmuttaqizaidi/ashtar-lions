import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Alert,
  Badge,
  BottomSheet,
  Button,
  Card,
  Collapsible,
  InputField,
  SelectField,
  TextareaField,
} from '../design-system';
import { useAuth } from '../context/AuthContext';
import { saveExpense } from '../lib/api';
import { formatINR, formatShortDate, todayISO } from '../lib/format';
import { queryClient } from '../lib/queryClient';
import {
  clearExpenseFormDraft,
  enqueueOfflineExpense,
  isLikelyNetworkError,
  loadExpenseFormDraft,
  saveExpenseFormDraft,
} from '../lib/offlineExpenses';
import type { Expense, Profile } from '../types/database';

interface ExpenseModalProps {
  open: boolean;
  onClose: () => void;
  eventId: string;
  targetUserId: string;
  defaultSpentBy: string;
  memberOptions?: Profile[];
  recentTitles?: string[];
  editing: Expense | null;
  onSaved: () => Promise<void>;
}

export function extractRecentExpenseTitles(expenses: Expense[], limit = 4): string[] {
  const seen = new Set<string>();
  const titles: string[] = [];
  for (const item of expenses) {
    const clean = item.title.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    titles.push(clean);
    if (titles.length >= limit) break;
  }
  return titles;
}

export function ExpenseModal({
  open,
  onClose,
  eventId,
  targetUserId,
  defaultSpentBy,
  memberOptions,
  recentTitles = [],
  editing,
  onSaved,
}: ExpenseModalProps) {
  const { profile: authProfile } = useAuth();
  const [selectedUserId, setSelectedUserId] = useState(targetUserId);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [spentBy, setSpentBy] = useState('');
  const [spentOn, setSpentOn] = useState(todayISO());
  const [note, setNote] = useState('');
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [restoredDraft, setRestoredDraft] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wasOpenRef = useRef(false);
  const draftReadyRef = useRef(false);

  const queueOwnerId = authProfile?.id ?? targetUserId;

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      draftReadyRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;

    setError(null);
    const isAdminOrEdit = Boolean(editing || (memberOptions && memberOptions.length > 0));
    setShowMoreDetails(isAdminOrEdit);

    if (editing) {
      setRestoredDraft(false);
      setSelectedUserId(editing.user_id);
      setTitle(editing.title);
      setAmount(String(editing.amount));
      setSpentBy(editing.spent_by || defaultSpentBy);
      setSpentOn(editing.spent_on || todayISO());
      setNote(editing.note || '');
    } else {
      const initialMember =
        memberOptions?.find((m) => m.id === targetUserId) ?? memberOptions?.[0];
      const fallbackUserId = initialMember?.id ?? targetUserId;
      const fallbackSpentBy = initialMember?.name ?? defaultSpentBy;
      const draft = loadExpenseFormDraft(eventId, queueOwnerId);

      if (draft) {
        const draftMemberValid =
          draft.selectedUserId &&
          memberOptions?.some((m) => m.id === draft.selectedUserId);
        setSelectedUserId(draftMemberValid ? draft.selectedUserId! : fallbackUserId);
        setTitle(draft.title);
        setAmount(draft.amount);
        setSpentBy(draft.spentBy || fallbackSpentBy);
        setSpentOn(draft.spentOn || todayISO());
        setNote(draft.note);
        setRestoredDraft(true);
      } else {
        setSelectedUserId(fallbackUserId);
        setTitle('');
        setAmount('');
        setSpentBy(fallbackSpentBy);
        setSpentOn(todayISO());
        setNote('');
        setRestoredDraft(false);
      }
    }
  }, [open, editing, defaultSpentBy, targetUserId, memberOptions, eventId, queueOwnerId]);

  useEffect(() => {
    if (!open || editing || !wasOpenRef.current) return;
    if (!draftReadyRef.current) {
      draftReadyRef.current = true;
      return;
    }
    saveExpenseFormDraft(eventId, queueOwnerId, {
      title,
      amount,
      spentBy,
      spentOn,
      note,
      selectedUserId,
    });
  }, [open, editing, eventId, queueOwnerId, title, amount, spentBy, spentOn, note, selectedUserId]);

  const handleDiscardDraft = () => {
    clearExpenseFormDraft(eventId, queueOwnerId);
    const initialMember =
      memberOptions?.find((m) => m.id === targetUserId) ?? memberOptions?.[0];
    setSelectedUserId(initialMember?.id ?? targetUserId);
    setTitle('');
    setAmount('');
    setSpentBy(initialMember?.name ?? defaultSpentBy);
    setSpentOn(todayISO());
    setNote('');
    setRestoredDraft(false);
  };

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

    const expensePayload = {
      event_id: eventId,
      user_id: editing?.user_id ?? selectedUserId,
      title: title.trim(),
      amount: numericAmount,
      category: editing?.category || 'General',
      spent_by: (spentBy || defaultSpentBy).trim(),
      note: note.trim(),
      spent_on: spentOn,
    };

    if (!editing && typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueOfflineExpense(queueOwnerId, expensePayload);
      clearExpenseFormDraft(eventId, queueOwnerId);
      setRestoredDraft(false);
      onClose();
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await saveExpense({
        id: editing?.id,
        ...expensePayload,
      });
      if (!editing) {
        clearExpenseFormDraft(eventId, queueOwnerId);
        setRestoredDraft(false);
      }
      await onSaved();
      onClose();
    } catch (err) {
      if (!editing && isLikelyNetworkError(err)) {
        enqueueOfflineExpense(queueOwnerId, expensePayload);
        clearExpenseFormDraft(eventId, queueOwnerId);
        setRestoredDraft(false);
        onClose();
        return;
      }
      const msg = err instanceof Error ? err.message : 'Failed to save expense.';
      if (msg.toLowerCase().includes('row-level security')) {
        void queryClient.invalidateQueries({ queryKey: ['events'] });
        void queryClient.invalidateQueries({ queryKey: ['expenses'] });
        setError('This event is closed or was updated by the Admin. Please try again.');
        return;
      }
      setError(msg);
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
        {!editing && restoredDraft && (
          <Alert variant="neutral" className="flex items-center justify-between gap-2">
            <span>Unsaved draft restored.</span>
            <Button variant="ghost" size="sm" onClick={handleDiscardDraft}>
              Discard
            </Button>
          </Alert>
        )}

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
                {m.name}
              </option>
            ))}
          </SelectField>
        )}

        <div className="space-y-1.5">
          <InputField
            label="What did you spend on?"
            type="text"
            required
            placeholder="e.g. Snacks, Chairs, Sound System"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          {!editing && recentTitles.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wide text-ink-subtle mr-0.5">
                Recent:
              </span>
              {recentTitles.map((recent) => {
                const isSelected = title.trim().toLowerCase() === recent.toLowerCase();
                return (
                  <Button
                    key={recent}
                    variant={isSelected ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => setTitle(recent)}
                    className="min-h-[26px] px-2 py-0.5 text-[11px] font-semibold rounded-lg max-w-[160px] truncate"
                  >
                    {recent}
                  </Button>
                );
              })}
            </div>
          )}
        </div>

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

interface ExpenseDetailsModalProps {
  expense: Expense | null;
  memberTag?: string;
  onClose: () => void;
}

export function ExpenseDetailsModal({
  expense,
  memberTag,
  onClose,
}: ExpenseDetailsModalProps) {
  return (
    <BottomSheet
      open={Boolean(expense)}
      onClose={onClose}
      title="Expense Details"
      subtitle="Read-only entry overview"
    >
      {expense && (
        <div className="space-y-3">
          <Card variant="subtle" padding="md">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wide text-ink-muted">
                  Item / Description
                </p>
                <p className="text-base font-extrabold text-ink break-words mt-0.5">
                  {expense.title}
                </p>
              </div>
              <p className="text-xl font-extrabold font-mono-num text-negative-ink shrink-0">
                -{formatINR(expense.amount)}
              </p>
            </div>
          </Card>

          <Card padding="md" className="divide-y divide-border py-1">
            <div className="py-2.5 flex items-center justify-between gap-3 text-xs">
              <span className="text-ink-muted font-medium">Spent On</span>
              <span className="font-bold text-ink">{formatShortDate(expense.spent_on)}</span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3 text-xs">
              <span className="text-ink-muted font-medium">Spent By</span>
              <span className="font-bold text-ink text-right break-words">
                {expense.spent_by || '—'}
              </span>
            </div>
            {memberTag && (
              <div className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <span className="text-ink-muted font-medium">Account</span>
                <span className="font-bold text-ink text-right break-words">{memberTag}</span>
              </div>
            )}
            <div className="py-2.5 flex items-center justify-between gap-3 text-xs">
              <span className="text-ink-muted font-medium">Category</span>
              <Badge variant="secondary">{expense.category || 'General'}</Badge>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3 text-xs">
              <span className="text-ink-muted font-medium">Recorded On</span>
              <span className="font-semibold text-ink-muted">
                {formatShortDate(expense.created_at)}
              </span>
            </div>
          </Card>

          <Card variant="subtle" padding="md">
            <p className="text-[11px] font-bold uppercase tracking-wide text-ink-muted mb-1">
              Notes
            </p>
            <p className="text-xs text-ink whitespace-pre-wrap break-words leading-relaxed">
              {expense.note?.trim() ? expense.note : 'No notes provided.'}
            </p>
          </Card>

          <Button variant="outline" size="md" fullWidth onClick={onClose}>
            Close
          </Button>
        </div>
      )}
    </BottomSheet>
  );
}
