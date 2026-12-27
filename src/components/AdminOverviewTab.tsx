import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  Clock,
  Crown,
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
  InputField,
  ProgressBar,
  SegmentedTabs,
  StatBox,
} from '../design-system';
import { deleteContribution, deleteExpense, reviewContribution } from '../lib/api';
import { formatDateRange, formatINR } from '../lib/format';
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
import { ContributionRow, ExpenseRow, PersonalHisabView } from './PersonalHisabView';

interface AdminOverviewTabProps {
  event: AnnualEvent;
  profiles: Profile[];
  contributions: Contribution[];
  expenses: Expense[];
  onRefresh: () => Promise<void>;
}

type AdminOverviewSection = 'members' | 'contributions' | 'expenses';
type ApprovalFilter = 'all' | ApprovalStatus;

interface MemberSummary {
  profile: Profile;
  approvedContro: number;
  pendingContro: number;
  totalSpent: number;
  balance: number;
  expenseCount: number;
}

export function AdminOverviewTab({
  event,
  profiles,
  contributions,
  expenses,
  onRefresh,
}: AdminOverviewTabProps) {
  const [section, setSection] = useState<AdminOverviewSection>('members');
  const [approvalFilter, setApprovalFilter] = useState<ApprovalFilter>('all');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);

  const [controModalOpen, setControModalOpen] = useState(false);
  const [editingContro, setEditingContro] = useState<Contribution | null>(null);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const profileMap = useMemo(() => {
    const map = new Map<string, Profile>();
    for (const p of profiles) map.set(p.id, p);
    return map;
  }, [profiles]);

  const eventTotals = useMemo(() => {
    const approvedContro = contributions
      .filter((c) => c.approval_status === 'approved')
      .reduce((sum, c) => sum + c.amount, 0);
    const pendingContro = contributions
      .filter((c) => c.approval_status === 'pending')
      .reduce((sum, c) => sum + c.amount, 0);
    const pendingCount = contributions.filter((c) => c.approval_status === 'pending').length;
    const totalSpent = expenses.reduce((sum, e) => sum + e.amount, 0);
    const netBalance = approvedContro - totalSpent;
    const contributorsCount = new Set(
      contributions.filter((c) => c.approval_status === 'approved').map((c) => c.user_id)
    ).size;
    const expenseCategoriesCount = new Set(expenses.map((e) => e.category)).size;
    return {
      approvedContro,
      pendingContro,
      pendingCount,
      totalSpent,
      netBalance,
      contributorsCount,
      expenseCategoriesCount,
    };
  }, [contributions, expenses]);

  const memberSummaries = useMemo<MemberSummary[]>(() => {
    const controByUser = new Map<string, { approved: number; pending: number }>();
    for (const c of contributions) {
      const prev = controByUser.get(c.user_id) ?? { approved: 0, pending: 0 };
      if (c.approval_status === 'approved') prev.approved += c.amount;
      if (c.approval_status === 'pending') prev.pending += c.amount;
      controByUser.set(c.user_id, prev);
    }

    const expenseByUser = new Map<string, { sum: number; count: number }>();
    for (const e of expenses) {
      const prev = expenseByUser.get(e.user_id) ?? { sum: 0, count: 0 };
      expenseByUser.set(e.user_id, { sum: prev.sum + e.amount, count: prev.count + 1 });
    }

    const rows: MemberSummary[] = profiles.map((p) => {
      const cStats = controByUser.get(p.id) ?? { approved: 0, pending: 0 };
      const eStats = expenseByUser.get(p.id) ?? { sum: 0, count: 0 };
      return {
        profile: p,
        approvedContro: cStats.approved,
        pendingContro: cStats.pending,
        totalSpent: eStats.sum,
        balance: cStats.approved - eStats.sum,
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
      if (b.pendingContro !== a.pendingContro) return b.pendingContro - a.pendingContro;
      if (b.approvedContro !== a.approvedContro) return b.approvedContro - a.approvedContro;
      if (b.totalSpent !== a.totalSpent) return b.totalSpent - a.totalSpent;
      return a.profile.name.localeCompare(b.profile.name);
    });
  }, [profiles, contributions, expenses, search]);

  const filteredContributions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contributions.filter((c) => {
      if (approvalFilter !== 'all' && c.approval_status !== approvalFilter) return false;
      if (!q) return true;
      const member = profileMap.get(c.user_id);
      return (
        c.contributor_name.toLowerCase().includes(q) ||
        c.transaction_ref.toLowerCase().includes(q) ||
        c.note.toLowerCase().includes(q) ||
        (member?.name.toLowerCase().includes(q) ?? false) ||
        (member?.username.toLowerCase().includes(q) ?? false)
      );
    });
  }, [contributions, approvalFilter, profileMap, search]);

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((e) => {
      if (categoryFilter !== 'All' && e.category !== categoryFilter) return false;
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
  }, [expenses, categoryFilter, profileMap, search]);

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

  const selectedMemberExpenses = useMemo(
    () => (selectedMemberId ? expenses.filter((e) => e.user_id === selectedMemberId) : []),
    [expenses, selectedMemberId]
  );

  const handleReviewContro = async (id: string, status: ApprovalStatus) => {
    setReviewingId(id);
    setActionError(null);
    try {
      await reviewContribution(id, status);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update approval status.');
    } finally {
      setReviewingId(null);
    }
  };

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

  return (
    <div className="space-y-4">
      <SegmentedTabs
        value={section}
        onChange={(next) => {
          setSection(next);
          setConfirmDeleteId(null);
          setActionError(null);
        }}
        options={[
          { value: 'members', label: 'Members' },
          {
            value: 'contributions',
            label:
              eventTotals.pendingCount > 0
                ? `Contributions (${eventTotals.pendingCount} pending)`
                : `Contributions (${contributions.length})`,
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
          <Card variant="primary" padding="lg">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-1.5 text-slate-300 text-[11px] font-bold uppercase tracking-wider">
                <Crown className="w-3.5 h-3.5" />
                Super Admin • Full Event Pool
              </div>
              <Badge variant="dark-surface">{event.event_year}</Badge>
            </div>

            <h2 className="text-base font-bold text-white">{event.title}</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {formatDateRange(event.start_date, event.end_date)}
            </p>

            <div className="mt-3 mb-4">
              <p className="text-xs text-slate-400">Net Event Balance (Approved)</p>
              <p
                className={`text-3xl font-extrabold font-mono-num tracking-tight mt-0.5 ${
                  eventTotals.netBalance < 0 ? 'text-rose-400' : 'text-white'
                }`}
              >
                {formatINR(eventTotals.netBalance)}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <StatBox
                label="Approved"
                value={formatINR(eventTotals.approvedContro)}
                tone="positive"
              />
              <StatBox
                label="Total Spent"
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
                  {eventTotals.pendingCount > 1 ? 's' : ''} ({formatINR(eventTotals.pendingContro)})
                  waiting for approval.
                </span>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setSection('contributions');
                    setApprovalFilter('pending');
                  }}
                >
                  Review
                </Button>
              </div>
            </Alert>
          )}
        </>
      )}

      {section === 'contributions' && (
        <>
          <Card variant="primary" padding="lg">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-1.5 text-slate-300 text-[11px] font-bold uppercase tracking-wider">
                <ArrowDownLeft className="w-3.5 h-3.5" />
                Event Contributions
              </div>
              <Badge variant="dark-surface">{event.event_year}</Badge>
            </div>

            <h2 className="text-base font-bold text-white">{event.title}</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {formatDateRange(event.start_date, event.end_date)}
            </p>

            <div className="mt-3 mb-4">
              <p className="text-xs text-slate-400">Approved Contributed</p>
              <p className="text-3xl font-extrabold font-mono-num tracking-tight mt-0.5 text-white">
                {formatINR(eventTotals.approvedContro)}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <StatBox
                label={`Pending (${eventTotals.pendingCount})`}
                value={formatINR(eventTotals.pendingContro)}
                icon={<Clock className="w-3.5 h-3.5" />}
                tone="neutral"
              />
              <StatBox
                label="Contributors"
                value={`${eventTotals.contributorsCount} / ${profiles.length}`}
                tone="positive"
              />
            </div>
          </Card>

          {defaultMember && (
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

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {(
              [
                { key: 'all', label: `All (${contributions.length})` },
                { key: 'pending', label: `Pending (${eventTotals.pendingCount})` },
                {
                  key: 'approved',
                  label: `Approved (${
                    contributions.filter((c) => c.approval_status === 'approved').length
                  })`,
                },
                {
                  key: 'rejected',
                  label: `Rejected (${
                    contributions.filter((c) => c.approval_status === 'rejected').length
                  })`,
                },
              ] as const
            ).map((opt) => (
              <Button
                key={opt.key}
                variant={approvalFilter === opt.key ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setApprovalFilter(opt.key)}
                className="shrink-0 rounded-lg"
              >
                {opt.label}
              </Button>
            ))}
          </div>
        </>
      )}

      {section === 'expenses' && (
        <>
          <Card variant="primary" padding="lg">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-1.5 text-slate-300 text-[11px] font-bold uppercase tracking-wider">
                <ArrowUpRight className="w-3.5 h-3.5" />
                Event Expenses
              </div>
              <Badge variant="dark-surface">{event.event_year}</Badge>
            </div>

            <h2 className="text-base font-bold text-white">{event.title}</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {formatDateRange(event.start_date, event.end_date)}
            </p>

            <div className="mt-3 mb-4">
              <p className="text-xs text-slate-400">
                {categoryFilter === 'All' ? 'Total Spent' : `${categoryFilter} Spent`}
              </p>
              <p className="text-3xl font-extrabold font-mono-num tracking-tight mt-0.5 text-white">
                {formatINR(categoryFilter === 'All' ? eventTotals.totalSpent : filteredExpensesTotal)}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <StatBox label="Items" value={String(filteredExpenses.length)} tone="negative" />
              <StatBox
                label="Categories"
                value={String(eventTotals.expenseCategoriesCount)}
                tone="neutral"
              />
            </div>
          </Card>

          {defaultMember && (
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

      {actionError && <Alert variant="error">{actionError}</Alert>}

      <InputField
        type="search"
        placeholder={
          section === 'members'
            ? 'Search member name or @username...'
            : section === 'contributions'
            ? 'Search member, contributor, UTR, or note...'
            : 'Search item, member, or spent by...'
        }
        value={search}
        onChange={(e) => setSearch(e.target.value)}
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
              description="Try a different name or username."
            />
          ) : (
            <div className="space-y-2.5">
              {memberSummaries.map((row) => {
                const pct =
                  row.approvedContro > 0
                    ? Math.round((row.totalSpent / row.approvedContro) * 100)
                    : 0;
                const over = row.balance < 0;
                return (
                  <button
                    key={row.profile.id}
                    type="button"
                    onClick={() => setSelectedMemberId(row.profile.id)}
                    className="w-full text-left block"
                  >
                    <Card padding="md" className="hover:border-primary active:scale-[0.99] transition">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-sm font-extrabold text-ink truncate">
                              {row.profile.name}
                            </p>
                            {row.profile.role === 'super_admin' && (
                              <Badge variant="primary">Admin</Badge>
                            )}
                            {row.pendingContro > 0 && (
                              <Badge variant="secondary">
                                Pending {formatINR(row.pendingContro)}
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-ink-muted">@{row.profile.username}</p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <div className="text-right">
                            <p className="text-xs font-semibold text-ink-subtle">Approved</p>
                            <p className="text-base font-extrabold font-mono-num text-positive">
                              {formatINR(row.approvedContro)}
                            </p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-ink-subtle ml-1" />
                        </div>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-border flex items-center justify-between text-xs">
                        <span className="text-ink-muted">
                          Spent:{' '}
                          <strong className="font-mono-num text-negative">
                            {formatINR(row.totalSpent)}
                          </strong>{' '}
                          <span className="text-ink-subtle">({row.expenseCount} items)</span>
                        </span>
                        <span className="text-ink-muted">
                          Balance:{' '}
                          <strong className={`font-mono-num ${over ? 'text-negative' : 'text-ink'}`}>
                            {formatINR(row.balance)}
                          </strong>
                        </span>
                      </div>

                      {row.approvedContro > 0 && (
                        <ProgressBar percent={pct} over={over} trackTone="light" className="mt-2" />
                      )}
                    </Card>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {section === 'contributions' && (
        <div className="space-y-2.5">
          {filteredContributions.length === 0 ? (
            <EmptyState
              icon={<Wallet className="w-6 h-6 text-positive" />}
              title="No matching contributions"
              description="Member QR payments and admin entries will appear here."
            />
          ) : (
            filteredContributions.map((item) => {
              const member = profileMap.get(item.user_id);
              return (
                <ContributionRow
                  key={item.id}
                  item={item}
                  memberTag={member ? `${member.name} (@${member.username})` : undefined}
                  canEdit={true}
                  canReview={true}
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
              );
            })
          )}
        </div>
      )}

      {section === 'expenses' && (
        <div className="space-y-3">
          {expenses.length > 0 && (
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

          {filteredExpenses.length === 0 ? (
            <EmptyState
              icon={<Receipt className="w-6 h-6 text-negative" />}
              title={
                categoryFilter === 'All'
                  ? 'No expenses recorded yet'
                  : `No expenses in ${categoryFilter}`
              }
              description="Expenses added by members or Super Admin will appear here."
            />
          ) : (
            <div className="space-y-2.5">
              {filteredExpenses.map((item) => {
                const member = profileMap.get(item.user_id);
                return (
                  <ExpenseRow
                    key={item.id}
                    item={item}
                    memberTag={member ? `${member.name} (@${member.username})` : undefined}
                    canEdit={true}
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
                );
              })}
            </div>
          )}
        </div>
      )}

      <BottomSheet
        open={Boolean(selectedMember)}
        onClose={() => setSelectedMemberId(null)}
        title={selectedMember ? `${selectedMember.name} — Summary` : ''}
        subtitle={
          selectedMember
            ? `@${selectedMember.username} • ${event.title} (${formatDateRange(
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
            expenses={selectedMemberExpenses}
            canEdit={true}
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
            allowDirectApprove={true}
            editing={editingContro}
            onSaved={onRefresh}
          />

          <ExpenseModal
            open={expenseModalOpen}
            onClose={() => setExpenseModalOpen(false)}
            eventId={event.id}
            targetUserId={defaultMember.id}
            defaultSpentBy={defaultMember.name}
            memberOptions={profiles}
            editing={editingExpense}
            onSaved={onRefresh}
          />
        </>
      )}
    </div>
  );
}
