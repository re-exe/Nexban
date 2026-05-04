export type Project = {
  Id: string;
  WorkspaceId: string;
  Name: string;
  ProjectKey: string;
  CreatedAt: string;
  UpdatedAt: string;
};

export async function fetchWorkspaceProjects(
  workspaceSlug: string
): Promise<Project[]> {
  const res = await fetch(`/api/workspaces/${workspaceSlug}/projects`);

  if (!res.ok) {
    throw new Error("Failed to fetch workspace projects");
  }

  return res.json();
}