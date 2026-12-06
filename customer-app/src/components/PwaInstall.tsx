'use client';

import { createContext, useContext, useEffect, useId, useState, useSyncExternalStore, type ReactNode } from 'react';
import { ChevronRight, Download } from 'lucide-react';

type InstallPrompt = Event & {
  prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

const InstallContext = createContext<{
  prompt: InstallPrompt | null;
  installed: boolean;
  requestInstall: () => Promise<boolean>;
} | null>(null);

export function PwaInstallProvider({ children }: { children: ReactNode }) {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const capturePrompt = (event: Event) => {
      const install = event as InstallPrompt;
      if (typeof install.prompt !== 'function') return;
      event.preventDefault();
      setPrompt(install);
    };
    const finishInstall = () => {
      setInstalled(true);
      setPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', capturePrompt);
    window.addEventListener('appinstalled', finishInstall);
    return () => {
      window.removeEventListener('beforeinstallprompt', capturePrompt);
      window.removeEventListener('appinstalled', finishInstall);
    };
  }, []);

  async function requestInstall() {
    if (!prompt) return false;
    setPrompt(null);
    try {
      const { outcome } = await prompt.prompt();
      if (outcome === 'accepted') setInstalled(true);
      return true;
    } catch {
      return false;
    }
  }

  return <InstallContext.Provider value={{ prompt, installed, requestInstall }}>{children}</InstallContext.Provider>;
}

const standaloneQuery = '(display-mode: standalone)';

function subscribeToDisplayMode(notify: () => void) {
  const query = window.matchMedia(standaloneQuery);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
}

function getInstallPlatform() {
  if (!window.isSecureContext) return null;
  const { userAgent, maxTouchPoints } = navigator;
  if (/iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && maxTouchPoints > 1)) return 'ios';
  return /Android/i.test(userAgent) ? 'android' : null;
}

function subscribeToPlatform() {
  return () => {};
}

export function InstallAppMenuItem() {
  const install = useContext(InstallContext);
  const helpId = useId();
  const [showHelp, setShowHelp] = useState(false);
  const [prompting, setPrompting] = useState(false);
  const platform = useSyncExternalStore(subscribeToPlatform, getInstallPlatform, () => null);
  const standalone = useSyncExternalStore(subscribeToDisplayMode, () => (
    window.matchMedia(standaloneQuery).matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
  ), () => false);

  if (!install || standalone || install.installed || (!install.prompt && !platform && !showHelp && !prompting)) return null;

  async function handleInstall() {
    if (!install?.prompt) {
      setShowHelp(open => !open);
      return;
    }
    setShowHelp(false);
    setPrompting(true);
    try {
      if (!await install.requestInstall()) setShowHelp(true);
    } finally {
      setPrompting(false);
    }
  }

  return (
    <div className="overflow-hidden rounded-2xl bg-muted/40">
      <button
        type="button"
        onClick={() => void handleInstall()}
        disabled={prompting}
        aria-expanded={install.prompt ? undefined : showHelp}
        aria-controls={install.prompt ? undefined : helpId}
        className="flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
      >
        <span className="flex items-center gap-3 text-sm font-semibold">
          <span className="grid size-9 place-items-center rounded-full bg-card text-foreground"><Download size={17} aria-hidden="true" /></span>
          Install OrderSlice
        </span>
        <ChevronRight size={16} aria-hidden="true" className={showHelp ? 'rotate-90 text-muted-foreground' : 'text-muted-foreground'} />
      </button>
      <p id={helpId} hidden={!showHelp} className="px-4 pb-4 text-sm leading-relaxed text-muted-foreground">
        {platform === 'ios'
          ? 'In Safari, tap Share, then Add to Home Screen. If shown, turn on Open as Web App and tap Add.'
          : 'Open your browser menu and choose Install app or Add to Home screen.'}
      </p>
    </div>
  );
}
