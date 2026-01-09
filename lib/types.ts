/**
 * Core types for Group Link application
 */

export interface Group {
  id: string;
  name: string;
  description: string | null;
  invite_token: string;
  created_at: string;
  updated_at: string;
}

export interface Member {
  id: string;
  group_id: string;
  display_name: string;
  email: string | null;
  is_creator: boolean;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: string;
  group_id: string;
  title: string;
  description: string | null;
  completed: boolean;
  created_by: string; // member_id
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

// Database table is called checklist_items, but we'll use Task as the type name
export interface ChecklistItem {
  id: string;
  group_id: string;
  title: string;
  description: string | null;
  completed: boolean;
  created_by: string; // member_id
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface Expense {
  id: string;
  group_id: string;
  title: string;
  description: string | null;
  amount: number;
  paid_by: string; // member_id
  created_by: string; // member_id
  created_at: string;
  updated_at: string;
}

export interface ExpenseSplit {
  id: string;
  expense_id: string;
  member_id: string;
  amount: number;
  created_at: string;
  updated_at: string;
}

export interface File {
  id: string;
  group_id: string;
  name: string;
  url: string;
  size: number;
  mime_type: string;
  uploaded_by: string; // member_id
  created_at: string;
  updated_at: string;
}

export interface Comment {
  id: string;
  group_id: string;
  content: string;
  created_by: string; // member_id
  created_at: string;
  updated_at: string;
  // Optional: if comments can be associated with specific items
  task_id: string | null;
  expense_id: string | null;
  file_id: string | null;
}

export interface ActivityLog {
  id: string;
  group_id: string;
  member_id: string;
  action: string;
  action_data: Record<string, unknown> | null;
  created_at: string;
}

// Helper types for API responses
export interface GroupWithMembers extends Group {
  members: Member[];
}

export interface ExpenseWithSplits extends Expense {
  splits: ExpenseSplit[];
  paid_by_member: Member;
}

export interface TaskWithMember extends Task {
  created_by_member: Member;
  completed_by_member: Member | null;
}

export interface CommentWithMember extends Comment {
  created_by_member: Member;
}

// Types for creating new records
export interface CreateGroupInput {
  name: string;
  description?: string | null;
  invite_token: string;
}

export interface CreateMemberInput {
  group_id: string;
  display_name: string;
  email?: string | null;
  is_creator?: boolean;
}

export interface CreateTaskInput {
  group_id: string;
  title: string;
  description?: string | null;
  created_by: string;
}

export interface CreateExpenseInput {
  group_id: string;
  title: string;
  description?: string | null;
  amount: number;
  paid_by: string;
  created_by: string;
  splits: Array<{
    member_id: string;
    amount: number;
  }>;
}

export interface CreateFileInput {
  group_id: string;
  name: string;
  url: string;
  size: number;
  mime_type: string;
  uploaded_by: string;
}

export interface CreateCommentInput {
  group_id: string;
  content: string;
  created_by: string;
  task_id?: string | null;
  expense_id?: string | null;
  file_id?: string | null;
}

