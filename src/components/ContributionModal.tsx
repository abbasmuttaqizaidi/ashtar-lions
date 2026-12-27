import { useEffect, useState, type FormEvent } from 'react';
import { Alert, BottomSheet, Button, InputField, SelectField } from '../design-system';
import { saveContribution } from '../lib/api';
import { todayISO } from '../lib/format';
import type { Contribution, PaymentMode, Profile } from '../types/database';

const PAYMENT_MODES: PaymentMode[] = ['Cash', 'UPI', 'Bank Transfer', 'Other'];

interface ContributionModalProps {
  open: boolean;
  onClose: () => void;
  eventId: string;
  targetUserId: string;
  defaultContributorName: string;
  memberOptions?: Profile[];
  editing: Contribution | null;
  onSaved: () => Promise<void>;
}

export function ContributionModal({
  open,
  onClose,
  eventId,
  targetUserId,
  defaultContributorName,
  memberOptions,
  editing,
  onSaved,
}: ContributionModalProps) {
  const [selectedUserId, setSelectedUserId] = useState(targetUserId);
  const [amount, setAmount] = useState('');
  const [contributorName, setContributorName] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Cash');
  const [contributedOn, setContributedOn] = useState(todayISO());
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setSelectedUserId(editing.user_id);
      setAmount(String(editing.amount));
      setContributorName(editing.contributor_name || defaultContributorName);
      setPaymentMode(editing.payment_mode || 'Cash');
      setContributedOn(editing.contributed_on || todayISO());
      setNote(editing.note || '');
    } else {
      const initialMember = memberOptions?.[0];
      setSelectedUserId(initialMember?.id ?? targetUserId);
      setAmount('');
      setContributorName(initialMember?.name ?? defaultContributorName);
      setPaymentMode('Cash');
      setContributedOn(todayISO());
      setNote('');
    }
  }, [open, editing, defaultContributorName, targetUserId, memberOptions]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Please enter a valid amount greater than 0.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await saveContribution({
        id: editing?.id,
        event_id: eventId,
        user_id: editing?.user_id ?? selectedUserId,
        amount: numericAmount,
        contributor_name: contributorName || defaultContributorName,
        payment_mode: paymentMode,
        note,
        contributed_on: contributedOn,
      });
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save contribution.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={editing ? 'Edit Contribution' : 'Add Contribution'}
      subtitle="Record money contributed for this annual event"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {!editing && memberOptions && memberOptions.length > 0 && (
          <SelectField
            label="Member"
            value={selectedUserId}
            onChange={(e) => {
              const nextId = e.target.value;
              setSelectedUserId(nextId);
              const matched = memberOptions.find((m) => m.id === nextId);
              if (matched) setContributorName(matched.name);
            }}
            className="min-h-[46px] text-sm font-medium"
          >
            {memberOptions.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} (@{m.username})
              </option>
            ))}
          </SelectField>
        )}

        <InputField
          label="Amount (₹)"
          type="number"
          inputMode="decimal"
          step="any"
          min="1"
          required
          placeholder="e.g. 2000"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="text-base font-bold font-mono-num"
        />

        <InputField
          label="Contributed By"
          type="text"
          required
          placeholder="e.g. Ali Abbas"
          value={contributorName}
          onChange={(e) => setContributorName(e.target.value)}
        />

        <div className="grid grid-cols-2 gap-3">
          <SelectField
            label="Mode"
            value={paymentMode}
            onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
            className="min-h-[46px] text-sm font-medium"
          >
            {PAYMENT_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {mode}
              </option>
            ))}
          </SelectField>

          <InputField
            label="Date"
            type="date"
            required
            value={contributedOn}
            onChange={(e) => setContributedOn(e.target.value)}
          />
        </div>

        <InputField
          label="Note (Optional)"
          type="text"
          placeholder="e.g. Initial event contribution"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />

        {error && <Alert variant="error">{error}</Alert>}

        <Button type="submit" variant="positive" size="lg" fullWidth disabled={saving}>
          {saving ? 'Saving...' : editing ? 'Update Contribution' : 'Save Contribution'}
        </Button>
      </form>
    </BottomSheet>
  );
}
