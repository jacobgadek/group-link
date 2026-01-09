"use client";

import { useState, useEffect } from "react";

interface Comment {
  id: string;
  group_id: string;
  content: string;
  created_by?: string;
  member_id?: string;
  member?: {
    id: string;
    display_name: string;
  } | null;
  created_by_member?: {
    id?: string;
    display_name: string;
  } | null;
  checklist_item_id: string | null;
  expense_id: string | null;
  created_at: string;
  updated_at: string;
}

interface CommentThreadProps {
  groupId: string;
  itemType: "task" | "expense";
  itemId: string;
  currentMemberId: string;
  showToast?: (message: string, type?: "success" | "error") => void;
  onActivityChange?: () => void;
}

export default function CommentThread({
  groupId,
  itemType,
  itemId,
  currentMemberId,
  showToast,
  onActivityChange,
}: CommentThreadProps) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  const fetchComments = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(
        `/api/comments?itemType=${itemType}&itemId=${itemId}`
      );

      if (!response.ok) {
        throw new Error("Request failed");
      }

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || "Failed to fetch comments");
      }

      setComments(result.data || []);
    } catch (err) {
      console.error("Error fetching comments:", err);
      setError(
        err instanceof Error ? err.message : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComments();
  }, [itemType, itemId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Client-side validation
    if (!content.trim() || content.trim().length < 1) {
      setError("Comment cannot be empty");
      return;
    }

    if (content.trim().length > 1000) {
      setError("Comment must be 1000 characters or less");
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      const response = await fetch("/api/comments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          groupId,
          itemType,
          itemId,
          content: content.trim(),
        }),
      });

      if (!response.ok) {
        throw new Error("Request failed");
      }

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || "Failed to create comment");
      }

      // Reset form
      setContent("");

      // Refetch comments
      await fetchComments();
      if (onActivityChange) onActivityChange();
      showToast?.("Comment added!", "success");
    } catch (err) {
      console.error("Error creating comment:", err);
      const errorMessage =
        err instanceof Error ? err.message : "Something went wrong. Please try again.";
      setError(errorMessage);
      showToast?.("Failed to add comment", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    if (!confirm("Are you sure you want to delete this comment?")) return;

    try {
      setDeleting(commentId);
      setError(null);

      const response = await fetch(`/api/comments/${commentId}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to delete comment");
      }

      // Refetch comments
      await fetchComments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete comment");
      alert("Failed to delete comment");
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

  return (
    <div className="mt-3 border-t border-gray-200 pt-3">
      {error && !error.includes("empty") && !error.includes("1000") && (
        <div className="mb-3 rounded-md bg-red-50 p-2 text-sm text-red-800">
          <div className="flex items-center justify-between gap-3">
            <span>{error}</span>
            {!loading && (error.includes("Failed to load") || error.includes("Something went wrong")) && (
              <button
                onClick={() => fetchComments()}
                className="text-sm font-medium text-red-700 hover:text-red-900 underline transition-colors"
              >
                Try again
              </button>
            )}
          </div>
        </div>
      )}

      {/* Comments List */}
      {loading ? (
        <div className="space-y-2">
          <div className="h-8 bg-gray-200 rounded-lg animate-pulse" />
          <div className="h-8 bg-gray-200 rounded-lg animate-pulse" />
        </div>
      ) : comments.length === 0 ? (
        <div className="py-4 text-center text-sm text-gray-600">
          No comments yet. Be the first to comment!
        </div>
      ) : (
        <div className="mb-3 space-y-3">
          {comments.map((comment) => {
            // Support both member and created_by_member for compatibility
            const memberName = comment.member?.display_name || 
                              comment.created_by_member?.display_name || 
                              "Unknown";
            const commentMemberId = comment.member_id || comment.created_by;
            const isCreator = commentMemberId === currentMemberId;
            
            return (
            <div key={comment.id} className="rounded-lg border border-gray-200 bg-gray-50 p-2 sm:p-3 hover:bg-gray-100 transition-colors">
              <div className="mb-1 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-gray-900">
                    {memberName}
                  </span>
                  <span className="text-xs text-gray-400">•</span>
                  <span className="text-xs text-gray-500">
                    {formatTimestamp(comment.created_at)}
                  </span>
                </div>
                {isCreator && (
                  <button
                    onClick={() => handleDelete(comment.id)}
                    disabled={deleting === comment.id}
                    className="text-xs text-red-600 hover:text-red-700 disabled:opacity-50 transition-colors"
                    title="Delete comment"
                  >
                    {deleting === comment.id ? "Deleting..." : "Delete"}
                  </button>
                )}
              </div>
              <p className="text-base text-gray-700 whitespace-pre-wrap">
                {comment.content}
              </p>
            </div>
            );
          })}
        </div>
      )}

      {/* Add Comment Form */}
      <form onSubmit={handleSubmit} className="space-y-2">
        <div>
          <textarea
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              if (error && (error.includes("empty") || error.includes("1000"))) {
                setError(null);
              }
            }}
            placeholder="Add a comment..."
            required
            minLength={1}
            rows={2}
            maxLength={1000}
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg hover:border-gray-400 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none resize-none transition-all placeholder:text-gray-400 text-gray-900"
            disabled={submitting}
          />
          {error && (error.includes("empty") || error.includes("1000")) && (
            <p className="mt-1 text-xs text-red-600">{error}</p>
          )}
        </div>
        <button
          type="submit"
          disabled={submitting || !content.trim()}
          className="bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-medium px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed min-h-11"
        >
          {submitting ? "Posting..." : "Add Comment"}
        </button>
      </form>
    </div>
  );
}

