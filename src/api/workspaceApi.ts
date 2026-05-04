export type Workspace = {
  Id: string;
  Name: string;
  Slug: string;
  Role?: string;
  CreatedAt: string;
  UpdatedAt: string;
};

export async function fetchWorkspaces(): Promise<Workspace[]> {
  const res = await fetch("/api/workspaces");

  if (!res.ok) {
    throw new Error("Failed to fetch workspaces");
  }

  return res.json();
}

export async function createWorkspace(params: {
  name: string;
  slug: string;
}): Promise<Workspace> {
  const res = await fetch("/api/workspaces", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    throw new Error("Failed to create workspace");
  }

  return res.json();
}

export async function deleteWorkspace(params: {
  workspaceSlug: string;
  confirmSlug: string;
}) {
  const res = await fetch(`/api/workspaces/${params.workspaceSlug}`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      confirmSlug: params.confirmSlug,
    }),
  });

  if (!res.ok) {
    throw new Error("Failed to delete workspace");
  }

  return res.json();
}