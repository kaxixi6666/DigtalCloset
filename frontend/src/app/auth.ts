export const AUTH_TOKEN_STORAGE_KEY = "closet-plus-auth-token";
export const AUTH_USER_EMAIL_STORAGE_KEY = "closet-plus-auth-email";

/** Returns the persisted API auth token, if one exists. */
export function getAuthToken() {
  return localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
}

/** Returns whether a token is currently stored for the app. */
export function hasAuthToken() {
  return Boolean(getAuthToken());
}

/** Returns the email retained locally for account display and data checks. */
export function getAuthUserEmail() {
  return localStorage.getItem(AUTH_USER_EMAIL_STORAGE_KEY);
}

/** Returns whether both token and user email values are present locally. */
export function hasAuthSession() {
  return Boolean(getAuthToken() && getAuthUserEmail());
}

/** Persists the token and email for future API requests. */
export function setAuthSession(token: string, email: string) {
  localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
  localStorage.setItem(AUTH_USER_EMAIL_STORAGE_KEY, email);
}

/** Clears the locally persisted authentication session. */
export function clearAuthSession() {
  localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  localStorage.removeItem(AUTH_USER_EMAIL_STORAGE_KEY);
}
