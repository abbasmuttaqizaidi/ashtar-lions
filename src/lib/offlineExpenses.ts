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

// Pure in-memory session stores (zero browser storage usage)
const draftStore = new Map<string, ExpenseFormDraft>();
const queueStore = new Map<string, QueuedExpense[]>();

function draftKey(eventId: string, userId: string): string {
  return `${eventId}:${userId}`;
}

export function loadExpenseFormDraft(
  eventId: string,
  userId: string
): ExpenseFormDraft | null {
  const existing = draftStore.get(draftKey(eventId, userId));
  if (!existing) return null;
  if (!existing.title.trim() && !existing.amount.trim() && !existing.note.trim()) {
    return null;
  }
  return existing;
}

export function saveExpenseFormDraft(
  eventId: string,
  userId: string,
  draft: Omit<ExpenseFormDraft, 'savedAt'>
): void {
  const hasContent =
    draft.title.trim().length > 0 ||
    draft.amount.trim().length > 0 ||
    draft.note.trim().length > 0;
  const key = draftKey(eventId, userId);
  if (!hasContent) {
    draftStore.delete(key);
    return;
  }
  draftStore.set(key, {
    ...draft,
    savedAt: new Date().toISOString(),
  });
}

export function clearExpenseFormDraft(eventId: string, userId: string): void {
  draftStore.delete(draftKey(eventId, userId));
}

export function getQueuedExpenses(ownerProfileId: string): QueuedExpense[] {
  return queueStore.get(ownerProfileId) ?? [];
}

function writeQueuedExpenses(ownerProfileId: string, items: QueuedExpense[]): void {
  if (items.length === 0) {
    queueStore.delete(ownerProfileId);
  } else {
    queueStore.set(ownerProfileId, items);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OFFLINE_QUEUE_EVENT));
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
