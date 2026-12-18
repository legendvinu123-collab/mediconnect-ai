// =============================================================================
// Basic Input Validators
// =============================================================================

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+]?[\d\s()-]{7,20}$/;

export function isNonEmpty(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

export function isValidEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return EMAIL_REGEX.test(email.trim());
}

export interface PasswordValidationResult {
  valid: boolean;
  message?: string;
}

export function isValidPassword(
  password: string | null | undefined,
  minLength = 8
): PasswordValidationResult {
  if (!password || password.length < minLength) {
    return {
      valid: false,
      message: `Password must be at least ${minLength} characters long.`,
    };
  }
  return { valid: true };
}

export function isValidPhone(phone: string | null | undefined): boolean {
  if (!phone || !phone.trim()) return true; // optional unless checked with isNonEmpty
  return PHONE_REGEX.test(phone.trim());
}

export function isValidLicenseNumber(
  license: string | null | undefined
): boolean {
  if (!license) return false;
  const trimmed = license.trim();
  return trimmed.length >= 4 && trimmed.length <= 64;
}
