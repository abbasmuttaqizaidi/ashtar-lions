import { useEffect, useState, type FormEvent } from 'react';
import { BottomSheet } from './BottomSheet';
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
      title={editing ? 'Edit Contro Entry' : 'Add Contro (Contribution)'}
      subtitle="Record money contributed for this annual event"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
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
            placeholder="e.g. 2000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full min-h-[48px] px-4 rounded-xl border border-slate-200 bg-slate-50 text-base font-bold font-mono-num text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
            Kisne Diya (Given By)
          </label>
          <input
            type="text"
            required
            placeholder="e.g. Ali Abbas"
            value={contributorName}
            onChange={(e) => setContributorName(e.target.value)}
            className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
              Mode
            </label>
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
              className="w-full min-h-[46px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
            >
              {PAYMENT_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {mode}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
              Date
            </label>
            <input
              type="date"
              required
              value={contributedOn}
              onChange={(e) => setContributedOn(e.target.value)}
              className="w-full min-h-[46px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
            Note (Optional)
          </label>
          <input
            type="text"
            placeholder="e.g. Initial event contro"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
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
          className="w-full min-h-[48px] rounded-2xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 transition disabled:opacity-60"
        >
          {saving ? 'Saving...' : editing ? 'Update Contro' : 'Save Contro'}
        </button>
      </form>
    </BottomSheet>
  );
}
