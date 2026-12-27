import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Check, Copy, ExternalLink, QrCode } from 'lucide-react';
import { Alert, BottomSheet, Button, Card, InputField, SelectField } from '../design-system';
import { saveContribution } from '../lib/api';
import { formatINR, todayISO } from '../lib/format';
import type { ApprovalStatus, Contribution, PaymentMode, Profile } from '../types/database';

const UPI_ID = 'yamzaidi@ptyes';
const UPI_PAYEE_NAME = 'SYED ABBAS MUTTAQI ZAIDI';
const PAYMENT_MODES: PaymentMode[] = ['UPI', 'Cash', 'Bank Transfer', 'Other'];

interface ContributionModalProps {
  open: boolean;
  onClose: () => void;
  eventId: string;
  targetUserId: string;
  defaultContributorName: string;
  memberOptions?: Profile[];
  allowDirectApprove?: boolean;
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
  allowDirectApprove = false,
  editing,
  onSaved,
}: ContributionModalProps) {
  const [step, setStep] = useState<'details' | 'qr'>('details');
  const [selectedUserId, setSelectedUserId] = useState(targetUserId);
  const [amount, setAmount] = useState('');
  const [contributorName, setContributorName] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('UPI');
  const [transactionRef, setTransactionRef] = useState('');
  const [approvalStatus, setApprovalStatus] = useState<ApprovalStatus>('pending');
  const [contributedOn, setContributedOn] = useState(todayISO());
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setStep('details');
    setCopied(false);
    setError(null);
    if (editing) {
      setSelectedUserId(editing.user_id);
      setAmount(String(editing.amount));
      setContributorName(editing.contributor_name || defaultContributorName);
      setPaymentMode(editing.payment_mode || 'UPI');
      setTransactionRef(editing.transaction_ref || '');
      setApprovalStatus(editing.approval_status || 'pending');
      setContributedOn(editing.contributed_on || todayISO());
      setNote(editing.note || '');
    } else {
      const initialMember = memberOptions?.[0];
      setSelectedUserId(initialMember?.id ?? targetUserId);
      setAmount('');
      setContributorName(initialMember?.name ?? defaultContributorName);
      setPaymentMode('UPI');
      setTransactionRef('');
      setApprovalStatus(allowDirectApprove ? 'approved' : 'pending');
      setContributedOn(todayISO());
      setNote('');
    }
  }, [open, editing, defaultContributorName, targetUserId, memberOptions, allowDirectApprove]);

  const numericAmount = Number(amount);
  const canOpenQR = !allowDirectApprove && !editing;

  const persistContribution = async (statusOverride?: ApprovalStatus) => {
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
        payment_mode: canOpenQR ? 'UPI' : paymentMode,
        transaction_ref: transactionRef,
        approval_status: allowDirectApprove ? (statusOverride ?? approvalStatus) : undefined,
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

  const handleDetailsSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Please enter a valid amount greater than 0.');
      return;
    }
    setError(null);

    if (canOpenQR) {
      setStep('qr');
      return;
    }

    await persistContribution();
  };

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(UPI_ID);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const upiDeepLink = `upi://pay?pa=${encodeURIComponent(UPI_ID)}&pn=${encodeURIComponent(
    UPI_PAYEE_NAME
  )}&am=${encodeURIComponent(String(numericAmount || 0))}&cu=INR&tn=${encodeURIComponent(
    note.trim() || 'AshtarLions Contribution'
  )}`;

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={
        step === 'qr'
          ? 'Scan & Pay via UPI'
          : editing
          ? 'Edit Contribution'
          : 'Add Contribution'
      }
      subtitle={
        step === 'qr'
          ? 'Complete payment and submit for Super Admin approval'
          : allowDirectApprove
          ? 'Record or update a member contribution'
          : 'Enter amount first to open the payment QR code'
      }
    >
      {step === 'details' ? (
        <form onSubmit={handleDetailsSubmit} className="space-y-4">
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

          <div className={`grid ${allowDirectApprove ? 'grid-cols-2' : 'grid-cols-1'} gap-3`}>
            {allowDirectApprove && (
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
            )}

            <InputField
              label="Date"
              type="date"
              required
              value={contributedOn}
              onChange={(e) => setContributedOn(e.target.value)}
            />
          </div>

          {allowDirectApprove && (
            <SelectField
              label="Approval Status"
              value={approvalStatus}
              onChange={(e) => setApprovalStatus(e.target.value as ApprovalStatus)}
              className="min-h-[46px] text-sm font-medium"
            >
              <option value="approved">Approved</option>
              <option value="pending">Pending</option>
              <option value="rejected">Rejected</option>
            </SelectField>
          )}

          {(editing || allowDirectApprove) && (
            <InputField
              label="UPI Ref / UTR (Optional)"
              type="text"
              placeholder="e.g. 12-digit UTR number"
              value={transactionRef}
              onChange={(e) => setTransactionRef(e.target.value)}
            />
          )}

          <InputField
            label="Note (Optional)"
            type="text"
            placeholder="e.g. Annual event contribution"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />

          {canOpenQR && (
            <Alert variant="info" icon={<QrCode className="w-4 h-4 text-ink" />}>
              Next step will open the official UPI QR code. After paying, your entry stays{' '}
              <strong>Pending</strong> until the Super Admin approves it.
            </Alert>
          )}

          {error && <Alert variant="error">{error}</Alert>}

          <div className="space-y-2">
            <Button
              type="submit"
              variant={canOpenQR ? 'primary' : 'positive'}
              size="lg"
              fullWidth
              disabled={saving}
              icon={canOpenQR ? <QrCode className="w-4 h-4" /> : undefined}
            >
              {saving
                ? 'Saving...'
                : canOpenQR
                ? 'Proceed to Pay (Show QR)'
                : editing
                ? 'Update Contribution'
                : 'Save Contribution'}
            </Button>

            {editing && !allowDirectApprove && (
              <Button
                variant="outline"
                size="md"
                fullWidth
                icon={<QrCode className="w-4 h-4" />}
                onClick={() => setStep('qr')}
              >
                Open Payment QR Code
              </Button>
            )}
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <Card variant="primary" padding="md" className="text-center">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Amount to Pay
            </p>
            <p className="text-3xl font-extrabold font-mono-num text-white mt-0.5">
              {formatINR(numericAmount)}
            </p>
            <p className="text-xs text-slate-300 mt-1">{UPI_PAYEE_NAME}</p>
          </Card>

          <Card padding="sm" className="flex flex-col items-center">
            <img
              src="/upi-qr.jpg"
              alt="AshtarLions UPI Payment QR Code"
              className="w-64 max-w-full rounded-xl border border-border object-contain"
            />

            <div className="w-full mt-3 pt-3 border-t border-border flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wide text-ink-muted">
                  UPI ID
                </p>
                <p className="text-xs font-bold font-mono-num text-ink truncate">{UPI_ID}</p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleCopyUpi()}
                icon={copied ? <Check className="w-3.5 h-3.5 text-positive" /> : <Copy className="w-3.5 h-3.5" />}
              >
                {copied ? 'Copied' : 'Copy UPI'}
              </Button>
            </div>
          </Card>

          <a
            href={upiDeepLink}
            className="w-full min-h-[44px] rounded-2xl border border-border bg-surface text-ink text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-canvas transition"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open UPI App on This Phone
          </a>

          <InputField
            label="UPI Transaction ID / UTR (Optional)"
            type="text"
            placeholder="Paste 12-digit UTR after paying"
            value={transactionRef}
            onChange={(e) => setTransactionRef(e.target.value)}
          />

          <Alert variant="neutral">
            Payment status will remain <strong>Pending</strong> until the Super Admin verifies and
            approves it.
          </Alert>

          {error && <Alert variant="error">{error}</Alert>}

          <div className="grid grid-cols-3 gap-2.5">
            <Button
              variant="secondary"
              size="lg"
              disabled={saving}
              onClick={() => setStep('details')}
              icon={<ArrowLeft className="w-4 h-4" />}
            >
              Back
            </Button>
            <Button
              variant="positive"
              size="lg"
              disabled={saving}
              onClick={() => void persistContribution('pending')}
              className="col-span-2"
            >
              {saving ? 'Submitting...' : 'I Have Paid'}
            </Button>
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
