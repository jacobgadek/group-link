"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface JoinGroupFormProps {
  groupName: string;
  token: string;
}

export default function JoinGroupForm({ groupName, token }: JoinGroupFormProps) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setValidationError(null);

    // Client-side validation
    if (!displayName.trim() || displayName.trim().length < 1) {
      setValidationError("Display name is required");
      return;
    }

    if (email && email.trim().length > 0) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) {
        setValidationError("Please enter a valid email address");
        return;
      }
    }

    try {
      setIsLoading(true);

      const response = await fetch("/api/members/join", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          groupToken: token,
          displayName: displayName.trim(),
          email: email.trim() || null,
        }),
      });

      if (!response.ok) {
        throw new Error("Request failed");
      }

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || "Failed to join group");
      }

      // Redirect back to group page
      router.push(`/g/${token}`);
    } catch (err) {
      console.error("Error joining group:", err);
      setError(
        err instanceof Error ? err.message : "Something went wrong. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-8 overflow-x-hidden">
      <div className="w-full max-w-md mx-auto">
        <div className="mb-8 text-center">
          <Link
            href="/"
            className="text-2xl font-bold text-black hover:text-gray-700"
          >
            Group Link
          </Link>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 sm:p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">
            Join: {groupName}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-3">
            {/* Display Name */}
            <div>
              <label
                htmlFor="displayName"
                className="block text-sm font-medium text-gray-700 mb-1.5"
              >
                Display Name <span className="text-red-500">*</span>
              </label>
              <input
                id="displayName"
                type="text"
                value={displayName}
                onChange={(e) => {
                  setDisplayName(e.target.value);
                  if (validationError) {
                    setValidationError(null);
                  }
                }}
                required
                minLength={1}
                maxLength={100}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg hover:border-gray-400 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all placeholder:text-gray-400 text-gray-900 min-h-11"
                placeholder="Enter your name"
                disabled={isLoading}
              />
              {validationError && validationError.includes("name") && (
                <p className="mt-1 text-xs text-red-600">{validationError}</p>
              )}
            </div>

            {/* Email */}
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-gray-700 mb-1.5"
              >
                Email <span className="text-gray-400 text-xs">(optional)</span>
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (validationError && validationError.includes("email")) {
                    setValidationError(null);
                  }
                }}
                maxLength={255}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg hover:border-gray-400 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all placeholder:text-gray-400 text-gray-900 min-h-11"
                placeholder="your@email.com"
                disabled={isLoading}
              />
              {validationError && validationError.includes("email") && (
                <p className="mt-1 text-xs text-red-600">{validationError}</p>
              )}
            </div>

            {/* Error Message */}
            {error && (
              <div className="rounded-md bg-red-50 p-3 text-sm text-red-800">
                {error}
              </div>
            )}
            {validationError && !validationError.includes("name") && !validationError.includes("email") && (
              <div className="rounded-md bg-red-50 p-3 text-sm text-red-800">
                {validationError}
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-medium px-4 py-2.5 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed min-h-11"
            >
              {isLoading ? "Joining..." : "Join Group"}
            </button>
          </form>

          <div className="mt-6 text-center">
            <Link
              href={`/g/${token}`}
              className="text-sm text-gray-600 hover:text-gray-900 hover:underline"
            >
              ← Back to group
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

