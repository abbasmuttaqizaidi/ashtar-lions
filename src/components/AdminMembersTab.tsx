import { useState } from 'react';
import { Crown, Shield, UserCheck, Users } from 'lucide-react';
import { Alert, Badge, Button, Card } from '../design-system';
import { setMemberRole } from '../lib/api';
import { formatShortDate } from '../lib/format';
import type { Profile, UserRole } from '../types/database';

interface AdminMembersTabProps {
  profiles: Profile[];
  currentUserId: string;
  onRefresh: () => Promise<void>;
}

export function AdminMembersTab({ profiles, currentUserId, onRefresh }: AdminMembersTabProps) {
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleRoleToggle = async (member: Profile) => {
    const nextRole: UserRole = member.role === 'super_admin' ? 'member' : 'super_admin';
    setUpdatingId(member.id);
    setError(null);
    try {
      await setMemberRole(member.id, nextRole);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update role.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <Alert variant="info" icon={<Shield className="w-4 h-4 text-ink" />}>
        <strong>Role Access:</strong> Only <strong>Super Admins</strong> can view all members&apos;
        contributions and manage annual events. <strong>Secondary Users</strong> only see their own
        entries.
      </Alert>

      {error && <Alert variant="error">{error}</Alert>}

      <div className="space-y-2.5">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5" />
          Registered Accounts ({profiles.length})
        </h3>

        {profiles.map((member) => {
          const isMe = member.id === currentUserId;
          const isAdmin = member.role === 'super_admin';
          const isBusy = updatingId === member.id;

          return (
            <Card key={member.id} padding="md" className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <p className="text-sm font-extrabold text-ink truncate">{member.name}</p>
                  {isMe && <Badge variant="secondary">You</Badge>}
                </div>
                <p className="text-xs text-ink-muted">
                  @{member.username} • Joined {formatShortDate(member.created_at)}
                </p>
                <div className="mt-1.5">
                  <Badge
                    variant={isAdmin ? 'primary' : 'secondary'}
                    icon={isAdmin ? <Crown className="w-3 h-3" /> : <UserCheck className="w-3 h-3" />}
                  >
                    {isAdmin ? 'Super Admin' : 'Secondary User'}
                  </Badge>
                </div>
              </div>

              <Button
                variant={isAdmin ? 'outline' : 'primary'}
                size="sm"
                disabled={isBusy}
                onClick={() => handleRoleToggle(member)}
              >
                {isBusy ? 'Saving...' : isAdmin ? 'Make Member' : 'Make Admin'}
              </Button>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
