import { useState } from 'react';
import { Crown, Eye, EyeOff, Shield, UserCheck, Users } from 'lucide-react';
import { Alert, Badge, BottomSheet, Button, Card } from '../design-system';
import { setMemberExpenseSharing } from '../lib/api';
import { formatShortDate } from '../lib/format';
import type { Profile } from '../types/database';

interface AdminMembersTabProps {
  profiles: Profile[];
  currentUserId: string;
  onRefresh: () => Promise<void>;
}

export function AdminMembersTab({ profiles, currentUserId, onRefresh }: AdminMembersTabProps) {
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [confirmShareMember, setConfirmShareMember] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleUpdateExpenseSharing = async (member: Profile, allowShare: boolean) => {
    if (member.role === 'super_admin') return;
    setUpdatingId(member.id);
    setError(null);
    try {
      await setMemberExpenseSharing(member.id, allowShare);
      setConfirmShareMember(null);
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to update expense sharing permission.'
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const isConfirmBusy = Boolean(confirmShareMember && updatingId === confirmShareMember.id);

  return (
    <div className="space-y-4">
      <Alert variant="info" icon={<Shield className="w-4 h-4 text-ink" />}>
        <strong>Member Access:</strong> Choose which members can view all shared event expenses.
        Other accounts remain Secondary Users and cannot be made Admin.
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
          const isShared = Boolean(member.can_view_shared_expenses);
          const isBusy = updatingId === member.id;

          return (
            <Card key={member.id} padding="sm" className="flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <p className="text-[13px] font-extrabold text-ink truncate">{member.name}</p>
                  {isMe && <Badge variant="secondary">You</Badge>}
                </div>
                <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                  <Badge
                    variant={isAdmin ? 'primary' : 'secondary'}
                    icon={isAdmin ? <Crown className="w-3 h-3" /> : <UserCheck className="w-3 h-3" />}
                  >
                    {isAdmin ? 'Super Admin' : 'Member'}
                  </Badge>
                  {!isAdmin && isShared && (
                    <Badge variant="positive" icon={<Eye className="w-3 h-3" />}>
                      Shared
                    </Badge>
                  )}
                  <span className="text-[11px] text-ink-subtle">
                    {formatShortDate(member.created_at)}
                  </span>
                </div>
              </div>

              {!isAdmin && (
                <Button
                  variant={isShared ? 'outline' : 'primary'}
                  size="sm"
                  disabled={isBusy}
                  icon={
                    isShared ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )
                  }
                  onClick={() => {
                    if (isShared) {
                      void handleUpdateExpenseSharing(member, false);
                    } else {
                      setConfirmShareMember(member);
                    }
                  }}
                >
                  {isBusy ? 'Saving...' : isShared ? 'Unshare' : 'Share Expenses'}
                </Button>
              )}
            </Card>
          );
        })}
      </div>

      <BottomSheet
        open={Boolean(confirmShareMember)}
        onClose={() => {
          if (!isConfirmBusy) setConfirmShareMember(null);
        }}
        title="Share Expenses"
      >
        {confirmShareMember && (
          <div className="space-y-4">
            <p className="text-sm text-ink-muted leading-relaxed">
              Are you sure you want to share all event expenses with{' '}
              <strong className="text-ink">{confirmShareMember.name}</strong>? They will be able to
              view every member&apos;s expenses for the active event.
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <Button
                variant="outline"
                size="md"
                disabled={isConfirmBusy}
                onClick={() => setConfirmShareMember(null)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="md"
                disabled={isConfirmBusy}
                onClick={() => void handleUpdateExpenseSharing(confirmShareMember, true)}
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
