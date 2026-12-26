export const MIN_PASSWORD_LENGTH = 8;

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/** Returns the date, null when empty, or a message when it is not allowed. */
export function parseBirthdate(value: string): Date | null | string {
  if (!value) return null;
  const birthdate = new Date(value);
  if (Number.isNaN(birthdate.getTime())) return "Invalid birthdate.";

  const today = new Date();
  let age = today.getFullYear() - birthdate.getFullYear();
  const months = today.getMonth() - birthdate.getMonth();
  if (months < 0 || (months === 0 && today.getDate() < birthdate.getDate())) age--;
  return age < 18 ? "You must be at least 18 years old." : birthdate;
}

/** Returns a message when the new password can't be used. */
export function passwordProblem(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${MIN_PASSWORD_LENGTH} characters for the new password.`;
  }
  // bcrypt ignores everything after 72 bytes.
  if (new TextEncoder().encode(password).length > 72) return "The new password is too long.";
  return null;
}
