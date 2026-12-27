import { useMemo, useState } from 'react';
import { ChevronRight, Crown, Search, Users, Wallet } from 'lucide-react';
import {
  Badge,
  BottomSheet,
  Card,
  EmptyState,
  InputField,
  ProgressBar,
  StatBox,
} from '../design-system';
import { formatDateRange, formatINR } from '../lib/format';
import type { AnnualEvent, Contribution, Expense, Profile } from '../types/database';
import { PersonalHisabView } from './PersonalHisabView';

interface AdminOverviewTabProps {
  event: AnnualEvent;
  profiles: Profile[];
  contributions: Contribution[];
  expenses: Expense[];
  onRefresh: () => Promise<void>;
}

interface MemberSummary {
  profile: Profile;
  totalContro: number;
  totalSpent: number;
  balance: number;
  controCount: number;
  expenseCount: number;
}

export function AdminOverviewTab({
  event,
  profiles,
  contributions,
  expenses,
  onRefresh,
}: AdminOverviewTabProps) {
  const [search, setSearch] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);

  const eventTotals = useMemo(() => {
    const totalContro = contributions.reduce((sum, c) => sum + c.amount, 0);
    const totalSpent = expenses.reduce((sum, e) => sum + e.amount, 0);
    const netBalance = totalContro - totalSpent;
    const contributorsCount = new Set(contributions.map((c) => c.user_id)).size;
    return { totalContro, totalSpent, netBalance, contributorsCount };
  }, [contributions, expenses]);

  const memberSummaries = useMemo<MemberSummary[]>(() => {
    const controByUser = new Map<string, { sum: number; count: number }>();
    for (const c of contributions) {
      const prev = controByUser.get(c.user_id) ?? { sum: 0, count: 0 };
      controByUser.set(c.user_id, { sum: prev.sum + c.amount, count: prev.count + 1 });
    }

    const expenseByUser = new Map<string, { sum: number; count: number }>();
    for (const e of expenses) {
      const prev = expenseByUser.get(e.user_id) ?? { sum: 0, count: 0 };
      expenseByUser.set(e.user_id, { sum: prev.sum + e.amount, count: prev.count + 1 });
    }

    const rows: MemberSummary[] = profiles.map((p) => {
      const cStats = controByUser.get(p.id) ?? { sum: 0, count: 0 };
      const eStats = expenseByUser.get(p.id) ?? { sum: 0, count: 0 };
      return {
        profile: p,
        totalContro: cStats.sum,
        totalSpent: eStats.sum,
        balance: cStats.sum - eStats.sum,
        controCount: cStats.count,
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
      if (b.totalContro !== a.totalContro) return b.totalContro - a.totalContro;
      if (b.totalSpent !== a.totalSpent) return b.totalSpent - a.totalSpent;
      return a.profile.name.localeCompare(b.profile.name);
    });
  }, [profiles, contributions, expenses, search]);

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

  return (
    <div className="space-y-4">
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
          <StatBox label="Contributed" value={formatINR(eventTotals.totalContro)} tone="positive" />
          <StatBox label="Total Spent" value={formatINR(eventTotals.totalSpent)} tone="negative" />
          <StatBox
            label="Members"
            value={`${eventTotals.contributorsCount} / ${profiles.length}`}
            tone="neutral"
          />
        </div>
      </Card>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            Member Contributions &amp; Expenses
          </h3>
          <span className="text-[11px] font-semibold text-ink-subtle">Tap a member</span>
        </div>

        <InputField
          type="search"
          placeholder="Search member name or @username..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          leftAdornment={<Search className="w-4 h-4" />}
          className="bg-surface rounded-2xl"
        />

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
                <button
                  key={row.profile.id}
                  type="button"
                  onClick={() => setSelectedMemberId(row.profile.id)}
                  className="w-full text-left block"
                >
                  <Card padding="md" className="hover:border-primary active:scale-[0.99] transition">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-extrabold text-ink truncate">
                            {row.profile.name}
                          </p>
                          {row.profile.role === 'super_admin' && (
                            <Badge variant="primary">Admin</Badge>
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
                </button>
              );
            })}
          </div>
        )}
      </div>

      <BottomSheet
        open={Boolean(selectedMember)}
        onClose={() => setSelectedMemberId(null)}
        title={selectedMember ? `${selectedMember.name} — Summary` : ''}
        subtitle={selectedMember ? `@${selectedMember.username} • ${event.title}` : ''}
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
    </div>
  );
}
