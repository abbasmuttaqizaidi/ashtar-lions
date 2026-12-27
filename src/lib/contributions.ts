import type { Contribution, PaymentMode } from '../types/database';

export interface BehalfContributorSummary {
  name: string;
  amount: number;
  count: number;
  modes: PaymentMode[];
  collectedBy: string[];
}

export interface ContributionBreakdown {
  total: number;
  selfAmount: number;
  selfCount: number;
  selfModes: PaymentMode[];
  fromAmount: number;
  fromCount: number;
  upiAmount: number;
  cashAmount: number;
  otherModeAmount: number;
  fromPeople: BehalfContributorSummary[];
}

export function isSelfContributor(
  contributorName: string | null | undefined,
  memberName: string | null | undefined
): boolean {
  const normalizedEntry = (contributorName ?? '').trim().toLowerCase();
  const normalizedSelf = (memberName ?? '').trim().toLowerCase();
  return (
    !normalizedEntry ||
    (normalizedSelf.length > 0 && normalizedEntry === normalizedSelf)
  );
}

export function summarizeContributions(
  contributions: Contribution[],
  resolveMemberName: string | ((userId: string) => string | undefined)
): ContributionBreakdown {
  let total = 0;
  let selfAmount = 0;
  let selfCount = 0;
  const selfModes: PaymentMode[] = [];
  let fromAmount = 0;
  let fromCount = 0;
  let upiAmount = 0;
  let cashAmount = 0;
  let otherModeAmount = 0;
  const peopleMap = new Map<string, BehalfContributorSummary>();

  for (const item of contributions) {
    total += item.amount;

    if (item.payment_mode === 'UPI') {
      upiAmount += item.amount;
    } else if (item.payment_mode === 'Cash') {
      cashAmount += item.amount;
    } else {
      otherModeAmount += item.amount;
    }

    const memberName =
      typeof resolveMemberName === 'function'
        ? resolveMemberName(item.user_id)
        : resolveMemberName;

    if (isSelfContributor(item.contributor_name, memberName)) {
      selfAmount += item.amount;
      selfCount += 1;
      if (!selfModes.includes(item.payment_mode)) {
        selfModes.push(item.payment_mode);
      }
    } else {
      fromAmount += item.amount;
      fromCount += 1;
      const cleanName = item.contributor_name.trim() || 'Other';
      const key = cleanName.toLowerCase();
      const prev = peopleMap.get(key);
      if (prev) {
        prev.amount += item.amount;
        prev.count += 1;
        if (!prev.modes.includes(item.payment_mode)) {
          prev.modes.push(item.payment_mode);
        }
        if (memberName && !prev.collectedBy.includes(memberName)) {
          prev.collectedBy.push(memberName);
        }
      } else {
        peopleMap.set(key, {
          name: cleanName,
          amount: item.amount,
          count: 1,
          modes: [item.payment_mode],
          collectedBy: memberName ? [memberName] : [],
        });
      }
    }
  }

  const fromPeople = Array.from(peopleMap.values()).sort((a, b) => b.amount - a.amount);

  return {
    total,
    selfAmount,
    selfCount,
    selfModes,
    fromAmount,
    fromCount,
    upiAmount,
    cashAmount,
    otherModeAmount,
    fromPeople,
  };
}

export interface MemberContributionGroup {
  userId: string;
  name: string;
  total: number;
  count: number;
  items: Contribution[];
}

export function groupContributionsByMember(
  contributions: Contribution[],
  resolveMemberName: (userId: string) => string | undefined
): MemberContributionGroup[] {
  const map = new Map<string, MemberContributionGroup>();
  for (const item of contributions) {
    const name = resolveMemberName(item.user_id) ?? 'Member';
    const prev = map.get(item.user_id);
    if (prev) {
      prev.total += item.amount;
      prev.count += 1;
      prev.items.push(item);
    } else {
      map.set(item.user_id, {
        userId: item.user_id,
        name,
        total: item.amount,
        count: 1,
        items: [item],
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => b.total - a.total);
}
