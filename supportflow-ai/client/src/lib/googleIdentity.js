const GIS_SRC = 'https://accounts.google.com/gsi/client';

let loadPromise = null;

function isMobileBrowser() {
  return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
}

export function loadGoogleIdentity() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Identity is only available in the browser'));
  }
  if (window.google?.accounts?.id && window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (loadPromise) return loadPromise;

  loadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${GIS_SRC}"]`);
    const done = () => {
      if (window.google?.accounts?.id || window.google?.accounts?.oauth2) resolve();
      else reject(new Error('Google Identity Services is unavailable'));
    };
    if (existing) {
      if (window.google?.accounts) {
        done();
        return;
      }
      existing.addEventListener('load', done);
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Identity Services')));
      return;
    }
    const script = document.createElement('script');
    script.src = GIS_SRC;
    script.async = true;
    script.defer = true;
    script.onload = done;
    script.onerror = () => {
      loadPromise = null;
      reject(new Error('Failed to load Google Identity Services'));
    };
    document.head.appendChild(script);
  });

  return loadPromise;
}

function requestGoogleAccessToken(clientId) {
  if (!window.google?.accounts?.oauth2?.initTokenClient) {
    return Promise.reject(new Error('Google sign-in popup is unavailable'));
  }

  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: 'openid email profile',
      callback: (response) => {
        if (response?.error) {
          reject(new Error(response.error_description || response.error));
          return;
        }
        if (!response?.access_token) {
          reject(new Error('Google did not return an access token'));
          return;
        }
        resolve({ accessToken: response.access_token });
      },
      error_callback: (err) => {
        reject(new Error(err?.message || 'Google sign-in was cancelled'));
      },
    });
    client.requestAccessToken({ prompt: 'select_account' });
  });
}

function requestGoogleIdTokenViaOneTap(clientId) {
  if (!window.google?.accounts?.id) {
    return Promise.reject(new Error('Google Identity Services is unavailable'));
  }

  return new Promise((resolve, reject) => {
    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: (response) => {
        if (response?.credential) resolve({ idToken: response.credential });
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

/**
 * Desktop: One Tap ID token, then OAuth popup if One Tap is blocked.
 * Mobile: OAuth popup only. One Tap is unreliable on iOS/Android browsers.
 */
export async function requestGoogleSignIn(clientId) {
  await loadGoogleIdentity();

  if (isMobileBrowser()) {
    return requestGoogleAccessToken(clientId);
  }

  try {
    return await requestGoogleIdTokenViaOneTap(clientId);
  } catch (err) {
    const message = String(err?.message || err);
    if (message.includes('origin') || message.includes('unregistered')) {
      throw err;
    }
    return requestGoogleAccessToken(clientId);
  }
}
