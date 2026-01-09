"use client";

import { useState, useEffect, useCallback } from "react";
import { Member } from "@/lib/types";
import { calculateBalances } from "@/lib/utils/expenses";
import CommentThread from "./CommentThread";

interface ExpenseSplit {
  id: string;
  expense_id: string;
  member_id: string;
  amount: number;
  created_at: string;
  updated_at: string;
}

interface Expense {
  id: string;
  group_id: string;
  title: string;
  description: string | null;
  amount: number;
  paid_by: string;
  paid_by_member?: {
    display_name: string;
  } | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  splits: ExpenseSplit[];
}

interface ExpenseListProps {
  groupId: string;
  members: Member[];
  currentMemberId: string;
  showToast?: (message: string, type?: "success" | "error") => void;
  onActivityChange?: () => void;
}

export default function ExpenseList({
  groupId,
  members,
  currentMemberId,
  showToast,
  onActivityChange,
}: ExpenseListProps) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [paidBy, setPaidBy] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [openComments, setOpenComments] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const fetchExpenses = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`/api/expenses?groupId=${groupId}`);

      if (!response.ok) {
        throw new Error("Request failed");
      }

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || "Failed to fetch expenses");
      }

      setExpenses(result.data.expenses || []);
    } catch (err) {
      console.error("Error fetching expenses:", err);
      setError(
        err instanceof Error ? err.message : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  // Fetch expenses only on mount
  useEffect(() => {
    fetchExpenses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Empty array - only fetch on mount

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = () => {
      if (menuOpen) {
        setMenuOpen(null);
      }
    };
    if (menuOpen) {
      document.addEventListener("click", handleClickOutside);
      return () => document.removeEventListener("click", handleClickOutside);
    }
  }, [menuOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    setError(null);

    // Client-side validation
    if (!title.trim() || title.trim().length < 1) {
      setValidationError("Expense title is required");
      return;
    }

    if (!amount || amount.trim().length === 0) {
      setValidationError("Amount is required");
      return;
    }

    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum <= 0 || amountNum < 0.01) {
      setValidationError("Amount must be at least $0.01");
      return;
    }

    if (!paidBy) {
      setValidationError("Please select who paid");
      return;
    }

    try {
      setSubmitting(true);

      const response = await fetch("/api/expenses", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          groupId,
          title: title.trim(),
          amount: amountNum,
          paidBy,
        }),
      });

      if (!response.ok) {
        throw new Error("Request failed");
      }

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || "Failed to create expense");
      }

      // Reset form
      setTitle("");
      setAmount("");
      setPaidBy("");

      // Refetch expenses
      await fetchExpenses();
      if (onActivityChange) onActivityChange();
      showToast?.("Expense added!", "success");
    } catch (err) {
      console.error("Error creating expense:", err);
      const errorMessage =
        err instanceof Error ? err.message : "Something went wrong. Please try again.";
      setError(errorMessage);
      showToast?.("Failed to add expense", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (expenseId: string) => {
    if (!confirm("Are you sure you want to delete this expense? This will affect balances.")) return;

    try {
      setDeleting(expenseId);
      setError(null);
      setMenuOpen(null);

      const response = await fetch(`/api/expenses/${expenseId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to delete expense");
      }

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || "Failed to delete expense");
      }

      // Optimistic update: directly remove expense from state
      // Balances will automatically recalculate since they're computed from expenses
      setExpenses((prevExpenses) => prevExpenses.filter((e) => e.id !== expenseId));
      if (onActivityChange) onActivityChange();
      showToast?.("Expense deleted!", "success");
    } catch (err) {
      console.error("Delete error:", err);
      const errorMessage = err instanceof Error ? err.message : "Failed to delete expense";
      setError(errorMessage);
      showToast?.("Failed to delete expense", "error");
    } finally {
      setDeleting(null);
    }
  };

  const balances = calculateBalances(expenses, members);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
    });
  };

  const formatCurrency = (value: number) => {
    return `$${value.toFixed(2)}`;
  };

  if (loading) {
    return (
      <div className="space-y-3">
        <div className="h-12 bg-gray-200 rounded-lg animate-pulse" />
        <div className="h-12 bg-gray-200 rounded-lg animate-pulse" />
        <div className="h-12 bg-gray-200 rounded-lg animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-md bg-red-50 p-3 text-sm text-red-800">
          <div className="flex items-center justify-between gap-3">
            <span>{error}</span>
            {!loading && (error.includes("Failed to load") || error.includes("Something went wrong")) && (
              <button
                onClick={() => fetchExpenses()}
                className="text-sm font-medium text-red-700 hover:text-red-900 underline transition-colors"
              >
                Try again
              </button>
            )}
          </div>
        </div>
      )}

      {validationError && (
        <div className="rounded-md bg-red-50 p-3 text-sm text-red-800">
          {validationError}
        </div>
      )}

      {/* Balance Summary */}
      {expenses.length > 0 && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <h3 className="text-lg font-medium text-gray-800 mb-3">
            Balance Summary
          </h3>
          <div className="space-y-2">
            {members.map((member) => {
              const balance = balances[member.id] || 0;
              let textColor = "text-gray-500";
              let prefix = "";
              if (balance > 0) {
                textColor = "text-green-600 font-semibold";
                prefix = "+";
              } else if (balance < 0) {
                textColor = "text-red-600 font-semibold";
                prefix = "-";
              }

              return (
                <div
                  key={member.id}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="font-medium text-gray-900">
                    {member.display_name}:
                  </span>
                  <span className={textColor}>
                    {prefix}{formatCurrency(Math.abs(balance))}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Expenses List */}
      {expenses.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <div className="text-4xl mb-3">💰</div>
          <p className="text-base text-gray-700">
            No expenses yet. Track your first expense below!
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {expenses.map((expense) => {
            const isCreator = expense.created_by === currentMemberId;

            return (
              <div
                key={expense.id}
                className="rounded-lg border border-gray-200 bg-white p-3 sm:p-4 hover:shadow-md transition-shadow"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h4 className="text-base font-medium text-gray-900 break-words flex-1">
                        {expense.title}
                      </h4>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <p className="text-base sm:text-lg font-semibold text-gray-900 sm:hidden">
                          {formatCurrency(expense.amount)}
                        </p>
                        {isCreator && (
                          <div className="relative">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setMenuOpen(menuOpen === expense.id ? null : expense.id);
                              }}
                              className="text-gray-400 hover:text-gray-600 min-w-[24px] min-h-[24px] flex items-center justify-center"
                              disabled={deleting === expense.id}
                              aria-label="Menu"
                            >
                              <span className="text-lg">⋯</span>
                            </button>
                            {menuOpen === expense.id && (
                              <div
                                className="absolute right-0 top-6 z-10 rounded-md border border-gray-200 bg-white shadow-lg min-w-[100px]"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  onClick={() => handleDelete(expense.id)}
                                  disabled={deleting === expense.id}
                                  className="block w-full px-3 py-2 text-left text-sm text-red-600 hover:bg-gray-50 disabled:opacity-50 transition-colors min-h-11"
                                >
                                  {deleting === expense.id ? "Deleting..." : "Delete"}
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="mt-1 space-y-1 text-xs text-gray-600">
                      <p>
                        Paid by: {expense.paid_by_member?.display_name || "Unknown"}
                      </p>
                      <p>
                        Split equally between {expense.splits.length} {expense.splits.length === 1 ? "person" : "people"}
                      </p>
                      <p>{formatDate(expense.created_at)}</p>
                    </div>
                    <button
                      onClick={() => {
                        const newOpen = new Set(openComments);
                        if (newOpen.has(expense.id)) {
                          newOpen.delete(expense.id);
                        } else {
                          newOpen.add(expense.id);
                        }
                        setOpenComments(newOpen);
                      }}
                      className="mt-2 text-xs font-medium text-gray-600 hover:text-gray-900 min-h-11"
                    >
                      💬 Comments
                    </button>
                    {openComments.has(expense.id) && (
                      <CommentThread
                        groupId={groupId}
                        itemType="expense"
                        itemId={expense.id}
                        currentMemberId={currentMemberId}
                        showToast={showToast}
                        onActivityChange={onActivityChange}
                      />
                    )}
                  </div>
                  <div className="text-right hidden sm:block flex-shrink-0">
                    <p className="text-lg font-semibold text-gray-900">
                      {formatCurrency(expense.amount)}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Expense Form */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Title - Full width */}
          <div>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (validationError && validationError.includes("title")) {
                  setValidationError(null);
                }
              }}
              placeholder="Expense title"
              required
              minLength={1}
              maxLength={200}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg hover:border-gray-400 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all placeholder:text-gray-400 text-gray-900"
              disabled={submitting}
            />
            {validationError && validationError.includes("title") && (
              <p className="mt-1 text-xs text-red-600">{validationError}</p>
            )}
          </div>

          {/* Amount and Paid By - Side by side */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Amount */}
            <div>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (validationError && (validationError.includes("Amount") || validationError.includes("amount"))) {
                    setValidationError(null);
                  }
                }}
                placeholder="Amount"
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg hover:border-gray-400 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all placeholder:text-gray-400 text-gray-900"
                disabled={submitting}
              />
              {validationError && (validationError.includes("Amount") || validationError.includes("amount")) && (
                <p className="mt-1 text-xs text-red-600">{validationError}</p>
              )}
            </div>

            {/* Paid By dropdown - NO LABEL */}
            <div>
              <div className="relative">
                <select
                  value={paidBy}
                  onChange={(e) => {
                    setPaidBy(e.target.value);
                    if (validationError && validationError.includes("who paid")) {
                      setValidationError(null);
                    }
                  }}
                  required
                  className="w-full px-4 py-3 pr-10 border border-gray-300 hover:border-gray-400 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all text-gray-900 bg-white appearance-none cursor-pointer"
                  disabled={submitting}
                >
                  <option value="" disabled>💳 Select who paid</option>
                  {members.map((member) => (
                    <option key={member.id} value={member.id}>
                      💳 {member.display_name}
                    </option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
              {validationError && validationError.includes("who paid") && (
                <p className="mt-1 text-xs text-red-600">{validationError}</p>
              )}
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={
              submitting ||
              !title.trim() ||
              !amount ||
              parseFloat(amount) <= 0 ||
              !paidBy
            }
            className="w-full md:w-auto bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-400 text-white font-semibold py-3 px-6 rounded-lg transition-colors disabled:cursor-not-allowed"
          >
            {submitting ? "Adding..." : "Add Expense"}
          </button>
        </form>
      </div>
    </div>
  );
}

