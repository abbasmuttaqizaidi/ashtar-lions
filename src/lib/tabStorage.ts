export const TAB_STORAGE_KEYS = {
  adminTab: 'al_tab_admin',
  memberTab: 'al_tab_member',
  adminOverviewSubtab: 'al_subtab_admin_overview',
  myEntriesSubtab: 'al_subtab_my_entries',
  memberExpenseScope: 'al_subtab_expense_scope',
  memberControScope: 'al_subtab_contro_scope',
} as const;

export function loadStoredTab<T extends string>(
  key: string,
  allowed: readonly T[],
  fallback: T
): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw && (allowed as readonly string[]).includes(raw)) {
      return raw as T;
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return fallback;
}

export function saveStoredTab(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors
  }
}

export function clearStoredTabs(): void {
  try {
    for (const key of Object.values(TAB_STORAGE_KEYS)) {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors
  }
}
