/**
 * Calculate equal split of an amount among members
 * @param amount - Total amount to split
 * @param memberIds - Array of member IDs to split among
 * @returns Array of { memberId, amount } objects
 */
export function calculateEqualSplit(
  amount: number,
  memberIds: string[]
): Array<{ memberId: string; amount: number }> {
  if (memberIds.length === 0) {
    return [];
  }

  const splitAmount = amount / memberIds.length;
  // Round to 2 decimal places
  const roundedSplit = Math.round(splitAmount * 100) / 100;

  // Calculate the total from rounded splits to handle rounding differences
  const totalFromRounds = roundedSplit * memberIds.length;
  const difference = amount - totalFromRounds;

  // Distribute the difference to the first member to account for rounding
  return memberIds.map((memberId, index) => ({
    memberId,
    amount: index === 0 ? roundedSplit + difference : roundedSplit,
  }));
}

/**
 * Calculate balances for each member based on expenses
 * @param expenses - Array of expenses with splits
 * @param members - Array of members
 * @returns Record mapping memberId to balance (positive = owed money, negative = owes money)
 */
export function calculateBalances(
  expenses: Array<{
    id: string;
    amount: number;
    paid_by: string;
    splits: Array<{
      member_id: string;
      amount: number;
    }>;
  }>,
  members: Array<{ id: string }>
): Record<string, number> {
  // Initialize balances to 0 for all members
  const balances: Record<string, number> = {};
  members.forEach((member) => {
    balances[member.id] = 0;
  });

  // Process each expense
  expenses.forEach((expense) => {
    // The person who paid gets credited with the full amount
    balances[expense.paid_by] =
      (balances[expense.paid_by] || 0) + expense.amount;

    // Each person in the split gets debited their share
    expense.splits.forEach((split) => {
      balances[split.member_id] =
        (balances[split.member_id] || 0) - split.amount;
    });
  });

  // Round all balances to 2 decimal places
  Object.keys(balances).forEach((memberId) => {
    balances[memberId] = Math.round(balances[memberId] * 100) / 100;
  });

  return balances;
}

