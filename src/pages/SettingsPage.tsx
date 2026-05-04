import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { createMilestone, fetchMilestones, deleteMilestone } from "../api/milestoneApi";
import {
  addWorkspaceMember,
  deleteWorkspaceMember,
  fetchWorkspaceMembers,
  getRoleLabel,
  updateWorkspaceMemberRole,
  type WorkspaceMember,
  type WorkspaceRole,
} from "../api/workspaceMemberApi";
import { deleteWorkspace } from "../api/workspaceApi";
import { useParams, useNavigate } from "react-router-dom";
import { useCurrentProject } from "../hooks/useCurrentProject";

export function SettingsPage() {
  const queryClient = useQueryClient();
  const [milestoneName, setMilestoneName] = useState("");
  const [milestoneDueDate, setMilestoneDueDate] = useState("");
  const { workspaceSlug } = useParams();
  const navigate = useNavigate();
  const [confirmSlug, setConfirmSlug] = useState("");

  const { projectId } = useCurrentProject();

  if (!workspaceSlug) return <div className="p-6">Workspace not found.</div>;

  const { data: milestones = [] } = useQuery({
    queryKey: ["milestones", projectId],
    queryFn: () => fetchMilestones(projectId!),
    staleTime: 60_000,
  });

  const milestoneMutation = useMutation({
    mutationFn: createMilestone,
    onSuccess: (milestone) => {
      queryClient.setQueryData(["milestones", projectId], (old: any) => [
        ...(old ?? []),
        milestone,
      ]);

      setMilestoneName("");
      setMilestoneDueDate("");
    },
  });

  const deleteMilestoneMutation = useMutation({
    mutationFn: deleteMilestone,
    onSuccess: (_, milestoneId) => {
      queryClient.setQueryData(["milestones", projectId], (old: any) =>
        (old ?? []).filter((milestone: any) => milestone.Id !== milestoneId)
      );

      queryClient.invalidateQueries({
        queryKey: ["board", projectId],
      });

      queryClient.invalidateQueries({
        queryKey: ["dashboard", projectId],
      });
    },
  });

  const { data: members = [] } = useQuery({
    queryKey: ["workspaceMembers", workspaceSlug],
    queryFn: () => fetchWorkspaceMembers(workspaceSlug),
    staleTime: 30_000,
  });

  const updateRoleMutation = useMutation({
    mutationFn: updateWorkspaceMemberRole,
    onSuccess: (updated) => {
      queryClient.setQueryData(
        ["workspaceMembers", workspaceSlug],
        (old: any) =>
          (old ?? []).map((member: any) =>
            member.Id === updated.Id ? updated : member
          )
      );
    },
  });

  const deleteMemberMutation = useMutation({
    mutationFn: deleteWorkspaceMember,
    onSuccess: (_, variables) => {
      queryClient.setQueryData(
        ["workspaceMembers", workspaceSlug],
        (old: any) =>
          (old ?? []).filter((member: any) => member.Id !== variables.memberId)
      );
    },
  });

  const [memberEmail, setMemberEmail] = useState("");
  const [memberRole, setMemberRole] = useState<Exclude<WorkspaceRole, "Owner">>(
    "Member"
  );

  const addMemberMutation = useMutation({
    mutationFn: addWorkspaceMember,
    onSuccess: (member) => {
      queryClient.setQueryData(
        ["workspaceMembers", workspaceSlug],
        (old: WorkspaceMember[] | undefined) => [...(old ?? []), member]
      );

      setMemberEmail("");
      setMemberRole("Member");
    },
  });

  const deleteWorkspaceMutation = useMutation({
    mutationFn: deleteWorkspace,
    onSuccess: () => {
      queryClient.removeQueries({
        queryKey: ["workspaces"],
      });

      navigate("/workspaces");
    },
  });

  return (
    <div className="mx-auto max-w-4xl p-6">
      <div className="mb-8">
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-sm text-slate-500">
          ワークスペース、メンバー、ユーザー設定を管理します。
        </p>
      </div>

      <div className="space-y-6">
        <section className="rounded-xl bg-white p-5 shadow-sm dark:bg-slate-900">
          <h2 className="mb-4 font-semibold">Workspace</h2>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Workspace Name" value="Nexbun Dev" />
            <Field label="Workspace Slug" value="nexbun" />
          </div>
        </section>

        <section className="rounded-xl bg-white p-5 shadow-sm dark:bg-slate-900">
          <h2 className="mb-4 font-semibold">User</h2>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Display Name" value="Developer" />
            <Field label="Email" value="developer@example.com" />
          </div>
        </section>

        <section className="rounded-xl bg-white p-5 shadow-sm dark:bg-slate-900">
          <h2 className="mb-4 font-semibold">Members</h2>

          <form
            onSubmit={(e) => {
              e.preventDefault();

              const email = memberEmail.trim();
              if (!email) return;

              addMemberMutation.mutate({
                workspaceSlug: workspaceSlug,
                email,
                role: memberRole,
              });
            }}
            className="mb-5 grid gap-3 md:grid-cols-[1fr_160px_auto]"
          >
            <input
              type="email"
              value={memberEmail}
              onChange={(e) => setMemberEmail(e.target.value)}
              placeholder="member@example.com"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none dark:border-slate-700 dark:bg-slate-800"
            />

            <select
              value={memberRole}
              onChange={(e) =>
                setMemberRole(e.target.value as Exclude<WorkspaceRole, "Owner">)
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="Member">メンバー</option>
              <option value="Admin">管理者</option>
            </select>

            <button
              disabled={addMemberMutation.isPending}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60 dark:bg-white dark:text-slate-950"
            >
              {addMemberMutation.isPending ? "Adding..." : "Add"}
            </button>
          </form>

          <div className="space-y-3">
            {members.length === 0 ? (
              <p className="text-sm text-slate-500">メンバーはいません。</p>
            ) : (
              members.map((member) => (
                <MemberRow
                  key={member.Id}
                  member={member}
                  onChangeRole={(role) =>
                    updateRoleMutation.mutate({
                      workspaceSlug: workspaceSlug,
                      memberId: member.Id,
                      role,
                    })
                  }
                  onRemove={() => {
                    const ok = window.confirm(
                      `${member.Name} をワークスペースから削除しますか？`
                    );

                    if (!ok) return;

                    deleteMemberMutation.mutate({
                      workspaceSlug: workspaceSlug,
                      memberId: member.Id,
                    });
                  }}
                />
              ))
            )}
          </div>
        </section>

        <section className="rounded-xl bg-white p-5 shadow-sm dark:bg-slate-900">
          <h2 className="mb-4 font-semibold">Milestones</h2>

          <form
            onSubmit={(e) => {
              e.preventDefault();

              const trimmed = milestoneName.trim();
              if (!trimmed) return;

              milestoneMutation.mutate({
                projectId: projectId!,
                name: trimmed,
                dueDate: milestoneDueDate || null,
              });
            }}
            className="mb-5 grid gap-3 md:grid-cols-[1fr_180px_auto]"
          >
            <input
              value={milestoneName}
              onChange={(e) => setMilestoneName(e.target.value)}
              placeholder="例: v1.0 Release"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none dark:border-slate-700 dark:bg-slate-800"
            />

            <input
              type="date"
              value={milestoneDueDate}
              onChange={(e) => setMilestoneDueDate(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none dark:border-slate-700 dark:bg-slate-800"
            />

            <button
              disabled={milestoneMutation.isPending}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60 dark:bg-white dark:text-slate-950"
            >
              Add
            </button>
          </form>

          <div className="space-y-3">
            {milestones.length === 0 ? (
              <p className="text-sm text-slate-500">マイルストーンはまだありません。</p>
            ) : (
              milestones.map((milestone) => (
                <div
                  key={milestone.Id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 p-3 dark:border-slate-800"
                >
                  <div>
                    <div className="font-medium">{milestone.Name}</div>
                    <div className="text-sm text-slate-500">
                      Due: {milestone.DueDate ?? "-"}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={deleteMilestoneMutation.isPending}
                    onClick={() => {
                      const ok = window.confirm(
                        `${milestone.Name} を削除しますか？\nこのマイルストーンが設定されているチケットからも解除されます。`
                      );

                      if (!ok) return;

                      deleteMilestoneMutation.mutate(milestone.Id);
                    }}
                    className="rounded-lg px-3 py-1 text-sm text-red-600 hover:bg-red-50 disabled:opacity-60 dark:text-red-400 dark:hover:bg-red-950"
                  >
                    Delete
                  </button>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-xl border border-red-200 bg-white p-5 shadow-sm dark:border-red-900 dark:bg-slate-900">
          <h2 className="mb-2 font-semibold text-red-600 dark:text-red-400">
            Danger Zone
          </h2>

          <p className="mb-4 text-sm text-slate-500">
            ワークスペースを削除すると、プロジェクト、チケット、コメント、マイルストーン、メンバー情報も削除されます。
          </p>

          <label className="block">
            <span className="mb-1 block text-sm font-medium">
              削除するには <span className="font-bold">{workspaceSlug}</span> と入力
            </span>

            <input
              value={confirmSlug}
              onChange={(e) => setConfirmSlug(e.target.value)}
              className="w-full rounded-lg border border-red-300 bg-white px-3 py-2 outline-none dark:border-red-800 dark:bg-slate-800"
              placeholder={workspaceSlug}
            />
          </label>

          <div className="mt-4 flex justify-end">
            <button
              type="button"
              disabled={
                deleteWorkspaceMutation.isPending || confirmSlug !== workspaceSlug
              }
              onClick={() => {
                if (!workspaceSlug) return;

                const ok = window.confirm(
                  `${workspaceSlug} を完全に削除しますか？この操作は戻せません。`
                );

                if (!ok) return;

                deleteWorkspaceMutation.mutate({
                  workspaceSlug,
                  confirmSlug,
                });
              }}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {deleteWorkspaceMutation.isPending
                ? "Deleting..."
                : "Delete Workspace"}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      <input
        defaultValue={value}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none dark:border-slate-700 dark:bg-slate-800"
      />
    </label>
  );
}

function MemberRow({
  member,
  onChangeRole,
  onRemove,
}: {
  member: WorkspaceMember;
  onChangeRole: (role: WorkspaceRole) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-800 md:flex-row md:items-center md:justify-between">
      <div>
        <div className="font-medium">{member.Name}</div>
        <div className="text-sm text-slate-500">{member.Email}</div>
        <div className="mt-1 text-xs text-slate-500">
          現在の権限: {getRoleLabel(member.Role)}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <select
          value={member.Role}
          onChange={(e) => onChangeRole(e.target.value as WorkspaceRole)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="Owner">オーナー</option>
          <option value="Admin">管理者</option>
          <option value="Member">メンバー</option>
        </select>

        <button
          type="button"
          onClick={onRemove}
          className="rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
        >
          Remove
        </button>
      </div>
    </div>
  );
}