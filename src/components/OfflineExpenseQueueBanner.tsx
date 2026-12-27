import { useCallback, useEffect, useRef, useState } from 'react';
import { CloudOff, RefreshCw, Trash2, Wifi } from 'lucide-react';
import { Alert, Badge, Button, Card, IconButton } from '../design-system';
import { saveExpense } from '../lib/api';
import { formatINR, formatShortDate } from '../lib/format';
import {
  OFFLINE_QUEUE_EVENT,
  getQueuedExpenses,
  isLikelyNetworkError,
  removeQueuedExpense,
  type QueuedExpense,
} from '../lib/offlineExpenses';

interface OfflineExpenseQueueBannerProps {
  ownerProfileId: string;
  onSynced: () => Promise<void>;
}

export function OfflineExpenseQueueBanner({
  ownerProfileId,
  onSynced,
}: OfflineExpenseQueueBannerProps) {
  const [queued, setQueued] = useState<QueuedExpense[]>(() =>
    getQueuedExpenses(ownerProfileId)
  );
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const syncingRef = useRef(false);

  const reloadQueue = useCallback(() => {
    setQueued(getQueuedExpenses(ownerProfileId));
  }, [ownerProfileId]);

  useEffect(() => {
    reloadQueue();
  }, [reloadQueue]);

  const syncQueue = useCallback(async () => {
    if (syncingRef.current) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    const pending = getQueuedExpenses(ownerProfileId);
    if (pending.length === 0) return;

    syncingRef.current = true;
    setSyncing(true);
    setSyncError(null);

    let syncedAny = false;
    try {
      // Sync oldest first so chronological order stays natural
      for (const item of [...pending].reverse()) {
        await saveExpense({
          event_id: item.event_id,
          user_id: item.user_id,
          title: item.title,
          amount: item.amount,
          category: item.category,
          spent_by: item.spent_by,
          note: item.note,
          spent_on: item.spent_on,
        });
        removeQueuedExpense(ownerProfileId, item.localId);
        syncedAny = true;
      }
      reloadQueue();
    } catch (err) {
      if (!isLikelyNetworkError(err)) {
        setSyncError(err instanceof Error ? err.message : 'Failed to sync offline draft.');
      }
    } finally {
      syncingRef.current = false;
      setSyncing(false);
      if (syncedAny) {
        await onSynced();
      }
    }
  }, [ownerProfileId, onSynced, reloadQueue]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void syncQueue();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    const handleQueueChanged = () => {
      reloadQueue();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener(OFFLINE_QUEUE_EVENT, handleQueueChanged);
    window.addEventListener('storage', handleQueueChanged);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener(OFFLINE_QUEUE_EVENT, handleQueueChanged);
      window.removeEventListener('storage', handleQueueChanged);
    };
  }, [reloadQueue, syncQueue]);

  useEffect(() => {
    if (isOnline && queued.length > 0 && !syncingRef.current && !syncError) {
      void syncQueue();
    }
  }, [isOnline, queued.length, syncError, syncQueue]);

  if (queued.length === 0 && isOnline) return null;

  return (
    <div className="mb-3 space-y-2.5">
      {!isOnline && queued.length === 0 && (
        <Alert variant="neutral" icon={<CloudOff className="w-4 h-4 text-ink" />}>
          You are offline. Any new expense you submit will be saved on this device and synced
          automatically when connection returns.
        </Alert>
      )}

      {queued.length > 0 && (
        <Card padding="md" className="space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <p className="text-xs font-extrabold text-ink">
                  Offline Drafts ({queued.length})
                </p>
                <Badge
                  variant={isOnline ? 'positive' : 'secondary'}
                  icon={
                    isOnline ? (
                      <Wifi className="w-3 h-3" />
                    ) : (
                      <CloudOff className="w-3 h-3" />
                    )
                  }
                >
                  {isOnline ? 'Ready to Sync' : 'Offline'}
                </Badge>
              </div>
              <p className="text-[11px] text-ink-muted mt-0.5">
                {isOnline
                  ? 'Connection restored. Sync queued expenses to save them to the event.'
                  : 'Saved safely on your device. Will sync automatically once back online.'}
              </p>
            </div>

            {isOnline && (
              <Button
                variant="primary"
                size="sm"
                disabled={syncing}
                icon={<RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />}
                onClick={() => void syncQueue()}
              >
                {syncing ? 'Syncing...' : 'Sync Now'}
              </Button>
            )}
          </div>

          {syncError && <Alert variant="error">{syncError}</Alert>}

          <div className="space-y-1.5">
            {queued.map((item) => (
              <div
                key={item.localId}
                className="flex items-center justify-between gap-2 rounded-lg border border-border bg-canvas px-2.5 py-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-ink truncate">{item.title}</p>
                  <p className="text-[11px] text-ink-muted truncate">
                    {formatShortDate(item.spent_on)} • {item.spent_by}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-xs font-extrabold font-mono-num text-negative-ink">
                    -{formatINR(item.amount)}
                  </span>
                  <IconButton
                    variant="danger"
                    size="sm"
                    disabled={syncing}
                    aria-label="Discard offline draft"
                    onClick={() => {
                      removeQueuedExpense(ownerProfileId, item.localId);
                      reloadQueue();
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </IconButton>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
