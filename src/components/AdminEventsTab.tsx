import { useState, type FormEvent } from 'react';
import { Calendar, CheckCircle2, Lock, Plus, Trash2 } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmInline,
  InputField,
} from '../design-system';
import { createAnnualEvent, deleteAnnualEvent, updateAnnualEventStatus } from '../lib/api';
import type { AnnualEvent } from '../types/database';

interface AdminEventsTabProps {
  events: AnnualEvent[];
  selectedEventId: string;
  currentUserId: string;
  onSelectEvent: (eventId: string) => void;
  onRefreshEvents: () => Promise<void>;
}

export function AdminEventsTab({
  events,
  selectedEventId,
  currentUserId,
  onSelectEvent,
  onRefreshEvents,
}: AdminEventsTabProps) {
  const [title, setTitle] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const created = await createAnnualEvent({
        title,
        event_year: Number(year) || new Date().getFullYear(),
        description,
        created_by: currentUserId,
      });
      setTitle('');
      setDescription('');
      await onRefreshEvents();
      onSelectEvent(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create annual event.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleStatus = async (ev: AnnualEvent) => {
    setBusyId(ev.id);
    setError(null);
    try {
      await updateAnnualEventStatus(ev.id, ev.status === 'active' ? 'closed' : 'active');
      await onRefreshEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update event status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      await deleteAnnualEvent(id);
      setConfirmDeleteId(null);
      await onRefreshEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete event.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <Card padding="md" className="rounded-3xl">
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-primary text-primary-foreground flex items-center justify-center">
              <Plus className="w-4 h-4 stroke-[2.5]" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-ink">Create Annual Event</h2>
              <p className="text-[11px] text-ink-muted">
                Members can log contributions &amp; expenses under active events
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-2">
              <InputField
                type="text"
                required
                placeholder="Event title (e.g. Annual Event 2027)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <InputField
              type="number"
              required
              min="2000"
              max="2100"
              placeholder="Year"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="font-bold font-mono-num"
            />
          </div>

          <InputField
            type="text"
            placeholder="Short description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          {error && <Alert variant="error">{error}</Alert>}

          <Button type="submit" variant="primary" size="md" fullWidth disabled={creating}>
            {creating ? 'Creating Event...' : 'Create Event'}
          </Button>
        </form>
      </Card>

      <div className="space-y-2.5">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5" />
          All Annual Events ({events.length})
        </h3>

        {events.map((ev) => {
          const isSelected = ev.id === selectedEventId;
          const isBusy = busyId === ev.id;
          return (
            <Card key={ev.id} active={isSelected} padding="md">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => onSelectEvent(ev.id)}
                      className="text-left text-sm font-extrabold text-ink hover:underline"
                    >
                      {ev.title}
                    </button>
                    <Badge variant={ev.status === 'active' ? 'positive' : 'secondary'}>
                      {ev.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Year: <span className="font-mono-num font-semibold">{ev.event_year}</span>
                    {ev.description ? ` • ${ev.description}` : ''}
                  </p>
                </div>
              </div>

              {confirmDeleteId === ev.id ? (
                <ConfirmInline
                  prompt="Delete this annual event?"
                  confirmLabel="Confirm Delete"
                  busy={isBusy}
                  onCancel={() => setConfirmDeleteId(null)}
                  onConfirm={() => handleDelete(ev.id)}
                />
              ) : (
                <div className="mt-3 pt-3 border-t border-border flex items-center justify-between gap-2 flex-wrap">
                  <Button
                    variant={ev.status === 'active' ? 'secondary' : 'positive'}
                    size="sm"
                    disabled={isBusy}
                    onClick={() => handleToggleStatus(ev)}
                    icon={
                      ev.status === 'active' ? (
                        <Lock className="w-3.5 h-3.5" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )
                    }
                  >
                    {ev.status === 'active' ? 'Close Event' : 'Reopen Event'}
                  </Button>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmDeleteId(ev.id)}
                    icon={<Trash2 className="w-3.5 h-3.5 text-negative" />}
                    className="text-negative bg-negative-soft hover:opacity-90"
                  >
                    Delete
                  </Button>
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
