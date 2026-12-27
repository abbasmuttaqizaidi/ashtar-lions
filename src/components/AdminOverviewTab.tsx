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
import {
  deleteContribution,
  deleteExpense,
  deletePaymentRequest,
  reviewPaymentRequest,
} from '../lib/api';
import { formatDateRange, formatINR } from '../lib/format';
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
import {
  ContributionRow,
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

interface MemberSummary {
  profile: Profile;
  totalContro: number;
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
  const [section, setSection] = useState<AdminOverviewSection>('members');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);

  const [controModalOpen, setControModalOpen] = useState(false);
  const [editingContro, setEditingContro] = useState<Contribution | null>(null);
  const [editingRequest, setEditingRequest] = useState<PaymentRequest | null>(null);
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

  const openRequests = useMemo(
    () => paymentRequests.filter((r) => r.status !== 'approved'),
    [paymentRequests]
  );

  const pendingRequests = useMemo(
    () => paymentRequests.filter((r) => r.status === 'pending'),
    [paymentRequests]
  );

  const eventTotals = useMemo(() => {
    const totalContro = contributions.reduce((sum, c) => sum + c.amount, 0);
    const pendingAmount = pendingRequests.reduce((sum, r) => sum + r.amount, 0);
    const totalSpent = expenses.reduce((sum, e) => sum + e.amount, 0);
    const netBalance = totalContro - totalSpent;
    const contributorsCount = new Set(contributions.map((c) => c.user_id)).size;
    const expenseCategoriesCount = new Set(expenses.map((e) => e.category)).size;
    return {
      totalContro,
      pendingAmount,
      pendingCount: pendingRequests.length,
      totalSpent,
      netBalance,
      contributorsCount,
      expenseCategoriesCount,
    };
  }, [contributions, pendingRequests, expenses]);

  const memberSummaries = useMemo<MemberSummary[]>(() => {
    const controByUser = new Map<string, number>();
    for (const c of contributions) {
      controByUser.set(c.user_id, (controByUser.get(c.user_id) ?? 0) + c.amount);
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
      const totalContro = controByUser.get(p.id) ?? 0;
      const pendingAmount = pendingByUser.get(p.id) ?? 0;
      const eStats = expenseByUser.get(p.id) ?? { sum: 0, count: 0 };
      return {
        profile: p,
        totalContro,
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
              <p className="text-xs text-slate-400">Net Event Balance</p>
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
                label="Contributed"
                value={formatINR(eventTotals.totalContro)}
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
              <p className="text-xs text-slate-400">Recorded Contributions</p>
              <p className="text-3xl font-extrabold font-mono-num tracking-tight mt-0.5 text-white">
                {formatINR(eventTotals.totalContro)}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <StatBox
                label={`Pending (${eventTotals.pendingCount})`}
                value={formatINR(eventTotals.pendingAmount)}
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
                setEditingRequest(null);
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
                  row.totalContro > 0
                    ? Math.round((row.totalSpent / row.totalContro) * 100)
                    : 0;
                const over = row.balance < 0;
                return (
                  <Card
                    key={row.profile.id}
                    padding="md"
                    onPress={() => setSelectedMemberId(row.profile.id)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-sm font-extrabold text-ink truncate">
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
                        <p className="text-xs text-ink-muted">@{row.profile.username}</p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <div className="text-right">
                          <p className="text-xs font-semibold text-ink-subtle">Contributed</p>
                          <p className="text-base font-extrabold font-mono-num text-positive">
                            {formatINR(row.totalContro)}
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

                    {row.totalContro > 0 && (
                      <ProgressBar percent={pct} over={over} trackTone="light" className="mt-2" />
                    )}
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
                    memberTag={member ? `${member.name} (@${member.username})` : undefined}
                    canEdit={true}
                    canReview={true}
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
                );
              })}
            </div>
          )}

          <div className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5" />
              Recorded Contributions ({filteredContributions.length})
            </h3>
            {filteredContributions.length === 0 ? (
              <EmptyState
                icon={<Wallet className="w-6 h-6 text-positive" />}
                title="No recorded contributions yet"
                description="Approved member payments and admin entries are recorded here."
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
                );
              })
            )}
          </div>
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
            paymentRequests={selectedMemberRequests}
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
            isAdminDirect={true}
            editingContribution={editingContro}
            editingRequest={editingRequest}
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
