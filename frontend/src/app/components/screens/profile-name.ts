/** Registration derives an initial username from the email address. */
export function editableProfileName(username: string | null | undefined, email: string | null | undefined): string {
  const name = username?.trim() ?? "";
  const registeredName = email?.trim().split("@")[0] ?? "";
  return name && name !== registeredName ? name : "";
}

export function displayProfileName(username: string | null | undefined, email: string | null | undefined): string {
  return editableProfileName(username, email) || "Hi, Closet";
}
