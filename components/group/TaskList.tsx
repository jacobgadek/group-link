"use client";

import { useState, useEffect, useCallback } from "react";
import { Member } from "@/lib/types";
import CommentThread from "./CommentThread";

interface Task {
  id: string;
  group_id: string;
  title: string;
  description: string | null;
  is_completed: boolean;
  created_by: string;
  assigned_to: string | null;
  assigned_member?: {
    display_name: string;
  } | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

interface TaskListProps {
  groupId: string;
  members: Member[];
  currentMemberId: string;
  showToast?: (message: string, type?: "success" | "error") => void;
  onActivityChange?: () => void;
}

export default function TaskList({
  groupId,
  members,
  currentMemberId,
  showToast,
  onActivityChange,
}: TaskListProps) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [assignedTo, setAssignedTo] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [toggling, setToggling] = useState<string | null>(null);
  const [openComments, setOpenComments] = useState<Set<string>>(new Set());
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editAssignedTo, setEditAssignedTo] = useState<string>("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState<string | null>(null);

  const fetchTasks = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`/api/tasks?groupId=${groupId}`);

      if (!response.ok) {
        throw new Error("Request failed");
      }

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || "Failed to fetch tasks");
      }

      setTasks(result.data || []);
    } catch (err) {
      console.error("Error fetching tasks:", err);
      setError(
        err instanceof Error ? err.message : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  // Fetch tasks only on mount
  useEffect(() => {
    fetchTasks();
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

    // Client-side validation
    if (!title.trim() || title.trim().length < 1) {
      setError("Task title is required");
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          groupId,
          title: title.trim(),
          assignedTo: assignedTo || null,
        }),
      });

      if (!response.ok) {
        throw new Error("Request failed");
      }

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || "Failed to create task");
      }

      // Reset form
      setTitle("");
      setAssignedTo("");

      // Refetch tasks
      await fetchTasks();
      if (onActivityChange) onActivityChange();
      showToast?.("Task added!", "success");
    } catch (err) {
      console.error("Error creating task:", err);
      const errorMessage =
        err instanceof Error ? err.message : "Something went wrong. Please try again.";
      setError(errorMessage);
      showToast?.("Failed to add task", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (taskId: string, currentCompleted: boolean) => {
    try {
      setToggling(taskId);
      setError(null);

      const response = await fetch("/api/tasks", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          taskId,
          isCompleted: !currentCompleted,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to update task");
      }

      // Refetch tasks
      await fetchTasks();
      // Only refresh activity if completing the task (activity is logged for completion)
      if (!currentCompleted && onActivityChange) {
        onActivityChange();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update task");
    } finally {
      setToggling(null);
    }
  };

  const handleEdit = (task: Task) => {
    setEditingTaskId(task.id);
    setEditTitle(task.title);
    setEditAssignedTo(task.assigned_to || "");
    setMenuOpen(null);
  };

  const handleCancelEdit = () => {
    setEditingTaskId(null);
    setEditTitle("");
    setEditAssignedTo("");
  };

  const handleSaveEdit = async (taskId: string) => {
    if (!editTitle.trim()) return;

    try {
      setError(null);

      const response = await fetch("/api/tasks", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          taskId,
          title: editTitle.trim(),
          assignedTo: editAssignedTo || null,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to update task");
      }

      setEditingTaskId(null);
      setEditTitle("");
      setEditAssignedTo("");

      // Refetch tasks
      await fetchTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update task");
    }
  };

  const handleDelete = async (taskId: string) => {
    if (!confirm("Are you sure you want to delete this task?")) return;

    try {
      setDeleting(taskId);
      setError(null);
      setMenuOpen(null);

      const response = await fetch(`/api/tasks/${taskId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to delete task");
      }

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || "Failed to delete task");
      }

      // Optimistic update: directly remove task from state
      setTasks((prevTasks) => prevTasks.filter((t) => t.id !== taskId));
      if (onActivityChange) onActivityChange();
      showToast?.("Task deleted!", "success");
    } catch (err) {
      console.error("Delete error:", err);
      const errorMessage = err instanceof Error ? err.message : "Failed to delete task";
      setError(errorMessage);
      showToast?.("Failed to delete task", "error");
    } finally {
      setDeleting(null);
    }
  };

  const formatTimestamp = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
    });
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
                onClick={() => fetchTasks()}
                className="text-sm font-medium text-red-700 hover:text-red-900 underline transition-colors"
              >
                Try again
              </button>
            )}
          </div>
        </div>
      )}

      {/* Tasks List */}
      {tasks.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <div className="text-4xl mb-3">✅</div>
          <p className="text-base text-gray-700">No tasks yet. Add your first task below!</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {tasks.map((task) => {
            const isCreator = task.created_by === currentMemberId;
            const isEditing = editingTaskId === task.id;

            if (isEditing) {
              return (
                <li
                  key={task.id}
                  className="rounded-lg border border-gray-200 bg-white p-3 sm:p-4 hover:shadow-md transition-shadow"
                >
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      placeholder="Task title"
                      required
                      maxLength={200}
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg hover:border-gray-400 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all placeholder:text-gray-400 text-gray-900 min-h-11"
                    />
                    <div className="relative">
                      <select
                        value={editAssignedTo}
                        onChange={(e) => setEditAssignedTo(e.target.value)}
                        className="w-full px-4 py-2.5 pr-10 border border-gray-300 hover:border-gray-400 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all text-gray-900 bg-white appearance-none cursor-pointer min-h-11"
                      >
                        <option value="" className="text-gray-700">👤 Unassigned</option>
                        {members.map((member) => (
                          <option key={member.id} value={member.id} className="text-gray-700">
                            👤 {member.display_name}
                          </option>
                        ))}
                      </select>
                      <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                        <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <button
                        onClick={() => handleSaveEdit(task.id)}
                        disabled={!editTitle.trim()}
                        className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-medium px-4 py-2.5 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed min-h-11"
                      >
                        Save
                      </button>
                      <button
                        onClick={handleCancelEdit}
                        className="w-full sm:w-auto bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium px-3 py-2.5 rounded-lg transition-colors min-h-11"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </li>
              );
            }

            return (
              <li
                key={task.id}
                className="flex items-start gap-3 rounded-lg border border-gray-200 bg-white p-3 sm:p-4 hover:bg-gray-50 transition-colors"
              >
                <input
                  type="checkbox"
                  checked={task.is_completed}
                  onChange={() => handleToggle(task.id, task.is_completed)}
                  disabled={toggling === task.id}
                  className="mt-1 h-4 w-4 rounded border-gray-300 text-black focus:ring-2 focus:ring-black disabled:opacity-50"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p
                      className={`text-base ${
                        task.is_completed
                          ? "text-green-600 line-through"
                          : "text-gray-700"
                      }`}
                      >
                        {task.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-600">
                        {task.assigned_member && (
                          <span>
                            Assigned to: {task.assigned_member.display_name}
                          </span>
                        )}
                        <span>•</span>
                        <span>{formatTimestamp(task.created_at)}</span>
                      </div>
                    </div>
                    {isCreator && (
                      <div className="relative">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setMenuOpen(menuOpen === task.id ? null : task.id);
                          }}
                          className="text-gray-400 hover:text-gray-600"
                          disabled={deleting === task.id}
                        >
                          <span className="text-lg">⋯</span>
                        </button>
                        {menuOpen === task.id && (
                          <div
                            className="absolute right-0 top-6 z-10 rounded-md border border-gray-200 bg-white shadow-lg"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              onClick={() => handleEdit(task)}
                              className="block w-full px-3 py-2 text-left text-xs text-gray-700 hover:bg-gray-50"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDelete(task.id)}
                              disabled={deleting === task.id}
                              className="block w-full px-3 py-2 text-left text-sm text-red-600 hover:bg-gray-50 disabled:opacity-50 transition-colors"
                            >
                              {deleting === task.id ? "Deleting..." : "Delete"}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => {
                      const newOpen = new Set(openComments);
                      if (newOpen.has(task.id)) {
                        newOpen.delete(task.id);
                      } else {
                        newOpen.add(task.id);
                      }
                      setOpenComments(newOpen);
                    }}
                    className="mt-2 text-xs font-medium text-gray-600 hover:text-gray-900"
                  >
                    💬 Comments
                  </button>
                  {openComments.has(task.id) && (
                    <CommentThread
                      groupId={groupId}
                      itemType="task"
                      itemId={task.id}
                      currentMemberId={currentMemberId}
                      showToast={showToast}
                      onActivityChange={onActivityChange}
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Add Task Form */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error && error.includes("title is required")) {
                  setError(null);
                }
              }}
              placeholder="Task title"
              required
              minLength={1}
              maxLength={200}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg hover:border-gray-400 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all placeholder:text-gray-400 text-gray-900 min-h-11"
              disabled={submitting}
            />
            {error && error.includes("title is required") && (
              <p className="mt-1 text-xs text-red-600">{error}</p>
            )}
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Assign to
              </label>
              <div className="relative">
                <select
                  value={assignedTo}
                  onChange={(e) => setAssignedTo(e.target.value)}
                  className="w-full px-4 py-2.5 pr-10 border border-gray-300 hover:border-gray-400 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all text-gray-900 bg-white appearance-none cursor-pointer min-h-11"
                  disabled={submitting}
                >
                  <option value="" className="text-gray-700">👤 Unassigned</option>
                  {members.map((member) => (
                    <option key={member.id} value={member.id} className="text-gray-700">
                      👤 {member.display_name}
                    </option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={submitting || !title.trim()}
                className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-medium px-4 py-2.5 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed min-h-11"
              >
                {submitting ? "Adding..." : "Add Task"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

