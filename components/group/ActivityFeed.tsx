"use client";

import { useEffect, useState, useCallback } from "react";

interface Activity {
  id: string;
  action_type: string;
  action_data: any;
  created_at: string;
  member: {
    display_name: string;
  } | null;
}

export default function ActivityFeed({ groupId }: { groupId: string }) {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchActivity = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/activity?groupId=${groupId}&limit=20`);
      const result = await response.json();
      if (result.success) {
        setActivities(result.data || []);
      }
    } catch (error) {
      console.error("Error fetching activity:", error);
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    fetchActivity();
  }, [groupId, fetchActivity]);

  const formatActivity = (activity: Activity) => {
    const name = activity.member?.display_name || "Someone";
    const data = activity.action_data || {};

    switch (activity.action_type) {
      case "member_joined":
        return `👋 ${name} joined the group`;
      case "task_added":
        return `✅ ${name} added a task: ${data.title}`;
      case "task_completed":
        return `✓ ${name} completed: ${data.title}`;
      case "task_deleted":
        return `🗑️ ${name} deleted a task: ${data.title}`;
      case "expense_added":
        return `💰 ${name} added an expense: $${data.amount} for ${data.title}`;
      case "expense_deleted":
        return `🗑️ ${name} deleted an expense: $${data.amount} for ${data.title}`;
      case "file_uploaded":
        return `📎 ${name} uploaded: ${data.filename}`;
      case "file_deleted":
        return `🗑️ ${name} deleted a file: ${data.filename}`;
      case "comment_added":
        return `💬 ${name} added a comment`;
      default:
        return `${name} performed an action`;
    }
  };

  const formatTime = (date: string) => {
    const now = new Date();
    const then = new Date(date);
    const seconds = Math.floor((now.getTime() - then.getTime()) / 1000);

    if (seconds < 60) return "just now";
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    if (seconds < 172800) return "yesterday";
    return then.toLocaleDateString();
  };

  if (loading) {
    return (
      <div className="space-y-2">
        <div className="h-8 bg-gray-200 rounded animate-pulse" />
        <div className="h-8 bg-gray-200 rounded animate-pulse" />
        <div className="h-8 bg-gray-200 rounded animate-pulse" />
      </div>
    );
  }

  if (activities.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <div className="text-3xl mb-2">📋</div>
        <p>No activity yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {activities.map((activity) => (
        <div
          key={activity.id}
          className="flex items-start gap-2 text-sm py-2 border-b border-gray-100 last:border-0"
        >
          <div className="flex-1 text-gray-700">{formatActivity(activity)}</div>
          <div className="text-xs text-gray-500 whitespace-nowrap">
            {formatTime(activity.created_at)}
          </div>
        </div>
      ))}
    </div>
  );
}
