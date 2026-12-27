import { useState, type FormEvent } from 'react';
import { Calendar, CheckCircle2, Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  Alert,
  Badge,
  BottomSheet,
  Button,
  Card,
  ConfirmInline,
  EmptyState,
  InputField,
} from '../design-system';
import {
  createAnnualEvent,
  deleteAnnualEvent,
  setActiveEvent,
  updateAnnualEvent,
} from '../lib/api';
import { formatDateRange } from '../lib/format';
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
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [description, setDescription] = useState('');
  const [activateNow, setActivateNow] = useState(true);
  const [creating, setCreating] = useState(false);

  const [editingEvent, setEditingEvent] = useState<AnnualEvent | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editYear, setEditYear] = useState('');
  const [editStartDate, setEditStartDate] = useState('');
  const [editEndDate, setEditEndDate] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (startDate && endDate && endDate < startDate) {
      setError('End date must be on or after the start date.');
      return;
    }

    setCreating(true);
    setError(null);
    try {
      const created = await createAnnualEvent({
        title,
        event_year: Number(year) || new Date().getFullYear(),
        start_date: startDate || null,
        end_date: endDate || null,
        description,
        created_by: currentUserId,
        activate_now: activateNow,
      });
      setTitle('');
      setStartDate('');
      setEndDate('');
      setDescription('');
      await onRefreshEvents();
      onSelectEvent(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create annual event.');
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (ev: AnnualEvent) => {
    setEditError(null);
    setEditingEvent(ev);
    setEditTitle(ev.title);
    setEditYear(String(ev.event_year));
    setEditStartDate(ev.start_date ?? '');
    setEditEndDate(ev.end_date ?? '');
    setEditDescription(ev.description ?? '');
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingEvent) return;
    if (editStartDate && editEndDate && editEndDate < editStartDate) {
      setEditError('End date must be on or after the start date.');
      return;
    }

    setSavingEdit(true);
    setEditError(null);
    try {
      await updateAnnualEvent(editingEvent.id, {
        title: editTitle,
        event_year: Number(editYear) || editingEvent.event_year,
        start_date: editStartDate || null,
        end_date: editEndDate || null,
        description: editDescription,
      });
      setEditingEvent(null);
      await onRefreshEvents();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update event.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleActive = async (ev: AnnualEvent) => {
    setBusyId(ev.id);
    setError(null);
    try {
      await setActiveEvent(ev.status === 'active' ? null : ev.id);
      await onRefreshEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update active event.');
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
              <h2 className="text-sm font-extrabold text-ink">Create Event</h2>
              <p className="text-[11px] text-ink-muted">
                Members only see the event when you set it as active
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-2">
              <InputField
                label="Title"
                type="text"
                required
                placeholder="e.g. Annual Event 2026"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <InputField
              label="Year"
              type="number"
              required
              min="2000"
              max="2100"
              placeholder="2026"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="font-bold font-mono-num"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <InputField
              label="Start Date"
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <InputField
              label="End Date"
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>

          <InputField
            label="Description (Optional)"
            type="text"
            placeholder="Short event notes"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <label className="flex items-center gap-2.5 pt-1 text-xs font-semibold text-ink cursor-pointer select-none">
            <input
              type="checkbox"
              checked={activateNow}
              onChange={(e) => setActivateNow(e.target.checked)}
              className="w-4 h-4 rounded border-border accent-primary"
            />
            Set as current active event immediately
          </label>

          {error && <Alert variant="error">{error}</Alert>}

          <Button type="submit" variant="primary" size="md" fullWidth disabled={creating}>
            {creating ? 'Creating Event...' : 'Create Event'}
          </Button>
        </form>
      </Card>

      <div className="space-y-2.5">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5" />
          All Events ({events.length})
        </h3>

        {events.length === 0 ? (
          <EmptyState
            icon={<Calendar className="w-6 h-6" />}
            title="No events created yet"
            description="Create an event above with its dates and activate it when members should start adding entries."
          />
        ) : (
          events.map((ev) => {
            const isSelected = ev.id === selectedEventId;
            const isBusy = busyId === ev.id;
            const isActive = ev.status === 'active';
            return (
              <Card key={ev.id} active={isSelected} padding="md">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => onSelectEvent(ev.id)}
                        className="text-left text-sm font-extrabold text-ink hover:underline"
                      >
                        {ev.title}
                      </button>
                      <Badge variant={isActive ? 'positive' : 'secondary'}>
                        {isActive ? 'Current Event' : 'Inactive'}
                      </Badge>
                    </div>
                    <p className="text-xs text-ink-muted mt-1">
                      <span className="font-semibold text-ink">
                        {formatDateRange(ev.start_date, ev.end_date)}
                      </span>{' '}
                      • <span className="font-mono-num">{ev.event_year}</span>
                    </p>
                    {ev.description && (
                      <p className="text-xs text-ink-muted mt-1">{ev.description}</p>
                    )}
                  </div>
                </div>

                {confirmDeleteId === ev.id ? (
                  <ConfirmInline
                    prompt="Delete this event and all its entries?"
                    confirmLabel="Confirm Delete"
                    busy={isBusy}
                    onCancel={() => setConfirmDeleteId(null)}
                    onConfirm={() => handleDelete(ev.id)}
                  />
                ) : (
                  <div className="mt-3 pt-3 border-t border-border flex items-center justify-between gap-2 flex-wrap">
                    <Button
                      variant={isActive ? 'secondary' : 'positive'}
                      size="sm"
                      disabled={isBusy}
                      onClick={() => handleToggleActive(ev)}
                      icon={
                        isActive ? (
                          <Lock className="w-3.5 h-3.5" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )
                      }
                    >
                      {isActive ? 'Deactivate' : 'Set as Current'}
                    </Button>

                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEditModal(ev)}
                        icon={<Pencil className="w-3.5 h-3.5" />}
                      >
                        Edit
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
                  </div>
                )}
              </Card>
            );
          })
        )}
      </div>

      <BottomSheet
        open={Boolean(editingEvent)}
        onClose={() => setEditingEvent(null)}
        title="Edit Event"
        subtitle="Update event title, dates, or description"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-2">
              <InputField
                label="Title"
                type="text"
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
              />
            </div>
            <InputField
              label="Year"
              type="number"
              required
              min="2000"
              max="2100"
              value={editYear}
              onChange={(e) => setEditYear(e.target.value)}
              className="font-bold font-mono-num"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <InputField
              label="Start Date"
              type="date"
              required
              value={editStartDate}
              onChange={(e) => setEditStartDate(e.target.value)}
            />
            <InputField
              label="End Date"
              type="date"
              required
              value={editEndDate}
              onChange={(e) => setEditEndDate(e.target.value)}
            />
          </div>

          <InputField
            label="Description (Optional)"
            type="text"
            value={editDescription}
            onChange={(e) => setEditDescription(e.target.value)}
          />

          {editError && <Alert variant="error">{editError}</Alert>}

          <Button type="submit" variant="primary" size="lg" fullWidth disabled={savingEdit}>
            {savingEdit ? 'Saving...' : 'Save Changes'}
          </Button>
        </form>
      </BottomSheet>
    </div>
  );
}
