import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Banknote, Check, Copy, ExternalLink, QrCode } from 'lucide-react';
import {
  Alert,
  BottomSheet,
  Button,
  ButtonLink,
  Card,
  InputField,
  SegmentedTabs,
  SelectField,
} from '../design-system';
import { saveContribution, savePaymentRequest } from '../lib/api';
import { formatINR, todayISO } from '../lib/format';
import type { Contribution, PaymentMode, PaymentRequest, Profile } from '../types/database';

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
  isAdminDirect?: boolean;
  editingContribution?: Contribution | null;
  editingRequest?: PaymentRequest | null;
  onSaved: () => Promise<void>;
}

export function ContributionModal({
  open,
  onClose,
  eventId,
  targetUserId,
  defaultContributorName,
  memberOptions,
  isAdminDirect = false,
  editingContribution = null,
  editingRequest = null,
  onSaved,
}: ContributionModalProps) {
  const [step, setStep] = useState<'details' | 'qr'>('details');
  const [selectedUserId, setSelectedUserId] = useState(targetUserId);
  const [amount, setAmount] = useState('');
  const [contributorName, setContributorName] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('UPI');
  const [transactionRef, setTransactionRef] = useState('');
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

    if (editingContribution) {
      setSelectedUserId(editingContribution.user_id);
      setAmount(String(editingContribution.amount));
      setContributorName(editingContribution.contributor_name || defaultContributorName);
      setPaymentMode(editingContribution.payment_mode || 'UPI');
      setTransactionRef(editingContribution.transaction_ref || '');
      setContributedOn(editingContribution.contributed_on || todayISO());
      setNote(editingContribution.note || '');
    } else if (editingRequest) {
      setSelectedUserId(editingRequest.user_id);
      setAmount(String(editingRequest.amount));
      setContributorName(editingRequest.contributor_name || defaultContributorName);
      setPaymentMode(editingRequest.payment_mode === 'Cash' ? 'Cash' : 'UPI');
      setTransactionRef(editingRequest.transaction_ref || '');
      setContributedOn(editingRequest.paid_on || todayISO());
      setNote(editingRequest.note || '');
    } else {
      const initialMember = memberOptions?.[0];
      setSelectedUserId(initialMember?.id ?? targetUserId);
      setAmount('');
      setContributorName(initialMember?.name ?? defaultContributorName);
      setPaymentMode('UPI');
      setTransactionRef('');
      setContributedOn(todayISO());
      setNote('');
    }
  }, [
    open,
    editingContribution,
    editingRequest,
    defaultContributorName,
    targetUserId,
    memberOptions,
  ]);

  const numericAmount = Number(amount);
  const isEditing = Boolean(editingContribution || editingRequest);
  const isOnlineMemberPayment = !isAdminDirect && !editingContribution && paymentMode === 'UPI';

  const submitEntry = async () => {
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Please enter a valid amount greater than 0.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (isAdminDirect && !editingRequest) {
        await saveContribution({
          id: editingContribution?.id,
          event_id: eventId,
          user_id: editingContribution?.user_id ?? selectedUserId,
          amount: numericAmount,
          contributor_name: contributorName || defaultContributorName,
          payment_mode: paymentMode,
          transaction_ref: transactionRef,
          note,
          contributed_on: contributedOn,
        });
      } else {
        await savePaymentRequest({
          id: editingRequest?.id,
          event_id: eventId,
          user_id: editingRequest?.user_id ?? selectedUserId,
          amount: numericAmount,
          contributor_name: contributorName || defaultContributorName,
          payment_mode: paymentMode === 'Cash' ? 'Cash' : 'UPI',
          transaction_ref: paymentMode === 'Cash' ? '' : transactionRef,
          note,
          paid_on: contributedOn,
        });
      }

      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save payment.');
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

    if (isOnlineMemberPayment && !editingRequest) {
      setStep('qr');
      return;
    }

    await submitEntry();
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

  const memberPaymentChannel: 'UPI' | 'Cash' = paymentMode === 'Cash' ? 'Cash' : 'UPI';

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={
        step === 'qr'
          ? 'Scan & Pay via QR'
          : editingRequest
          ? 'Edit Pending Payment'
          : editingContribution
          ? 'Edit Contribution'
          : isAdminDirect
          ? 'Record Contribution'
          : 'Add Contribution'
      }
      subtitle={
        step === 'qr'
          ? 'Scan the QR code below and submit for Admin approval'
          : isAdminDirect
          ? 'Directly record an approved contribution for this event'
          : 'Choose Online (QR) or Cash payment'
      }
    >
      {step === 'details' ? (
        <form onSubmit={handleDetailsSubmit} className="space-y-4">
          {!isEditing && memberOptions && memberOptions.length > 0 && (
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

          {!isAdminDirect && !editingContribution && (
            <div>
              <p className="block text-xs font-bold text-ink uppercase tracking-wide mb-1.5">
                Payment Method
              </p>
              <SegmentedTabs
                value={memberPaymentChannel}
                onChange={(next) => setPaymentMode(next)}
                options={[
                  {
                    value: 'UPI',
                    label: 'Online (QR)',
                    icon: <QrCode className="w-3.5 h-3.5" />,
                  },
                  {
                    value: 'Cash',
                    label: 'Cash',
                    icon: <Banknote className="w-3.5 h-3.5" />,
                  },
                ]}
              />
            </div>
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

          <div className={`grid ${isAdminDirect ? 'grid-cols-2' : 'grid-cols-1'} gap-3`}>
            {isAdminDirect && (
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

          {(isEditing || isAdminDirect) && paymentMode !== 'Cash' && (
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

          {!isAdminDirect && !editingContribution && (
            <Alert
              variant="info"
              icon={
                paymentMode === 'Cash' ? (
                  <Banknote className="w-4 h-4 text-ink" />
                ) : (
                  <QrCode className="w-4 h-4 text-ink" />
                )
              }
            >
              {paymentMode === 'Cash' ? (
                <>
                  Cash payments stay <strong>Pending</strong> and are recorded in your contributions
                  once the Super Admin confirms receipt.
                </>
              ) : (
                <>
                  Next step opens the payment QR code. After paying, your request stays{' '}
                  <strong>Pending</strong> until the Super Admin approves it.
                </>
              )}
            </Alert>
          )}

          {error && <Alert variant="error">{error}</Alert>}

          <div className="space-y-2">
            <Button
              type="submit"
              variant={isOnlineMemberPayment && !editingRequest ? 'primary' : 'positive'}
              size="lg"
              fullWidth
              disabled={saving}
              icon={
                isOnlineMemberPayment && !editingRequest ? (
                  <QrCode className="w-4 h-4" />
                ) : undefined
              }
            >
              {saving
                ? 'Saving...'
                : isOnlineMemberPayment && !editingRequest
                ? 'Proceed to Pay (Show QR)'
                : isEditing
                ? 'Update Entry'
                : paymentMode === 'Cash' && !isAdminDirect
                ? 'Submit Cash Payment'
                : 'Save Contribution'}
            </Button>

            {editingRequest && paymentMode === 'UPI' && (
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
          </Card>

          <Card padding="md" className="flex flex-col items-center">
            <img
              src="/upi-qr.jpg"
              alt="UPI Payment QR Code"
              className="w-56 max-w-full aspect-square object-contain"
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
                icon={
                  copied ? (
                    <Check className="w-3.5 h-3.5 text-positive" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )
                }
              >
                {copied ? 'Copied' : 'Copy UPI'}
              </Button>
            </div>
          </Card>

          <ButtonLink
            href={upiDeepLink}
            variant="outline"
            size="md"
            fullWidth
            icon={<ExternalLink className="w-3.5 h-3.5" />}
          >
            Open UPI App on This Phone
          </ButtonLink>

          <InputField
            label="UPI Transaction ID / UTR (Optional)"
            type="text"
            placeholder="Paste 12-digit UTR after paying"
            value={transactionRef}
            onChange={(e) => setTransactionRef(e.target.value)}
          />

          <Alert variant="neutral">
            Status stays <strong>Pending</strong>. Your contribution will be recorded for this event
            only after the Super Admin approves it.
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
              onClick={() => void submitEntry()}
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
