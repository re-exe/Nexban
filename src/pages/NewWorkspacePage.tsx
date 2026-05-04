import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { createWorkspace, type Workspace } from "../api/workspaceApi";

export function NewWorkspacePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");

  const suggestedSlug = useMemo(() => toSlug(name), [name]);

  const mutation = useMutation({
    mutationFn: createWorkspace,
    onSuccess: (workspace) => {
      queryClient.setQueryData(["workspaces"], (old: Workspace[] | undefined) => [
        ...(old ?? []),
        workspace,
      ]);

      navigate(`/${workspace.Slug}`);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedName = name.trim();
    const finalSlug = (slug.trim() || suggestedSlug).toLowerCase();

    if (!trimmedName || !finalSlug) return;

    mutation.mutate({
      name: trimmedName,
      slug: finalSlug,
    });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-6 dark:bg-slate-950">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-xl rounded-xl bg-white p-6 shadow-sm dark:bg-slate-900"
      >
        <h1 className="text-2xl font-bold">ワークスペースを作成</h1>
        <p className="mt-2 text-sm text-slate-500">
          作成したユーザーがオーナーになります。
        </p>

        <div className="mt-6 space-y-4">
          <input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!slug) setSlug(toSlug(e.target.value));
            }}
            placeholder="Workspace name"
            className="w-full rounded-lg border px-3 py-2 dark:bg-slate-800"
          />

          <input
            value={slug}
            onChange={(e) => setSlug(toSlug(e.target.value))}
            placeholder="workspace-slug"
            className="w-full rounded-lg border px-3 py-2 dark:bg-slate-800"
          />

          <button
            disabled={mutation.isPending}
            className="w-full rounded-lg bg-slate-900 px-4 py-2 text-white disabled:opacity-60 dark:bg-white dark:text-slate-950"
          >
            {mutation.isPending ? "Creating..." : "Create Workspace"}
          </button>
        </div>
      </form>
    </div>
  );
}

function toSlug(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}