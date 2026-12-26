import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';

WebBrowser.maybeCompleteAuthSession();

export const GOOGLE_WEB_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ||
  '1086456796372-b5dijct15asf51gsb9tf4rhdfnnnj58c.apps.googleusercontent.com';

export const GOOGLE_HTTPS_REDIRECT_URI =
  process.env.EXPO_PUBLIC_GOOGLE_REDIRECT_URI ||
  'https://flyorago.me/mobile-auth-callback.html';

/**
 * Launches real Google OAuth2 in the system browser via expo-web-browser.
 * Uses an HTTPS redirect URI (https://flyorago.me/mobile-auth-callback.html)
 * because Google Web OAuth clients block custom schemes (exp://, flyorago://).
 * The callback page bounces the fragment (#id_token=...) back to the app's Linking URL.
 */
export async function promptGoogleIdToken(): Promise<{
  idToken?: string;
  cancelled?: boolean;
  error?: string;
}> {
  try {
    const appReturnUrl = Linking.createURL('auth');
    const nonce = `${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;

    const params = new URLSearchParams({
      client_id: GOOGLE_WEB_CLIENT_ID,
      redirect_uri: GOOGLE_HTTPS_REDIRECT_URI,
      response_type: 'id_token',
      scope: 'openid email profile',
      nonce,
      state: appReturnUrl,
      prompt: 'select_account',
    });

    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
    const result = await WebBrowser.openAuthSessionAsync(authUrl, appReturnUrl);

    if (result.type === 'cancel' || result.type === 'dismiss') {
      return { cancelled: true, error: 'Google sign-in was cancelled.' };
    }

    if (result.type !== 'success' || !result.url) {
      return { error: 'Google sign-in did not complete.' };
    }

    // Google returns id_token in URL fragment (#id_token=...) or query string
    const urlParts = result.url.split('#');
    const fragment = urlParts[1] || '';
    const query = (urlParts[0].split('?')[1] || '');
    const hashParams = new URLSearchParams(fragment);
    const queryParams = new URLSearchParams(query);

    const idToken = hashParams.get('id_token') || queryParams.get('id_token');
    const err = hashParams.get('error') || queryParams.get('error');

    if (err) {
      return { error: `Google Auth error: ${err}` };
    }
    if (!idToken) {
      return { error: 'No Google ID token returned. Check OAuth redirect URI configuration.' };
    }

    return { idToken };
  } catch (e: any) {
    return { error: e?.message || 'Failed to launch Google Sign-In.' };
  }
}
