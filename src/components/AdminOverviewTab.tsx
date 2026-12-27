import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  Lock,
  Plus,
  Receipt,
  Search,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Alert,
  Badge,
  BottomSheet,
  Button,
  Card,
  EmptyState,
  IconBox,
  InputField,
  SegmentedTabs,
  SelectField,
  StatBox,
} from '../design-system';
import {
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
import { formatDateRange, formatINR } from '../lib/format';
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
import {
  CollectionBreakdownModal,
  ExpenseRow,
  PaymentRequestRow,
  PersonalHisabView,
} from './PersonalHisabView';

interface AdminOverviewTabProps {
  event: AnnualEvent;
  profiles: Profile[];
  contributions: Contribution[];
  paymentRequests: PaymentRequest[];
  expenses: Expense[];
  onRefresh: () => Promise<void>;
}

type AdminOverviewSection = 'members' | 'contributions' | 'expenses';
const ADMIN_OVERVIEW_SECTIONS: readonly AdminOverviewSection[] = [
  'members',
  'contributions',
  'expenses',
];
const EXPENSES_PAGE_SIZE = 20;

interface MemberSummary {
  profile: Profile;
  totalContro: number;
  controBreakdown: ContributionBreakdown;
  pendingAmount: number;
  totalSpent: number;
  balance: number;
  expenseCount: number;
}

export function AdminOverviewTab({
  event,
  profiles,
  contributions,
  paymentRequests,
  expenses,
  onRefresh,
}: AdminOverviewTabProps) {
  const [section, setSection] = useState<AdminOverviewSection>(() =>
    loadStoredTab(TAB_STORAGE_KEYS.adminOverviewSubtab, ADMIN_OVERVIEW_SECTIONS, 'members')
  );
  const [search, setSearch] = useState('');
  const [expenseMemberFilter, setExpenseMemberFilter] = useState<string>('all');
  const [expensePage, setExpensePage] = useState<number>(1);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [selectedRecordedMemberId, setSelectedRecordedMemberId] = useState<string | null>(null);

  const [controModalOpen, setControModalOpen] = useState(false);
  const [editingContro, setEditingContro] = useState<Contribution | null>(null);
  const [breakdownOpen, setBreakdownOpen] = useState(false);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [inspectingExpense, setInspectingExpense] = useState<{
    item: Expense;
    memberTag?: string;
  } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const profileMap = useMemo(() => {
    const map = new Map<string, Profile>();
    for (const p of profiles) map.set(p.id, p);
    return map;
  }, [profiles]);

  const openRequests = useMemo(
    () => paymentRequests.filter((r) => r.status !== 'approved'),
    [paymentRequests]
  );

  const pendingRequests = useMemo(
    () => paymentRequests.filter((r) => r.status === 'pending'),
    [paymentRequests]
  );

  const eventControBreakdown = useMemo(
    () =>
      summarizeContributions(
        contributions,
        (userId) => profileMap.get(userId)?.name
      ),
    [contributions, profileMap]
  );

  const eventTotals = useMemo(() => {
    const totalContro = eventControBreakdown.total;
    const pendingAmount = pendingRequests.reduce((sum, r) => sum + r.amount, 0);
    const totalSpent = expenses.reduce((sum, e) => sum + e.amount, 0);
    const netBalance = totalContro - totalSpent;
    const contributorsCount = new Set(contributions.map((c) => c.user_id)).size;
    return {
      totalContro,
      pendingAmount,
      pendingCount: pendingRequests.length,
      totalSpent,
      netBalance,
      contributorsCount,
    };
  }, [eventControBreakdown.total, contributions, pendingRequests, expenses]);

  const memberSummaries = useMemo<MemberSummary[]>(() => {
    const controItemsByUser = new Map<string, Contribution[]>();
    for (const c of contributions) {
      const list = controItemsByUser.get(c.user_id);
      if (list) {
        list.push(c);
      } else {
        controItemsByUser.set(c.user_id, [c]);
      }
    }

    const pendingByUser = new Map<string, number>();
    for (const r of pendingRequests) {
      pendingByUser.set(r.user_id, (pendingByUser.get(r.user_id) ?? 0) + r.amount);
    }

    const expenseByUser = new Map<string, { sum: number; count: number }>();
    for (const e of expenses) {
      const prev = expenseByUser.get(e.user_id) ?? { sum: 0, count: 0 };
      expenseByUser.set(e.user_id, { sum: prev.sum + e.amount, count: prev.count + 1 });
    }

    const rows: MemberSummary[] = profiles.map((p) => {
      const userContros = controItemsByUser.get(p.id) ?? [];
      const controBreakdown = summarizeContributions(userContros, p.name);
      const totalContro = controBreakdown.total;
      const pendingAmount = pendingByUser.get(p.id) ?? 0;
      const eStats = expenseByUser.get(p.id) ?? { sum: 0, count: 0 };
      return {
        profile: p,
        totalContro,
        controBreakdown,
        pendingAmount,
        totalSpent: eStats.sum,
        balance: totalContro - eStats.sum,
        expenseCount: eStats.count,
      };
    });

    const query = search.trim().toLowerCase();
    const filtered = query
      ? rows.filter(
          (r) =>
            r.profile.name.toLowerCase().includes(query) ||
            r.profile.username.toLowerCase().includes(query)
        )
      : rows;

    return filtered.sort((a, b) => {
      if (b.pendingAmount !== a.pendingAmount) return b.pendingAmount - a.pendingAmount;
      if (b.totalContro !== a.totalContro) return b.totalContro - a.totalContro;
      if (b.totalSpent !== a.totalSpent) return b.totalSpent - a.totalSpent;
      return a.profile.name.localeCompare(b.profile.name);
    });
  }, [profiles, contributions, pendingRequests, expenses, search]);

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return openRequests;
    return openRequests.filter((r) => {
      const member = profileMap.get(r.user_id);
      return (
        r.contributor_name.toLowerCase().includes(q) ||
        r.transaction_ref.toLowerCase().includes(q) ||
        r.note.toLowerCase().includes(q) ||
        (member?.name.toLowerCase().includes(q) ?? false) ||
        (member?.username.toLowerCase().includes(q) ?? false)
      );
    });
  }, [openRequests, profileMap, search]);

  const filteredContributions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return contributions;
    return contributions.filter((c) => {
      const member = profileMap.get(c.user_id);
      return (
        c.contributor_name.toLowerCase().includes(q) ||
        c.transaction_ref.toLowerCase().includes(q) ||
        c.note.toLowerCase().includes(q) ||
        (member?.name.toLowerCase().includes(q) ?? false) ||
        (member?.username.toLowerCase().includes(q) ?? false)
      );
    });
  }, [contributions, profileMap, search]);

  const sortedMemberOptions = useMemo(
    () => [...profiles].sort((a, b) => a.name.localeCompare(b.name)),
    [profiles]
  );

  const recordedMemberGroups = useMemo(
    () =>
      groupContributionsByMember(
        filteredContributions,
        (uid) => profileMap.get(uid)?.name
      ),
    [filteredContributions, profileMap]
  );

  const selectedRecordedMember = useMemo(
    () => recordedMemberGroups.find((g) => g.userId === selectedRecordedMemberId) ?? null,
    [recordedMemberGroups, selectedRecordedMemberId]
  );

  const selectedRecordedBreakdown = useMemo(
    () =>
      selectedRecordedMember
        ? summarizeContributions(selectedRecordedMember.items, selectedRecordedMember.name)
        : null,
    [selectedRecordedMember]
  );

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((e) => {
      if (expenseMemberFilter !== 'all' && e.user_id !== expenseMemberFilter) {
        return false;
      }
      if (!q) return true;
      const member = profileMap.get(e.user_id);
      return (
        e.title.toLowerCase().includes(q) ||
        e.spent_by.toLowerCase().includes(q) ||
        e.note.toLowerCase().includes(q) ||
        (member?.name.toLowerCase().includes(q) ?? false) ||
        (member?.username.toLowerCase().includes(q) ?? false)
      );
    });
  }, [expenses, expenseMemberFilter, profileMap, search]);

  const totalExpensePages = Math.max(1, Math.ceil(filteredExpenses.length / EXPENSES_PAGE_SIZE));
  const safeExpensePage = Math.min(expensePage, totalExpensePages);
  const expenseStartIdx = (safeExpensePage - 1) * EXPENSES_PAGE_SIZE;
  const paginatedExpenses = useMemo(
    () => filteredExpenses.slice(expenseStartIdx, expenseStartIdx + EXPENSES_PAGE_SIZE),
    [filteredExpenses, expenseStartIdx]
  );
  const filteredExpensesTotal = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + e.amount, 0),
    [filteredExpenses]
  );

  const selectedMember = useMemo(
    () => profiles.find((p) => p.id === selectedMemberId) ?? null,
    [profiles, selectedMemberId]
  );

  const selectedMemberContro = useMemo(
    () => (selectedMemberId ? contributions.filter((c) => c.user_id === selectedMemberId) : []),
    [contributions, selectedMemberId]
  );

  const selectedMemberRequests = useMemo(
    () => (selectedMemberId ? paymentRequests.filter((r) => r.user_id === selectedMemberId) : []),
    [paymentRequests, selectedMemberId]
  );

  const selectedMemberExpenses = useMemo(
    () => (selectedMemberId ? expenses.filter((e) => e.user_id === selectedMemberId) : []),
    [expenses, selectedMemberId]
  );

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

  const defaultMember = profiles[0];
  const isActiveEvent = event.status === 'active';

  return (
    <div className="space-y-3">
      <SegmentedTabs
        value={section}
        onChange={(next) => {
          setSection(next);
          saveStoredTab(TAB_STORAGE_KEYS.adminOverviewSubtab, next);
          setConfirmDeleteId(null);
          setActionError(null);
        }}
        options={[
          { value: 'members', label: 'Members' },
          {
            value: 'contributions',
            label: 'Contributions',
            badgeCount: eventTotals.pendingCount,
            activeTone: 'positive',
          },
          {
            value: 'expenses',
            label: `Expenses (${expenses.length})`,
            activeTone: 'negative',
          },
        ]}
      />

      {section === 'members' && (
        <>
          <Card variant="primary" padding="sm" className="rounded-2xl">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5" />
                  {event.title}
                </p>
                <p className="text-[11px] text-slate-400">
                  {formatDateRange(event.start_date, event.end_date)}
                </p>
              </div>
              <Badge variant="dark-surface">{event.event_year}</Badge>
            </div>

            <div className="flex items-baseline justify-between gap-2 mb-2">
              <p className="text-xs text-slate-400">Net Event Balance</p>
              <p
                className={`text-xl font-extrabold font-mono-num tracking-tight ${
                  eventTotals.netBalance < 0 ? 'text-rose-400' : 'text-white'
                }`}
              >
                {formatINR(eventTotals.netBalance)}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <StatBox
                label="Contributed"
                value={formatINR(eventTotals.totalContro)}
                tone="positive"
              />
              <StatBox
                label="Spent"
                value={formatINR(eventTotals.totalSpent)}
                tone="negative"
              />
              <StatBox
                label="Members"
                value={`${eventTotals.contributorsCount} / ${profiles.length}`}
                tone="neutral"
              />
            </div>
          </Card>

          {eventTotals.pendingCount > 0 && (
            <Alert variant="neutral" icon={<Clock className="w-4 h-4 text-ink" />}>
              <div className="flex items-center justify-between gap-2">
                <span>
                  <strong>{eventTotals.pendingCount}</strong> payment
                  {eventTotals.pendingCount > 1 ? 's' : ''} ({formatINR(eventTotals.pendingAmount)})
                  waiting for approval.
                </span>
                <Button variant="primary" size="sm" onClick={() => setSection('contributions')}>
                  Review
                </Button>
              </div>
            </Alert>
          )}
        </>
      )}

      {section === 'contributions' && (
        <>
          <Card variant="primary" padding="sm" className="rounded-2xl">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <ArrowDownLeft className="w-3.5 h-3.5" />
                  {event.title}
                </p>
                <p className="text-[11px] text-slate-400">
                  {formatDateRange(event.start_date, event.end_date)}
                </p>
              </div>
              <Badge variant="dark-surface">{event.event_year}</Badge>
            </div>

            <div className="flex items-baseline justify-between gap-2 mb-2">
              <p className="text-xs text-slate-400">Recorded Contributions</p>
              <div className="flex items-baseline gap-2">
                {eventControBreakdown.total > 0 && (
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
                  {formatINR(eventTotals.totalContro)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <StatBox
                label={`Pending (${eventTotals.pendingCount})`}
                value={formatINR(eventTotals.pendingAmount)}
                icon={<Clock className="w-3 h-3" />}
                tone="neutral"
              />
              <StatBox
                label="Contributors"
                value={`${eventTotals.contributorsCount} / ${profiles.length}`}
                tone="positive"
              />
            </div>
          </Card>

          {isActiveEvent && defaultMember && (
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
        </>
      )}

      {section === 'expenses' && (
        <>
          <Card variant="primary" padding="sm" className="rounded-2xl">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  {event.title}
                </p>
                <p className="text-[11px] text-slate-400">
                  {formatDateRange(event.start_date, event.end_date)}
                </p>
              </div>
              <Badge variant="dark-surface">{event.event_year}</Badge>
            </div>

            <div className="flex items-baseline justify-between gap-2 mb-2">
              <p className="text-xs text-slate-400">Total Spent</p>
              <p className="text-xl font-extrabold font-mono-num tracking-tight text-white">
                {formatINR(eventTotals.totalSpent)}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <StatBox
                label="Contributed"
                value={formatINR(eventTotals.totalContro)}
                tone="positive"
              />
              <StatBox
                label="Balance"
                value={formatINR(eventTotals.netBalance)}
                tone={eventTotals.netBalance < 0 ? 'negative' : 'neutral'}
              />
              <StatBox label="Items" value={String(filteredExpenses.length)} tone="negative" />
            </div>
          </Card>

          {isActiveEvent && defaultMember && (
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
        </>
      )}

      {!isActiveEvent && (
        <Alert variant="neutral" icon={<Lock className="w-4 h-4" />}>
          This event is inactive. Set it as the current event in the Events tab to add or approve
          entries.
        </Alert>
      )}

      {actionError && <Alert variant="error">{actionError}</Alert>}

      <InputField
        type="search"
        placeholder={
          section === 'members'
            ? 'Search member name...'
            : section === 'contributions'
            ? 'Search member, contributor, UTR, or note...'
            : 'Search item, member, or spent by...'
        }
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setExpensePage(1);
        }}
        leftAdornment={<Search className="w-4 h-4" />}
        className="bg-surface rounded-2xl"
      />

      {section === 'members' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              Member Contributions &amp; Expenses
            </h3>
            <span className="text-[11px] font-semibold text-ink-subtle">Tap a member</span>
          </div>

          {memberSummaries.length === 0 ? (
            <EmptyState
              icon={<Wallet className="w-6 h-6 text-ink-muted" />}
              title="No matching members"
              description="Try a different name."
            />
          ) : (
            <div className="space-y-2">
              {memberSummaries.map((row) => {
                const over = row.balance < 0;
                return (
                  <Card
                    key={row.profile.id}
                    padding="sm"
                    onPress={() => setSelectedMemberId(row.profile.id)}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                        <p className="text-[13px] font-extrabold text-ink truncate">
                          {row.profile.name}
                        </p>
                        {row.profile.role === 'super_admin' && (
                          <Badge variant="primary">Admin</Badge>
                        )}
                        {row.pendingAmount > 0 && (
                          <Badge variant="secondary">
                            Pending {formatINR(row.pendingAmount)}
                          </Badge>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <p className="text-sm font-extrabold font-mono-num text-positive-ink">
                          {formatINR(row.totalContro)}
                        </p>
                        <ChevronRight className="w-4 h-4 text-ink-subtle" />
                      </div>
                    </div>

                    <div className="mt-1.5 pt-1.5 border-t border-border flex items-center justify-between text-[11px]">
                      <span className="text-ink-muted">
                        Spent:{' '}
                        <strong className="font-mono-num text-negative-ink">
                          {formatINR(row.totalSpent)}
                        </strong>{' '}
                        <span className="text-ink-subtle">({row.expenseCount})</span>
                      </span>
                      <span className="text-ink-muted">
                        Bal:{' '}
                        <strong className={`font-mono-num ${over ? 'text-negative-ink' : 'text-ink'}`}>
                          {formatINR(row.balance)}
                        </strong>
                      </span>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {section === 'contributions' && (
        <div className="space-y-4">
          {filteredRequests.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                Pending &amp; Rejected Requests ({filteredRequests.length})
              </h3>
              {filteredRequests.map((req) => {
                const member = profileMap.get(req.user_id);
                return (
                  <PaymentRequestRow
                    key={req.id}
                    item={req}
                    memberTag={member?.name}
                    isBehalf={!isSelfContributor(req.contributor_name, member?.name)}
                    canDelete={isActiveEvent}
                    canReview={isActiveEvent}
                    reviewing={reviewingId === req.id}
                    onReview={(status) => handleReviewRequest(req.id, status)}
                    confirmDelete={confirmDeleteId === `req-${req.id}`}
                    deleting={deletingId === req.id}
                    onRequestDelete={() => setConfirmDeleteId(`req-${req.id}`)}
                    onCancelDelete={() => setConfirmDeleteId(null)}
                    onConfirmDelete={() => handleDeleteRequest(req.id)}
                  />
                );
              })}
            </div>
          )}

          <div className="space-y-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5" />
              Recorded Contributions ({recordedMemberGroups.length})
            </h3>
            {recordedMemberGroups.length === 0 ? (
              <EmptyState
                icon={<Wallet className="w-6 h-6 text-positive-ink" />}
                title="No recorded contributions yet"
                description="Approved member payments and admin entries are recorded here."
              />
            ) : (
              recordedMemberGroups.map((row) => (
                <Card
                  key={row.userId}
                  padding="sm"
                  onPress={() => setSelectedRecordedMemberId(row.userId)}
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
            )}
          </div>
        </div>
      )}

      {section === 'expenses' && (
        <div className="space-y-3">
          <div className="space-y-2">
            <SelectField
              aria-label="Filter expenses by member"
              value={expenseMemberFilter}
              onChange={(e) => {
                setExpenseMemberFilter(e.target.value);
                setExpensePage(1);
              }}
              leftAdornment={<Users className="w-4 h-4" />}
              className="bg-surface"
            >
              <option value="all">All Members ({expenses.length})</option>
              {sortedMemberOptions.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </SelectField>

            {filteredExpenses.length > 0 && (
              <div className="flex items-center justify-between text-[11px] font-semibold text-ink-muted px-0.5">
                <span className="font-mono-num">
                  Showing {expenseStartIdx + 1}–
                  {Math.min(expenseStartIdx + EXPENSES_PAGE_SIZE, filteredExpenses.length)} of{' '}
                  {filteredExpenses.length}
                </span>
                <span className="font-mono-num">
                  Total:{' '}
                  <strong className="text-negative-ink">
                    {formatINR(filteredExpensesTotal)}
                  </strong>
                </span>
              </div>
            )}
          </div>

          {filteredExpenses.length === 0 ? (
            <EmptyState
              icon={<Receipt className="w-6 h-6 text-negative-ink" />}
              title={
                expenseMemberFilter !== 'all' || search.trim()
                  ? 'No matching expenses'
                  : 'No expenses recorded yet'
              }
              description={
                expenseMemberFilter !== 'all' || search.trim()
                  ? 'Try selecting another member or clearing the search filter.'
                  : 'Expenses added by members or Super Admin will appear here.'
              }
            />
          ) : (
            <>
              <div className="space-y-2.5">
                {paginatedExpenses.map((item) => {
                  const member = profileMap.get(item.user_id);
                  const memberTag = member?.name;
                  return (
                    <ExpenseRow
                      key={item.id}
                      item={item}
                      memberTag={memberTag}
                      canEdit={isActiveEvent}
                      confirmDelete={confirmDeleteId === `e-${item.id}`}
                      deleting={deletingId === item.id}
                      onInspect={() => setInspectingExpense({ item, memberTag })}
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

              {totalExpensePages > 1 && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={safeExpensePage <= 1}
                    icon={<ChevronLeft className="w-4 h-4" />}
                    onClick={() => {
                      setExpensePage((p) => Math.max(1, p - 1));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    Prev
                  </Button>

                  <span className="text-xs font-bold text-ink font-mono-num">
                    Page {safeExpensePage} of {totalExpensePages}
                  </span>

                  <Button
                    variant="outline"
                    size="sm"
                    disabled={safeExpensePage >= totalExpensePages}
                    onClick={() => {
                      setExpensePage((p) => Math.min(totalExpensePages, p + 1));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    Next
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      <BottomSheet
        open={Boolean(selectedMember)}
        onClose={() => setSelectedMemberId(null)}
        title={selectedMember ? `${selectedMember.name} — Summary` : ''}
        subtitle={
          selectedMember
            ? `${event.title} (${formatDateRange(
                event.start_date,
                event.end_date
              )})`
            : ''
        }
      >
        {selectedMember && (
          <PersonalHisabView
            event={event}
            ownerProfile={selectedMember}
            contributions={selectedMemberContro}
            paymentRequests={selectedMemberRequests}
            expenses={selectedMemberExpenses}
            canEdit={isActiveEvent}
            isSuperAdminView={true}
            onRefresh={onRefresh}
          />
        )}
      </BottomSheet>

      {defaultMember && (
        <>
          <ContributionModal
            open={controModalOpen}
            onClose={() => setControModalOpen(false)}
            eventId={event.id}
            targetUserId={defaultMember.id}
            defaultContributorName={defaultMember.name}
            memberOptions={profiles}
            contributions={contributions}
            paymentRequests={paymentRequests}
            isAdminDirect={true}
            editingContribution={editingContro}
            onSaved={onRefresh}
          />

          <ExpenseModal
            open={expenseModalOpen}
            onClose={() => setExpenseModalOpen(false)}
            eventId={event.id}
            targetUserId={defaultMember.id}
            defaultSpentBy={defaultMember.name}
            memberOptions={profiles}
            recentTitles={extractRecentExpenseTitles(expenses)}
            editing={editingExpense}
            onSaved={onRefresh}
          />
        </>
      )}

      <ExpenseDetailsModal
        expense={inspectingExpense?.item ?? null}
        memberTag={inspectingExpense?.memberTag}
        onClose={() => setInspectingExpense(null)}
      />

      <CollectionBreakdownModal
        open={breakdownOpen}
        onClose={() => setBreakdownOpen(false)}
        title="Collection Breakdown"
        subtitle={`${event.title} (${event.event_year})`}
        breakdown={eventControBreakdown}
        pendingAmount={eventTotals.pendingAmount}
        pendingCount={eventTotals.pendingCount}
        showCollectedBy={true}
      />

      {selectedRecordedMember && selectedRecordedBreakdown && (
        <CollectionBreakdownModal
          open={true}
          onClose={() => setSelectedRecordedMemberId(null)}
          title={`${selectedRecordedMember.name} — Breakdown`}
          subtitle={`${event.title} (${event.event_year})`}
          breakdown={selectedRecordedBreakdown}
          onManageEntries={() => {
            const uid = selectedRecordedMember.userId;
            setSelectedRecordedMemberId(null);
            setSelectedMemberId(uid);
          }}
          manageLabel="Manage Entries"
        />
      )}
    </div>
  );
}
