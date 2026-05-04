import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  createWorkspace,
  fetchWorkspaces,
  type Workspace,
} from "../api/workspaceApi";

export function WorkspacesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");

  const { data: workspaces = [], isLoading } = useQuery({
    queryKey: ["workspaces"],
    queryFn: fetchWorkspaces,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
  });

  const suggestedSlug = useMemo(() => {
    return toSlug(name);
  }, [name]);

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
    <div className="min-h-screen bg-slate-100 p-6 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8">
          <h1 className="text-2xl font-bold">Workspaces</h1>
          <p className="text-sm text-slate-500">
            参加しているワークスペースを選択、または新しく作成します。
          </p>
        </div>

        <section className="mb-6 rounded-xl bg-white p-5 shadow-sm dark:bg-slate-900">
          <h2 className="mb-4 font-semibold">新しいワークスペースを作成</h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block">
              <span className="mb-1 block text-sm font-medium">
                Workspace Name
              </span>
              <input
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!slug) {
                    setSlug(toSlug(e.target.value));
                  }
                }}
                placeholder="例: MalaStudio"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none dark:border-slate-700 dark:bg-slate-800"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-sm font-medium">
                Workspace Slug
              </span>
              <div className="flex overflow-hidden rounded-lg border border-slate-300 dark:border-slate-700">
                <span className="bg-slate-100 px-3 py-2 text-sm text-slate-500 dark:bg-slate-800">
                  /
                </span>
                <input
                  value={slug}
                  onChange={(e) => setSlug(toSlug(e.target.value))}
                  placeholder="malastudio"
                  className="w-full bg-white px-3 py-2 outline-none dark:bg-slate-800"
                />
              </div>
              <p className="mt-1 text-xs text-slate-500">
                半角英数字とハイフンのみ使用できます。
              </p>
            </label>

            <div className="flex justify-end">
              <button
                disabled={mutation.isPending}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60 dark:bg-white dark:text-slate-950"
              >
                {mutation.isPending ? "Creating..." : "Create Workspace"}
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-xl bg-white p-5 shadow-sm dark:bg-slate-900">
          <h2 className="mb-4 font-semibold">Your Workspaces</h2>

          {isLoading ? (
            <p className="text-sm text-slate-500">Loading...</p>
          ) : workspaces.length === 0 ? (
            <p className="text-sm text-slate-500">
              まだワークスペースがありません。まずは作成してください。
            </p>
          ) : (
            <div className="space-y-3">
              {workspaces.map((workspace) => (
                <Link
                  key={workspace.Id}
                  to={`/${workspace.Slug}`}
                  className="block rounded-lg border border-slate-200 p-4 transition hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium">{workspace.Name}</div>
                      <div className="text-sm text-slate-500">
                        /{workspace.Slug}
                      </div>
                    </div>

                    <span className="rounded-full bg-slate-100 px-2 py-1 text-xs dark:bg-slate-800">
                      {workspace.Role ?? "Member"}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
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