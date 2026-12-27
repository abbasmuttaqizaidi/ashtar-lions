export interface ExpenseFormDraft {
  title: string;
  amount: string;
  spentBy: string;
  spentOn: string;
  note: string;
  selectedUserId?: string;
  savedAt: string;
}

export interface QueuedExpense {
  localId: string;
  ownerProfileId: string;
  event_id: string;
  user_id: string;
  title: string;
  amount: number;
  category: string;
  spent_by: string;
  note: string;
  spent_on: string;
  queued_at: string;
}

export const OFFLINE_QUEUE_EVENT = 'al-offline-expense-queue-changed';

function draftStorageKey(eventId: string, userId: string): string {
  return `al_expense_form_draft_${eventId}_${userId}`;
}

function queueStorageKey(ownerProfileId: string): string {
  return `al_offline_expense_queue_${ownerProfileId}`;
}

export function loadExpenseFormDraft(
  eventId: string,
  userId: string
): ExpenseFormDraft | null {
  try {
    const raw = localStorage.getItem(draftStorageKey(eventId, userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ExpenseFormDraft>;
    if (
      !parsed ||
      (!parsed.title?.trim() && !parsed.amount?.trim() && !parsed.note?.trim())
    ) {
      return null;
    }
    return {
      title: parsed.title ?? '',
      amount: parsed.amount ?? '',
      spentBy: parsed.spentBy ?? '',
      spentOn: parsed.spentOn ?? '',
      note: parsed.note ?? '',
      selectedUserId: parsed.selectedUserId,
      savedAt: parsed.savedAt ?? new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveExpenseFormDraft(
  eventId: string,
  userId: string,
  draft: Omit<ExpenseFormDraft, 'savedAt'>
): void {
  try {
    const hasContent =
      draft.title.trim().length > 0 ||
      draft.amount.trim().length > 0 ||
      draft.note.trim().length > 0;
    if (!hasContent) {
      localStorage.removeItem(draftStorageKey(eventId, userId));
      return;
    }
    const payload: ExpenseFormDraft = {
      ...draft,
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem(draftStorageKey(eventId, userId), JSON.stringify(payload));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function clearExpenseFormDraft(eventId: string, userId: string): void {
  try {
    localStorage.removeItem(draftStorageKey(eventId, userId));
  } catch {
    // Ignore storage errors
  }
}

export function getQueuedExpenses(ownerProfileId: string): QueuedExpense[] {
  try {
    const raw = localStorage.getItem(queueStorageKey(ownerProfileId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedExpense[]) : [];
  } catch {
    return [];
  }
}

function writeQueuedExpenses(ownerProfileId: string, items: QueuedExpense[]): void {
  try {
    if (items.length === 0) {
      localStorage.removeItem(queueStorageKey(ownerProfileId));
    } else {
      localStorage.setItem(queueStorageKey(ownerProfileId), JSON.stringify(items));
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(OFFLINE_QUEUE_EVENT));
    }
  } catch {
    // Ignore storage errors
  }
}

export function enqueueOfflineExpense(
  ownerProfileId: string,
  item: Omit<QueuedExpense, 'localId' | 'ownerProfileId' | 'queued_at'>
): QueuedExpense {
  const existing = getQueuedExpenses(ownerProfileId);
  const localId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const queued: QueuedExpense = {
    ...item,
    localId,
    ownerProfileId,
    queued_at: new Date().toISOString(),
  };

  writeQueuedExpenses(ownerProfileId, [queued, ...existing]);
  return queued;
}

export function removeQueuedExpense(ownerProfileId: string, localId: string): QueuedExpense[] {
  const next = getQueuedExpenses(ownerProfileId).filter((q) => q.localId !== localId);
  writeQueuedExpenses(ownerProfileId, next);
  return next;
}

export function isLikelyNetworkError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  if (err instanceof TypeError) return true;
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes('failed to fetch') ||
    msg.includes('network') ||
    msg.includes('load failed') ||
    msg.includes('fetch') ||
    msg.includes('timeout') ||
    msg.includes('offline')
  );
}
