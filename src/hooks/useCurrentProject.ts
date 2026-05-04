import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { fetchWorkspaceProjects } from "../api/projectApi";

export function useCurrentProject() {
  const { workspaceSlug } = useParams();

  const query = useQuery({
    queryKey: ["workspaceProjects", workspaceSlug],
    queryFn: () => fetchWorkspaceProjects(workspaceSlug!),
    enabled: Boolean(workspaceSlug),
    staleTime: 60_000,
    gcTime: 5 * 60_000,
  });

  const currentProject = query.data?.[0] ?? null;

  return {
    workspaceSlug,
    project: currentProject,
    projectId: currentProject?.Id ?? null,
    isLoading: query.isLoading,
    isError: query.isError,
  };
}