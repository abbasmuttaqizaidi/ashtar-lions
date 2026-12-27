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
  IconButton,
  ProgressBar,
  SegmentedTabs,
  StatBox,
} from '../design-system';
import { deleteContribution, deleteExpense, reviewContribution } from '../lib/api';
import { formatDateRange, formatINR, formatShortDate } from '../lib/format';
import {
  EXPENSE_CATEGORIES,
  type AnnualEvent,
  type ApprovalStatus,
  type Contribution,
  type Expense,
  type Profile,
} from '../types/database';
import { ContributionModal } from './ContributionModal';
import { ExpenseModal } from './ExpenseModal';

export type LedgerSection = 'all' | 'contro' | 'expenses';

interface PersonalHisabViewProps {
  event: AnnualEvent;
  ownerProfile: Profile;
  contributions: Contribution[];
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
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const activeSection = hideSectionTabs ? initialSection : section;

  const totals = useMemo(() => {
    const approvedContro = contributions
      .filter((c) => c.approval_status === 'approved')
      .reduce((sum, item) => sum + item.amount, 0);
    const pendingContro = contributions
      .filter((c) => c.approval_status === 'pending')
      .reduce((sum, item) => sum + item.amount, 0);
    const approvedCount = contributions.filter((c) => c.approval_status === 'approved').length;
    const pendingCount = contributions.filter((c) => c.approval_status === 'pending').length;
    const totalSpent = expenses.reduce((sum, item) => sum + item.amount, 0);
    const balance = approvedContro - totalSpent;
    const spentPct = approvedContro > 0 ? Math.round((totalSpent / approvedContro) * 100) : 0;
    return {
      approvedContro,
      pendingContro,
      approvedCount,
      pendingCount,
      totalSpent,
      balance,
      spentPct,
    };
  }, [contributions, expenses]);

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
      setActionError(err instanceof Error ? err.message : 'Failed to delete entry.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleReviewContro = async (id: string, status: ApprovalStatus) => {
    setReviewingId(id);
    setActionError(null);
    try {
      await reviewContribution(id, status);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update payment status.');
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
              <p className="text-xs text-slate-400 font-medium">Approved Contributions</p>
              <p className="text-3xl font-extrabold font-mono-num tracking-tight mt-0.5 text-white">
                {formatINR(totals.approvedContro)}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <StatBox
                label="Approved"
                value={String(totals.approvedCount)}
                icon={<ArrowDownLeft className="w-3.5 h-3.5" />}
                tone="positive"
              />
              <StatBox
                label={`Pending (${totals.pendingCount})`}
                value={formatINR(totals.pendingContro)}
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
              <StatBox
                label="Categories"
                value={String(usedCategoriesCount)}
                tone="neutral"
              />
            </div>
          </>
        )}

        {activeSection === 'all' && (
          <>
            <div className="mb-4">
              <p className="text-xs text-slate-400 font-medium">
                {isOverspent ? 'Overspent By' : 'Remaining Balance (Approved)'}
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
                label="Approved Contro"
                value={formatINR(totals.approvedContro)}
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
          <strong>{formatINR(totals.pendingContro)}</strong> ({totals.pendingCount} payment
          {totals.pendingCount > 1 ? 's' : ''}) pending Super Admin approval. Balance updates once
          approved.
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
            { value: 'contro', label: `Contributions (${contributions.length})`, activeTone: 'positive' },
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

      <div className="space-y-2.5">
        {activeSection === 'contro' && (
          <>
            {contributions.length === 0 ? (
              <EmptyState
                icon={<Wallet className="w-6 h-6 text-positive" />}
                title="No contributions added yet"
                description="Tap 'Add Contribution' to pay via UPI QR and submit your payment for admin approval."
              />
            ) : (
              contributions.map((item) => (
                <ContributionRow
                  key={item.id}
                  item={item}
                  canEdit={canEdit && (isSuperAdminView || item.approval_status !== 'approved')}
                  canReview={isSuperAdminView}
                  reviewing={reviewingId === item.id}
                  onReview={(status) => handleReviewContro(item.id, status)}
                  confirmDelete={confirmDeleteId === item.id}
                  deleting={deletingId === item.id}
                  onRequestDelete={() => setConfirmDeleteId(item.id)}
                  onCancelDelete={() => setConfirmDeleteId(null)}
                  onConfirmDelete={() => handleDeleteContro(item.id)}
                  onEdit={() => {
                    setEditingContro(item);
                    setControModalOpen(true);
                  }}
                />
              ))
            )}
          </>
        )}

        {activeSection === 'expenses' && (
          <>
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
                  confirmDelete={confirmDeleteId === item.id}
                  deleting={deletingId === item.id}
                  onRequestDelete={() => setConfirmDeleteId(item.id)}
                  onCancelDelete={() => setConfirmDeleteId(null)}
                  onConfirmDelete={() => handleDeleteExpense(item.id)}
                  onEdit={() => {
                    setEditingExpense(item);
                    setExpenseModalOpen(true);
                  }}
                />
              ))
            )}
          </>
        )}

        {activeSection === 'all' && (
          <>
            {timeline.length === 0 ? (
              <EmptyState
                icon={<Wallet className="w-6 h-6 text-ink" />}
                title="No entries for this event yet"
                description="Start by adding your Contribution via UPI QR, then list every Expense you make from it."
              />
            ) : (
              timeline.map((entry) =>
                entry.kind === 'contro' ? (
                  <ContributionRow
                    key={`c-${entry.data.id}`}
                    item={entry.data}
                    canEdit={
                      canEdit && (isSuperAdminView || entry.data.approval_status !== 'approved')
                    }
                    canReview={isSuperAdminView}
                    reviewing={reviewingId === entry.data.id}
                    onReview={(status) => handleReviewContro(entry.data.id, status)}
                    confirmDelete={confirmDeleteId === entry.data.id}
                    deleting={deletingId === entry.data.id}
                    onRequestDelete={() => setConfirmDeleteId(entry.data.id)}
                    onCancelDelete={() => setConfirmDeleteId(null)}
                    onConfirmDelete={() => handleDeleteContro(entry.data.id)}
                    onEdit={() => {
                      setEditingContro(entry.data);
                      setControModalOpen(true);
                    }}
                  />
                ) : (
                  <ExpenseRow
                    key={`e-${entry.data.id}`}
                    item={entry.data}
                    canEdit={canEdit}
                    confirmDelete={confirmDeleteId === entry.data.id}
                    deleting={deletingId === entry.data.id}
                    onRequestDelete={() => setConfirmDeleteId(entry.data.id)}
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
          </>
        )}
      </div>

      <ContributionModal
        open={controModalOpen}
        onClose={() => setControModalOpen(false)}
        eventId={event.id}
        targetUserId={ownerProfile.id}
        defaultContributorName={ownerProfile.name}
        allowDirectApprove={isSuperAdminView}
        editing={editingContro}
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

export function ContributionRow({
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
  item: Contribution;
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
  const statusBadge =
    item.approval_status === 'approved' ? (
      <Badge variant="positive">Approved</Badge>
    ) : item.approval_status === 'rejected' ? (
      <Badge variant="negative">Rejected</Badge>
    ) : (
      <Badge variant="primary">Pending</Badge>
    );

  return (
    <Card padding="sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              item.approval_status === 'approved'
                ? 'bg-positive-soft text-positive'
                : item.approval_status === 'rejected'
                ? 'bg-negative-soft text-negative'
                : 'bg-secondary text-ink'
            }`}
          >
            <ArrowDownLeft className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-sm font-bold text-ink truncate">
                {item.contributor_name || 'Contribution'}
              </span>
              {statusBadge}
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
          <p
            className={`text-base font-extrabold font-mono-num ${
              item.approval_status === 'approved'
                ? 'text-positive'
                : item.approval_status === 'rejected'
                ? 'text-negative line-through'
                : 'text-ink'
            }`}
          >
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

      {canReview && onReview && item.approval_status === 'pending' && (
        <div className="mt-3 pt-2.5 border-t border-border flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-ink-muted">Awaiting admin approval</span>
          <div className="flex items-center gap-1.5">
            <Button
              variant="danger"
              size="sm"
              disabled={reviewing}
              onClick={() => onReview('rejected')}
              icon={<X className="w-3.5 h-3.5" />}
            >
              Reject
            </Button>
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

      {canReview && onReview && item.approval_status !== 'pending' && (
        <div className="mt-2.5 pt-2 border-t border-border flex items-center justify-end gap-1.5">
          {item.approval_status === 'rejected' && (
            <Button
              variant="positive"
              size="sm"
              disabled={reviewing}
              onClick={() => onReview('approved')}
              icon={<Check className="w-3.5 h-3.5" />}
            >
              Approve
            </Button>
          )}
          {item.approval_status === 'approved' && (
            <Button
              variant="secondary"
              size="sm"
              disabled={reviewing}
              onClick={() => onReview('pending')}
            >
              Mark Pending
            </Button>
          )}
        </div>
      )}

      {canEdit && confirmDelete && (
        <ConfirmInline
          prompt="Delete this contribution entry?"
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
          <div className="w-10 h-10 rounded-xl bg-negative-soft text-negative flex items-center justify-center shrink-0">
            <ArrowUpRight className="w-5 h-5" />
          </div>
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
