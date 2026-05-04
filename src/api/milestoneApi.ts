import type { Milestone } from "../types/board";

export async function fetchMilestones(projectId: string): Promise<Milestone[]> {
  const res = await fetch(`/api/projects/${projectId}/milestones`);

  if (!res.ok) {
    throw new Error("Failed to fetch milestones");
  }

  return res.json();
}

export async function createMilestone(params: {
  projectId: string;
  name: string;
  description?: string;
  dueDate?: string | null;
}): Promise<Milestone> {
  const res = await fetch(`/api/projects/${params.projectId}/milestones`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: params.name,
      description: params.description,
      dueDate: params.dueDate,
    }),
  });

  if (!res.ok) {
    throw new Error("Failed to create milestone");
  }

  return res.json();
}

export async function deleteMilestone(milestoneId: string) {
  const res = await fetch(`/api/milestones/${milestoneId}`, {
    method: "DELETE",
  });

  if (!res.ok) {
    throw new Error("Failed to delete milestone");
  }

  return res.json();
}