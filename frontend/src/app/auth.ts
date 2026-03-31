export const AUTH_TOKEN_STORAGE_KEY = "closet-plus-auth-token";

export function hasAuthToken() {
  return Boolean(localStorage.getItem(AUTH_TOKEN_STORAGE_KEY));
}

