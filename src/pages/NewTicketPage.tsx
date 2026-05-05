import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { createTicket, fetchBoard } from "../api/boardApi";
import { fetchMilestones } from "../api/milestoneApi";
import { MarkdownPreview } from "../components/MarkdownPreview";
import { useQueryClient } from "@tanstack/react-query";
import { useCurrentProject } from "../hooks/useCurrentProject";

export function NewTicketPage() {
  const { workspaceSlug, projectId } = useCurrentProject();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState("");
  const [statusId, setStatusId] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [type, setType] = useState("Task");
  const [description, setDescription] = useState("");

  const { data } = useQuery({
    queryKey: ["board", projectId],
    queryFn: () => fetchBoard(projectId!),
    staleTime: 30_000,
  });

  const [milestoneId, setMilestoneId] = useState("");

  const mutation = useMutation({
    mutationFn: createTicket,
    onSuccess: (ticket) => {
      queryClient.setQueryData(["board", projectId], (old: any) => {
        if (!old) return old;

        return {
          ...old,
          tickets: [...old.tickets, ticket],
        };
      });

      queryClient.invalidateQueries({
        queryKey: ["dashboard", projectId],
      });

      navigate(`/${workspaceSlug}/board`);
    },
  });

  const { data: milestones = [] } = useQuery({
    queryKey: ["milestones", projectId],
    queryFn: () => fetchMilestones(projectId!),
    staleTime: 60_000,
    gcTime: 5 * 60_000,
  });

  useEffect(() => {
    if (!data?.statuses.length) return;
    if (statusId) return;

    setStatusId(data.statuses[0].Id);
  }, [data, statusId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const trimmed = title.trim();
    if (!trimmed) return;

    if (!projectId || !statusId) return;

    mutation.mutate({
      projectId: projectId!,
      statusId,
      title: trimmed,
      description,
      priority,
      type,
      dueDate: dueDate || null,
      milestoneId: milestoneId || null,
    });
  };

  const [dueDate, setDueDate] = useState("");

  return (
    <div className="mx-auto max-w-7xl p-6">
      <div className="mb-8">
        <h1 className="text-2xl font-bold">New Ticket</h1>
        <p className="text-sm text-slate-500">新しいチケットを作成します。</p>
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(520px,1fr)]">
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-xl bg-white p-5 shadow-sm dark:bg-slate-900"
        >
          <div>
            <label className="mb-1 block text-sm font-medium">Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none dark:border-slate-700 dark:bg-slate-800"
              placeholder="例: チケット詳細画面を作る"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="min-h-32 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none dark:border-slate-700 dark:bg-slate-800"
              placeholder="対応内容、背景、受け入れ条件など"
            />
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <SelectField label="Status" value={statusId} onChange={setStatusId}>
              {data?.statuses.map((status) => (
                <option key={status.Id} value={status.Id}>
                  {status.Name}
                </option>
              ))}
            </SelectField>

            <SelectField label="Priority" value={priority} onChange={setPriority}>
              <option>Low</option>
              <option>Medium</option>
              <option>High</option>
              <option>Critical</option>
            </SelectField>

            <SelectField label="Type" value={type} onChange={setType}>
              <option>Task</option>
              <option>Bug</option>
              <option>Feature</option>
              <option>Refactor</option>
              <option>Research</option>
            </SelectField>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Due Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <SelectField
            label="Milestone"
            value={milestoneId}
            onChange={setMilestoneId}
          >
            <option value="">None</option>
            {milestones.map((milestone) => (
              <option key={milestone.Id} value={milestone.Id}>
                {milestone.Name}
              </option>
            ))}
          </SelectField>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate(`/${workspaceSlug}/board`)}
              className="rounded-lg px-4 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>

            <button
              disabled={mutation.isPending || !statusId}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60 dark:bg-white dark:text-slate-950"
            >
              {mutation.isPending ? "Creating..." : "Create Ticket"}
            </button>
          </div>
        </form>

        <aside className="rounded-xl bg-white p-5 shadow-sm dark:bg-slate-900">
          <div className="mb-4">
            <h2 className="font-semibold">Preview</h2>
            <p className="text-sm text-slate-500">
              GitHub風のMarkdownで表示されます。
            </p>
          </div>

          <div className="mb-4 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-500">FLOW-NEW</div>
            <h3 className="mt-1 text-xl font-bold">
              {title.trim() || "Untitled Ticket"}
            </h3>

            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-slate-100 px-2 py-1 dark:bg-slate-800">
                {type}
              </span>
              <span className="rounded-full bg-slate-100 px-2 py-1 dark:bg-slate-800">
                {priority}
              </span>
              <span className="rounded-full bg-slate-100 px-2 py-1 dark:bg-slate-800">
                {data?.statuses.find((s) => s.Id === statusId)?.Name ?? "Todo"}
              </span>
            </div>
          </div>

          <MarkdownPreview value={description} />
        </aside>
      </div>
    </div>
  );
}

function SelectField({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none dark:border-slate-700 dark:bg-slate-800"
      >
        {children}
      </select>
    </div>
  );
}
