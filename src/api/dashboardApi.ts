import type { DashboardResponse } from "../types/dashboard";

export async function fetchDashboard(
  projectId: string
): Promise<DashboardResponse> {
  const res = await fetch(`/api/projects/${projectId}/dashboard`);

  if (!res.ok) {
    throw new Error("Failed to fetch dashboard");
  }

  return res.json();
}