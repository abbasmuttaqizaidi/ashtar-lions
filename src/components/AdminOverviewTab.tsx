import { useMemo, useState } from 'react';
import { ChevronRight, Crown, Search, Users, Wallet } from 'lucide-react';
import { formatINR } from '../lib/format';
import type { AnnualEvent, Contribution, Expense, Profile } from '../types/database';
import { BottomSheet } from './BottomSheet';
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
      {/* Event-Wide Hero Summary */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800 text-white p-5 shadow-lg shadow-slate-900/15">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-1.5 text-amber-300 text-[11px] font-bold uppercase tracking-wider">
            <Crown className="w-3.5 h-3.5" />
            Super Admin • Full Event Pool
          </div>
          <span className="text-[11px] font-semibold text-slate-300 bg-white/10 px-2.5 py-0.5 rounded-full">
            {event.event_year}
          </span>
        </div>

        <h2 className="text-base font-bold text-slate-100">{event.title}</h2>

        <div className="mt-3 mb-4">
          <p className="text-xs text-slate-400">Net Event Balance</p>
          <p
            className={`text-3xl font-extrabold font-mono-num tracking-tight mt-0.5 ${
              eventTotals.netBalance < 0 ? 'text-rose-400' : 'text-amber-300'
            }`}
          >
            {formatINR(eventTotals.netBalance)}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-white/5 border border-white/10 p-2.5">
            <p className="text-[10px] font-semibold text-emerald-300 uppercase">Total Contro</p>
            <p className="text-sm font-extrabold font-mono-num text-white mt-1">
              {formatINR(eventTotals.totalContro)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/5 border border-white/10 p-2.5">
            <p className="text-[10px] font-semibold text-rose-300 uppercase">Total Kharch</p>
            <p className="text-sm font-extrabold font-mono-num text-white mt-1">
              {formatINR(eventTotals.totalSpent)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/5 border border-white/10 p-2.5">
            <p className="text-[10px] font-semibold text-sky-300 uppercase">Contributors</p>
            <p className="text-sm font-extrabold font-mono-num text-white mt-1">
              {eventTotals.contributorsCount} / {profiles.length}
            </p>
          </div>
        </div>
      </div>

      {/* Member Contributions List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            Member-wise Contro &amp; Kharch
          </h3>
          <span className="text-[11px] font-semibold text-slate-400">Tap a member</span>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            placeholder="Search member name or @username..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full min-h-[44px] pl-10 pr-4 rounded-2xl border border-slate-200 bg-white text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none"
          />
        </div>

        {memberSummaries.length === 0 ? (
          <div className="rounded-2xl bg-white border border-dashed border-slate-300 p-6 text-center">
            <Wallet className="w-6 h-6 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-800">No matching members</p>
            <p className="text-xs text-slate-500 mt-1">Try a different name or username.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {memberSummaries.map((row) => {
              const pct =
                row.totalContro > 0
                  ? Math.min(Math.round((row.totalSpent / row.totalContro) * 100), 100)
                  : 0;
              const over = row.balance < 0;
              return (
                <button
                  key={row.profile.id}
                  type="button"
                  onClick={() => setSelectedMemberId(row.profile.id)}
                  className="w-full text-left rounded-2xl bg-white border border-slate-200/90 p-4 shadow-2xs hover:border-amber-400 active:scale-[0.99] transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-extrabold text-slate-900 truncate">
                          {row.profile.name}
                        </p>
                        {row.profile.role === 'super_admin' && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                            Admin
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">@{row.profile.username}</p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <div className="text-right">
                        <p className="text-xs font-semibold text-slate-400">Contro</p>
                        <p className="text-base font-extrabold font-mono-num text-emerald-600">
                          {formatINR(row.totalContro)}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 ml-1" />
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-600">
                      Spent:{' '}
                      <strong className="font-mono-num text-rose-600">
                        {formatINR(row.totalSpent)}
                      </strong>{' '}
                      <span className="text-slate-400">({row.expenseCount} items)</span>
                    </span>
                    <span className="text-slate-600">
                      Balance:{' '}
                      <strong
                        className={`font-mono-num ${
                          over ? 'text-rose-600' : 'text-slate-900'
                        }`}
                      >
                        {formatINR(row.balance)}
                      </strong>
                    </span>
                  </div>

                  {row.totalContro > 0 && (
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden mt-2">
                      <div
                        className={`h-full rounded-full ${
                          over ? 'bg-rose-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${over ? 100 : pct}%` }}
                      />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Member Drill-Down Sheet */}
      <BottomSheet
        open={Boolean(selectedMember)}
        onClose={() => setSelectedMemberId(null)}
        title={selectedMember ? `${selectedMember.name}'s Hisab` : ''}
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
