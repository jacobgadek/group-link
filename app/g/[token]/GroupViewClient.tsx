"use client";

import { useState } from "react";
import Link from "next/link";
import { Group, Member } from "@/lib/types";
import TaskList from "@/components/group/TaskList";
import ExpenseList from "@/components/group/ExpenseList";
import FileList from "@/components/group/FileList";
import ActivityFeed from "@/components/group/ActivityFeed";
import Toast from "@/components/ui/Toast";
import { useToast } from "@/lib/hooks/useToast";

interface GroupViewClientProps {
  group: Group;
  isJoined: boolean;
  currentMember: Member | null;
  members: Member[];
  token: string;
}

type Tab = "tasks" | "expenses" | "files";

export default function GroupViewClient({
  group,
  isJoined,
  currentMember,
  members,
  token,
}: GroupViewClientProps) {
  const [activeTab, setActiveTab] = useState<Tab>("tasks");
  const [activityRefreshKey, setActivityRefreshKey] = useState(0);
  const { toast, showToast, hideToast } = useToast();

  const refreshActivity = () => {
    setActivityRefreshKey((prev) => prev + 1);
  };

  const handleCopyInviteLink = async () => {
    try {
      const url = window.location.href;
      await navigator.clipboard.writeText(url);
      showToast("Invite link copied!", "success");
    } catch (err) {
      console.error("Failed to copy:", err);
      showToast("Failed to copy invite link", "error");
    }
  };

  // Not joined view
  if (!isJoined) {
    return (
      <div className="min-h-screen bg-gray-50 overflow-x-hidden">
        <div className="mx-auto max-w-2xl px-4 py-8 sm:py-12 md:px-6">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 sm:p-6">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 break-words">{group.name}</h1>
            
            {group.description && (
              <p className="mt-4 text-sm sm:text-base text-gray-600 break-words">{group.description}</p>
            )}

            <div className="mt-6 flex items-center gap-2 text-sm text-gray-500">
              <span>{members?.length || 0} {(members?.length || 0) === 1 ? "member" : "members"}</span>
            </div>

            <div className="mt-8">
              <Link
                href={`/g/${token}/join`}
                className="inline-block w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-medium px-4 py-2.5 rounded-lg transition-colors min-h-11 text-center"
              >
                Join this group
              </Link>
            </div>

            <div className="mt-6">
              <Link
                href="/"
                className="text-sm text-gray-600 hover:text-gray-900"
              >
                ← Back to home
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Joined view
  return (
    <div className="min-h-screen bg-gray-50 overflow-x-hidden">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={hideToast}
        />
      )}
      <div className="mx-auto max-w-7xl px-4 md:px-6 py-4 md:py-6">
        {/* Header */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 break-words">{group.name}</h1>
            {group.description && (
              <p className="mt-1 text-sm sm:text-base text-gray-600 break-words">{group.description}</p>
            )}
          </div>
          <button
            onClick={handleCopyInviteLink}
            className="w-full sm:w-auto border-2 border-indigo-600 text-indigo-600 hover:bg-indigo-50 px-4 py-2.5 rounded-lg font-medium transition-colors min-h-11"
          >
            Invite Others
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-2">
            {/* Tabs */}
            <div className="mb-4 border-b border-gray-200 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-hide">
              <nav className="-mb-px flex space-x-4 sm:space-x-8">
                {[
                  { id: "tasks" as Tab, label: "Tasks" },
                  { id: "expenses" as Tab, label: "Expenses" },
                  { id: "files" as Tab, label: "Files" },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex-shrink-0 whitespace-nowrap border-b-2 px-4 py-3 sm:px-1 sm:py-4 text-sm font-medium transition-colors ${
                      activeTab === tab.id
                        ? "border-indigo-600 text-indigo-600"
                        : "border-transparent text-gray-500 hover:text-gray-700"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </nav>
            </div>

            {/* Tab Content */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 sm:p-6">
              {activeTab === "tasks" && (
                <TaskList
                  groupId={group.id}
                  members={members}
                  currentMemberId={currentMember?.id || ""}
                  showToast={showToast}
                  onActivityChange={refreshActivity}
                />
              )}

              {activeTab === "expenses" && (
                <ExpenseList
                  groupId={group.id}
                  members={members}
                  currentMemberId={currentMember?.id || ""}
                  showToast={showToast}
                  onActivityChange={refreshActivity}
                />
              )}

              {activeTab === "files" && (
                <FileList
                  groupId={group.id}
                  currentMemberId={currentMember?.id || ""}
                  showToast={showToast}
                  onActivityChange={refreshActivity}
                />
              )}
            </div>
          </div>

          {/* Sidebar - Members and Activity */}
          <div className="lg:col-span-1 space-y-6">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 sm:p-6">
              <h2 className="text-lg sm:text-xl font-semibold text-gray-900 mb-4">
                Members ({members?.length || 0})
              </h2>

              <div className="space-y-3">
                {members?.map((member) => {
                  const isCurrentUser = currentMember?.id === member.id;

                  return (
                    <div
                      key={member.id}
                      className="flex items-center gap-3 rounded-md p-2 hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-200 text-sm font-medium text-gray-700">
                        {member.display_name.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-medium text-gray-900 truncate">
                            {member.display_name}
                          </p>
                          {isCurrentUser && (
                            <span className="shrink-0 rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-800">
                              (You)
                            </span>
                          )}
                          {member.is_creator && (
                            <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-800">
                              (Creator)
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Activity Feed */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 sm:p-6">
              <h2 className="text-lg sm:text-xl font-semibold text-gray-900 mb-4">Recent Activity</h2>
              <ActivityFeed groupId={group.id} key={activityRefreshKey} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

