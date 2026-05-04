import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { createTicketComment, fetchTicket, updateTicket } from "../api/ticketApi";
import { fetchMilestones } from "../api/milestoneApi";
import { MarkdownPreview } from "../components/MarkdownPreview";
import { useCurrentProject } from "../hooks/useCurrentProject";

export function TicketDetailPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { workspaceSlug, ticketId } = useParams();
  const { projectId } = useCurrentProject();

  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [type, setType] = useState("Task");

  const { data, isLoading } = useQuery({
    queryKey: ["ticket", ticketId],
    queryFn: () => fetchTicket(ticketId!),
    enabled: Boolean(ticketId),
    staleTime: 30_000,
  });

  const ticket = data?.ticket;
  const comments = data?.comments ?? [];

  const [commentBody, setCommentBody] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [milestoneId, setMilestoneId] = useState("");

  useEffect(() => {
    if (!ticket) return;

    setTitle(ticket.Title);
    setDescription(ticket.Description ?? "");
    setPriority(ticket.Priority);
    setType(ticket.Type);
    setDueDate(ticket.DueDate ?? "");
    setMilestoneId(ticket.MilestoneId ?? "");
  }, [ticket]);

  const mutation = useMutation({
    mutationFn: updateTicket,
    onSuccess: (updated) => {
      queryClient.setQueryData(["ticket", updated.Id], (old: any) => {
        if (!old) {
          return {
            ticket: updated,
            comments: [],
          };
        }

        return {
          ...old,
          ticket: updated,
        };
      });

      queryClient.setQueryData(["board", projectId], (old: any) => {
        if (!old) return old;

        return {
          ...old,
          tickets: old.tickets.map((ticket: any) =>
            ticket.Id === updated.Id ? updated : ticket
          ),
        };
      });

      queryClient.invalidateQueries({
        queryKey: ["dashboard", projectId],
      });

      setIsEditing(false);
    }
  });

  const commentMutation = useMutation({
    mutationFn: createTicketComment,
    onSuccess: (comment) => {
      queryClient.setQueryData(["ticket", ticketId], (old: any) => {
        if (!old) return old;

        return {
          ...old,
          comments: [...old.comments, comment],
        };
      });

      queryClient.invalidateQueries({
        queryKey: ["dashboard", projectId],
      });

      setCommentBody("");
    },
  });

  const { data: milestones = [] } = useQuery({
    queryKey: ["milestones", projectId],
    queryFn: () => fetchMilestones(projectId!),
    staleTime: 60_000,
    gcTime: 5 * 60_000,
  });

  if (isLoading) {
    return <div className="p-6">Loading...</div>;
  }

  if (!ticket) {
    return <div className="p-6">Ticket not found.</div>;
  }

  const handleSave = () => {
    mutation.mutate({
      ticketId: ticket.Id,
      title,
      description,
      priority,
      type,
      dueDate: dueDate || null,
      milestoneId: milestoneId || null,
    });
  };

  return (
    <div className="mx-auto max-w-6xl p-6">
      <div className="mb-6 flex items-center justify-between">
        <button
          onClick={() => navigate(-1)}
          className="text-sm text-slate-500 hover:text-slate-900 dark:hover:text-white"
        >
          ← Back
        </button>

        <Link
          to={`/${workspaceSlug}/board`}
          className="text-sm text-slate-500 hover:text-slate-900 dark:hover:text-white"
        >
          ← Board
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <main className="rounded-xl bg-white p-5 shadow-sm dark:bg-slate-900">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-500">
                {ticket.TicketKey}
              </div>

              {isEditing ? (
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-2xl font-bold outline-none dark:border-slate-700 dark:bg-slate-800"
                />
              ) : (
                <h1 className="mt-1 text-2xl font-bold">{ticket.Title}</h1>
              )}
            </div>

            <button
              onClick={() => setIsEditing((v) => !v)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              {isEditing ? "Cancel" : "Edit"}
            </button>
          </div>

          {isEditing ? (
            <div className="space-y-4">
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="min-h-72 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm outline-none dark:border-slate-700 dark:bg-slate-800"
              />

              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                <div className="mb-3 text-sm font-semibold">Preview</div>
                <MarkdownPreview value={description} />
              </div>

              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setIsEditing(false)}
                  className="rounded-lg px-4 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>

                <button
                  onClick={handleSave}
                  disabled={mutation.isPending}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60 dark:bg-white dark:text-slate-950"
                >
                  {mutation.isPending ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          ) : (
            <MarkdownPreview value={ticket.Description ?? ""} />
          )}

          <section className="mt-8 border-t border-slate-200 pt-6 dark:border-slate-800">
            <h2 className="mb-4 font-semibold">Comments</h2>

            <div className="space-y-4">
              {comments.length === 0 ? (
                <p className="text-sm text-slate-500">まだコメントはありません。</p>
              ) : (
                comments.map((comment) => (
                  <div
                    key={comment.Id}
                    className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                  >
                    <div className="mb-3 text-xs text-slate-500">
                      {new Date(comment.CreatedAt).toLocaleString()}
                    </div>
                    <MarkdownPreview value={comment.Body} />
                  </div>
                ))
              )}
            </div>

            <div className="mt-5">
              <textarea
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                className="min-h-28 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-800"
                placeholder="Markdownでコメントを書く..."
              />

              <div className="mt-3 flex justify-end">
                <button
                  disabled={!commentBody.trim() || commentMutation.isPending}
                  onClick={() =>
                    commentMutation.mutate({
                      ticketId: ticket.Id,
                      body: commentBody.trim(),
                    })
                  }
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60 dark:bg-white dark:text-slate-950"
                >
                  {commentMutation.isPending ? "Posting..." : "Comment"}
                </button>
              </div>
            </div>
          </section>
        </main>

        <aside className="space-y-4">
          <section className="rounded-xl bg-white p-4 shadow-sm dark:bg-slate-900">
            <h2 className="mb-4 font-semibold">Properties</h2>

            {isEditing ? (
              <div className="space-y-4">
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

                <label className="block">
                  <span className="mb-1 block text-sm font-medium">Due Date</span>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none dark:border-slate-700 dark:bg-slate-800"
                  />
                </label>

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
              </div>
            ) : (
              <div className="space-y-3 text-sm">
                <Property label="Status" value={ticket.StatusId} />
                <Property label="Priority" value={ticket.Priority} />
                <Property label="Type" value={ticket.Type} />
                <Property label="Updated" value={ticket.UpdatedAt ?? ""} />
                <Property label="Due Date" value={ticket.DueDate ?? "-"} />
                <Property label="Milestone" value={ticket.MilestoneName ?? "-"} />
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

function Property({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-slate-500">{label}</span>
      <span className="font-medium">{value}</span>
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
    <label className="block">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none dark:border-slate-700 dark:bg-slate-800"
      >
        {children}
      </select>
    </label>
  );
}