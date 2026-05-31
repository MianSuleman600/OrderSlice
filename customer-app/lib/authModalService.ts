// Module-level bridge for auth modal
// Allows apiClient interceptors (non-React) to trigger the auth modal
// and useAuth to check if the modal is currently open.

let _openAuthModal: (() => Promise<void>) | null = null;
let _isAuthModalOpen = false;

export function registerAuthModalHandler(handler: () => Promise<void>) {
  _openAuthModal = handler;
}

export function unregisterAuthModalHandler() {
  _openAuthModal = null;
}

export function triggerAuthModal(): Promise<void> {
  if (_openAuthModal) {
    return _openAuthModal();
  }
  return new Promise((_, reject) => {
    if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
      window.location.replace(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
    }
    reject(new Error('No auth modal handler registered'));
  });
}

export function setAuthModalOpen(open: boolean) {
  _isAuthModalOpen = open;
}

export function isAuthModalOpen(): boolean {
  return _isAuthModalOpen;
}
