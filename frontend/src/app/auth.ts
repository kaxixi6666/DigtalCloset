export const AUTH_TOKEN_STORAGE_KEY = "closet-plus-auth-token";
export const AUTH_USER_EMAIL_STORAGE_KEY = "closet-plus-auth-email";

export function hasAuthToken() {
  return Boolean(localStorage.getItem(AUTH_TOKEN_STORAGE_KEY));
}

export function getAuthUserEmail() {
  return localStorage.getItem(AUTH_USER_EMAIL_STORAGE_KEY);
}

export function setAuthSession(token: string, email: string) {
  localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
  localStorage.setItem(AUTH_USER_EMAIL_STORAGE_KEY, email);
}

export function clearAuthSession() {
  localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  localStorage.removeItem(AUTH_USER_EMAIL_STORAGE_KEY);
}
