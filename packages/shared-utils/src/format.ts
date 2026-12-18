// =============================================================================
// Date & Time Formatting Helpers
// =============================================================================

function toValidDate(dateInput: string | Date | null | undefined): Date | null {
  if (!dateInput) return null;
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(
  dateInput: string | Date | null | undefined,
  options: Intl.DateTimeFormatOptions = {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }
): string {
  const date = toValidDate(dateInput);
  if (!date) return '—';
  return new Intl.DateTimeFormat('en-US', options).format(date);
}

export function formatTime(
  dateInput: string | Date | null | undefined,
  options: Intl.DateTimeFormatOptions = {
    hour: 'numeric',
    minute: '2-digit',
  }
): string {
  const date = toValidDate(dateInput);
  if (!date) return '—';
  return new Intl.DateTimeFormat('en-US', options).format(date);
}

export function formatDateTime(
  dateInput: string | Date | null | undefined
): string {
  const date = toValidDate(dateInput);
  if (!date) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatRelativeTime(
  dateInput: string | Date | null | undefined
): string {
  const date = toValidDate(dateInput);
  if (!date) return '—';

  const diffMs = date.getTime() - Date.now();
  const diffSeconds = Math.round(diffMs / 1000);
  const absSeconds = Math.abs(diffSeconds);

  const rtf = new Intl.RelativeTimeFormat('en-US', { numeric: 'auto' });

  if (absSeconds < 60) return rtf.format(diffSeconds, 'second');
  const diffMinutes = Math.round(diffSeconds / 60);
  if (Math.abs(diffMinutes) < 60) return rtf.format(diffMinutes, 'minute');
  const diffHours = Math.round(diffMinutes / 60);
  if (Math.abs(diffHours) < 24) return rtf.format(diffHours, 'hour');
  const diffDays = Math.round(diffHours / 24);
  if (Math.abs(diffDays) < 30) return rtf.format(diffDays, 'day');

  return formatDate(date);
}
