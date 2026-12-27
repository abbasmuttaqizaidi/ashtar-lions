import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Eye, LogOut, Shield, User, UserCheck } from 'lucide-react';
import { Alert, Badge, Button, Card, IconBox, InputField } from '../design-system';
import { updateProfileName } from '../lib/api';
import { formatShortDate } from '../lib/format';
import type { Profile } from '../types/database';

interface ProfileViewProps {
  profile: Profile;
  email?: string;
  onUpdated: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function ProfileView({ profile, email, onUpdated, onSignOut }: ProfileViewProps) {
  const [name, setName] = useState(profile.name);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setName(profile.name);
  }, [profile.name]);

  const trimmed = name.trim();
  const isUnchanged = trimmed === profile.name.trim();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (trimmed.length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (isUnchanged) return;

    setSaving(true);
    setError(null);
    setSavedNotice(false);
    try {
      await updateProfileName(profile.id, trimmed);
      await onUpdated();
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update name.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      <Card variant="primary" padding="sm" className="rounded-2xl">
        <div className="flex items-center gap-3">
          <IconBox variant="surface" size="lg">
            <User className="w-5 h-5" />
          </IconBox>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2 className="text-base font-extrabold text-white truncate">{profile.name}</h2>
              <Badge variant="dark-surface">Member</Badge>
            </div>
            <p className="text-[11px] text-slate-300 truncate mt-0.5">
              {email ? `${email} • ` : ''}Joined {formatShortDate(profile.created_at)}
            </p>
          </div>
        </div>
      </Card>

      <Card padding="md">
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <h3 className="text-sm font-extrabold text-ink">Edit Profile</h3>
            <p className="text-[11px] text-ink-muted mt-0.5">
              You can update your display name here.
            </p>
          </div>

          <InputField
            label="Full Name"
            type="text"
            required
            minLength={2}
            placeholder="Enter your full name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setSavedNotice(false);
              setError(null);
            }}
            leftAdornment={<UserCheck className="w-4 h-4" />}
          />

          {error && <Alert variant="error">{error}</Alert>}

          {savedNotice && (
            <Alert variant="positive" icon={<CheckCircle2 className="w-4 h-4 text-positive-ink" />}>
              Profile name updated.
            </Alert>
          )}

          <Button
            type="submit"
            variant="primary"
            size="md"
            fullWidth
            disabled={saving || isUnchanged || trimmed.length < 2}
          >
            {saving ? 'Saving...' : 'Save Name'}
          </Button>
        </form>
      </Card>

      <Card padding="md" className="space-y-2">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
          <Shield className="w-3.5 h-3.5" />
          Account Access
        </p>

        <div className="divide-y divide-border text-xs">
          <div className="py-2 flex items-center justify-between gap-2">
            <span className="text-ink-muted font-medium">Shared Event Expenses</span>
            <Badge
              variant={profile.can_view_shared_expenses ? 'positive' : 'secondary'}
              icon={profile.can_view_shared_expenses ? <Eye className="w-3 h-3" /> : undefined}
            >
              {profile.can_view_shared_expenses ? 'Enabled' : 'Own Only'}
            </Badge>
          </div>

          <div className="py-2 flex items-center justify-between gap-2">
            <span className="text-ink-muted font-medium">Shared Event Contributions</span>
            <Badge
              variant={profile.can_view_shared_contributions ? 'positive' : 'secondary'}
              icon={profile.can_view_shared_contributions ? <Eye className="w-3 h-3" /> : undefined}
            >
              {profile.can_view_shared_contributions ? 'Enabled' : 'Own Only'}
            </Badge>
          </div>
        </div>
      </Card>

      <Button
        variant="danger"
        size="md"
        fullWidth
        icon={<LogOut className="w-4 h-4" />}
        onClick={() => void onSignOut()}
      >
        Sign Out
      </Button>
    </div>
  );
}
