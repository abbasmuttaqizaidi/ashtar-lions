import { useEffect, useState, type FormEvent } from 'react';
import { Alert, BottomSheet, Button, InputField, SelectField } from '../design-system';
import { saveContribution } from '../lib/api';
import { todayISO } from '../lib/format';
import type { Contribution, PaymentMode } from '../types/database';

const PAYMENT_MODES: PaymentMode[] = ['Cash', 'UPI', 'Bank Transfer', 'Other'];

interface ContributionModalProps {
  open: boolean;
  onClose: () => void;
  eventId: string;
  targetUserId: string;
  defaultContributorName: string;
  editing: Contribution | null;
  onSaved: () => Promise<void>;
}

export function ContributionModal({
  open,
  onClose,
  eventId,
  targetUserId,
  defaultContributorName,
  editing,
  onSaved,
}: ContributionModalProps) {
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
      setAmount(String(editing.amount));
      setContributorName(editing.contributor_name || defaultContributorName);
      setPaymentMode(editing.payment_mode || 'Cash');
      setContributedOn(editing.contributed_on || todayISO());
      setNote(editing.note || '');
    } else {
      setAmount('');
      setContributorName(defaultContributorName);
      setPaymentMode('Cash');
      setContributedOn(todayISO());
      setNote('');
    }
  }, [open, editing, defaultContributorName]);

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
        user_id: editing?.user_id ?? targetUserId,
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
