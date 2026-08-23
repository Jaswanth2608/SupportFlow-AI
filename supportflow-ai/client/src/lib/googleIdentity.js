const GIS_SRC = 'https://accounts.google.com/gsi/client';

let loadPromise = null;

export function loadGoogleIdentity() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Identity is only available in the browser'));
  }
  if (window.google?.accounts?.oauth2?.initTokenClient) {
    return Promise.resolve();
  }
  if (loadPromise) return loadPromise;

  loadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${GIS_SRC}"]`);
    const done = () => {
      if (window.google?.accounts?.oauth2?.initTokenClient) resolve();
      else reject(new Error('Google Identity Services is unavailable'));
    };
    if (existing) {
      if (window.google?.accounts?.oauth2?.initTokenClient) {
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

/**
 * Always start the OAuth token popup from the user's click.
 * One Tap is not the primary path: it fails on iOS/Android, and falling back
 * to a popup after an async One Tap miss loses the user-gesture (Safari
 * then blocks the popup).
 *
 * Call loadGoogleIdentity() on the login/signup page so the GIS script is
 * ready before the click.
 */
export async function requestGoogleSignIn(clientId) {
  if (!window.google?.accounts?.oauth2?.initTokenClient) {
    await loadGoogleIdentity();
  }
  return requestGoogleAccessToken(clientId);
}
