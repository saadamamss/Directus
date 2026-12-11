"use client";

import { useState, useRef, useEffect, type ChangeEvent } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { FolderOpen, Loader2 } from "lucide-react";
import {
  fetchFiles,
  uploadImage,
  moveFiles,
  deleteFiles,
  type FileInfo,
} from "@/lib/api/upload";
import { useCreateFolder } from "@/lib/query/hooks/folders";
import {
  fetchFolders,
  fetchFolderAncestors,
  deleteFolders,
  type FolderMeta,
} from "@/lib/api/folders";
import FilesToolbar from "./FilesToolbar";
import FolderTile from "./FolderTile";
import FileCard from "./FileCard";
import MoveFilesDialog from "./dialogs/MoveFilesDialog";
import NewFolderDialog from "./dialogs/NewFolderDialog";
import ConfirmDialog from "./dialogs/ConfirmDialog";

export default function FilesPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentFolderId = searchParams.get("folder");
  const [files, setFiles] = useState<FileInfo[]>([]);
  const [subfolders, setSubfolders] = useState<FolderMeta[]>([]);
  const [ancestors, setAncestors] = useState<FolderMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [newFolderName, setNewFolderName] = useState("");
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [selectedFileIds, setSelectedFileIds] = useState<Set<string>>(
    new Set(),
  );
  const [selectedFolderIds, setSelectedFolderIds] = useState<Set<string>>(
    new Set(),
  );
  const [showMoveDialog, setShowMoveDialog] = useState(false);
  const [moveTargetId, setMoveTargetId] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const queryClient = useQueryClient();
  const createFolder = useCreateFolder();

  useEffect(() => {
    setLoading(true);
    setSelectedFileIds(new Set());
    setSelectedFolderIds(new Set());
    Promise.all([
      fetchFiles(currentFolderId ? currentFolderId : null),
      fetchFolders(currentFolderId),
      currentFolderId
        ? fetchFolderAncestors(currentFolderId)
        : Promise.resolve([]),
    ])
      .then(([filesData, foldersData, ancestorsData]) => {
        setFiles(filesData);
        setSubfolders(foldersData);
        setAncestors(ancestorsData);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [currentFolderId]);

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await uploadImage(file);
      toast.success("File uploaded");
      const updated = await fetchFiles(currentFolderId ? currentFolderId : null);
      setFiles(updated);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to upload file");
    }
    e.target.value = "";
  };

  const handleCreateFolder = async (name: string) => {
    if (!name.trim()) return;
    try {
      await createFolder.mutateAsync({
        name: name.trim(),
        parentId: currentFolderId ?? undefined,
      });
      toast.success(`Folder "${name.trim()}" created`);
      setNewFolderName("");
      setShowNewFolder(false);
      const updated = await fetchFolders(currentFolderId);
      setSubfolders(updated);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to create folder");
    }
  };

  const toggleFileSelect = (id: string) => {
    setSelectedFileIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleFolderSelect = (id: string) => {
    setSelectedFolderIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const totalSelected = selectedFileIds.size + selectedFolderIds.size;
  const canMove = selectedFileIds.size > 0 && selectedFolderIds.size === 0;

  const handleMove = async () => {
    if (selectedFileIds.size === 0) return;
    try {
      await moveFiles(Array.from(selectedFileIds), moveTargetId);
      toast.success("Files moved");
      setSelectedFileIds(new Set());
      setShowMoveDialog(false);
      setMoveTargetId(null);
      const updated = await fetchFiles(currentFolderId ? currentFolderId : null);
      setFiles(updated);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to move files");
    }
  };

  const handleDelete = async () => {
    const total = selectedFileIds.size + selectedFolderIds.size;
    if (total === 0) return;
    setShowDeleteConfirm(true);
  };

  const confirmDelete = async () => {
    setShowDeleteConfirm(false);
    try {
      if (selectedFileIds.size > 0)
        await deleteFiles(Array.from(selectedFileIds));
      if (selectedFolderIds.size > 0)
        await deleteFolders(Array.from(selectedFolderIds));
      toast.success("Item(s) deleted");
      setSelectedFileIds(new Set());
      setSelectedFolderIds(new Set());
      const [filesData, foldersData] = await Promise.all([
        fetchFiles(currentFolderId),
        fetchFolders(currentFolderId),
      ]);
      setFiles(filesData);
      setSubfolders(foldersData);
      queryClient.invalidateQueries({ queryKey: ["folders"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to delete items");
    }
  };

  return (
    <>
      <FilesToolbar
        ancestors={ancestors}
        fileInputRef={fileInputRef}
        totalSelected={totalSelected}
        canMove={canMove}
        onMove={() => setShowMoveDialog(true)}
        onDelete={handleDelete}
        onClearSelection={() => {
          setSelectedFileIds(new Set());
          setSelectedFolderIds(new Set());
        }}
        onNewFolder={() => setShowNewFolder(true)}
        onUpload={handleUpload}
      />

      <div className="flex-1 overflow-auto p-6">
        {loading ? (
          <div className="flex h-full items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {subfolders.map((folder) => (
              <FolderTile
                key={folder.id}
                folder={folder}
                selected={selectedFolderIds.has(folder.id)}
                onToggleSelect={() => toggleFolderSelect(folder.id)}
              />
            ))}

            {files.map((file) => (
              <FileCard
                key={file.id}
                file={file}
                selected={selectedFileIds.has(file.id)}
                onToggleSelect={() => toggleFileSelect(file.id)}
              />
            ))}

            {!loading && files.length === 0 && subfolders.length === 0 && (
              <div className="col-span-full flex flex-col items-center gap-4 py-20">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#E2E8F0]">
                  <FolderOpen className="h-8 w-8 text-[#64748B]" />
                </div>
                <p className="text-sm text-[#6B7280]">
                  No files yet. Upload your first file.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {showMoveDialog && (
        <MoveFilesDialog
          currentFolderId={currentFolderId}
          onSelect={(folderId) => setMoveTargetId(folderId)}
          selectedFolderId={moveTargetId}
          onConfirm={handleMove}
          onClose={() => {
            setShowMoveDialog(false);
            setMoveTargetId(null);
          }}
        />
      )}

      {showNewFolder && (
        <NewFolderDialog
          value={newFolderName}
          onChange={setNewFolderName}
          onCreate={handleCreateFolder}
          onClose={() => {
            setShowNewFolder(false);
            setNewFolderName("");
          }}
        />
      )}

      {showDeleteConfirm && (
        <ConfirmDialog
          title="Delete items"
          message={`Delete ${selectedFileIds.size + selectedFolderIds.size} item${selectedFileIds.size + selectedFolderIds.size > 1 ? "s" : ""}?`}
          onConfirm={confirmDelete}
          onClose={() => setShowDeleteConfirm(false)}
        />
      )}
    </>
  );
}
