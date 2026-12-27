import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, Check, Copy, ExternalLink, QrCode, User, Users } from 'lucide-react';
import {
  Alert,
  BottomSheet,
  Button,
  ButtonLink,
  Card,
  Collapsible,
  InputField,
  SegmentedTabs,
  SelectField,
} from '../design-system';
import { saveContribution, savePaymentRequest } from '../lib/api';
import { formatINR, formatShortDate, todayISO } from '../lib/format';
import type { Contribution, PaymentMode, PaymentRequest, Profile } from '../types/database';

const UPI_ID = 'yamzaidi@ptyes';
const UPI_PAYEE_NAME = 'SYED ABBAS MUTTAQI ZAIDI';
const PAYMENT_MODES: PaymentMode[] = ['UPI', 'Cash', 'Bank Transfer', 'Other'];
const QUICK_AMOUNTS = [500, 1000, 2000, 5000] as const;

interface ContributionModalProps {
  open: boolean;
  onClose: () => void;
  eventId: string;
  targetUserId: string;
  defaultContributorName: string;
  memberOptions?: Profile[];
  contributions?: Contribution[];
  paymentRequests?: PaymentRequest[];
  isAdminDirect?: boolean;
  editingContribution?: Contribution | null;
  onSaved: () => Promise<void>;
}

function isSelfEntryName(entryName: string | null | undefined, expectedSelfName: string) {
  const normalizedEntry = (entryName ?? '').trim().toLowerCase();
  const normalizedSelf = expectedSelfName.trim().toLowerCase();
  return !normalizedEntry || (normalizedSelf.length > 0 && normalizedEntry === normalizedSelf);
}

export function ContributionModal({
  open,
  onClose,
  eventId,
  targetUserId,
  defaultContributorName,
  memberOptions,
  contributions = [],
  paymentRequests = [],
  isAdminDirect = false,
  editingContribution = null,
  onSaved,
}: ContributionModalProps) {
  const [step, setStep] = useState<'details' | 'qr'>('details');
  const [selectedUserId, setSelectedUserId] = useState(targetUserId);
  const [amount, setAmount] = useState('');
  const [source, setSource] = useState<'self' | 'from'>('self');
  const [fromName, setFromName] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('UPI');
  const [contributedOn, setContributedOn] = useState(todayISO());
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wasOpenRef = useRef(false);

  const selectedMember = memberOptions?.find((m) => m.id === selectedUserId);
  const selfName = selectedMember?.name ?? defaultContributorName;

  const hasSelfContributionForUser = useCallback(
    (userId: string, expectedSelfName: string) => {
      const hasApprovedSelf = contributions.some(
        (c) =>
          c.event_id === eventId &&
          c.user_id === userId &&
          isSelfEntryName(c.contributor_name, expectedSelfName)
      );
      if (hasApprovedSelf) return true;
      return paymentRequests.some(
        (r) =>
          r.event_id === eventId &&
          r.user_id === userId &&
          r.status !== 'rejected' &&
          isSelfEntryName(r.contributor_name, expectedSelfName)
      );
    },
    [contributions, paymentRequests, eventId]
  );

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;

    setStep('details');
    setCopied(false);
    setError(null);
    setShowMoreDetails(false);

    if (editingContribution) {
      setSelectedUserId(editingContribution.user_id);
      setAmount(String(editingContribution.amount));
      const matchedMember = memberOptions?.find((m) => m.id === editingContribution.user_id);
      const expectedSelf = matchedMember?.name ?? defaultContributorName;
      const existingName = (editingContribution.contributor_name || '').trim();
      if (existingName && !isSelfEntryName(existingName, expectedSelf)) {
        setSource('from');
        setFromName(existingName);
      } else {
        setSource('self');
        setFromName('');
      }
      setPaymentMode(editingContribution.payment_mode || 'UPI');
      setContributedOn(editingContribution.contributed_on || todayISO());
    } else {
      const initialMember = memberOptions?.[0];
      const initialUserId = initialMember?.id ?? targetUserId;
      const initialSelfName = initialMember?.name ?? defaultContributorName;
      setSelectedUserId(initialUserId);
      setAmount('');
      setSource(hasSelfContributionForUser(initialUserId, initialSelfName) ? 'from' : 'self');
      setFromName('');
      setPaymentMode('UPI');
      setContributedOn(todayISO());
    }
  }, [
    open,
    editingContribution,
    defaultContributorName,
    targetUserId,
    memberOptions,
    hasSelfContributionForUser,
  ]);

  const numericAmount = Number(amount);
  const isEditing = Boolean(editingContribution);
  const isOnlineMemberPayment = !isAdminDirect && !editingContribution && paymentMode === 'UPI';
  const resolvedContributorName = source === 'from' ? fromName.trim() : selfName;

  const submitEntry = async () => {
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Please enter a valid amount greater than 0.');
      return;
    }
    if (source === 'from' && !fromName.trim()) {
      setError("Please enter the person's name.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (isAdminDirect) {
        await saveContribution({
          id: editingContribution?.id,
          event_id: eventId,
          user_id: editingContribution?.user_id ?? selectedUserId,
          amount: numericAmount,
          contributor_name: resolvedContributorName,
          payment_mode: paymentMode,
          transaction_ref: editingContribution?.transaction_ref ?? '',
          note: editingContribution?.note ?? '',
          contributed_on: contributedOn,
        });
      } else {
        await savePaymentRequest({
          event_id: eventId,
          user_id: selectedUserId,
          amount: numericAmount,
          contributor_name: resolvedContributorName,
          payment_mode: paymentMode === 'Cash' ? 'Cash' : 'UPI',
          transaction_ref: '',
          note: '',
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
    if (source === 'from' && !fromName.trim()) {
      setError("Please enter the person's name.");
      return;
    }
    setError(null);

    if (isOnlineMemberPayment) {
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
    'AshtarLions Contribution'
  )}`;

  const memberPaymentChannel: 'UPI' | 'Cash' = paymentMode === 'Cash' ? 'Cash' : 'UPI';

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={
        step === 'qr'
          ? 'Scan & Pay via QR'
          : editingContribution
          ? 'Edit Contribution'
          : isAdminDirect
          ? 'Record Contribution'
          : 'Pay / Contribute'
      }
      subtitle={
        step === 'qr'
          ? 'Pay on this QR and tap I Have Paid'
          : isAdminDirect
          ? 'Record an approved contribution for this event'
          : 'Add a Self or From contribution'
      }
    >
      {step === 'details' ? (
        <form onSubmit={handleDetailsSubmit} className="space-y-3">
          {!isEditing && memberOptions && memberOptions.length > 0 && (
            <SelectField
              label="Member"
              value={selectedUserId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedUserId(nextId);
                const nextMember = memberOptions.find((m) => m.id === nextId);
                const nextSelfName = nextMember?.name ?? defaultContributorName;
                setSource(hasSelfContributionForUser(nextId, nextSelfName) ? 'from' : 'self');
                setError(null);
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

          <SegmentedTabs
            value={source}
            onChange={(next) => {
              setSource(next);
              setError(null);
            }}
            options={[
              {
                value: 'self',
                label: 'Self',
                icon: <User className="w-3.5 h-3.5" />,
              },
              {
                value: 'from',
                label: 'From',
                icon: <Users className="w-3.5 h-3.5" />,
              },
            ]}
          />

          {source === 'from' && (
            <InputField
              label="Person Name"
              type="text"
              required
              placeholder="Enter person's name"
              value={fromName}
              onChange={(e) => setFromName(e.target.value)}
            />
          )}

          <div className="space-y-2">
            <InputField
              label="Amount (₹)"
              type="number"
              inputMode="decimal"
              step="any"
              min="1"
              required
              placeholder="Enter amount (e.g. 2000)"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="text-base font-bold font-mono-num"
            />
            {!isEditing && (
              <div className="grid grid-cols-4 gap-1.5">
                {QUICK_AMOUNTS.map((preset) => (
                  <Button
                    key={preset}
                    variant={amount === String(preset) ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => setAmount(String(preset))}
                    className="font-mono-num rounded-lg px-2"
                  >
                    ₹{preset}
                  </Button>
                ))}
              </div>
            )}
          </div>

          {!isAdminDirect ? (
            <>
              <SelectField
                label="Payment Method"
                value={memberPaymentChannel}
                onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                className="font-medium"
              >
                <option value="UPI">Online (QR)</option>
                <option value="Cash">Cash (Pending Admin Approval)</option>
              </SelectField>

              <Collapsible
                title="Details"
                summary={`Date: ${
                  contributedOn === todayISO() ? 'Today' : formatShortDate(contributedOn)
                }`}
                open={showMoreDetails}
                onToggle={() => setShowMoreDetails((prev) => !prev)}
              >
                <InputField
                  label="Date"
                  type="date"
                  required
                  value={contributedOn}
                  onChange={(e) => setContributedOn(e.target.value)}
                />
              </Collapsible>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <SelectField
                label="Mode"
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                className="font-medium"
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
          )}

          {error && <Alert variant="error">{error}</Alert>}

          <Button
            type="submit"
            variant={isOnlineMemberPayment ? 'primary' : 'positive'}
            size="lg"
            fullWidth
            disabled={saving}
            icon={isOnlineMemberPayment ? <QrCode className="w-4 h-4" /> : undefined}
          >
            {saving
              ? 'Saving...'
              : isOnlineMemberPayment
              ? 'Proceed to Pay (QR)'
              : isEditing
              ? 'Update Entry'
              : paymentMode === 'Cash' && !isAdminDirect
              ? 'Submit Cash Payment'
              : 'Save Contribution'}
          </Button>
        </form>
      ) : (
        <div className="space-y-4">
          <Card variant="primary" padding="md" className="text-center rounded-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Amount to Pay
            </p>
            <p className="text-2xl font-extrabold font-mono-num text-white mt-0.5">
              {formatINR(numericAmount)}
            </p>
          </Card>

          <Card padding="md" className="flex flex-col items-center">
            <img
              src="/upi-qr.jpg"
              alt="UPI Payment QR Code"
              className="w-52 max-w-full aspect-square object-contain"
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
                    <Check className="w-3.5 h-3.5 text-positive-ink" />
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

          <Alert variant="neutral">
            Status stays <strong>Pending</strong> until the Super Admin approves your payment.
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
