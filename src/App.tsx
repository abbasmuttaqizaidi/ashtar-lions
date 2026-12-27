import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  LayoutDashboard,
  LogOut,
  Plus,
  Receipt,
  RefreshCw,
  Users,
  Wallet,
} from 'lucide-react';
import { AdminEventsTab } from './components/AdminEventsTab';
import { AdminMembersTab } from './components/AdminMembersTab';
import { AdminOverviewTab } from './components/AdminOverviewTab';
import { AuthScreen } from './components/AuthScreen';
import { ExpenseModal } from './components/ExpenseModal';
import { InstallAppBanner } from './components/InstallAppBanner';
import { OfflineExpenseQueueBanner } from './components/OfflineExpenseQueueBanner';
import { PersonalHisabView } from './components/PersonalHisabView';
import { SupabaseSetupScreen } from './components/SupabaseSetupScreen';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  Alert,
  Badge,
  BottomNav,
  Button,
  EmptyState,
  IconButton,
  SelectField,
  type BottomNavItem,
} from './design-system';
import {
  fetchAllProfiles,
  fetchContributions,
  fetchEvents,
  fetchExpenses,
  fetchPaymentRequests,
} from './lib/api';
import { formatDateRange } from './lib/format';
import { isSupabaseConfigured } from './lib/supabase';
import type { AnnualEvent, Contribution, Expense, PaymentRequest, Profile } from './types/database';

type AdminTab = 'overview' | 'my-entries' | 'events' | 'members';
type MemberTab = 'expenses' | 'contributions';

function MainApp() {
  const { session, profile, loading, signOut, refreshProfile } = useAuth();
  const [events, setEvents] = useState<AnnualEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [paymentRequests, setPaymentRequests] = useState<PaymentRequest[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [adminTab, setAdminTab] = useState<AdminTab>('overview');
  const [memberTab, setMemberTab] = useState<MemberTab>('expenses');
  const [quickExpenseOpen, setQuickExpenseOpen] = useState(false);

  const isSuperAdmin = profile?.role === 'super_admin';

  useEffect(() => {
    document.documentElement.classList.toggle('theme-admin-dark', Boolean(isSuperAdmin));
    return () => {
      document.documentElement.classList.remove('theme-admin-dark');
    };
  }, [isSuperAdmin]);

  const loadEventsAndProfiles = useCallback(async () => {
    if (!profile) return;
    setDataError(null);
    try {
      const [eventList, profileList] = await Promise.all([
        fetchEvents(),
        profile.role === 'super_admin' ? fetchAllProfiles() : Promise.resolve([profile]),
      ]);
      const visibleEvents =
        profile.role === 'super_admin'
          ? eventList
          : eventList.filter((e) => e.status === 'active');
      setEvents(visibleEvents);
      setProfiles(profileList);
      setSelectedEventId((prev) => {
        if (profile.role !== 'super_admin') {
          const activeOnly = visibleEvents.find((e) => e.status === 'active');
          return activeOnly ? activeOnly.id : '';
        }
        if (prev && visibleEvents.some((e) => e.id === prev)) return prev;
        const activeFirst = visibleEvents.find((e) => e.status === 'active') ?? visibleEvents[0];
        return activeFirst ? activeFirst.id : '';
      });
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Failed to load events.');
    }
  }, [profile]);

  const loadEventLedger = useCallback(async () => {
    if (!profile || !selectedEventId) {
      setContributions([]);
      setPaymentRequests([]);
      setExpenses([]);
      return;
    }
    setDataLoading(true);
    setDataError(null);
    try {
      const targetFilter = profile.role === 'super_admin' ? undefined : profile.id;
      const expenseFilter =
        profile.role === 'super_admin' || profile.can_view_shared_expenses
          ? undefined
          : profile.id;
      const [controRows, requestRows, expenseRows] = await Promise.all([
        fetchContributions(selectedEventId, targetFilter),
        fetchPaymentRequests(selectedEventId, targetFilter),
        fetchExpenses(selectedEventId, expenseFilter),
      ]);
      setContributions(controRows);
      setPaymentRequests(requestRows);
      setExpenses(expenseRows);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Failed to load event entries.');
    } finally {
      setDataLoading(false);
    }
  }, [profile, selectedEventId]);

  useEffect(() => {
    if (profile) {
      void loadEventsAndProfiles();
    } else {
      setEvents([]);
      setSelectedEventId('');
      setProfiles([]);
      setContributions([]);
      setPaymentRequests([]);
      setExpenses([]);
      setAdminTab('overview');
      setMemberTab('expenses');
    }
  }, [profile, loadEventsAndProfiles]);

  useEffect(() => {
    if (profile) {
      void loadEventLedger();
    }
  }, [profile, selectedEventId, loadEventLedger]);

  const refreshAll = useCallback(async () => {
    await Promise.all([refreshProfile(), loadEventsAndProfiles(), loadEventLedger()]);
  }, [refreshProfile, loadEventsAndProfiles, loadEventLedger]);

  const selectedEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) ?? null,
    [events, selectedEventId]
  );

  const eventContributions = useMemo(
    () => (selectedEventId ? contributions.filter((c) => c.event_id === selectedEventId) : []),
    [contributions, selectedEventId]
  );

  const eventPaymentRequests = useMemo(
    () => (selectedEventId ? paymentRequests.filter((r) => r.event_id === selectedEventId) : []),
    [paymentRequests, selectedEventId]
  );

  const eventExpenses = useMemo(
    () => (selectedEventId ? expenses.filter((e) => e.event_id === selectedEventId) : []),
    [expenses, selectedEventId]
  );

  const myContributions = useMemo(
    () => (profile ? eventContributions.filter((c) => c.user_id === profile.id) : []),
    [eventContributions, profile]
  );

  const myPaymentRequests = useMemo(
    () => (profile ? eventPaymentRequests.filter((r) => r.user_id === profile.id) : []),
    [eventPaymentRequests, profile]
  );

  const myExpenses = useMemo(
    () => (profile ? eventExpenses.filter((e) => e.user_id === profile.id) : []),
    [eventExpenses, profile]
  );

  const navItems = useMemo<BottomNavItem[]>(() => {
    if (isSuperAdmin) {
      return [
        {
          id: 'overview',
          label: 'Overview',
          icon: <LayoutDashboard className="w-5 h-5" />,
          active: adminTab === 'overview',
          onClick: () => setAdminTab('overview'),
        },
        {
          id: 'my-entries',
          label: 'My Entries',
          icon: <Wallet className="w-5 h-5" />,
          active: adminTab === 'my-entries',
          onClick: () => setAdminTab('my-entries'),
        },
        {
          id: 'events',
          label: 'Events',
          icon: <Calendar className="w-5 h-5" />,
          active: adminTab === 'events',
          onClick: () => setAdminTab('events'),
        },
        {
          id: 'members',
          label: 'Members',
          icon: <Users className="w-5 h-5" />,
          active: adminTab === 'members',
          onClick: () => setAdminTab('members'),
        },
      ];
    }

    return [
      {
        id: 'expenses',
        label: 'Expenses',
        icon: <Receipt className="w-5 h-5" />,
        active: memberTab === 'expenses',
        onClick: () => setMemberTab('expenses'),
      },
      {
        id: 'contributions',
        label: 'Contributions',
        icon: <Wallet className="w-5 h-5" />,
        active: memberTab === 'contributions',
        onClick: () => setMemberTab('contributions'),
      },
    ];
  }, [isSuperAdmin, adminTab, memberTab]);

  if (!isSupabaseConfigured) {
    return <SupabaseSetupScreen />;
  }

  if (loading) {
    return (
      <div className="min-h-dvh bg-canvas-outer flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <img
            src="/brand-emblem.png"
            alt="AshtarLions"
            className="w-14 h-14 rounded-2xl object-cover shadow-md ring-1 ring-border animate-pulse"
          />
          <p className="text-sm font-semibold text-ink-muted">Loading AshtarLions...</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return <AuthScreen />;
  }

  if (!profile) {
    return (
      <div className="min-h-dvh bg-canvas-outer flex justify-center">
        <div className="w-full max-w-md bg-surface min-h-dvh p-6 flex flex-col items-center justify-center text-center">
          <img
            src="/brand-emblem.png"
            alt="AshtarLions"
            className="w-14 h-14 rounded-2xl object-cover shadow-md ring-1 ring-border mb-3"
          />
          <h2 className="text-base font-extrabold text-ink">Setting up your profile...</h2>
          <p className="text-xs text-ink-muted mt-1 leading-relaxed max-w-xs">
            If this persists, make sure <code className="font-mono">supabase/schema.sql</code> was
            executed in your Supabase SQL Editor.
          </p>
          <div className="flex items-center gap-2 mt-5">
            <Button variant="primary" size="sm" onClick={() => void refreshProfile()}>
              Retry
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void signOut()}>
              Sign Out
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-canvas-outer flex justify-center overflow-x-clip">
      <div className="w-full max-w-md bg-canvas min-h-dvh shadow-sm flex flex-col relative">
        {/* Sticky Mobile App Header */}
        <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur-md border-b border-border px-4 pt-3 pb-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/brand-emblem.png"
                alt="AshtarLions"
                className="w-9 h-9 rounded-xl object-cover shrink-0 shadow-xs ring-1 ring-border"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h1 className="text-sm font-extrabold text-ink truncate">AshtarLions</h1>
                  <Badge variant={isSuperAdmin ? 'primary' : 'secondary'}>
                    {isSuperAdmin ? 'Super Admin' : 'Member'}
                  </Badge>
                </div>
                <p className="text-[11px] text-ink-muted truncate">{profile.name}</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <IconButton
                variant="secondary"
                size="md"
                onClick={() => void refreshAll()}
                aria-label="Refresh data"
              >
                <RefreshCw className={`w-4 h-4 ${dataLoading ? 'animate-spin' : ''}`} />
              </IconButton>
              <IconButton
                variant="danger"
                size="md"
                onClick={() => void signOut()}
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </IconButton>
            </div>
          </div>

          {isSuperAdmin && events.length > 0 && (
            <SelectField
              aria-label="Select Annual Event"
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              leftAdornment={<Calendar className="w-4 h-4" />}
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title} ({ev.event_year}) — {ev.status === 'active' ? 'Current' : 'Inactive'}
                </option>
              ))}
            </SelectField>
          )}

          {!isSuperAdmin && selectedEvent && (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-canvas border border-border px-3 py-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Calendar className="w-4 h-4 text-ink-muted shrink-0" />
                <span className="font-bold text-ink truncate">{selectedEvent.title}</span>
              </div>
              <span className="text-[11px] font-medium text-ink-muted shrink-0">
                {formatDateRange(selectedEvent.start_date, selectedEvent.end_date)}
              </span>
            </div>
          )}
        </header>

        <main className="flex-1 px-4 pt-4 pb-28">
          <InstallAppBanner />
          <OfflineExpenseQueueBanner
            ownerProfileId={profile.id}
            onSynced={isSuperAdmin ? refreshAll : loadEventLedger}
          />

          {dataError && (
            <Alert variant="error" className="mb-4">
              {dataError}
            </Alert>
          )}

          {isSuperAdmin ? (
            <>
              {adminTab === 'overview' &&
                (selectedEvent ? (
                  <AdminOverviewTab
                    key={selectedEvent.id}
                    event={selectedEvent}
                    profiles={profiles}
                    contributions={eventContributions}
                    paymentRequests={eventPaymentRequests}
                    expenses={eventExpenses}
                    onRefresh={refreshAll}
                  />
                ) : (
                  <NoEventsCard
                    isSuperAdmin={true}
                    onCreateEventClick={() => setAdminTab('events')}
                  />
                ))}

              {adminTab === 'my-entries' &&
                (selectedEvent ? (
                  <PersonalHisabView
                    key={selectedEvent.id}
                    event={selectedEvent}
                    ownerProfile={profile}
                    contributions={myContributions}
                    paymentRequests={myPaymentRequests}
                    expenses={myExpenses}
                    canEdit={selectedEvent.status === 'active'}
                    isSuperAdminView={true}
                    onRefresh={loadEventLedger}
                  />
                ) : (
                  <NoEventsCard
                    isSuperAdmin={true}
                    onCreateEventClick={() => setAdminTab('events')}
                  />
                ))}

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
          ) : !selectedEvent ? (
            <NoEventsCard isSuperAdmin={false} />
          ) : (
            <PersonalHisabView
              key={`${selectedEvent.id}-${memberTab}`}
              event={selectedEvent}
              ownerProfile={profile}
              contributions={myContributions}
              paymentRequests={myPaymentRequests}
              expenses={myExpenses}
              sharedExpenses={profile.can_view_shared_expenses ? eventExpenses : undefined}
              canViewSharedExpenses={Boolean(profile.can_view_shared_expenses)}
              canEdit={selectedEvent.status === 'active'}
              initialSection={memberTab === 'contributions' ? 'contro' : 'expenses'}
              hideSectionTabs={true}
              onRefresh={loadEventLedger}
            />
          )}
        </main>

        {(isSuperAdmin || Boolean(selectedEvent)) && <BottomNav items={navItems} />}

        {selectedEvent && selectedEvent.status === 'active' && (
          <>
            <div className="fixed bottom-[calc(4.6rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 w-full max-w-md px-4 pointer-events-none z-20 flex justify-end">
              <Button
                variant="primary"
                size="sm"
                aria-label="Add Expense"
                onClick={() => setQuickExpenseOpen(true)}
                className="pointer-events-auto w-12 h-12 p-0 rounded-full! shadow-lg shadow-slate-950/25 ring-1 ring-border/40"
              >
                <Plus className="w-5 h-5 stroke-[2.5]" />
              </Button>
            </div>

            <ExpenseModal
              open={quickExpenseOpen}
              onClose={() => setQuickExpenseOpen(false)}
              eventId={selectedEvent.id}
              targetUserId={profile.id}
              defaultSpentBy={profile.name}
              memberOptions={isSuperAdmin ? profiles : undefined}
              editing={null}
              onSaved={isSuperAdmin ? refreshAll : loadEventLedger}
            />
          </>
        )}
      </div>
    </div>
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
    <EmptyState
      className="mt-4"
      icon={<Calendar className="w-6 h-6" />}
      title={isSuperAdmin ? 'No Active Event Selected' : 'No Active Event'}
      description={
        isSuperAdmin
          ? 'Create an event with its dates and set it as the current event so members can start adding entries.'
          : 'No event is currently active. Entries will appear here once the Super Admin sets an active event.'
      }
      action={
        isSuperAdmin && onCreateEventClick ? (
          <Button variant="primary" size="md" onClick={onCreateEventClick}>
            Go to Events Tab
          </Button>
        ) : undefined
      }
    />
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainApp />
    </AuthProvider>
  );
}
