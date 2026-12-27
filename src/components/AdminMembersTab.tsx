import { useState } from 'react';
import { Crown, Shield, UserCheck, Users } from 'lucide-react';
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
      <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 flex items-start gap-2.5">
        <Shield className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <p className="text-xs text-amber-900 leading-relaxed">
          <strong>Role Access:</strong> Only <strong>Super Admins</strong> can view all members&apos;
          contributions and manage annual events. <strong>Secondary Users</strong> only see their own hisab.
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      <div className="space-y-2.5">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5" />
          Registered Accounts ({profiles.length})
        </h3>

        {profiles.map((member) => {
          const isMe = member.id === currentUserId;
          const isAdmin = member.role === 'super_admin';
          const isBusy = updatingId === member.id;

          return (
            <div
              key={member.id}
              className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <p className="text-sm font-extrabold text-slate-900 truncate">{member.name}</p>
                  {isMe && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      You
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  @{member.username} • Joined {formatShortDate(member.created_at)}
                </p>
                <div className="mt-1.5">
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                      isAdmin
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {isAdmin ? <Crown className="w-3 h-3" /> : <UserCheck className="w-3 h-3" />}
                    {isAdmin ? 'Super Admin' : 'Secondary User'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleRoleToggle(member)}
                className={`shrink-0 min-h-[38px] px-3 rounded-xl text-xs font-bold border transition disabled:opacity-50 ${
                  isAdmin
                    ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                }`}
              >
                {isBusy ? 'Saving...' : isAdmin ? 'Make Member' : 'Make Admin'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
