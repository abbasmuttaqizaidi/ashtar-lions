export type UserRole = 'super_admin' | 'member';

export type EventStatus = 'active' | 'closed';

export type PaymentMode = 'Cash' | 'UPI' | 'Bank Transfer' | 'Other';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export const EXPENSE_CATEGORIES = [
  'Food & Catering',
  'Decor & Tent',
  'Sound & Lights',
  'Travel & Logistics',
  'Printing & Media',
  'General',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export interface Profile {
  id: string;
  name: string;
  username: string;
  role: UserRole;
  can_view_shared_expenses: boolean;
  can_view_shared_contributions: boolean;
  created_at: string;
}

export interface AnnualEvent {
  id: string;
  title: string;
  event_year: number;
  start_date: string | null;
  end_date: string | null;
  description: string;
  status: EventStatus;
  created_by: string | null;
  created_at: string;
}

export interface Contribution {
  id: string;
  event_id: string;
  user_id: string;
  amount: number;
  contributor_name: string;
  payment_mode: PaymentMode;
  transaction_ref: string;
  approval_status: ApprovalStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  note: string;
  contributed_on: string;
  created_at: string;
}

export interface PaymentRequest {
  id: string;
  event_id: string;
  user_id: string;
  amount: number;
  contributor_name: string;
  payment_mode: PaymentMode;
  transaction_ref: string;
  note: string;
  paid_on: string;
  status: ApprovalStatus;
  contribution_id: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface Expense {
  id: string;
  event_id: string;
  user_id: string;
  title: string;
  amount: number;
  category: string;
  spent_by: string;
  note: string;
  spent_on: string;
  created_at: string;
}
