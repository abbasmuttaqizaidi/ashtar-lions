import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronRight,
  Clock,
  Lock,
  Pencil,
  Plus,
  Receipt,
  Search,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  Alert,
  Badge,
  BottomSheet,
  Button,
  Card,
  ConfirmInline,
  EmptyState,
  IconBox,
  IconButton,
  InputField,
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
import {
  groupContributionsByMember,
  isSelfContributor,
  summarizeContributions,
  type ContributionBreakdown,
} from '../lib/contributions';
import { formatDateRange, formatINR, formatShortDate } from '../lib/format';
import { TAB_STORAGE_KEYS, loadStoredTab, saveStoredTab } from '../lib/tabStorage';
import {
  type AnnualEvent,
  type ApprovalStatus,
  type Contribution,
  type Expense,
  type PaymentRequest,
  type Profile,
} from '../types/database';
import { ContributionModal } from './ContributionModal';
import {
  ExpenseDetailsModal,
  ExpenseModal,
  extractRecentExpenseTitles,
} from './ExpenseModal';

export type LedgerSection = 'all' | 'contro' | 'expenses';
const LEDGER_SECTIONS: readonly LedgerSection[] = ['all', 'contro', 'expenses'];
const SCOPE_OPTIONS: readonly ('mine' | 'all')[] = ['mine', 'all'];

interface PersonalHisabViewProps {
  event: AnnualEvent;
  ownerProfile: Profile;
  contributions: Contribution[];
  paymentRequests: PaymentRequest[];
  expenses: Expense[];
  sharedContributions?: Contribution[];
  canViewSharedContributions?: boolean;
  sharedMemberNames?: Record<string, string>;
  sharedExpenses?: Expense[];
  canViewSharedExpenses?: boolean;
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
  sharedContributions,
  canViewSharedContributions = false,
  sharedMemberNames,
  sharedExpenses,
  canViewSharedExpenses = false,
  canEdit,
  isSuperAdminView = false,
  initialSection = 'all',
  hideSectionTabs = false,
  onRefresh,
}: PersonalHisabViewProps) {
  const [section, setSection] = useState<LedgerSection>(() =>
    hideSectionTabs
      ? initialSection
      : loadStoredTab(TAB_STORAGE_KEYS.myEntriesSubtab, LEDGER_SECTIONS, initialSection)
  );
  const [controScope, setControScope] = useState<'mine' | 'all'>(() =>
    canViewSharedContributions
      ? loadStoredTab(TAB_STORAGE_KEYS.memberControScope, SCOPE_OPTIONS, 'mine')
      : 'mine'
  );
  const [expenseScope, setExpenseScope] = useState<'mine' | 'all'>(() =>
    canViewSharedExpenses
      ? loadStoredTab(TAB_STORAGE_KEYS.memberExpenseScope, SCOPE_OPTIONS, 'mine')
      : 'mine'
  );
  const [expenseSearch, setExpenseSearch] = useState('');
  const [controModalOpen, setControModalOpen] = useState(false);
  const [editingContro, setEditingContro] = useState<Contribution | null>(null);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [inspectingExpense, setInspectingExpense] = useState<{
    item: Expense;
    memberTag?: string;
  } | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [breakdownOpen, setBreakdownOpen] = useState(false);
  const [selectedSharedMemberId, setSelectedSharedMemberId] = useState<string | null>(null);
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

  const controBreakdown = useMemo(
    () => summarizeContributions(contributions, ownerProfile.name),
    [contributions, ownerProfile.name]
  );

  const sharedControBreakdown = useMemo(
    () =>
      summarizeContributions(
        sharedContributions ?? [],
        (uid) => sharedMemberNames?.[uid] ?? (uid === ownerProfile.id ? ownerProfile.name : undefined)
      ),
    [sharedContributions, sharedMemberNames, ownerProfile.id, ownerProfile.name]
  );

  const sharedMemberTotals = useMemo(
    () =>
      groupContributionsByMember(
        sharedContributions ?? [],
        (uid) =>
          sharedMemberNames?.[uid] ?? (uid === ownerProfile.id ? ownerProfile.name : undefined)
      ),
    [sharedContributions, sharedMemberNames, ownerProfile.id, ownerProfile.name]
  );

  const selectedSharedMember = useMemo(
    () => sharedMemberTotals.find((m) => m.userId === selectedSharedMemberId) ?? null,
    [sharedMemberTotals, selectedSharedMemberId]
  );

  const selectedSharedMemberBreakdown = useMemo(
    () =>
      selectedSharedMember
        ? summarizeContributions(selectedSharedMember.items, selectedSharedMember.name)
        : null,
    [selectedSharedMember]
  );

  const showingAllContros =
    activeSection === 'contro' &&
    canViewSharedContributions &&
    Boolean(sharedContributions) &&
    controScope === 'all';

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

  const timeline = useMemo<TimelineItem[]>(() => {
    const items: TimelineItem[] = [
      ...contributions.map((c) => ({
        kind: 'contro' as const,
        date: c.contributed_on,
        createdAt: c.created_at,
        data: c,
      })),
      ...expenses.map((ex) => ({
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
  }, [contributions, expenses]);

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

  return (
    <div className="space-y-3">
      <Card variant="primary" padding="sm" className="rounded-2xl">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-300 truncate">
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
                : 'Summary'}
            </p>
            <p className="text-[11px] text-slate-400 truncate">
              {event.title} • {formatDateRange(event.start_date, event.end_date)}
            </p>
          </div>
          <Badge variant="dark-surface">
            {event.status === 'active' ? 'Active' : 'Closed'}
          </Badge>
        </div>

        {activeSection === 'contro' && (
          <>
            <div className="flex items-baseline justify-between gap-2 mb-2">
              <p className="text-xs text-slate-400 font-medium">
                {showingAllContros ? 'All Event Collected' : 'Recorded'}
              </p>
              <div className="flex items-baseline gap-2">
                {!showingAllContros && controBreakdown.total > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setBreakdownOpen(true)}
                    className="min-h-0 h-auto px-1.5 py-0.5 text-[11px] font-semibold text-slate-300 underline underline-offset-2 hover:bg-white/10 hover:text-white"
                  >
                    Breakdown
                  </Button>
                )}
                <p className="text-xl font-extrabold font-mono-num tracking-tight text-white">
                  {formatINR(showingAllContros ? sharedControBreakdown.total : totals.totalContro)}
                </p>
              </div>
            </div>
            {showingAllContros ? (
              <div className="grid grid-cols-2 gap-1.5">
                <StatBox
                  label="Contributors"
                  value={String(sharedMemberTotals.length)}
                  icon={<Users className="w-3 h-3" />}
                  tone="positive"
                />
                <StatBox
                  label="Entries"
                  value={String(sharedContributions?.length ?? 0)}
                  icon={<ArrowDownLeft className="w-3 h-3" />}
                  tone="neutral"
                />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-1.5">
                <StatBox
                  label="Approved"
                  value={String(contributions.length)}
                  icon={<ArrowDownLeft className="w-3 h-3" />}
                  tone="positive"
                />
                <StatBox
                  label={`Pending (${totals.pendingCount})`}
                  value={formatINR(totals.pendingAmount)}
                  icon={<Clock className="w-3 h-3" />}
                  tone="neutral"
                />
              </div>
            )}
            {!showingAllContros && totals.totalSpent > 0 && (
              <div className="mt-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-300">
                  Net after {formatINR(totals.totalSpent)} spent
                </span>
                <strong
                  className={`font-mono-num ${
                    isOverspent ? 'text-rose-400' : 'text-emerald-300'
                  }`}
                >
                  {formatINR(totals.balance)}
                </strong>
              </div>
            )}
          </>
        )}

        {activeSection === 'expenses' && (
          <>
            <div className="flex items-baseline justify-between gap-2 mb-2">
              <p className="text-xs text-slate-400 font-medium">Total Spent</p>
              <p className="text-xl font-extrabold font-mono-num tracking-tight text-white">
                {formatINR(totals.totalSpent)}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <StatBox
                label="Contributed"
                value={formatINR(totals.totalContro)}
                tone="positive"
              />
              <StatBox
                label="Balance"
                value={formatINR(totals.balance)}
                tone={isOverspent ? 'negative' : 'neutral'}
              />
              <StatBox
                label="Items"
                value={String(expenses.length)}
                tone="negative"
              />
            </div>
          </>
        )}

        {activeSection === 'all' && (
          <>
            <div className="flex items-baseline justify-between gap-2 mb-1.5">
              <p className="text-xs text-slate-400 font-medium">
                {isOverspent ? 'Overspent By' : 'Remaining Balance'}
              </p>
              <p
                className={`text-xl font-extrabold font-mono-num tracking-tight ${
                  isOverspent ? 'text-rose-400' : 'text-white'
                }`}
              >
                {formatINR(Math.abs(totals.balance))}
              </p>
            </div>

            <div className="mb-2">
              <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                <span>Contribution Used</span>
                <span className="font-mono-num font-semibold text-slate-200">
                  {totals.spentPct}%
                </span>
              </div>
              <ProgressBar percent={totals.spentPct} over={isOverspent} trackTone="dark" />
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <StatBox
                label="Contributed"
                value={formatINR(totals.totalContro)}
                icon={<ArrowDownLeft className="w-3 h-3" />}
                tone="positive"
              />
              <StatBox
                label="Spent"
                value={formatINR(totals.totalSpent)}
                icon={<ArrowUpRight className="w-3 h-3" />}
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
            setControModalOpen(true);
          }}
        >
          {isSuperAdminView ? 'Add Contribution' : 'Pay / Contribute'}
        </Button>
      )}

      {canEdit && activeSection === 'expenses' && isSuperAdminView && (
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

      {canEdit && activeSection === 'all' && isSuperAdminView && (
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
          onChange={(next) => {
            setSection(next);
            saveStoredTab(TAB_STORAGE_KEYS.myEntriesSubtab, next);
          }}
          options={[
            { value: 'all', label: `All (${contributions.length + expenses.length})` },
            {
              value: 'contro',
              label: 'Contributions',
              activeTone: 'positive',
            },
            { value: 'expenses', label: `Expenses (${expenses.length})`, activeTone: 'negative' },
          ]}
        />
      )}

      <div className="space-y-4">
        {activeSection === 'contro' && (
          <>
            {canViewSharedContributions && sharedContributions && (
              <SegmentedTabs
                value={controScope}
                onChange={(next) => {
                  setControScope(next);
                  saveStoredTab(TAB_STORAGE_KEYS.memberControScope, next);
                }}
                options={[
                  {
                    value: 'mine',
                    label: `My Contributions (${contributions.length})`,
                    activeTone: 'positive',
                  },
                  {
                    value: 'all',
                    label: `All Contributions (${sharedContributions.length})`,
                    activeTone: 'positive',
                  },
                ]}
              />
            )}

            {!showingAllContros && openRequests.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  Payment Requests ({openRequests.length})
                </h3>
                {openRequests.map((req) => (
                  <PaymentRequestRow
                    key={req.id}
                    item={req}
                    memberTag={isSuperAdminView ? ownerProfile.name : undefined}
                    isBehalf={!isSelfContributor(req.contributor_name, ownerProfile.name)}
                    canDelete={canEdit}
                    canReview={isSuperAdminView}
                    reviewing={reviewingId === req.id}
                    onReview={(status) => handleReviewRequest(req.id, status)}
                    confirmDelete={confirmDeleteId === `req-${req.id}`}
                    deleting={deletingId === req.id}
                    onRequestDelete={() => setConfirmDeleteId(`req-${req.id}`)}
                    onCancelDelete={() => setConfirmDeleteId(null)}
                    onConfirmDelete={() => handleDeleteRequest(req.id)}
                  />
                ))}
              </div>
            )}

            <div className="space-y-2">
              {!showingAllContros && openRequests.length > 0 && (
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
                  <Wallet className="w-3.5 h-3.5" />
                  Recorded Contributions ({contributions.length})
                </h3>
              )}
              {showingAllContros ? (
                sharedMemberTotals.length === 0 ? (
                  <EmptyState
                    icon={<Wallet className="w-6 h-6 text-positive-ink" />}
                    title="No recorded contributions yet"
                    description="Approved contributions for this event will appear here."
                  />
                ) : (
                  sharedMemberTotals.map((row) => (
                    <Card
                      key={row.userId}
                      padding="sm"
                      onPress={() => setSelectedSharedMemberId(row.userId)}
                    >
                      <div className="flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <IconBox variant="positive" size="sm">
                            <ArrowDownLeft className="w-4 h-4" />
                          </IconBox>
                          <div className="min-w-0">
                            <p className="text-[13px] font-bold text-ink truncate">{row.name}</p>
                            <p className="text-[11px] text-ink-muted">
                              {row.count} {row.count === 1 ? 'entry' : 'entries'}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <p className="text-sm font-extrabold font-mono-num text-positive-ink">
                            +{formatINR(row.total)}
                          </p>
                          <ChevronRight className="w-4 h-4 text-ink-subtle" />
                        </div>
                      </div>
                    </Card>
                  ))
                )
              ) : contributions.length === 0 ? (
                <EmptyState
                  icon={<Wallet className="w-6 h-6 text-positive-ink" />}
                  title="No recorded contributions yet"
                  description="Tap 'Pay / Contribute' to contribute. Payments appear here once approved by the Super Admin."
                />
              ) : (
                contributions.map((item) => (
                  <ContributionRow
                    key={item.id}
                    item={item}
                    isBehalf={!isSelfContributor(item.contributor_name, ownerProfile.name)}
                    canEdit={canEdit && isSuperAdminView}
                    confirmDelete={confirmDeleteId === `c-${item.id}`}
                    deleting={deletingId === item.id}
                    onRequestDelete={() => setConfirmDeleteId(`c-${item.id}`)}
                    onCancelDelete={() => setConfirmDeleteId(null)}
                    onConfirmDelete={() => handleDeleteContro(item.id)}
                    onEdit={() => {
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
          <div className="space-y-3">
            {canViewSharedExpenses && sharedExpenses && (
              <div className="space-y-2">
                <SegmentedTabs
                  value={expenseScope}
                  onChange={(next) => {
                    setExpenseScope(next);
                    saveStoredTab(TAB_STORAGE_KEYS.memberExpenseScope, next);
                  }}
                  options={[
                    {
                      value: 'mine',
                      label: `My Expenses (${expenses.length})`,
                    },
                    {
                      value: 'all',
                      label: `All Event Expenses (${sharedExpenses.length})`,
                      activeTone: 'negative',
                    },
                  ]}
                />
                {expenseScope === 'all' && sharedExpenses.length > 0 && (
                  <div className="flex items-center justify-between text-[11px] font-semibold text-ink-muted px-0.5">
                    <span>Shared Event Total</span>
                    <span className="font-mono-num text-negative-ink font-bold">
                      {formatINR(sharedExpenses.reduce((sum, item) => sum + item.amount, 0))}
                    </span>
                  </div>
                )}
              </div>
            )}

            {(() => {
              const displayedExpenses =
                canViewSharedExpenses && expenseScope === 'all' && sharedExpenses
                  ? sharedExpenses
                  : expenses;
              const showingSharedAll = canViewSharedExpenses && expenseScope === 'all';
              const q = expenseSearch.trim().toLowerCase();
              const filteredDisplayedExpenses = q
                ? displayedExpenses.filter(
                    (item) =>
                      item.title.toLowerCase().includes(q) ||
                      item.spent_by.toLowerCase().includes(q) ||
                      item.note.toLowerCase().includes(q) ||
                      formatShortDate(item.spent_on).toLowerCase().includes(q)
                  )
                : displayedExpenses;

              if (displayedExpenses.length === 0) {
                return (
                  <EmptyState
                    icon={<Receipt className="w-6 h-6 text-negative-ink" />}
                    title="No expenses listed yet"
                    description={
                      showingSharedAll
                        ? 'No expenses have been added for this event yet.'
                        : "Tap '+' to list items spent for this event."
                    }
                  />
                );
              }

              return (
                <div className="space-y-2.5">
                  <InputField
                    type="search"
                    placeholder={
                      showingSharedAll
                        ? 'Search item, spent by, note, or date...'
                        : 'Search item, note, or date...'
                    }
                    value={expenseSearch}
                    onChange={(e) => setExpenseSearch(e.target.value)}
                    leftAdornment={<Search className="w-4 h-4" />}
                    className="bg-surface rounded-2xl"
                  />

                  {q && filteredDisplayedExpenses.length > 0 && (
                    <div className="flex items-center justify-between text-[11px] font-semibold text-ink-muted px-0.5">
                      <span className="font-mono-num">
                        {filteredDisplayedExpenses.length} matching
                      </span>
                      <span className="font-mono-num">
                        Total:{' '}
                        <strong className="text-negative-ink">
                          {formatINR(
                            filteredDisplayedExpenses.reduce((sum, item) => sum + item.amount, 0)
                          )}
                        </strong>
                      </span>
                    </div>
                  )}

                  {filteredDisplayedExpenses.length === 0 ? (
                    <EmptyState
                      icon={<Search className="w-6 h-6 text-ink-muted" />}
                      title="No matching expenses"
                      description="Try another item name or clear the search."
                    />
                  ) : (
                    <div className="space-y-2">
                      {filteredDisplayedExpenses.map((item) => {
                        const isOwnItem = item.user_id === ownerProfile.id;
                        const rowMemberTag = showingSharedAll
                          ? item.spent_by || (isOwnItem ? ownerProfile.name : 'Member')
                          : undefined;
                        return (
                          <ExpenseRow
                            key={item.id}
                            item={item}
                            memberTag={rowMemberTag}
                            canEdit={canEdit && (isSuperAdminView || isOwnItem)}
                            confirmDelete={confirmDeleteId === `e-${item.id}`}
                            deleting={deletingId === item.id}
                            onInspect={() =>
                              setInspectingExpense({ item, memberTag: rowMemberTag })
                            }
                            onRequestDelete={() => setConfirmDeleteId(`e-${item.id}`)}
                            onCancelDelete={() => setConfirmDeleteId(null)}
                            onConfirmDelete={() => handleDeleteExpense(item.id)}
                            onEdit={() => {
                              setEditingExpense(item);
                              setExpenseModalOpen(true);
                            }}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}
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
                    memberTag={isSuperAdminView ? ownerProfile.name : undefined}
                    isBehalf={!isSelfContributor(req.contributor_name, ownerProfile.name)}
                    canDelete={canEdit}
                    canReview={isSuperAdminView}
                    reviewing={reviewingId === req.id}
                    onReview={(status) => handleReviewRequest(req.id, status)}
                    confirmDelete={confirmDeleteId === `req-${req.id}`}
                    deleting={deletingId === req.id}
                    onRequestDelete={() => setConfirmDeleteId(`req-${req.id}`)}
                    onCancelDelete={() => setConfirmDeleteId(null)}
                    onConfirmDelete={() => handleDeleteRequest(req.id)}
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
                      isBehalf={!isSelfContributor(entry.data.contributor_name, ownerProfile.name)}
                      canEdit={canEdit && isSuperAdminView}
                      confirmDelete={confirmDeleteId === `c-${entry.data.id}`}
                      deleting={deletingId === entry.data.id}
                      onRequestDelete={() => setConfirmDeleteId(`c-${entry.data.id}`)}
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
                      confirmDelete={confirmDeleteId === `e-${entry.data.id}`}
                      deleting={deletingId === entry.data.id}
                      onInspect={() => setInspectingExpense({ item: entry.data })}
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
        contributions={contributions}
        paymentRequests={paymentRequests}
        isAdminDirect={isSuperAdminView}
        editingContribution={editingContro}
        onSaved={onRefresh}
      />

      <ExpenseModal
        open={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        eventId={event.id}
        targetUserId={ownerProfile.id}
        defaultSpentBy={ownerProfile.name}
        recentTitles={extractRecentExpenseTitles(expenses)}
        editing={editingExpense}
        onSaved={onRefresh}
      />

      <ExpenseDetailsModal
        expense={inspectingExpense?.item ?? null}
        memberTag={inspectingExpense?.memberTag}
        onClose={() => setInspectingExpense(null)}
      />

      <CollectionBreakdownModal
        open={breakdownOpen}
        onClose={() => setBreakdownOpen(false)}
        title={`${ownerProfile.name} — Breakdown`}
        subtitle={event.title}
        breakdown={controBreakdown}
        pendingAmount={totals.pendingAmount}
        pendingCount={totals.pendingCount}
      />

      {selectedSharedMember && selectedSharedMemberBreakdown && (
        <CollectionBreakdownModal
          open={true}
          onClose={() => setSelectedSharedMemberId(null)}
          title={`${selectedSharedMember.name} — Breakdown`}
          subtitle={event.title}
          breakdown={selectedSharedMemberBreakdown}
        />
      )}
    </div>
  );
}

export function CollectionBreakdownModal({
  open,
  onClose,
  title,
  subtitle,
  breakdown,
  pendingAmount = 0,
  pendingCount = 0,
  showCollectedBy = false,
  onManageEntries,
  manageLabel = 'Manage Entries',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  breakdown: ContributionBreakdown;
  pendingAmount?: number;
  pendingCount?: number;
  showCollectedBy?: boolean;
  onManageEntries?: () => void;
  manageLabel?: string;
}) {
  const totalCount = breakdown.selfCount + breakdown.fromCount;
  return (
    <BottomSheet open={open} onClose={onClose} title={title} subtitle={subtitle}>
      <div className="space-y-3">
        <Card variant="subtle" padding="md">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-ink">
                Total Collected
              </p>
              <p className="text-[11px] text-ink-subtle font-mono-num">
                {totalCount} approved {totalCount === 1 ? 'entry' : 'entries'}
              </p>
            </div>
            <p className="text-xl font-extrabold font-mono-num text-positive-ink">
              {formatINR(breakdown.total)}
            </p>
          </div>
        </Card>

        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-canvas border-b border-border text-[10px] font-bold uppercase tracking-wide text-ink">
                <th className="py-2 px-2.5">Source</th>
                {showCollectedBy && <th className="py-2 px-2">Collected By</th>}
                <th className="py-2 px-2">Type</th>
                <th className="py-2 px-2.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-[11px] bg-surface">
              {/* Pinned top row: Self */}
              <tr className="bg-positive-soft/35">
                <td className="py-2 px-2.5">
                  <div className="flex items-center gap-1.5">
                    <Badge variant="positive" className="rounded-full!">
                      Self
                    </Badge>
                    <span className="text-[10px] text-ink-muted font-mono-num">
                      ({breakdown.selfCount})
                    </span>
                  </div>
                </td>
                {showCollectedBy && (
                  <td className="py-2 px-2 text-ink-muted">Own</td>
                )}
                <td className="py-2 px-2 text-ink-muted whitespace-nowrap">
                  {breakdown.selfModes.length > 0 ? breakdown.selfModes.join(' / ') : '—'}
                </td>
                <td className="py-2 px-2.5 text-right font-bold font-mono-num text-ink whitespace-nowrap">
                  {formatINR(breakdown.selfAmount)}
                </td>
              </tr>

              {breakdown.fromPeople.map((p) => (
                <tr key={p.name}>
                  <td className="py-2 px-2.5 font-semibold text-ink">{p.name}</td>
                  {showCollectedBy && (
                    <td className="py-2 px-2 text-ink-muted">
                      {p.collectedBy.length > 0 ? p.collectedBy.join(', ') : '—'}
                    </td>
                  )}
                  <td className="py-2 px-2 text-ink-muted whitespace-nowrap">
                    {p.modes.join(' / ')}
                  </td>
                  <td className="py-2 px-2.5 text-right font-bold font-mono-num text-ink whitespace-nowrap">
                    {formatINR(p.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-canvas border-t border-border text-[11px] font-bold">
                <td
                  className="py-2 px-2.5 text-ink"
                  colSpan={showCollectedBy ? 3 : 2}
                >
                  Total
                </td>
                <td className="py-2 px-2.5 text-right font-mono-num text-positive-ink whitespace-nowrap">
                  {formatINR(breakdown.total)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <Card padding="md" className="py-2.5">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-ink mb-1">
            Payment Mode Summary
          </p>
          <div className="divide-y divide-border">
            <div className="py-2 flex items-center justify-between gap-2 text-xs">
              <span className="text-ink-muted font-medium">Online (UPI)</span>
              <span className="font-bold font-mono-num text-ink">
                {formatINR(breakdown.upiAmount)}
              </span>
            </div>
            <div className="py-2 flex items-center justify-between gap-2 text-xs">
              <span className="text-ink-muted font-medium">Cash</span>
              <span className="font-bold font-mono-num text-ink">
                {formatINR(breakdown.cashAmount)}
              </span>
            </div>
            {breakdown.otherModeAmount > 0 && (
              <div className="py-2 flex items-center justify-between gap-2 text-xs">
                <span className="text-ink-muted font-medium">Bank / Other</span>
                <span className="font-bold font-mono-num text-ink">
                  {formatINR(breakdown.otherModeAmount)}
                </span>
              </div>
            )}
            {pendingAmount > 0 && (
              <div className="py-2 flex items-center justify-between gap-2 text-xs">
                <span className="text-ink-muted font-medium">
                  Pending Approval ({pendingCount})
                </span>
                <span className="font-bold font-mono-num text-ink-muted">
                  {formatINR(pendingAmount)}
                </span>
              </div>
            )}
          </div>
        </Card>

        {onManageEntries ? (
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="outline" size="md" onClick={onClose}>
              Close
            </Button>
            <Button variant="primary" size="md" onClick={onManageEntries}>
              {manageLabel}
            </Button>
          </div>
        ) : (
          <Button variant="outline" size="md" fullWidth onClick={onClose}>
            Close
          </Button>
        )}
      </div>
    </BottomSheet>
  );
}

export function ContributionBreakdownBox({
  breakdown,
  tone = 'light',
  showPeople = true,
  showCollectedBy = false,
  className = '',
}: {
  breakdown: ContributionBreakdown;
  tone?: 'dark' | 'light';
  showPeople?: boolean;
  showCollectedBy?: boolean;
  className?: string;
}) {
  if (breakdown.fromAmount <= 0) return null;

  const isDark = tone === 'dark';

  return (
    <div
      className={`rounded-lg border px-2.5 py-1.5 text-[11px] ${
        isDark
          ? 'bg-white/5 border-white/10 text-slate-300'
          : 'bg-canvas border-border text-ink-muted'
      } ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span>
          Self ({breakdown.selfCount}):{' '}
          <strong className={`font-mono-num ${isDark ? 'text-white' : 'text-ink'}`}>
            {formatINR(breakdown.selfAmount)}
          </strong>
        </span>
        <span>
          From Others ({breakdown.fromCount}):{' '}
          <strong className={`font-mono-num ${isDark ? 'text-emerald-300' : 'text-positive-ink'}`}>
            {formatINR(breakdown.fromAmount)}
          </strong>
        </span>
      </div>

      {showPeople && breakdown.fromPeople.length > 0 && (
        <div
          className={`mt-1.5 pt-1.5 border-t space-y-1 ${
            isDark ? 'border-white/10 text-slate-300' : 'border-border text-ink-muted'
          }`}
        >
          {breakdown.fromPeople.map((p) => (
            <div key={p.name} className="flex items-center justify-between gap-2 text-[11px]">
              <span className="truncate">
                {p.name}
                {showCollectedBy && p.collectedBy.length > 0 && (
                  <span className={isDark ? 'text-slate-400' : 'text-ink-subtle'}>
                    {' '}
                    • via {p.collectedBy.join(', ')}
                  </span>
                )}
              </span>
              <span
                className={`font-bold font-mono-num shrink-0 ${
                  isDark ? 'text-white' : 'text-ink'
                }`}
              >
                {formatINR(p.amount)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function PaymentRequestRow({
  item,
  memberTag,
  isBehalf = false,
  canDelete,
  canReview = false,
  reviewing = false,
  onReview,
  confirmDelete,
  deleting,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: {
  item: PaymentRequest;
  memberTag?: string;
  isBehalf?: boolean;
  canDelete: boolean;
  canReview?: boolean;
  reviewing?: boolean;
  onReview?: (status: ApprovalStatus) => void;
  confirmDelete: boolean;
  deleting: boolean;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
}) {
  const isRejected = item.status === 'rejected';
  return (
    <Card padding="sm">
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <IconBox variant={isRejected ? 'negative' : 'secondary'} size="sm" className="mt-0.5">
            <Clock className="w-4 h-4" />
          </IconBox>
          <div className="min-w-0">
            {isBehalf && (
              <p className="text-[10px] font-medium text-ink-subtle leading-none mb-0.5">
                taken from:
              </p>
            )}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[13px] font-bold text-ink truncate">
                {item.contributor_name || 'Payment'}
              </span>
              <Badge variant={isRejected ? 'negative' : 'primary'}>
                {isRejected ? 'Rejected' : 'Pending'}
              </Badge>
              <Badge variant="secondary">{item.payment_mode}</Badge>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-ink-muted mt-0.5 min-w-0">
              <span className="shrink-0 font-medium">{formatShortDate(item.paid_on)}</span>
              {memberTag && (
                <span className="truncate">• {isBehalf ? `By ${memberTag}` : memberTag}</span>
              )}
            </div>
            {item.note && <p className="text-[11px] text-ink-muted mt-0.5 truncate">{item.note}</p>}
          </div>
        </div>

        <div className="text-right shrink-0">
          <p
            className={`text-sm font-extrabold font-mono-num ${
              isRejected ? 'text-negative-ink line-through' : 'text-ink'
            }`}
          >
            +{formatINR(item.amount)}
          </p>
          {canDelete && !confirmDelete && (
            <div className="flex items-center justify-end gap-1 mt-1">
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
        <div className="mt-2 pt-2 border-t border-border flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-ink-muted truncate">
            {isRejected
              ? 'Payment rejected'
              : isBehalf
              ? `On behalf of ${item.contributor_name || 'other'}`
              : 'Awaiting approval'}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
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

      {canDelete && confirmDelete && (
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
  isBehalf = false,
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
  isBehalf?: boolean;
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
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <IconBox variant="positive" size="sm">
            <ArrowDownLeft className="w-4 h-4" />
          </IconBox>
          <div className="min-w-0">
            {isBehalf && (
              <p className="text-[10px] font-medium text-ink-subtle leading-none mb-0.5">
                taken from:
              </p>
            )}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[13px] font-bold text-ink truncate">
                {item.contributor_name || 'Contribution'}
              </span>
              <Badge variant="secondary">{item.payment_mode}</Badge>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-ink-muted mt-0.5 min-w-0">
              <span className="shrink-0 font-medium">
                {formatShortDate(item.contributed_on)}
              </span>
              {memberTag && <span className="truncate">• {memberTag}</span>}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <p className="text-sm font-extrabold font-mono-num text-positive-ink">
            +{formatINR(item.amount)}
          </p>
          {canEdit && !confirmDelete && (
            <div className="flex items-center gap-1">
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
  onInspect,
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
  onInspect?: () => void;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
  onEdit: () => void;
}) {
  return (
    <Card
      padding="sm"
      onClick={onInspect}
      className={
        onInspect ? 'cursor-pointer hover:border-border-strong transition-colors' : undefined
      }
    >
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <IconBox variant="negative" size="sm">
            <ArrowUpRight className="w-4 h-4" />
          </IconBox>
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-ink truncate">{item.title}</p>
            <div className="flex items-center gap-1.5 text-[11px] text-ink-muted mt-0.5 min-w-0">
              <span className="shrink-0 font-medium">{formatShortDate(item.spent_on)}</span>
              {(memberTag || item.spent_by) && (
                <span className="truncate">• {memberTag || item.spent_by}</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <p className="text-sm font-extrabold font-mono-num text-negative-ink">
            -{formatINR(item.amount)}
          </p>
          {canEdit && !confirmDelete && (
            <div
              className="flex items-center gap-1"
              onClick={(e) => e.stopPropagation()}
            >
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
        <div onClick={(e) => e.stopPropagation()}>
          <ConfirmInline
            prompt="Delete this expense?"
            busy={deleting}
            onCancel={onCancelDelete}
            onConfirm={onConfirmDelete}
          />
        </div>
      )}
    </Card>
  );
}
