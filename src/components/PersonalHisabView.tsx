import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Lock,
  Pencil,
  Plus,
  Receipt,
  Trash2,
  Wallet,
} from 'lucide-react';
import { deleteContribution, deleteExpense } from '../lib/api';
import { formatINR, formatShortDate } from '../lib/format';
import {
  EXPENSE_CATEGORIES,
  type AnnualEvent,
  type Contribution,
  type Expense,
  type Profile,
} from '../types/database';
import { ContributionModal } from './ContributionModal';
import { ExpenseModal } from './ExpenseModal';

export type LedgerSection = 'all' | 'contro' | 'expenses';

interface PersonalHisabViewProps {
  event: AnnualEvent;
  ownerProfile: Profile;
  contributions: Contribution[];
  expenses: Expense[];
  canEdit: boolean;
  isSuperAdminView?: boolean;
  initialSection?: LedgerSection;
  hideSectionTabs?: boolean;
  onRefresh: () => Promise<void>;
}

type TimelineItem =
  | { kind: 'contro'; date: string; createdAt: string; data: Contribution }
  | { kind: 'expense'; date: string; createdAt: string; data: Expense };

export function PersonalHisabView({
  event,
  ownerProfile,
  contributions,
  expenses,
  canEdit,
  isSuperAdminView = false,
  initialSection = 'all',
  hideSectionTabs = false,
  onRefresh,
}: PersonalHisabViewProps) {
  const [section, setSection] = useState<LedgerSection>(initialSection);
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [controModalOpen, setControModalOpen] = useState(false);
  const [editingContro, setEditingContro] = useState<Contribution | null>(null);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const activeSection = hideSectionTabs ? initialSection : section;

  const totals = useMemo(() => {
    const totalContro = contributions.reduce((sum, item) => sum + item.amount, 0);
    const totalSpent = expenses.reduce((sum, item) => sum + item.amount, 0);
    const balance = totalContro - totalSpent;
    const spentPct = totalContro > 0 ? Math.min(Math.round((totalSpent / totalContro) * 100), 100) : 0;
    return { totalContro, totalSpent, balance, spentPct };
  }, [contributions, expenses]);

  const filteredExpenses = useMemo(() => {
    if (categoryFilter === 'All') return expenses;
    return expenses.filter((item) => item.category === categoryFilter);
  }, [expenses, categoryFilter]);

  const timeline = useMemo<TimelineItem[]>(() => {
    const items: TimelineItem[] = [
      ...contributions.map((c) => ({
        kind: 'contro' as const,
        date: c.contributed_on,
        createdAt: c.created_at,
        data: c,
      })),
      ...filteredExpenses.map((ex) => ({
        kind: 'expense' as const,
        date: ex.spent_on,
        createdAt: ex.created_at,
        data: ex,
      })),
    ];

    return items.sort((a, b) => {
      const dateCompare = b.date.localeCompare(a.date);
      if (dateCompare !== 0) return dateCompare;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [contributions, filteredExpenses]);

  const handleDeleteContro = async (id: string) => {
    setDeletingId(id);
    setActionError(null);
    try {
      await deleteContribution(id);
      setConfirmDeleteId(null);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete entry.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteExpense = async (id: string) => {
    setDeletingId(id);
    setActionError(null);
    try {
      await deleteExpense(id);
      setConfirmDeleteId(null);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete expense.');
    } finally {
      setDeletingId(null);
    }
  };

  const isOverspent = totals.balance < 0;

  return (
    <div className="space-y-4">
      {/* Summary Hero Card */}
      <div className="rounded-3xl bg-slate-900 text-white p-5 shadow-lg shadow-slate-900/10">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
              {isSuperAdminView ? `${ownerProfile.name}'s Hisab` : 'My Event Hisab'}
            </p>
            <p className="text-xs text-slate-400">
              {event.title} • @{ownerProfile.username}
            </p>
          </div>
          <span
            className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
              event.status === 'active'
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'bg-slate-700 text-slate-300'
            }`}
          >
            {event.status === 'active' ? 'Active' : 'Closed'}
          </span>
        </div>

        <div className="mb-4">
          <p className="text-xs text-slate-400 font-medium">
            {isOverspent ? 'Overspent By (Extra Kharch)' : 'Remaining Balance (Baki)'}
          </p>
          <p
            className={`text-3xl font-extrabold font-mono-num tracking-tight mt-0.5 ${
              isOverspent ? 'text-rose-400' : 'text-white'
            }`}
          >
            {formatINR(Math.abs(totals.balance))}
          </p>
        </div>

        {/* Utilization Bar */}
        <div className="mb-4">
          <div className="flex justify-between text-[11px] text-slate-400 mb-1.5">
            <span>Contro Used</span>
            <span className="font-mono-num font-semibold text-slate-200">
              {totals.totalContro > 0
                ? `${Math.round((totals.totalSpent / totals.totalContro) * 100)}%`
                : '0%'}
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isOverspent
                  ? 'bg-rose-500'
                  : totals.spentPct > 80
                  ? 'bg-amber-400'
                  : 'bg-emerald-400'
              }`}
              style={{ width: `${isOverspent ? 100 : totals.spentPct}%` }}
            />
          </div>
        </div>

        {/* 2-Column Contro vs Spent */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-white/5 border border-white/10 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
              <ArrowDownLeft className="w-3.5 h-3.5" />
              Total Contro
            </div>
            <p className="text-lg font-extrabold font-mono-num text-white mt-1">
              {formatINR(totals.totalContro)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/5 border border-white/10 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-300">
              <ArrowUpRight className="w-3.5 h-3.5" />
              Total Kharch
            </div>
            <p className="text-lg font-extrabold font-mono-num text-white mt-1">
              {formatINR(totals.totalSpent)}
            </p>
          </div>
        </div>
      </div>

      {/* Closed Event Lock Notice */}
      {!canEdit && (
        <div className="rounded-2xl bg-slate-100 border border-slate-200 px-4 py-3 flex items-center gap-2.5 text-xs text-slate-600">
          <Lock className="w-4 h-4 text-slate-500 shrink-0" />
          <span>This annual event is closed by the Super Admin. Entries are read-only.</span>
        </div>
      )}

      {/* Action Buttons */}
      {canEdit && (
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setEditingContro(null);
              setControModalOpen(true);
            }}
            className="min-h-[48px] rounded-2xl bg-emerald-600 text-white font-bold text-sm flex items-center justify-center gap-1.5 shadow-sm shadow-emerald-600/20 hover:bg-emerald-700 active:scale-[0.98] transition"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            Add Contro
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingExpense(null);
              setExpenseModalOpen(true);
            }}
            className="min-h-[48px] rounded-2xl bg-white border border-slate-200 text-slate-900 font-bold text-sm flex items-center justify-center gap-1.5 shadow-sm hover:bg-slate-50 active:scale-[0.98] transition"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            Add Expense
          </button>
        </div>
      )}

      {actionError && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
          {actionError}
        </div>
      )}

      {/* Section Filter Tabs */}
      {!hideSectionTabs && (
        <div className="grid grid-cols-3 bg-slate-200/70 p-1 rounded-2xl">
          <button
            type="button"
            onClick={() => setSection('all')}
            className={`min-h-[38px] rounded-xl text-xs font-bold transition ${
              activeSection === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            All ({contributions.length + expenses.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('contro')}
            className={`min-h-[38px] rounded-xl text-xs font-bold transition ${
              activeSection === 'contro' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600'
            }`}
          >
            Contro ({contributions.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('expenses')}
            className={`min-h-[38px] rounded-xl text-xs font-bold transition ${
              activeSection === 'expenses' ? 'bg-white text-rose-700 shadow-sm' : 'text-slate-600'
            }`}
          >
            Kharch ({expenses.length})
          </button>
        </div>
      )}

      {/* Expense Category Filter Chips */}
      {(activeSection === 'expenses' || activeSection === 'all') && expenses.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {['All', ...EXPENSE_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                categoryFilter === cat
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* Entries List */}
      <div className="space-y-2.5">
        {activeSection === 'contro' && (
          <>
            {contributions.length === 0 ? (
              <EmptyLedgerCard
                icon={<Wallet className="w-6 h-6 text-emerald-600" />}
                title="No contro added yet"
                description="Tap 'Add Contro' to record how much contribution you gave for this event (e.g. ₹2,000)."
              />
            ) : (
              contributions.map((item) => (
                <ControRowCard
                  key={item.id}
                  item={item}
                  canEdit={canEdit}
                  confirmDelete={confirmDeleteId === item.id}
                  deleting={deletingId === item.id}
                  onRequestDelete={() => setConfirmDeleteId(item.id)}
                  onCancelDelete={() => setConfirmDeleteId(null)}
                  onConfirmDelete={() => handleDeleteContro(item.id)}
                  onEdit={() => {
                    setEditingContro(item);
                    setControModalOpen(true);
                  }}
                />
              ))
            )}
          </>
        )}

        {activeSection === 'expenses' && (
          <>
            {filteredExpenses.length === 0 ? (
              <EmptyLedgerCard
                icon={<Receipt className="w-6 h-6 text-rose-500" />}
                title={categoryFilter === 'All' ? 'No expenses listed yet' : `No expenses in ${categoryFilter}`}
                description="Tap 'Add Expense' to list items you purchased from your contro."
              />
            ) : (
              filteredExpenses.map((item) => (
                <ExpenseRowCard
                  key={item.id}
                  item={item}
                  canEdit={canEdit}
                  confirmDelete={confirmDeleteId === item.id}
                  deleting={deletingId === item.id}
                  onRequestDelete={() => setConfirmDeleteId(item.id)}
                  onCancelDelete={() => setConfirmDeleteId(null)}
                  onConfirmDelete={() => handleDeleteExpense(item.id)}
                  onEdit={() => {
                    setEditingExpense(item);
                    setExpenseModalOpen(true);
                  }}
                />
              ))
            )}
          </>
        )}

        {activeSection === 'all' && (
          <>
            {timeline.length === 0 ? (
              <EmptyLedgerCard
                icon={<Wallet className="w-6 h-6 text-amber-600" />}
                title="Your hisab is empty for this event"
                description="Start by adding your Contro (e.g. ₹2,000), then list every Kharch (expense) you make from it."
              />
            ) : (
              timeline.map((entry) =>
                entry.kind === 'contro' ? (
                  <ControRowCard
                    key={`c-${entry.data.id}`}
                    item={entry.data}
                    canEdit={canEdit}
                    confirmDelete={confirmDeleteId === entry.data.id}
                    deleting={deletingId === entry.data.id}
                    onRequestDelete={() => setConfirmDeleteId(entry.data.id)}
                    onCancelDelete={() => setConfirmDeleteId(null)}
                    onConfirmDelete={() => handleDeleteContro(entry.data.id)}
                    onEdit={() => {
                      setEditingContro(entry.data);
                      setControModalOpen(true);
                    }}
                  />
                ) : (
                  <ExpenseRowCard
                    key={`e-${entry.data.id}`}
                    item={entry.data}
                    canEdit={canEdit}
                    confirmDelete={confirmDeleteId === entry.data.id}
                    deleting={deletingId === entry.data.id}
                    onRequestDelete={() => setConfirmDeleteId(entry.data.id)}
                    onCancelDelete={() => setConfirmDeleteId(null)}
                    onConfirmDelete={() => handleDeleteExpense(entry.data.id)}
                    onEdit={() => {
                      setEditingExpense(entry.data);
                      setExpenseModalOpen(true);
                    }}
                  />
                )
              )
            )}
          </>
        )}
      </div>

      {/* Modals */}
      <ContributionModal
        open={controModalOpen}
        onClose={() => setControModalOpen(false)}
        eventId={event.id}
        targetUserId={ownerProfile.id}
        defaultContributorName={ownerProfile.name}
        editing={editingContro}
        onSaved={onRefresh}
      />

      <ExpenseModal
        open={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        eventId={event.id}
        targetUserId={ownerProfile.id}
        defaultSpentBy={ownerProfile.name}
        editing={editingExpense}
        onSaved={onRefresh}
      />
    </div>
  );
}

function EmptyLedgerCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl bg-white border border-dashed border-slate-300 p-6 text-center">
      <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-3">
        {icon}
      </div>
      <p className="text-sm font-bold text-slate-900">{title}</p>
      <p className="text-xs text-slate-500 mt-1 leading-relaxed">{description}</p>
    </div>
  );
}

function ControRowCard({
  item,
  canEdit,
  confirmDelete,
  deleting,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  onEdit,
}: {
  item: Contribution;
  canEdit: boolean;
  confirmDelete: boolean;
  deleting: boolean;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
  onEdit: () => void;
}) {
  return (
    <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 shadow-2xs">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <ArrowDownLeft className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-sm font-bold text-slate-900 truncate">
                {item.contributor_name || 'Contro'}
              </span>
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                {item.payment_mode}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Contro • {formatShortDate(item.contributed_on)}
            </p>
            {item.note && <p className="text-xs text-slate-600 mt-1">{item.note}</p>}
          </div>
        </div>

        <div className="text-right shrink-0">
          <p className="text-base font-extrabold font-mono-num text-emerald-600">
            +{formatINR(item.amount)}
          </p>
          {canEdit && !confirmDelete && (
            <div className="flex items-center justify-end gap-1 mt-1.5">
              <button
                type="button"
                onClick={onEdit}
                aria-label="Edit contribution"
                className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center hover:bg-slate-200"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onRequestDelete}
                aria-label="Delete contribution"
                className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center hover:bg-rose-100"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {canEdit && confirmDelete && (
        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-rose-600">Delete this contro entry?</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCancelDelete}
              className="px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-bold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={onConfirmDelete}
              className="px-3 py-1.5 rounded-lg bg-rose-600 text-xs font-bold text-white disabled:opacity-60"
            >
              {deleting ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ExpenseRowCard({
  item,
  canEdit,
  confirmDelete,
  deleting,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  onEdit,
}: {
  item: Expense;
  canEdit: boolean;
  confirmDelete: boolean;
  deleting: boolean;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
  onEdit: () => void;
}) {
  return (
    <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 shadow-2xs">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <ArrowUpRight className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900 break-words">{item.title}</p>
            <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                {item.category}
              </span>
              <span className="text-xs text-slate-500">{formatShortDate(item.spent_on)}</span>
            </div>
            {item.spent_by && (
              <p className="text-[11px] text-slate-500 mt-1">Spent by: {item.spent_by}</p>
            )}
            {item.note && <p className="text-xs text-slate-600 mt-1">{item.note}</p>}
          </div>
        </div>

        <div className="text-right shrink-0">
          <p className="text-base font-extrabold font-mono-num text-rose-600">
            -{formatINR(item.amount)}
          </p>
          {canEdit && !confirmDelete && (
            <div className="flex items-center justify-end gap-1 mt-1.5">
              <button
                type="button"
                onClick={onEdit}
                aria-label="Edit expense"
                className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center hover:bg-slate-200"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onRequestDelete}
                aria-label="Delete expense"
                className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center hover:bg-rose-100"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {canEdit && confirmDelete && (
        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-rose-600">Delete this expense?</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCancelDelete}
              className="px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-bold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={onConfirmDelete}
              className="px-3 py-1.5 rounded-lg bg-rose-600 text-xs font-bold text-white disabled:opacity-60"
            >
              {deleting ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
