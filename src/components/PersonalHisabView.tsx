import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Clock,
  Lock,
  Pencil,
  Plus,
  Receipt,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmInline,
  EmptyState,
  IconBox,
  IconButton,
  ProgressBar,
  SegmentedTabs,
  StatBox,
} from '../design-system';
import {
  deleteContribution,
  deleteExpense,
  deletePaymentRequest,
  reviewPaymentRequest,
} from '../lib/api';
import { formatDateRange, formatINR, formatShortDate } from '../lib/format';
import {
  EXPENSE_CATEGORIES,
  type AnnualEvent,
  type ApprovalStatus,
  type Contribution,
  type Expense,
  type PaymentRequest,
  type Profile,
} from '../types/database';
import { ContributionModal } from './ContributionModal';
import { ExpenseModal } from './ExpenseModal';

export type LedgerSection = 'all' | 'contro' | 'expenses';

interface PersonalHisabViewProps {
  event: AnnualEvent;
  ownerProfile: Profile;
  contributions: Contribution[];
  paymentRequests: PaymentRequest[];
  expenses: Expense[];
  canEdit: boolean;
  isSuperAdminView?: boolean;
  initialSection?: LedgerSection;
  hideSectionTabs?: boolean;
  onRefresh: () => Promise<void>;
}

type TimelineItem =
  | { kind: 'contro'; date: string; createdAt: string; data: Contribution }
  | { kind: 'expense'; date: string; createdAt: string; data: Expense };

export function PersonalHisabView({
  event,
  ownerProfile,
  contributions,
  paymentRequests,
  expenses,
  canEdit,
  isSuperAdminView = false,
  initialSection = 'all',
  hideSectionTabs = false,
  onRefresh,
}: PersonalHisabViewProps) {
  const [section, setSection] = useState<LedgerSection>(initialSection);
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [controModalOpen, setControModalOpen] = useState(false);
  const [editingContro, setEditingContro] = useState<Contribution | null>(null);
  const [editingRequest, setEditingRequest] = useState<PaymentRequest | null>(null);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const activeSection = hideSectionTabs ? initialSection : section;

  const openRequests = useMemo(
    () => paymentRequests.filter((r) => r.status !== 'approved'),
    [paymentRequests]
  );

  const pendingRequests = useMemo(
    () => paymentRequests.filter((r) => r.status === 'pending'),
    [paymentRequests]
  );

  const totals = useMemo(() => {
    const totalContro = contributions.reduce((sum, item) => sum + item.amount, 0);
    const pendingAmount = pendingRequests.reduce((sum, item) => sum + item.amount, 0);
    const totalSpent = expenses.reduce((sum, item) => sum + item.amount, 0);
    const balance = totalContro - totalSpent;
    const spentPct = totalContro > 0 ? Math.round((totalSpent / totalContro) * 100) : 0;
    return {
      totalContro,
      pendingAmount,
      pendingCount: pendingRequests.length,
      totalSpent,
      balance,
      spentPct,
    };
  }, [contributions, pendingRequests, expenses]);

  const filteredExpenses = useMemo(() => {
    if (categoryFilter === 'All') return expenses;
    return expenses.filter((item) => item.category === categoryFilter);
  }, [expenses, categoryFilter]);

  const filteredExpenseTotal = useMemo(
    () => filteredExpenses.reduce((sum, item) => sum + item.amount, 0),
    [filteredExpenses]
  );

  const timeline = useMemo<TimelineItem[]>(() => {
    const items: TimelineItem[] = [
      ...contributions.map((c) => ({
        kind: 'contro' as const,
        date: c.contributed_on,
        createdAt: c.created_at,
        data: c,
      })),
      ...filteredExpenses.map((ex) => ({
        kind: 'expense' as const,
        date: ex.spent_on,
        createdAt: ex.created_at,
        data: ex,
      })),
    ];

    return items.sort((a, b) => {
      const dateCompare = b.date.localeCompare(a.date);
      if (dateCompare !== 0) return dateCompare;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [contributions, filteredExpenses]);

  const handleDeleteContro = async (id: string) => {
    setDeletingId(id);
    setActionError(null);
    try {
      await deleteContribution(id);
      setConfirmDeleteId(null);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete contribution.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteRequest = async (id: string) => {
    setDeletingId(id);
    setActionError(null);
    try {
      await deletePaymentRequest(id);
      setConfirmDeleteId(null);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete payment request.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleReviewRequest = async (id: string, status: ApprovalStatus) => {
    setReviewingId(id);
    setActionError(null);
    try {
      await reviewPaymentRequest(id, status);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to review payment request.');
    } finally {
      setReviewingId(null);
    }
  };

  const handleDeleteExpense = async (id: string) => {
    setDeletingId(id);
    setActionError(null);
    try {
      await deleteExpense(id);
      setConfirmDeleteId(null);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete expense.');
    } finally {
      setDeletingId(null);
    }
  };

  const isOverspent = totals.balance < 0;
  const usedCategoriesCount = useMemo(
    () => new Set(expenses.map((item) => item.category)).size,
    [expenses]
  );

  return (
    <div className="space-y-4">
      <Card variant="primary" padding="lg">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              {activeSection === 'contro'
                ? isSuperAdminView
                  ? `${ownerProfile.name} — Contributions`
                  : 'Contributions'
                : activeSection === 'expenses'
                ? isSuperAdminView
                  ? `${ownerProfile.name} — Expenses`
                  : 'Expenses'
                : isSuperAdminView
                ? `${ownerProfile.name} — Entries`
                : 'Contribution & Expense Summary'}
            </p>
            <p className="text-xs text-slate-400">
              {event.title} • {formatDateRange(event.start_date, event.end_date)}
            </p>
          </div>
          <Badge variant="dark-surface">
            {event.status === 'active' ? 'Active' : 'Closed'}
          </Badge>
        </div>

        {activeSection === 'contro' && (
          <>
            <div className="mb-4">
              <p className="text-xs text-slate-400 font-medium">Recorded Contributions</p>
              <p className="text-3xl font-extrabold font-mono-num tracking-tight mt-0.5 text-white">
                {formatINR(totals.totalContro)}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <StatBox
                label="Recorded"
                value={String(contributions.length)}
                icon={<ArrowDownLeft className="w-3.5 h-3.5" />}
                tone="positive"
              />
              <StatBox
                label={`Pending (${totals.pendingCount})`}
                value={formatINR(totals.pendingAmount)}
                icon={<Clock className="w-3.5 h-3.5" />}
                tone="neutral"
              />
            </div>
          </>
        )}

        {activeSection === 'expenses' && (
          <>
            <div className="mb-4">
              <p className="text-xs text-slate-400 font-medium">
                {categoryFilter === 'All' ? 'Total Spent' : `${categoryFilter} Spent`}
              </p>
              <p className="text-3xl font-extrabold font-mono-num tracking-tight mt-0.5 text-white">
                {formatINR(categoryFilter === 'All' ? totals.totalSpent : filteredExpenseTotal)}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <StatBox
                label="Items"
                value={String(filteredExpenses.length)}
                icon={<ArrowUpRight className="w-3.5 h-3.5" />}
                tone="negative"
              />
              <StatBox label="Categories" value={String(usedCategoriesCount)} tone="neutral" />
            </div>
          </>
        )}

        {activeSection === 'all' && (
          <>
            <div className="mb-4">
              <p className="text-xs text-slate-400 font-medium">
                {isOverspent ? 'Overspent By' : 'Remaining Balance'}
              </p>
              <p
                className={`text-3xl font-extrabold font-mono-num tracking-tight mt-0.5 ${
                  isOverspent ? 'text-rose-400' : 'text-white'
                }`}
              >
                {formatINR(Math.abs(totals.balance))}
              </p>
            </div>

            <div className="mb-4">
              <div className="flex justify-between text-[11px] text-slate-400 mb-1.5">
                <span>Contribution Used</span>
                <span className="font-mono-num font-semibold text-slate-200">
                  {totals.spentPct}%
                </span>
              </div>
              <ProgressBar percent={totals.spentPct} over={isOverspent} trackTone="dark" />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <StatBox
                label="Total Contributed"
                value={formatINR(totals.totalContro)}
                icon={<ArrowDownLeft className="w-3.5 h-3.5" />}
                tone="positive"
              />
              <StatBox
                label="Total Spent"
                value={formatINR(totals.totalSpent)}
                icon={<ArrowUpRight className="w-3.5 h-3.5" />}
                tone="negative"
              />
            </div>
          </>
        )}
      </Card>

      {activeSection !== 'expenses' && totals.pendingCount > 0 && (
        <Alert variant="neutral" icon={<Clock className="w-4 h-4 text-ink" />}>
          <strong>{formatINR(totals.pendingAmount)}</strong> ({totals.pendingCount} payment
          {totals.pendingCount > 1 ? 's' : ''}) pending Admin approval. It will be recorded in
          contributions once approved.
        </Alert>
      )}

      {!canEdit && (
        <Alert variant="neutral" icon={<Lock className="w-4 h-4" />}>
          This annual event is closed by the Super Admin. Entries are read-only.
        </Alert>
      )}

      {canEdit && activeSection === 'contro' && (
        <Button
          variant="positive"
          size="md"
          fullWidth
          icon={<Plus className="w-4 h-4 stroke-[2.5]" />}
          onClick={() => {
            setEditingContro(null);
            setEditingRequest(null);
            setControModalOpen(true);
          }}
        >
          Add Contribution
        </Button>
      )}

      {canEdit && activeSection === 'expenses' && (
        <Button
          variant="primary"
          size="md"
          fullWidth
          icon={<Plus className="w-4 h-4 stroke-[2.5]" />}
          onClick={() => {
            setEditingExpense(null);
            setExpenseModalOpen(true);
          }}
        >
          Add Expense
        </Button>
      )}

      {canEdit && activeSection === 'all' && (
        <div className="grid grid-cols-2 gap-3">
          <Button
            variant="positive"
            size="md"
            icon={<Plus className="w-4 h-4 stroke-[2.5]" />}
            onClick={() => {
              setEditingContro(null);
              setEditingRequest(null);
              setControModalOpen(true);
            }}
          >
            Add Contribution
          </Button>
          <Button
            variant="outline"
            size="md"
            icon={<Plus className="w-4 h-4 stroke-[2.5]" />}
            onClick={() => {
              setEditingExpense(null);
              setExpenseModalOpen(true);
            }}
          >
            Add Expense
          </Button>
        </div>
      )}

      {actionError && <Alert variant="error">{actionError}</Alert>}

      {!hideSectionTabs && (
        <SegmentedTabs
          value={activeSection}
          onChange={setSection}
          options={[
            { value: 'all', label: `All (${contributions.length + expenses.length})` },
            {
              value: 'contro',
              label: `Contributions (${contributions.length})`,
              activeTone: 'positive',
            },
            { value: 'expenses', label: `Expenses (${expenses.length})`, activeTone: 'negative' },
          ]}
        />
      )}

      {(activeSection === 'expenses' || activeSection === 'all') && expenses.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {['All', ...EXPENSE_CATEGORIES].map((cat) => (
            <Button
              key={cat}
              variant={categoryFilter === cat ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setCategoryFilter(cat)}
              className="shrink-0 rounded-lg"
            >
              {cat}
            </Button>
          ))}
        </div>
      )}

      <div className="space-y-4">
        {activeSection === 'contro' && (
          <>
            {openRequests.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  Payment Requests ({openRequests.length})
                </h3>
                {openRequests.map((req) => (
                  <PaymentRequestRow
                    key={req.id}
                    item={req}
                    canEdit={canEdit}
                    canReview={isSuperAdminView}
                    reviewing={reviewingId === req.id}
                    onReview={(status) => handleReviewRequest(req.id, status)}
                    confirmDelete={confirmDeleteId === `req-${req.id}`}
                    deleting={deletingId === req.id}
                    onRequestDelete={() => setConfirmDeleteId(`req-${req.id}`)}
                    onCancelDelete={() => setConfirmDeleteId(null)}
                    onConfirmDelete={() => handleDeleteRequest(req.id)}
                    onEdit={() => {
                      setEditingContro(null);
                      setEditingRequest(req);
                      setControModalOpen(true);
                    }}
                  />
                ))}
              </div>
            )}

            <div className="space-y-2.5">
              {openRequests.length > 0 && (
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
                  <Wallet className="w-3.5 h-3.5" />
                  Recorded Contributions ({contributions.length})
                </h3>
              )}
              {contributions.length === 0 ? (
                <EmptyState
                  icon={<Wallet className="w-6 h-6 text-positive" />}
                  title="No recorded contributions yet"
                  description="Tap 'Add Contribution' to pay via UPI QR. Payments appear here once approved by the Super Admin."
                />
              ) : (
                contributions.map((item) => (
                  <ContributionRow
                    key={item.id}
                    item={item}
                    canEdit={canEdit && isSuperAdminView}
                    confirmDelete={confirmDeleteId === `c-${item.id}`}
                    deleting={deletingId === item.id}
                    onRequestDelete={() => setConfirmDeleteId(`c-${item.id}`)}
                    onCancelDelete={() => setConfirmDeleteId(null)}
                    onConfirmDelete={() => handleDeleteContro(item.id)}
                    onEdit={() => {
                      setEditingRequest(null);
                      setEditingContro(item);
                      setControModalOpen(true);
                    }}
                  />
                ))
              )}
            </div>
          </>
        )}

        {activeSection === 'expenses' && (
          <div className="space-y-2.5">
            {filteredExpenses.length === 0 ? (
              <EmptyState
                icon={<Receipt className="w-6 h-6 text-negative" />}
                title={
                  categoryFilter === 'All'
                    ? 'No expenses listed yet'
                    : `No expenses in ${categoryFilter}`
                }
                description="Tap 'Add Expense' to list items spent for this event."
              />
            ) : (
              filteredExpenses.map((item) => (
                <ExpenseRow
                  key={item.id}
                  item={item}
                  canEdit={canEdit}
                  confirmDelete={confirmDeleteId === `e-${item.id}`}
                  deleting={deletingId === item.id}
                  onRequestDelete={() => setConfirmDeleteId(`e-${item.id}`)}
                  onCancelDelete={() => setConfirmDeleteId(null)}
                  onConfirmDelete={() => handleDeleteExpense(item.id)}
                  onEdit={() => {
                    setEditingExpense(item);
                    setExpenseModalOpen(true);
                  }}
                />
              ))
            )}
          </div>
        )}

        {activeSection === 'all' && (
          <>
            {openRequests.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  Pending Payment Requests ({openRequests.length})
                </h3>
                {openRequests.map((req) => (
                  <PaymentRequestRow
                    key={req.id}
                    item={req}
                    canEdit={canEdit}
                    canReview={isSuperAdminView}
                    reviewing={reviewingId === req.id}
                    onReview={(status) => handleReviewRequest(req.id, status)}
                    confirmDelete={confirmDeleteId === `req-${req.id}`}
                    deleting={deletingId === req.id}
                    onRequestDelete={() => setConfirmDeleteId(`req-${req.id}`)}
                    onCancelDelete={() => setConfirmDeleteId(null)}
                    onConfirmDelete={() => handleDeleteRequest(req.id)}
                    onEdit={() => {
                      setEditingContro(null);
                      setEditingRequest(req);
                      setControModalOpen(true);
                    }}
                  />
                ))}
              </div>
            )}

            <div className="space-y-2.5">
              {timeline.length === 0 ? (
                <EmptyState
                  icon={<Wallet className="w-6 h-6 text-ink" />}
                  title="No recorded entries for this event yet"
                  description="Contributions appear here after Admin approval. You can also list your Expenses."
                />
              ) : (
                timeline.map((entry) =>
                  entry.kind === 'contro' ? (
                    <ContributionRow
                      key={`c-${entry.data.id}`}
                      item={entry.data}
                      canEdit={canEdit && isSuperAdminView}
                      confirmDelete={confirmDeleteId === `c-${entry.data.id}`}
                      deleting={deletingId === entry.data.id}
                      onRequestDelete={() => setConfirmDeleteId(`c-${entry.data.id}`)}
                      onCancelDelete={() => setConfirmDeleteId(null)}
                      onConfirmDelete={() => handleDeleteContro(entry.data.id)}
                      onEdit={() => {
                        setEditingRequest(null);
                        setEditingContro(entry.data);
                        setControModalOpen(true);
                      }}
                    />
                  ) : (
                    <ExpenseRow
                      key={`e-${entry.data.id}`}
                      item={entry.data}
                      canEdit={canEdit}
                      confirmDelete={confirmDeleteId === `e-${entry.data.id}`}
                      deleting={deletingId === entry.data.id}
                      onRequestDelete={() => setConfirmDeleteId(`e-${entry.data.id}`)}
                      onCancelDelete={() => setConfirmDeleteId(null)}
                      onConfirmDelete={() => handleDeleteExpense(entry.data.id)}
                      onEdit={() => {
                        setEditingExpense(entry.data);
                        setExpenseModalOpen(true);
                      }}
                    />
                  )
                )
              )}
            </div>
          </>
        )}
      </div>

      <ContributionModal
        open={controModalOpen}
        onClose={() => setControModalOpen(false)}
        eventId={event.id}
        targetUserId={ownerProfile.id}
        defaultContributorName={ownerProfile.name}
        isAdminDirect={isSuperAdminView}
        editingContribution={editingContro}
        editingRequest={editingRequest}
        onSaved={onRefresh}
      />

      <ExpenseModal
        open={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        eventId={event.id}
        targetUserId={ownerProfile.id}
        defaultSpentBy={ownerProfile.name}
        editing={editingExpense}
        onSaved={onRefresh}
      />
    </div>
  );
}

export function PaymentRequestRow({
  item,
  memberTag,
  canEdit,
  canReview = false,
  reviewing = false,
  onReview,
  confirmDelete,
  deleting,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  onEdit,
}: {
  item: PaymentRequest;
  memberTag?: string;
  canEdit: boolean;
  canReview?: boolean;
  reviewing?: boolean;
  onReview?: (status: ApprovalStatus) => void;
  confirmDelete: boolean;
  deleting: boolean;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
  onEdit: () => void;
}) {
  const isRejected = item.status === 'rejected';
  return (
    <Card padding="sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <IconBox variant={isRejected ? 'negative' : 'secondary'} size="md">
            <Clock className="w-5 h-5" />
          </IconBox>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-sm font-bold text-ink truncate">
                {item.contributor_name || 'Payment'}
              </span>
              <Badge variant={isRejected ? 'negative' : 'primary'}>
                {isRejected ? 'Rejected' : 'Pending'}
              </Badge>
              <Badge variant="secondary">{item.payment_mode}</Badge>
            </div>
            <p className="text-xs text-ink-muted mt-0.5">
              {memberTag ? `${memberTag} • ` : ''}
              {formatShortDate(item.paid_on)}
            </p>
            {item.transaction_ref && (
              <p className="text-[11px] font-mono-num text-ink-muted mt-1">
                UTR / Ref: {item.transaction_ref}
              </p>
            )}
            {item.note && <p className="text-xs text-ink-muted mt-1">{item.note}</p>}
          </div>
        </div>

        <div className="text-right shrink-0">
          <p
            className={`text-base font-extrabold font-mono-num ${
              isRejected ? 'text-negative line-through' : 'text-ink'
            }`}
          >
            +{formatINR(item.amount)}
          </p>
          {canEdit && !confirmDelete && (
            <div className="flex items-center justify-end gap-1 mt-1.5">
              <IconButton variant="secondary" size="sm" onClick={onEdit} aria-label="Edit payment">
                <Pencil className="w-3.5 h-3.5" />
              </IconButton>
              <IconButton
                variant="danger"
                size="sm"
                onClick={onRequestDelete}
                aria-label="Delete payment"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </IconButton>
            </div>
          )}
        </div>
      </div>

      {canReview && onReview && (
        <div className="mt-3 pt-2.5 border-t border-border flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-ink-muted">
            {isRejected ? 'Payment rejected' : 'Awaiting admin approval'}
          </span>
          <div className="flex items-center gap-1.5">
            {!isRejected && (
              <Button
                variant="danger"
                size="sm"
                disabled={reviewing}
                onClick={() => onReview('rejected')}
                icon={<X className="w-3.5 h-3.5" />}
              >
                Reject
              </Button>
            )}
            <Button
              variant="positive"
              size="sm"
              disabled={reviewing}
              onClick={() => onReview('approved')}
              icon={<Check className="w-3.5 h-3.5" />}
            >
              Approve
            </Button>
          </div>
        </div>
      )}

      {canEdit && confirmDelete && (
        <ConfirmInline
          prompt="Remove this payment request?"
          busy={deleting}
          onCancel={onCancelDelete}
          onConfirm={onConfirmDelete}
        />
      )}
    </Card>
  );
}

export function ContributionRow({
  item,
  memberTag,
  canEdit,
  confirmDelete,
  deleting,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  onEdit,
}: {
  item: Contribution;
  memberTag?: string;
  canEdit: boolean;
  confirmDelete: boolean;
  deleting: boolean;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
  onEdit: () => void;
}) {
  return (
    <Card padding="sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <IconBox variant="positive" size="md">
            <ArrowDownLeft className="w-5 h-5" />
          </IconBox>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-sm font-bold text-ink truncate">
                {item.contributor_name || 'Contribution'}
              </span>
              <Badge variant="positive">Approved</Badge>
              <Badge variant="secondary">{item.payment_mode}</Badge>
            </div>
            <p className="text-xs text-ink-muted mt-0.5">
              {memberTag ? `${memberTag} • ` : ''}
              {formatShortDate(item.contributed_on)}
            </p>
            {item.transaction_ref && (
              <p className="text-[11px] font-mono-num text-ink-muted mt-1">
                UTR / Ref: {item.transaction_ref}
              </p>
            )}
            {item.note && <p className="text-xs text-ink-muted mt-1">{item.note}</p>}
          </div>
        </div>

        <div className="text-right shrink-0">
          <p className="text-base font-extrabold font-mono-num text-positive">
            +{formatINR(item.amount)}
          </p>
          {canEdit && !confirmDelete && (
            <div className="flex items-center justify-end gap-1 mt-1.5">
              <IconButton
                variant="secondary"
                size="sm"
                onClick={onEdit}
                aria-label="Edit contribution"
              >
                <Pencil className="w-3.5 h-3.5" />
              </IconButton>
              <IconButton
                variant="danger"
                size="sm"
                onClick={onRequestDelete}
                aria-label="Delete contribution"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </IconButton>
            </div>
          )}
        </div>
      </div>

      {canEdit && confirmDelete && (
        <ConfirmInline
          prompt="Delete this recorded contribution?"
          busy={deleting}
          onCancel={onCancelDelete}
          onConfirm={onConfirmDelete}
        />
      )}
    </Card>
  );
}

export function ExpenseRow({
  item,
  memberTag,
  canEdit,
  confirmDelete,
  deleting,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  onEdit,
}: {
  item: Expense;
  memberTag?: string;
  canEdit: boolean;
  confirmDelete: boolean;
  deleting: boolean;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
  onEdit: () => void;
}) {
  return (
    <Card padding="sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <IconBox variant="negative" size="md">
            <ArrowUpRight className="w-5 h-5" />
          </IconBox>
          <div className="min-w-0">
            <p className="text-sm font-bold text-ink break-words">{item.title}</p>
            <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
              <Badge variant="secondary">{item.category}</Badge>
              <span className="text-xs text-ink-muted">{formatShortDate(item.spent_on)}</span>
            </div>
            {(memberTag || item.spent_by) && (
              <p className="text-[11px] text-ink-muted mt-1">
                {memberTag ? `${memberTag} • ` : ''}
                {item.spent_by ? `Spent by: ${item.spent_by}` : ''}
              </p>
            )}
            {item.note && <p className="text-xs text-ink-muted mt-1">{item.note}</p>}
          </div>
        </div>

        <div className="text-right shrink-0">
          <p className="text-base font-extrabold font-mono-num text-negative">
            -{formatINR(item.amount)}
          </p>
          {canEdit && !confirmDelete && (
            <div className="flex items-center justify-end gap-1 mt-1.5">
              <IconButton variant="secondary" size="sm" onClick={onEdit} aria-label="Edit expense">
                <Pencil className="w-3.5 h-3.5" />
              </IconButton>
              <IconButton
                variant="danger"
                size="sm"
                onClick={onRequestDelete}
                aria-label="Delete expense"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </IconButton>
            </div>
          )}
        </div>
      </div>

      {canEdit && confirmDelete && (
        <ConfirmInline
          prompt="Delete this expense?"
          busy={deleting}
          onCancel={onCancelDelete}
          onConfirm={onConfirmDelete}
        />
      )}
    </Card>
  );
}
