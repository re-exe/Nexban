export type WorkspaceRole = "Owner" | "Admin" | "Member";

export type WorkspaceMember = {
  Id: string;
  WorkspaceId: string;
  UserId: string;
  Role: WorkspaceRole;
  CreatedAt: string;
  Name: string;
  Email: string;
  AvatarUrl?: string | null;
};

export async function fetchWorkspaceMembers(
  workspaceSlug: string
): Promise<WorkspaceMember[]> {
  const res = await fetch(`/api/workspaces/${workspaceSlug}/members`);

  if (!res.ok) {
    throw new Error("Failed to fetch workspace members");
  }

  return res.json();
}

export async function updateWorkspaceMemberRole(params: {
  workspaceSlug: string;
  memberId: string;
  role: WorkspaceRole;
}): Promise<WorkspaceMember> {
  const res = await fetch(
    `/api/workspaces/${params.workspaceSlug}/members/${params.memberId}/role`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        role: params.role,
      }),
    }
  );

  if (!res.ok) {
    throw new Error("Failed to update member role");
  }

  return res.json();
}

export async function addWorkspaceMember(params: {
  workspaceSlug: string;
  email: string;
  role: Exclude<WorkspaceRole, "Owner">;
}): Promise<WorkspaceMember> {
  const res = await fetch(`/api/workspaces/${params.workspaceSlug}/members`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: params.email,
      role: params.role,
    }),
  });

  if (!res.ok) {
    throw new Error("Failed to add member");
  }

  return res.json();
}

export async function deleteWorkspaceMember(params: {
  workspaceSlug: string;
  memberId: string;
}) {
  const res = await fetch(
    `/api/workspaces/${params.workspaceSlug}/members/${params.memberId}`,
    {
      method: "DELETE",
    }
  );

  if (!res.ok) {
    throw new Error("Failed to delete member");
  }

  return res.json();
}

export function getRoleLabel(role: WorkspaceRole) {
  switch (role) {
    case "Owner":
      return "オーナー";
    case "Admin":
      return "管理者";
    case "Member":
      return "メンバー";
  }
}