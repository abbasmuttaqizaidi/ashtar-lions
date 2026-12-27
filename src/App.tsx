import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  LayoutDashboard,
  LogOut,
  Plus,
  Receipt,
  RefreshCw,
  User,
  Users,
  Wallet,
} from 'lucide-react';
import { AdminEventsTab } from './components/AdminEventsTab';
import { AdminMembersTab } from './components/AdminMembersTab';
import { AdminOverviewTab } from './components/AdminOverviewTab';
import { AuthScreen } from './components/AuthScreen';
import { ExpenseModal, extractRecentExpenseTitles } from './components/ExpenseModal';
import { InstallAppBanner } from './components/InstallAppBanner';
import { OfflineExpenseQueueBanner } from './components/OfflineExpenseQueueBanner';
import { PersonalHisabView } from './components/PersonalHisabView';
import { ProfileView } from './components/ProfileView';
import { SupabaseSetupScreen } from './components/SupabaseSetupScreen';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  AdminPageSkeleton,
  Alert,
  AppBootSkeleton,
  Badge,
  BottomNav,
  Button,
  EmptyState,
  EventsPageSkeleton,
  IconButton,
  MembersPageSkeleton,
  PageLedgerSkeleton,
  SelectField,
  type BottomNavItem,
} from './design-system';
import {
  fetchAllProfiles,
  fetchContributions,
  fetchEvents,
  fetchExpenses,
  fetchPaymentRequests,
  fetchSharedMemberNames,
} from './lib/api';
import { formatDateRange } from './lib/format';
import { isSupabaseConfigured } from './lib/supabase';
import { TAB_STORAGE_KEYS, loadStoredTab, saveStoredTab } from './lib/tabStorage';

type AdminTab = 'overview' | 'my-entries' | 'events' | 'members';
type MemberTab = 'expenses' | 'contributions' | 'profile';

const ADMIN_TABS: readonly AdminTab[] = ['overview', 'my-entries', 'events', 'members'];
const MEMBER_TABS: readonly MemberTab[] = ['expenses', 'contributions', 'profile'];

function MainApp() {
  const queryClient = useQueryClient();
  const { session, profile, loading, signOut, refreshProfile } = useAuth();
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [adminTab, setAdminTab] = useState<AdminTab>(() =>
    loadStoredTab(TAB_STORAGE_KEYS.adminTab, ADMIN_TABS, 'overview')
  );
  const [memberTab, setMemberTab] = useState<MemberTab>(() =>
    loadStoredTab(TAB_STORAGE_KEYS.memberTab, MEMBER_TABS, 'expenses')
  );
  const [quickExpenseOpen, setQuickExpenseOpen] = useState(false);

  const isSuperAdmin = profile?.role === 'super_admin';

  useEffect(() => {
    document.documentElement.classList.toggle('theme-admin-dark', Boolean(isSuperAdmin));
    return () => {
      document.documentElement.classList.remove('theme-admin-dark');
    };
  }, [isSuperAdmin]);

  useEffect(() => {
    if (!profile) {
      setSelectedEventId('');
    }
  }, [profile]);

  const handleSelectAdminTab = useCallback((next: AdminTab) => {
    setAdminTab(next);
    saveStoredTab(TAB_STORAGE_KEYS.adminTab, next);
  }, []);

  const handleSelectMemberTab = useCallback((next: MemberTab) => {
    setMemberTab(next);
    saveStoredTab(TAB_STORAGE_KEYS.memberTab, next);
  }, []);

  const eventsQuery = useQuery({
    queryKey: ['events', profile?.id ?? '', isSuperAdmin],
    queryFn: fetchEvents,
    enabled: Boolean(profile),
  });

  const profilesQuery = useQuery({
    queryKey: ['profiles', profile?.id ?? ''],
    queryFn: fetchAllProfiles,
    enabled: Boolean(profile && isSuperAdmin),
  });

  const events = eventsQuery.data ?? [];
  const profiles = useMemo(
    () => (isSuperAdmin ? profilesQuery.data ?? [] : profile ? [profile] : []),
    [isSuperAdmin, profilesQuery.data, profile]
  );

  const resolvedSelectedEventId = useMemo(() => {
    if (!profile || events.length === 0) return '';
    if (selectedEventId && events.some((e) => e.id === selectedEventId)) {
      return selectedEventId;
    }
    return (events.find((e) => e.status === 'active') ?? events[0])?.id ?? '';
  }, [profile, events, selectedEventId]);

  const requestFilter = isSuperAdmin ? undefined : profile?.id;
  const controFilter =
    isSuperAdmin || profile?.can_view_shared_contributions ? undefined : profile?.id;
  const expenseFilter =
    isSuperAdmin || profile?.can_view_shared_expenses ? undefined : profile?.id;

  const contributionsQuery = useQuery({
    queryKey: ['contributions', resolvedSelectedEventId, controFilter ?? 'all'],
    queryFn: () => fetchContributions(resolvedSelectedEventId, controFilter),
    enabled: Boolean(profile && resolvedSelectedEventId),
  });

  const paymentRequestsQuery = useQuery({
    queryKey: ['paymentRequests', resolvedSelectedEventId, requestFilter ?? 'all'],
    queryFn: () => fetchPaymentRequests(resolvedSelectedEventId, requestFilter),
    enabled: Boolean(profile && resolvedSelectedEventId),
  });

  const expensesQuery = useQuery({
    queryKey: ['expenses', resolvedSelectedEventId, expenseFilter ?? 'all'],
    queryFn: () => fetchExpenses(resolvedSelectedEventId, expenseFilter),
    enabled: Boolean(profile && resolvedSelectedEventId),
  });

  const sharedNamesQuery = useQuery({
    queryKey: ['sharedMemberNames', profile?.id ?? ''],
    queryFn: fetchSharedMemberNames,
    enabled: Boolean(profile && !isSuperAdmin && profile.can_view_shared_contributions),
  });

  const invalidateEventsAndProfiles = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['events'] }),
      queryClient.invalidateQueries({ queryKey: ['profiles'] }),
    ]);
  }, [queryClient]);

  const invalidateEventLedger = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['contributions'] }),
      queryClient.invalidateQueries({ queryKey: ['paymentRequests'] }),
      queryClient.invalidateQueries({ queryKey: ['expenses'] }),
      queryClient.invalidateQueries({ queryKey: ['sharedMemberNames'] }),
    ]);
  }, [queryClient]);

  const refreshAll = useCallback(async () => {
    await refreshProfile();
    await Promise.all([invalidateEventsAndProfiles(), invalidateEventLedger()]);
  }, [refreshProfile, invalidateEventsAndProfiles, invalidateEventLedger]);

  const selectedEvent = useMemo(
    () => events.find((e) => e.id === resolvedSelectedEventId) ?? null,
    [events, resolvedSelectedEventId]
  );

  const eventContributions = useMemo(
    () =>
      resolvedSelectedEventId
        ? (contributionsQuery.data ?? []).filter((c) => c.event_id === resolvedSelectedEventId)
        : [],
    [contributionsQuery.data, resolvedSelectedEventId]
  );

  const eventPaymentRequests = useMemo(
    () =>
      resolvedSelectedEventId
        ? (paymentRequestsQuery.data ?? []).filter((r) => r.event_id === resolvedSelectedEventId)
        : [],
    [paymentRequestsQuery.data, resolvedSelectedEventId]
  );

  const eventExpenses = useMemo(
    () =>
      resolvedSelectedEventId
        ? (expensesQuery.data ?? []).filter((e) => e.event_id === resolvedSelectedEventId)
        : [],
    [expensesQuery.data, resolvedSelectedEventId]
  );

  const sharedMemberNames = sharedNamesQuery.data ?? {};

  const dataLoading =
    eventsQuery.isFetching ||
    profilesQuery.isFetching ||
    contributionsQuery.isFetching ||
    paymentRequestsQuery.isFetching ||
    expensesQuery.isFetching;

  const firstError =
    eventsQuery.error ||
    profilesQuery.error ||
    contributionsQuery.error ||
    paymentRequestsQuery.error ||
    expensesQuery.error ||
    sharedNamesQuery.error;
  const dataError = firstError instanceof Error ? firstError.message : null;

  const eventsLoading =
    eventsQuery.isPending || (eventsQuery.isFetching && !eventsQuery.data);
  const profilesLoading =
    isSuperAdmin && (profilesQuery.isPending || (profilesQuery.isFetching && !profilesQuery.data));
  const ledgerLoading =
    Boolean(resolvedSelectedEventId) &&
    (contributionsQuery.isPending ||
      (contributionsQuery.isFetching && !contributionsQuery.data) ||
      paymentRequestsQuery.isPending ||
      (paymentRequestsQuery.isFetching && !paymentRequestsQuery.data) ||
      expensesQuery.isPending ||
      (expensesQuery.isFetching && !expensesQuery.data) ||
      (!isSuperAdmin &&
        Boolean(profile?.can_view_shared_contributions) &&
        (sharedNamesQuery.isPending || (sharedNamesQuery.isFetching && !sharedNamesQuery.data))));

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
          onClick: () => handleSelectAdminTab('overview'),
        },
        {
          id: 'my-entries',
          label: 'My Entries',
          icon: <Wallet className="w-5 h-5" />,
          active: adminTab === 'my-entries',
          onClick: () => handleSelectAdminTab('my-entries'),
        },
        {
          id: 'events',
          label: 'Events',
          icon: <Calendar className="w-5 h-5" />,
          active: adminTab === 'events',
          onClick: () => handleSelectAdminTab('events'),
        },
        {
          id: 'members',
          label: 'Members',
          icon: <Users className="w-5 h-5" />,
          active: adminTab === 'members',
          onClick: () => handleSelectAdminTab('members'),
        },
      ];
    }

    return [
      {
        id: 'expenses',
        label: 'Expenses',
        icon: <Receipt className="w-5 h-5" />,
        active: memberTab === 'expenses',
        onClick: () => handleSelectMemberTab('expenses'),
      },
      {
        id: 'contributions',
        label: 'Contributions',
        icon: <Wallet className="w-5 h-5" />,
        active: memberTab === 'contributions',
        onClick: () => handleSelectMemberTab('contributions'),
      },
      {
        id: 'profile',
        label: 'Profile',
        icon: <User className="w-5 h-5" />,
        active: memberTab === 'profile',
        onClick: () => handleSelectMemberTab('profile'),
      },
    ];
  }, [isSuperAdmin, adminTab, memberTab, handleSelectAdminTab, handleSelectMemberTab]);

  if (!isSupabaseConfigured) {
    return <SupabaseSetupScreen />;
  }

  if (loading) {
    return <AppBootSkeleton />;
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
        <header className="sticky top-0 z-30 bg-surface border-b border-border px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2.5 flex-1 min-w-0 overflow-hidden">
              <img
                src="/brand-emblem.png"
                alt="AshtarLions"
                className="w-9 h-9 rounded-xl object-cover shrink-0 shadow-xs ring-1 ring-border"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0">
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
                className="border border-negative-border/60"
              >
                <LogOut className="w-4 h-4" />
              </IconButton>
            </div>
          </div>

          {((isSuperAdmin && events.length > 0) || (!isSuperAdmin && events.length > 1)) && (
            <SelectField
              aria-label="Select Annual Event"
              value={resolvedSelectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              leftAdornment={<Calendar className="w-4 h-4" />}
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title} ({ev.event_year}) —{' '}
                  {ev.status === 'active'
                    ? 'Current'
                    : isSuperAdmin
                    ? 'Inactive'
                    : 'Past (Read-only)'}
                </option>
              ))}
            </SelectField>
          )}

          {!isSuperAdmin && events.length === 1 && selectedEvent && (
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
            onSynced={isSuperAdmin ? refreshAll : invalidateEventLedger}
          />

          {dataError && (
            <Alert variant="error" className="mb-4">
              {dataError}
            </Alert>
          )}

          {isSuperAdmin ? (
            <>
              {adminTab === 'overview' &&
                (eventsLoading || profilesLoading || ledgerLoading ? (
                  <AdminPageSkeleton />
                ) : selectedEvent ? (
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
                    onCreateEventClick={() => handleSelectAdminTab('events')}
                  />
                ))}

              {adminTab === 'my-entries' &&
                (eventsLoading || ledgerLoading ? (
                  <PageLedgerSkeleton />
                ) : selectedEvent ? (
                  <PersonalHisabView
                    key={selectedEvent.id}
                    event={selectedEvent}
                    ownerProfile={profile}
                    contributions={myContributions}
                    paymentRequests={myPaymentRequests}
                    expenses={myExpenses}
                    canEdit={selectedEvent.status === 'active'}
                    isSuperAdminView={true}
                    onRefresh={invalidateEventLedger}
                  />
                ) : (
                  <NoEventsCard
                    isSuperAdmin={true}
                    onCreateEventClick={() => handleSelectAdminTab('events')}
                  />
                ))}

              {adminTab === 'events' &&
                (eventsLoading ? (
                  <EventsPageSkeleton />
                ) : (
                  <AdminEventsTab
                    events={events}
                    selectedEventId={resolvedSelectedEventId}
                    currentUserId={profile.id}
                    onSelectEvent={(id) => {
                      setSelectedEventId(id);
                      handleSelectAdminTab('overview');
                    }}
                    onRefreshEvents={invalidateEventsAndProfiles}
                  />
                ))}

              {adminTab === 'members' &&
                (profilesLoading ? (
                  <MembersPageSkeleton />
                ) : (
                  <AdminMembersTab
                    profiles={profiles}
                    currentUserId={profile.id}
                    onRefresh={invalidateEventsAndProfiles}
                  />
                ))}
            </>
          ) : memberTab === 'profile' ? (
            <ProfileView
              profile={profile}
              email={session.user.email}
              onUpdated={refreshAll}
              onSignOut={signOut}
            />
          ) : eventsLoading || ledgerLoading ? (
            <PageLedgerSkeleton
              showSubTabs={
                memberTab === 'contributions'
                  ? Boolean(profile.can_view_shared_contributions)
                  : Boolean(profile.can_view_shared_expenses)
              }
            />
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
              sharedContributions={
                profile.can_view_shared_contributions ? eventContributions : undefined
              }
              canViewSharedContributions={Boolean(profile.can_view_shared_contributions)}
              sharedMemberNames={sharedMemberNames}
              sharedExpenses={profile.can_view_shared_expenses ? eventExpenses : undefined}
              canViewSharedExpenses={Boolean(profile.can_view_shared_expenses)}
              canEdit={selectedEvent.status === 'active'}
              initialSection={memberTab === 'contributions' ? 'contro' : 'expenses'}
              hideSectionTabs={true}
              onRefresh={invalidateEventLedger}
            />
          )}
        </main>

        <BottomNav items={navItems} />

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
              recentTitles={extractRecentExpenseTitles(isSuperAdmin ? eventExpenses : myExpenses)}
              editing={null}
              onSaved={isSuperAdmin ? refreshAll : invalidateEventLedger}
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
