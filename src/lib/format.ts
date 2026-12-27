export function formatINR(amount: number): string {
  const value = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateRange(startDate: string | null, endDate: string | null): string {
  if (startDate && endDate) {
    if (startDate === endDate) return formatShortDate(startDate);
    return `${formatShortDate(startDate)} – ${formatShortDate(endDate)}`;
  }
  if (startDate) return `From ${formatShortDate(startDate)}`;
  if (endDate) return `Until ${formatShortDate(endDate)}`;
  return 'Dates not set';
}

export function todayISO(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  const local = new Date(now.getTime() - offset * 60000);
  return local.toISOString().split('T')[0];
}
