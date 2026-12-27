import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Crown,
  LayoutDashboard,
  LogOut,
  Receipt,
  RefreshCw,
  Users,
  Wallet,
} from 'lucide-react';
import { AdminEventsTab } from './components/AdminEventsTab';
import { AdminMembersTab } from './components/AdminMembersTab';
import { AdminOverviewTab } from './components/AdminOverviewTab';
import { AuthScreen } from './components/AuthScreen';
import { PersonalHisabView } from './components/PersonalHisabView';
import { SupabaseSetupScreen } from './components/SupabaseSetupScreen';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  fetchAllProfiles,
  fetchContributions,
  fetchEvents,
  fetchExpenses,
} from './lib/api';
import { isSupabaseConfigured } from './lib/supabase';
import type { AnnualEvent, Contribution, Expense, Profile } from './types/database';

type AdminTab = 'overview' | 'my-hisab' | 'events' | 'members';
type MemberTab = 'hisab' | 'contro' | 'expenses';

function MainApp() {
  const { session, profile, loading, signOut, refreshProfile } = useAuth();
  const [events, setEvents] = useState<AnnualEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [adminTab, setAdminTab] = useState<AdminTab>('overview');
  const [memberTab, setMemberTab] = useState<MemberTab>('hisab');

  const isSuperAdmin = profile?.role === 'super_admin';

  const loadEventsAndProfiles = useCallback(async () => {
    if (!profile) return;
    setDataError(null);
    try {
      const [eventList, profileList] = await Promise.all([
        fetchEvents(),
        profile.role === 'super_admin' ? fetchAllProfiles() : Promise.resolve([profile]),
      ]);
      setEvents(eventList);
      setProfiles(profileList);
      setSelectedEventId((prev) => {
        if (prev && eventList.some((e) => e.id === prev)) return prev;
        const activeFirst = eventList.find((e) => e.status === 'active') ?? eventList[0];
        return activeFirst ? activeFirst.id : '';
      });
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Failed to load events.');
    }
  }, [profile]);

  const loadEventLedger = useCallback(async () => {
    if (!profile || !selectedEventId) {
      setContributions([]);
      setExpenses([]);
      return;
    }
    setDataLoading(true);
    setDataError(null);
    try {
      const targetFilter = profile.role === 'super_admin' ? undefined : profile.id;
      const [controRows, expenseRows] = await Promise.all([
        fetchContributions(selectedEventId, targetFilter),
        fetchExpenses(selectedEventId, targetFilter),
      ]);
      setContributions(controRows);
      setExpenses(expenseRows);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Failed to load event ledger.');
    } finally {
      setDataLoading(false);
    }
  }, [profile, selectedEventId]);

  useEffect(() => {
    if (profile) {
      void loadEventsAndProfiles();
    }
  }, [profile, loadEventsAndProfiles]);

  useEffect(() => {
    if (profile && selectedEventId) {
      void loadEventLedger();
    }
  }, [profile, selectedEventId, loadEventLedger]);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadEventsAndProfiles(), loadEventLedger()]);
  }, [loadEventsAndProfiles, loadEventLedger]);

  const selectedEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) ?? null,
    [events, selectedEventId]
  );

  const myContributions = useMemo(
    () => (profile ? contributions.filter((c) => c.user_id === profile.id) : []),
    [contributions, profile]
  );

  const myExpenses = useMemo(
    () => (profile ? expenses.filter((e) => e.user_id === profile.id) : []),
    [expenses, profile]
  );

  if (!isSupabaseConfigured) {
    return <SupabaseSetupScreen />;
  }

  if (loading) {
    return (
      <div className="min-h-dvh bg-slate-100 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-900 text-amber-400 flex items-center justify-center animate-pulse">
            <Crown className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-slate-600">Loading Ashtar Lions...</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return <AuthScreen />;
  }

  if (!profile) {
    return (
      <div className="min-h-dvh bg-slate-100 flex justify-center">
        <div className="w-full max-w-md bg-white min-h-dvh p-6 flex flex-col items-center justify-center text-center">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mb-3">
            <Crown className="w-6 h-6" />
          </div>
          <h2 className="text-base font-extrabold text-slate-900">Setting up your profile...</h2>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed max-w-xs">
            If this persists, make sure <code className="font-mono">supabase/schema.sql</code> was
            executed in your Supabase SQL Editor.
          </p>
          <div className="flex items-center gap-2 mt-5">
            <button
              type="button"
              onClick={() => void refreshProfile()}
              className="min-h-[42px] px-4 rounded-xl bg-slate-900 text-white text-xs font-bold"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="min-h-[42px] px-4 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-slate-100 flex justify-center">
      <div className="w-full max-w-md bg-slate-50 min-h-dvh shadow-sm flex flex-col relative">
        {/* Sticky Mobile App Header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 pt-3 pb-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-slate-900 text-amber-400 flex items-center justify-center shrink-0">
                <Crown className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h1 className="text-sm font-extrabold text-slate-900 truncate">Ashtar Lions</h1>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                      isSuperAdmin
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {isSuperAdmin ? 'Super Admin' : 'Member'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 truncate">
                  {profile.name} (@{profile.username})
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void refreshAll()}
                aria-label="Refresh data"
                className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center hover:bg-slate-200"
              >
                <RefreshCw className={`w-4 h-4 ${dataLoading ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => void signOut()}
                aria-label="Sign out"
                className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center hover:bg-rose-100"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Annual Event Selector */}
          {events.length > 0 && (
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
              <select
                aria-label="Select Annual Event"
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="flex-1 min-h-[38px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 focus:border-amber-500 focus:outline-none"
              >
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title} ({ev.event_year}) — {ev.status === 'active' ? 'Active' : 'Closed'}
                  </option>
                ))}
              </select>
            </div>
          )}
        </header>

        {/* Main Scrollable Content */}
        <main className="flex-1 px-4 pt-4 pb-24">
          {dataError && (
            <div className="mb-4 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-700">
              {dataError}
            </div>
          )}

          {isSuperAdmin ? (
            <>
              {adminTab === 'overview' && (
                selectedEvent ? (
                  <AdminOverviewTab
                    event={selectedEvent}
                    profiles={profiles}
                    contributions={contributions}
                    expenses={expenses}
                    onRefresh={refreshAll}
                  />
                ) : (
                  <NoEventsCard
                    isSuperAdmin={true}
                    onCreateEventClick={() => setAdminTab('events')}
                  />
                )
              )}

              {adminTab === 'my-hisab' && (
                selectedEvent ? (
                  <PersonalHisabView
                    event={selectedEvent}
                    ownerProfile={profile}
                    contributions={myContributions}
                    expenses={myExpenses}
                    canEdit={true}
                    onRefresh={loadEventLedger}
                  />
                ) : (
                  <NoEventsCard
                    isSuperAdmin={true}
                    onCreateEventClick={() => setAdminTab('events')}
                  />
                )
              )}

              {adminTab === 'events' && (
                <AdminEventsTab
                  events={events}
                  selectedEventId={selectedEventId}
                  currentUserId={profile.id}
                  onSelectEvent={(id) => {
                    setSelectedEventId(id);
                    setAdminTab('overview');
                  }}
                  onRefreshEvents={loadEventsAndProfiles}
                />
              )}

              {adminTab === 'members' && (
                <AdminMembersTab
                  profiles={profiles}
                  currentUserId={profile.id}
                  onRefresh={loadEventsAndProfiles}
                />
              )}
            </>
          ) : (
            <>
              {!selectedEvent ? (
                <NoEventsCard isSuperAdmin={false} />
              ) : (
                <PersonalHisabView
                  key={memberTab}
                  event={selectedEvent}
                  ownerProfile={profile}
                  contributions={myContributions}
                  expenses={myExpenses}
                  canEdit={selectedEvent.status === 'active'}
                  initialSection={
                    memberTab === 'contro'
                      ? 'contro'
                      : memberTab === 'expenses'
                      ? 'expenses'
                      : 'all'
                  }
                  hideSectionTabs={memberTab !== 'hisab'}
                  onRefresh={loadEventLedger}
                />
              )}
            </>
          )}
        </main>

        {/* Sticky Mobile Bottom Navigation */}
        <nav
          aria-label="Primary Navigation"
          className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))]"
        >
          {isSuperAdmin ? (
            <div className="grid grid-cols-4 gap-1">
              <BottomNavButton
                active={adminTab === 'overview'}
                icon={<LayoutDashboard className="w-5 h-5" />}
                label="Overview"
                onClick={() => setAdminTab('overview')}
              />
              <BottomNavButton
                active={adminTab === 'my-hisab'}
                icon={<Wallet className="w-5 h-5" />}
                label="My Hisab"
                onClick={() => setAdminTab('my-hisab')}
              />
              <BottomNavButton
                active={adminTab === 'events'}
                icon={<Calendar className="w-5 h-5" />}
                label="Events"
                onClick={() => setAdminTab('events')}
              />
              <BottomNavButton
                active={adminTab === 'members'}
                icon={<Users className="w-5 h-5" />}
                label="Members"
                onClick={() => setAdminTab('members')}
              />
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1">
              <BottomNavButton
                active={memberTab === 'hisab'}
                icon={<LayoutDashboard className="w-5 h-5" />}
                label="My Hisab"
                onClick={() => setMemberTab('hisab')}
              />
              <BottomNavButton
                active={memberTab === 'contro'}
                icon={<Wallet className="w-5 h-5" />}
                label="Contro"
                onClick={() => setMemberTab('contro')}
              />
              <BottomNavButton
                active={memberTab === 'expenses'}
                icon={<Receipt className="w-5 h-5" />}
                label="Expenses"
                onClick={() => setMemberTab('expenses')}
              />
            </div>
          )}
        </nav>
      </div>
    </div>
  );
}

function BottomNavButton({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-[48px] rounded-2xl flex flex-col items-center justify-center gap-0.5 transition ${
        active
          ? 'bg-slate-900 text-amber-300 font-bold'
          : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100 font-semibold'
      }`}
    >
      {icon}
      <span className="text-[10px] leading-none">{label}</span>
    </button>
  );
}

function NoEventsCard({
  isSuperAdmin,
  onCreateEventClick,
}: {
  isSuperAdmin: boolean;
  onCreateEventClick?: () => void;
}) {
  return (
    <div className="rounded-3xl bg-white border border-dashed border-slate-300 p-7 text-center mt-4">
      <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto mb-3">
        <Calendar className="w-6 h-6" />
      </div>
      <h2 className="text-sm font-extrabold text-slate-900">No Annual Events Found</h2>
      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
        {isSuperAdmin
          ? 'Create your first annual event to start tracking member contributions and expenses.'
          : 'No annual event is active right now. Ask your Super Admin to create an annual event.'}
      </p>
      {isSuperAdmin && onCreateEventClick && (
        <button
          type="button"
          onClick={onCreateEventClick}
          className="mt-4 min-h-[44px] px-5 rounded-2xl bg-slate-900 text-white text-xs font-bold"
        >
          Go to Events Tab
        </button>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainApp />
    </AuthProvider>
  );
}
