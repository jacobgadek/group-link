"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function CreateGroupPage() {
  const router = useRouter();
  const [creatorName, setCreatorName] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setValidationError(null);

    // Client-side validation
    if (!creatorName.trim() || creatorName.trim().length < 1) {
      setValidationError("Your name is required");
      return;
    }

    if (!name.trim() || name.trim().length < 1) {
      setValidationError("Group name is required");
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch("/api/groups/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || null,
          creatorName: creatorName.trim(),
        }),
      });

      if (!response.ok) {
        throw new Error("Request failed");
      }

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || "Failed to create group");
      }

      // Redirect to group page with token
      router.push(`/g/${result.token}`);
    } catch (err) {
      console.error("Error creating group:", err);
      setError(
        err instanceof Error ? err.message : "Something went wrong. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50 overflow-x-hidden">
      <div className="container mx-auto px-4 py-20">
        <div className="max-w-md mx-auto">
          {/* Back link */}
          <Link
            href="/"
            className="text-indigo-600 hover:text-indigo-700 mb-8 inline-flex items-center gap-2 transition-colors"
          >
            ← Back to home
          </Link>
          
          {/* Card */}
          <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8 mt-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              Create a Group
            </h1>
            <p className="text-gray-600 mb-8">
              Start coordinating with your team
            </p>
            
            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Creator Name */}
              <div>
                <label
                  htmlFor="creatorName"
                  className="block text-sm font-medium text-gray-700 mb-2"
                >
                  Your Name *
                </label>
                <input
                  id="creatorName"
                  type="text"
                  value={creatorName}
                  onChange={(e) => {
                    setCreatorName(e.target.value);
                    if (validationError && validationError.includes("name")) {
                      setValidationError(null);
                    }
                  }}
                  placeholder="Enter your name"
                  required
                  minLength={1}
                  maxLength={100}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg hover:border-gray-400 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all placeholder:text-gray-400 text-gray-900 min-h-11"
                  disabled={isLoading}
                />
                {validationError && validationError.includes("Your name") && (
                  <p className="mt-1 text-xs text-red-600">{validationError}</p>
                )}
              </div>

              {/* Group Name */}
              <div>
                <label
                  htmlFor="name"
                  className="block text-sm font-medium text-gray-700 mb-2"
                >
                  Group Name *
                </label>
                <input
                  id="name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (validationError && validationError.includes("Group name")) {
                      setValidationError(null);
                    }
                  }}
                  placeholder="Hawaii Trip, Wedding Planning, etc."
                  required
                  minLength={1}
                  maxLength={100}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg hover:border-gray-400 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all placeholder:text-gray-400 text-gray-900 min-h-11"
                  disabled={isLoading}
                />
                {validationError && validationError.includes("Group name") && (
                  <p className="mt-1 text-xs text-red-600">{validationError}</p>
                )}
              </div>
              
              <div>
                <label
                  htmlFor="description"
                  className="block text-sm font-medium text-gray-700 mb-2"
                >
                  Description (optional)
                </label>
                <textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Add details about your group..."
                  rows={3}
                  maxLength={500}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg hover:border-gray-400 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all resize-none placeholder:text-gray-400 text-gray-900"
                  disabled={isLoading}
                />
              </div>
              
              {(error || (validationError && !validationError.includes("name") && !validationError.includes("Your name") && !validationError.includes("Group name"))) && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
                  {error || validationError}
                </div>
              )}
              
              <button
                type="submit"
                disabled={isLoading}
                className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-400 text-white font-semibold py-3 px-6 rounded-lg transition-colors shadow-md hover:shadow-lg disabled:cursor-not-allowed"
              >
                {isLoading ? "Creating..." : "Create Group"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}
