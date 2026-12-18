// =============================================================================
// Safe Error Message Extractor
// =============================================================================

export function getErrorMessage(
  error: unknown,
  fallback = 'An unexpected error occurred. Please try again.'
): string {
  if (!error) return fallback;
  if (typeof error === 'string') {
    return error.trim() || fallback;
  }
  if (error instanceof Error) {
    return error.message.trim() || fallback;
  }
  if (typeof error === 'object' && 'message' in error) {
    const msg = (error as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim()) {
      return msg.trim();
    }
  }
  return fallback;
}
