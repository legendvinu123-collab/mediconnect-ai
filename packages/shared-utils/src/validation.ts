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

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
] as const;

export const ALLOWED_DOCUMENT_EXTENSIONS = [
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
] as const;

export const MAX_DOCUMENT_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export interface DocumentValidationResult {
  valid: boolean;
  error?: string;
}

export function validateDocumentFile(file: File | null | undefined): DocumentValidationResult {
  if (!file) {
    return { valid: false, error: 'Please select a document file to upload.' };
  }

  if (file.size <= 0) {
    return { valid: false, error: 'The selected file is empty.' };
  }

  if (file.size > MAX_DOCUMENT_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: 'File size exceeds the 10 MB maximum limit.',
    };
  }

  const lowerName = file.name.toLowerCase();
  const hasAllowedExtension = ALLOWED_DOCUMENT_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext)
  );
  const hasAllowedMime =
    !file.type ||
    ALLOWED_DOCUMENT_MIME_TYPES.includes(
      file.type as (typeof ALLOWED_DOCUMENT_MIME_TYPES)[number]
    );

  if (!hasAllowedExtension || !hasAllowedMime) {
    return {
      valid: false,
      error: 'Only PDF, PNG, JPG, JPEG, and WEBP files are accepted.',
    };
  }

  return { valid: true };
}
