const GIS_SRC = 'https://accounts.google.com/gsi/client';

let loadPromise = null;

export function loadGoogleIdentity() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Identity is only available in the browser'));
  }
  if (window.google?.accounts?.id) return Promise.resolve();
  if (loadPromise) return loadPromise;

  loadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${GIS_SRC}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Identity Services')));
      return;
    }
    const script = document.createElement('script');
    script.src = GIS_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loadPromise = null;
      reject(new Error('Failed to load Google Identity Services'));
    };
    document.head.appendChild(script);
  });

  return loadPromise;
}

export async function requestGoogleIdToken(clientId) {
  await loadGoogleIdentity();
  if (!window.google?.accounts?.id) {
    throw new Error('Google Identity Services is unavailable');
  }

  return new Promise((resolve, reject) => {
    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: (response) => {
        if (response?.credential) resolve(response.credential);
        else reject(new Error('Google did not return an ID token'));
      },
      auto_select: false,
      cancel_on_tap_outside: true,
    });

    window.google.accounts.id.prompt((notification) => {
      if (notification.isNotDisplayed() || notification.isSkippedMoment() || notification.isDismissedMoment()) {
        const reason = notification.getNotDisplayedReason?.()
          || notification.getSkippedReason?.()
          || notification.getDismissedReason?.()
          || 'Google sign-in was cancelled';
        const originHint = typeof window !== 'undefined' ? window.location.origin : '';
        if (String(reason).includes('origin') || reason === 'unregistered_origin') {
          reject(new Error(
            `Google sign-in was blocked (${reason}). In Google Cloud Console, add this exact Authorized JavaScript origin (no trailing slash): ${originHint}`
          ));
          return;
        }
        reject(new Error(reason));
      }
    });
  });
}
