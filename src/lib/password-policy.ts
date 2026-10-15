// Shared by the sign-up form and every server route that sets a password.
// bcrypt ignores bytes after 72, so longer passwords are rejected rather than silently truncated.
export const PASSWORD_MIN_LENGTH = 8
export const PASSWORD_MAX_BYTES = 72

export const PASSWORD_RULE_TEXT = 'En az 8 karakter; en az bir harf ve bir rakam içermeli'

export function passwordProblem(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) return `Şifre en az ${PASSWORD_MIN_LENGTH} karakter olmalı`
  if (new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES) return 'Şifre çok uzun (en fazla 72 bayt)'
  if (!/\p{L}/u.test(password)) return 'Şifre en az bir harf içermeli'
  if (!/\p{N}/u.test(password)) return 'Şifre en az bir rakam içermeli'
  return null
}
