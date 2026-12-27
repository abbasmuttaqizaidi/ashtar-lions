import { useState, type FormEvent } from 'react';
import { Calendar, CheckCircle2, Lock, Plus, Trash2 } from 'lucide-react';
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
      {/* Create New Annual Event Form */}
      <form
        onSubmit={handleCreate}
        className="rounded-3xl bg-white border border-slate-200 p-4 shadow-2xs space-y-3"
      >
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
            <Plus className="w-4 h-4 stroke-[2.5]" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">Create Annual Event</h2>
            <p className="text-[11px] text-slate-500">Members can log contro &amp; expenses under active events</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="col-span-2">
            <input
              type="text"
              required
              placeholder="Event title (e.g. Annual Event 2027)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-900 focus:bg-white focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <input
              type="number"
              required
              min="2000"
              max="2100"
              placeholder="Year"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold font-mono-num text-slate-900 focus:bg-white focus:border-amber-500 focus:outline-none"
            />
          </div>
        </div>

        <input
          type="text"
          placeholder="Short description (optional)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-900 focus:bg-white focus:border-amber-500 focus:outline-none"
        />

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={creating}
          className="w-full min-h-[46px] rounded-2xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 transition disabled:opacity-60"
        >
          {creating ? 'Creating Event...' : 'Create Event'}
        </button>
      </form>

      {/* Existing Events List */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5" />
          All Annual Events ({events.length})
        </h3>

        {events.map((ev) => {
          const isSelected = ev.id === selectedEventId;
          const isBusy = busyId === ev.id;
          return (
            <div
              key={ev.id}
              className={`rounded-2xl bg-white border p-4 shadow-2xs ${
                isSelected ? 'border-amber-400 ring-2 ring-amber-400/20' : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => onSelectEvent(ev.id)}
                      className="text-left text-sm font-extrabold text-slate-900 hover:text-amber-700"
                    >
                      {ev.title}
                    </button>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                        ev.status === 'active'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {ev.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Year: <span className="font-mono-num font-semibold">{ev.event_year}</span>
                    {ev.description ? ` • ${ev.description}` : ''}
                  </p>
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleToggleStatus(ev)}
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                    ev.status === 'active'
                      ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  }`}
                >
                  {ev.status === 'active' ? (
                    <>
                      <Lock className="w-3.5 h-3.5" /> Close Event
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" /> Reopen Event
                    </>
                  )}
                </button>

                {confirmDeleteId === ev.id ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 text-xs font-bold text-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(ev.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-xs font-bold text-white"
                    >
                      Confirm Delete
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(ev.id)}
                    className="min-h-[36px] px-3 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold flex items-center gap-1 hover:bg-rose-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
