import { useState } from 'react';
import { Crown, Eye, EyeOff, Shield, UserCheck, Users } from 'lucide-react';
import { Alert, Badge, BottomSheet, Button, Card } from '../design-system';
import { setMemberContributionSharing, setMemberExpenseSharing } from '../lib/api';
import { formatShortDate } from '../lib/format';
import type { Profile } from '../types/database';

interface AdminMembersTabProps {
  profiles: Profile[];
  currentUserId: string;
  onRefresh: () => Promise<void>;
}

type ShareScope = 'expenses' | 'contributions';

export function AdminMembersTab({ profiles, currentUserId, onRefresh }: AdminMembersTabProps) {
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);
  const [confirmShare, setConfirmShare] = useState<{
    member: Profile;
    scope: ShareScope;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleUpdateSharing = async (member: Profile, scope: ShareScope, allowShare: boolean) => {
    if (member.role === 'super_admin') return;
    const key = `${member.id}:${scope}`;
    setUpdatingKey(key);
    setError(null);
    try {
      if (scope === 'expenses') {
        await setMemberExpenseSharing(member.id, allowShare);
      } else {
        await setMemberContributionSharing(member.id, allowShare);
      }
      setConfirmShare(null);
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to update sharing permission.'
      );
    } finally {
      setUpdatingKey(null);
    }
  };

  const isConfirmBusy = Boolean(
    confirmShare && updatingKey === `${confirmShare.member.id}:${confirmShare.scope}`
  );

  return (
    <div className="space-y-4">
      <Alert variant="info" icon={<Shield className="w-4 h-4 text-ink" />}>
        <strong>Member Access:</strong> Choose which members can view all shared event expenses
        and/or total contributions. Other accounts remain Secondary Users and cannot be made Admin.
      </Alert>

      {error && <Alert variant="error">{error}</Alert>}

      <div className="space-y-2">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5" />
          Registered Accounts ({profiles.length})
        </h3>

        {profiles.map((member) => {
          const isMe = member.id === currentUserId;
          const isAdmin = member.role === 'super_admin';
          const isExpensesShared = Boolean(member.can_view_shared_expenses);
          const isControShared = Boolean(member.can_view_shared_contributions);
          const expensesBusy = updatingKey === `${member.id}:expenses`;
          const controBusy = updatingKey === `${member.id}:contributions`;

          return (
            <Card key={member.id} padding="sm" className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                  <p className="text-[13px] font-extrabold text-ink truncate">{member.name}</p>
                  {isMe && <Badge variant="secondary">You</Badge>}
                </div>
                <span className="text-[11px] text-ink-subtle shrink-0">
                  {formatShortDate(member.created_at)}
                </span>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <Badge
                  variant={isAdmin ? 'primary' : 'secondary'}
                  icon={isAdmin ? <Crown className="w-3 h-3" /> : <UserCheck className="w-3 h-3" />}
                >
                  {isAdmin ? 'Super Admin' : 'Member'}
                </Badge>
                {!isAdmin && isExpensesShared && (
                  <Badge variant="positive" icon={<Eye className="w-3 h-3" />}>
                    Expenses Shared
                  </Badge>
                )}
                {!isAdmin && isControShared && (
                  <Badge variant="positive" icon={<Eye className="w-3 h-3" />}>
                    Contributions Shared
                  </Badge>
                )}
              </div>

              {!isAdmin && (
                <div className="pt-1.5 border-t border-border grid grid-cols-2 gap-1.5">
                  <Button
                    variant={isExpensesShared ? 'outline' : 'primary'}
                    size="sm"
                    disabled={expensesBusy || controBusy}
                    icon={
                      isExpensesShared ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )
                    }
                    onClick={() => {
                      if (isExpensesShared) {
                        void handleUpdateSharing(member, 'expenses', false);
                      } else {
                        setConfirmShare({ member, scope: 'expenses' });
                      }
                    }}
                  >
                    {expensesBusy
                      ? 'Saving...'
                      : isExpensesShared
                      ? 'Unshare Expenses'
                      : 'Share Expenses'}
                  </Button>

                  <Button
                    variant={isControShared ? 'outline' : 'secondary'}
                    size="sm"
                    disabled={expensesBusy || controBusy}
                    icon={
                      isControShared ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )
                    }
                    onClick={() => {
                      if (isControShared) {
                        void handleUpdateSharing(member, 'contributions', false);
                      } else {
                        setConfirmShare({ member, scope: 'contributions' });
                      }
                    }}
                  >
                    {controBusy
                      ? 'Saving...'
                      : isControShared
                      ? 'Unshare Contros'
                      : 'Share Contros'}
                  </Button>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      <BottomSheet
        open={Boolean(confirmShare)}
        onClose={() => {
          if (!isConfirmBusy) setConfirmShare(null);
        }}
        title={
          confirmShare?.scope === 'contributions' ? 'Share Total Contributions' : 'Share Expenses'
        }
      >
        {confirmShare && (
          <div className="space-y-4">
            <p className="text-sm text-ink-muted leading-relaxed">
              {confirmShare.scope === 'contributions' ? (
                <>
                  Are you sure you want to share all event contributions with{' '}
                  <strong className="text-ink">{confirmShare.member.name}</strong>? They will be
                  able to view total collected contributions and breakdown for the active event.
                </>
              ) : (
                <>
                  Are you sure you want to share all event expenses with{' '}
                  <strong className="text-ink">{confirmShare.member.name}</strong>? They will be
                  able to view every member&apos;s expenses for the active event.
                </>
              )}
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <Button
                variant="outline"
                size="md"
                disabled={isConfirmBusy}
                onClick={() => setConfirmShare(null)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="md"
                disabled={isConfirmBusy}
                onClick={() =>
                  void handleUpdateSharing(confirmShare.member, confirmShare.scope, true)
                }
              >
                {isConfirmBusy ? 'Sharing...' : 'Confirm Share'}
              </Button>
            </div>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
