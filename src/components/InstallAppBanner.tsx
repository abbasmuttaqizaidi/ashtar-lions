import { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { BottomSheet, Button, Card, IconButton } from '../design-system';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'al_install_banner_dismissed';

function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const navigatorStandalone =
    'standalone' in window.navigator &&
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
  return (
    navigatorStandalone || window.matchMedia('(display-mode: standalone)').matches
  );
}

function isIosDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
}

export function InstallAppBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [standalone, setStandalone] = useState<boolean>(() => isRunningStandalone());
  const [showIosGuide, setShowIosGuide] = useState(false);

  const isIos = isIosDevice();

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  if (standalone || dismissed) return null;
  if (!deferredPrompt && !isIos) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors in private mode
    }
  };

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return;
    }
    if (isIos) {
      setShowIosGuide(true);
    }
  };

  return (
    <>
      <Card padding="sm" className="mb-3 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/brand-emblem.png"
            alt="AshtarLions"
            className="w-8 h-8 rounded-lg object-cover shrink-0 ring-1 ring-border"
          />
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-ink truncate">Install AshtarLions</p>
            <p className="text-[11px] text-ink-muted truncate">
              Open full-screen from your Home Screen
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            variant="primary"
            size="sm"
            icon={<Download className="w-3.5 h-3.5" />}
            onClick={() => void handleInstallClick()}
          >
            Install
          </Button>
          <IconButton
            variant="ghost"
            size="sm"
            aria-label="Dismiss install banner"
            onClick={handleDismiss}
          >
            <X className="w-3.5 h-3.5" />
          </IconButton>
        </div>
      </Card>

      <BottomSheet
        open={showIosGuide}
        onClose={() => setShowIosGuide(false)}
        title="Install on iPhone / iPad"
        subtitle="Add AshtarLions to your Home Screen"
      >
        <div className="space-y-3">
          <Card variant="subtle" padding="md" className="space-y-2 text-xs text-ink">
            <p className="flex items-center gap-2 font-semibold">
              <span>1.</span>
              <span>
                Tap the <Share className="w-3.5 h-3.5 inline mx-0.5 text-ink" />{' '}
                <strong>Share</strong> button in your browser bar.
              </span>
            </p>
            <p className="flex items-center gap-2 font-semibold">
              <span>2.</span>
              <span>
                Scroll down and tap <strong>Add to Home Screen</strong>.
              </span>
            </p>
          </Card>

          <Button variant="primary" size="md" fullWidth onClick={() => setShowIosGuide(false)}>
            Got it
          </Button>
        </div>
      </BottomSheet>
    </>
  );
}
