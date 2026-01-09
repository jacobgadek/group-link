"use client";

import { useState, useEffect, useRef } from "react";

interface FileItem {
  id: string;
  group_id: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  uploaded_by: string;
  uploaded_by_member?: {
    display_name: string;
  } | null;
  storage_path: string;
  download_url?: string;
  created_at: string;
}

interface FileListProps {
  groupId: string;
  currentMemberId: string;
  showToast?: (message: string, type?: "success" | "error") => void;
  onActivityChange?: () => void;
}

export default function FileList({ groupId, currentMemberId, showToast, onActivityChange }: FileListProps) {
  const [files, setFiles] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [deleting, setDeleting] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchFiles = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`/api/files?groupId=${groupId}`);

      if (!response.ok) {
        throw new Error("Request failed");
      }

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || "Failed to fetch files");
      }

      setFiles(result.data || []);
    } catch (err) {
      console.error("Error fetching files:", err);
      setError(
        err instanceof Error ? err.message : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFiles();
  }, [groupId]);

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
    });
  };

  const getFileIcon = (mimeType: string, fileName: string) => {
    if (mimeType.startsWith("image/")) {
      return "🖼️";
    }
    if (mimeType === "application/pdf") {
      return "📄";
    }
    if (
      mimeType.includes("word") ||
      mimeType.includes("document") ||
      fileName.endsWith(".doc") ||
      fileName.endsWith(".docx")
    ) {
      return "📝";
    }
    if (
      mimeType.includes("excel") ||
      mimeType.includes("spreadsheet") ||
      fileName.endsWith(".xls") ||
      fileName.endsWith(".xlsx")
    ) {
      return "📊";
    }
    return "📎";
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file size (10MB max)
    const maxSize = 10 * 1024 * 1024; // 10MB in bytes
    if (file.size > maxSize) {
      setError(`File size must be less than 10MB. This file is ${formatFileSize(file.size)}.`);
      showToast?.("File too large. Maximum size is 10MB.", "error");
      return;
    }

    await uploadFile(file);
  };

  const uploadFile = async (file: File) => {
    try {
      setUploading(true);
      setError(null);
      setUploadProgress(0);

      const formData = new FormData();
      formData.append("file", file);
      formData.append("groupId", groupId);

      const xhr = new XMLHttpRequest();

      xhr.upload.addEventListener("progress", (e) => {
        if (e.lengthComputable) {
          const percentComplete = (e.loaded / e.total) * 100;
          setUploadProgress(percentComplete);
        }
      });

      const response = await fetch("/api/files/upload", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error("Request failed");
      }

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || "Failed to upload file");
      }

      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      // Refetch files
      await fetchFiles();
      setUploadProgress(0);
      if (onActivityChange) onActivityChange();
      showToast?.("File uploaded!", "success");
    } catch (err) {
      console.error("Error uploading file:", err);
      const errorMessage =
        err instanceof Error ? err.message : "Something went wrong. Please try again.";
      setError(errorMessage);
      showToast?.("Failed to upload file", "error");
      setUploadProgress(0);
    } finally {
      setUploading(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    // Validate file size (10MB max)
    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
      setError("File size must be less than 10MB");
      return;
    }

    await uploadFile(file);
  };

  const handleDelete = async (fileId: string) => {
    if (!confirm("Are you sure you want to delete this file?")) return;

    try {
      setDeleting(fileId);
      setError(null);

      const response = await fetch(`/api/files/${fileId}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to delete file");
      }

      // Refetch files
      await fetchFiles();
      if (onActivityChange) onActivityChange();
      showToast?.("File deleted!", "success");
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to delete file";
      setError(errorMessage);
      showToast?.("Failed to delete file", "error");
    } finally {
      setDeleting(null);
    }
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
            {!loading && !uploading && (error.includes("Failed to load") || error.includes("Something went wrong")) && (
              <button
                onClick={() => fetchFiles()}
                className="text-sm font-medium text-red-700 hover:text-red-900 underline transition-colors"
              >
                Try again
              </button>
            )}
          </div>
        </div>
      )}

      {/* Upload Area */}
      <div
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        className="rounded-md border-2 border-dashed border-gray-300 bg-gray-50 p-4 sm:p-6 text-center hover:border-gray-400 transition-colors"
      >
        <input
          ref={fileInputRef}
          type="file"
          onChange={handleFileSelect}
          accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
          className="hidden"
          disabled={uploading}
        />
        {uploading ? (
          <div className="space-y-2">
            <p className="text-sm font-medium text-gray-700">Uploading...</p>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-black h-2 rounded-full transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
            <p className="text-xs text-gray-400">{Math.round(uploadProgress)}%</p>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-sm text-gray-600">
              <span className="hidden sm:inline">Drag and drop a file here, or </span>
              <span className="sm:hidden">Select a file to upload</span>
            </p>
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-medium px-4 py-2.5 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed min-h-11"
            >
              {uploading ? "Uploading..." : "Upload File"}
            </button>
            <p className="text-xs text-gray-600">
              Max 10MB • Images, PDFs, Documents
            </p>
            {error && error.includes("File size") && (
              <p className="text-xs text-red-600 mt-1">{error}</p>
            )}
          </div>
        )}
      </div>

      {/* Files List */}
      {files.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <div className="text-4xl mb-3">📁</div>
          <p className="text-base text-gray-700">
            No files yet. Upload receipts, tickets, or photos!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {files.map((file) => {
            const isImage = file.mime_type.startsWith("image/");
            const icon = getFileIcon(file.mime_type, file.file_name);
            const isCreator = file.uploaded_by === currentMemberId;

            return (
              <div
                key={file.id}
                className="rounded-lg border border-gray-200 bg-white p-4 hover:shadow-md transition-shadow relative"
              >
                {isImage && file.download_url ? (
                  <div className="mb-3 aspect-video bg-gray-100 rounded overflow-hidden">
                    <img
                      src={file.download_url}
                      alt={file.file_name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="mb-3 aspect-video bg-gray-100 rounded flex items-center justify-center text-4xl">
                    {icon}
                  </div>
                )}
                {isCreator && (
                  <button
                    onClick={() => handleDelete(file.id)}
                    disabled={deleting === file.id}
                    className="absolute top-2 right-2 bg-red-600 hover:bg-red-700 text-white font-medium px-3 py-1.5 rounded-lg transition-colors text-sm disabled:opacity-50 min-h-11"
                    title="Delete file"
                  >
                    {deleting === file.id ? (
                      <span className="text-xs">...</span>
                    ) : (
                      <span className="text-sm">🗑️</span>
                    )}
                  </button>
                )}
                <div className="space-y-1">
                  <h4 className="text-sm font-medium text-gray-900 truncate">
                    {file.file_name}
                  </h4>
                  <div className="text-xs text-gray-600 space-y-0.5">
                    <p>{formatFileSize(file.file_size)}</p>
                    <p>
                      Uploaded by:{" "}
                      {file.uploaded_by_member?.display_name || "Unknown"}
                    </p>
                    <p>{formatDate(file.created_at)}</p>
                  </div>
                  {file.download_url && (
                    <a
                      href={file.download_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block mt-2 text-xs font-medium text-black hover:text-gray-700 underline"
                    >
                      View/Download
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

