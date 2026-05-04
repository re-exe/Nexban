export type WorkspaceRole = "Owner" | "Admin" | "Member";

export function canManageMembers(role: WorkspaceRole) {
  return role === "Owner" || role === "Admin";
}

export function canChangeMemberRole(role: WorkspaceRole) {
  return role === "Owner";
}

export function canRemoveMember(role: WorkspaceRole) {
  return role === "Owner" || role === "Admin";
}

export function canManageWorkspace(role: WorkspaceRole) {
  return role === "Owner" || role === "Admin";
}

export function canDeleteWorkspace(role: WorkspaceRole) {
  return role === "Owner";
}