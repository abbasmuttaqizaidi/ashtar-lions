import { supabase } from './supabase';
import type {
  AnnualEvent,
  ApprovalStatus,
  Contribution,
  Expense,
  PaymentMode,
  PaymentRequest,
  Profile,
} from '../types/database';

export async function fetchEvents(): Promise<AnnualEvent[]> {
  const { data, error } = await supabase
    .from('annual_events')
    .select('*')
    .order('status', { ascending: true })
    .order('event_year', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as AnnualEvent[];
}

export async function createAnnualEvent(input: {
  title: string;
  event_year: number;
  start_date: string | null;
  end_date: string | null;
  description: string;
  created_by: string;
  activate_now: boolean;
}): Promise<AnnualEvent> {
  const { data, error } = await supabase
    .from('annual_events')
    .insert({
      title: input.title.trim(),
      event_year: input.event_year,
      start_date: input.start_date || null,
      end_date: input.end_date || null,
      description: input.description.trim(),
      created_by: input.created_by,
      status: 'closed',
    })
    .select()
    .single();

  if (error) throw new Error(error.message);
  const created = data as AnnualEvent;

  if (input.activate_now) {
    await setActiveEvent(created.id);
    created.status = 'active';
  }

  return created;
}

export async function updateAnnualEvent(
  eventId: string,
  input: {
    title: string;
    event_year: number;
    start_date: string | null;
    end_date: string | null;
    description: string;
  }
): Promise<void> {
  const { error } = await supabase
    .from('annual_events')
    .update({
      title: input.title.trim(),
      event_year: input.event_year,
      start_date: input.start_date || null,
      end_date: input.end_date || null,
      description: input.description.trim(),
    })
    .eq('id', eventId);

  if (error) throw new Error(error.message);
}

export async function setActiveEvent(eventId: string | null): Promise<void> {
  const { error } = await supabase.rpc('set_active_event', {
    target_event_id: eventId,
  });

  if (error) throw new Error(error.message);
}

export async function deleteAnnualEvent(eventId: string): Promise<void> {
  const { error } = await supabase.from('annual_events').delete().eq('id', eventId);
  if (error) throw new Error(error.message);
}

export async function fetchContributions(eventId: string, userId?: string): Promise<Contribution[]> {
  let query = supabase
    .from('contributions')
    .select('*')
    .eq('event_id', eventId)
    .order('contributed_on', { ascending: false })
    .order('created_at', { ascending: false });

  if (userId) {
    query = query.eq('user_id', userId);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return ((data ?? []) as Contribution[]).map((row) => ({
    ...row,
    amount: Number(row.amount),
  }));
}

export async function saveContribution(input: {
  id?: string;
  event_id: string;
  user_id: string;
  amount: number;
  contributor_name: string;
  payment_mode: PaymentMode;
  transaction_ref?: string;
  note: string;
  contributed_on: string;
}): Promise<void> {
  const payload = {
    event_id: input.event_id,
    user_id: input.user_id,
    amount: input.amount,
    contributor_name: input.contributor_name.trim(),
    payment_mode: input.payment_mode,
    transaction_ref: (input.transaction_ref ?? '').trim(),
    approval_status: 'approved' as const,
    note: input.note.trim(),
    contributed_on: input.contributed_on,
  };

  if (input.id) {
    const { error } = await supabase.from('contributions').update(payload).eq('id', input.id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from('contributions').insert(payload);
    if (error) throw new Error(error.message);
  }
}

export async function fetchPaymentRequests(
  eventId: string,
  userId?: string
): Promise<PaymentRequest[]> {
  let query = supabase
    .from('payment_requests')
    .select('*')
    .eq('event_id', eventId)
    .order('paid_on', { ascending: false })
    .order('created_at', { ascending: false });

  if (userId) {
    query = query.eq('user_id', userId);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return ((data ?? []) as PaymentRequest[]).map((row) => ({
    ...row,
    amount: Number(row.amount),
  }));
}

export async function savePaymentRequest(input: {
  id?: string;
  event_id: string;
  user_id: string;
  amount: number;
  contributor_name: string;
  payment_mode: PaymentMode;
  transaction_ref?: string;
  note: string;
  paid_on: string;
}): Promise<void> {
  const payload = {
    event_id: input.event_id,
    user_id: input.user_id,
    amount: input.amount,
    contributor_name: input.contributor_name.trim(),
    payment_mode: input.payment_mode,
    transaction_ref: (input.transaction_ref ?? '').trim(),
    note: input.note.trim(),
    paid_on: input.paid_on,
  };

  if (input.id) {
    const { error } = await supabase.from('payment_requests').update(payload).eq('id', input.id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from('payment_requests').insert(payload);
    if (error) throw new Error(error.message);
  }
}

export async function deletePaymentRequest(id: string): Promise<void> {
  const { error } = await supabase.from('payment_requests').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function reviewPaymentRequest(
  requestId: string,
  status: ApprovalStatus
): Promise<void> {
  const { error } = await supabase.rpc('review_payment_request', {
    target_request_id: requestId,
    new_status: status,
  });
  if (error) throw new Error(error.message);
}

export async function deleteContribution(id: string): Promise<void> {
  const { error } = await supabase.from('contributions').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function fetchExpenses(eventId: string, userId?: string): Promise<Expense[]> {
  let query = supabase
    .from('expenses')
    .select('*')
    .eq('event_id', eventId)
    .order('spent_on', { ascending: false })
    .order('created_at', { ascending: false });

  if (userId) {
    query = query.eq('user_id', userId);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return ((data ?? []) as Expense[]).map((row) => ({
    ...row,
    amount: Number(row.amount),
  }));
}

export async function saveExpense(input: {
  id?: string;
  event_id: string;
  user_id: string;
  title: string;
  amount: number;
  category: string;
  spent_by: string;
  note: string;
  spent_on: string;
}): Promise<void> {
  const payload = {
    event_id: input.event_id,
    user_id: input.user_id,
    title: input.title.trim(),
    amount: input.amount,
    category: input.category,
    spent_by: input.spent_by.trim(),
    note: input.note.trim(),
    spent_on: input.spent_on,
  };

  if (input.id) {
    const { error } = await supabase.from('expenses').update(payload).eq('id', input.id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from('expenses').insert(payload);
    if (error) throw new Error(error.message);
  }
}

export async function deleteExpense(id: string): Promise<void> {
  const { error } = await supabase.from('expenses').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function fetchAllProfiles(): Promise<Profile[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('role', { ascending: false })
    .order('name', { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []) as Profile[];
}

export async function setMemberExpenseSharing(
  userId: string,
  allowShare: boolean
): Promise<void> {
  const { error } = await supabase.rpc('set_member_expense_sharing', {
    target_user_id: userId,
    allow_share: allowShare,
  });
  if (error) throw new Error(error.message);
}

export async function setMemberContributionSharing(
  userId: string,
  allowShare: boolean
): Promise<void> {
  const { error } = await supabase.rpc('set_member_contribution_sharing', {
    target_user_id: userId,
    allow_share: allowShare,
  });
  if (error) throw new Error(error.message);
}

export async function fetchSharedMemberNames(): Promise<Record<string, string>> {
  const { data, error } = await supabase.rpc('get_member_display_names');
  if (error) throw new Error(error.message);
  const map: Record<string, string> = {};
  for (const row of (data ?? []) as { id: string; name: string }[]) {
    map[row.id] = row.name;
  }
  return map;
}

export async function updateProfileName(userId: string, name: string): Promise<Profile> {
  const trimmed = name.trim();
  if (trimmed.length < 2) {
    throw new Error('Name must be at least 2 characters.');
  }

  const { data, error } = await supabase
    .from('profiles')
    .update({ name: trimmed })
    .eq('id', userId)
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return data as Profile;
}
