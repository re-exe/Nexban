import type { BoardResponse, Ticket } from "../types/board";

export async function fetchBoard(projectId: string): Promise<BoardResponse> {
  const res = await fetch(`/api/projects/${projectId}/board`);

  if (!res.ok) {
    throw new Error("Failed to fetch board");
  }

  return res.json();
}

export async function moveTicket(params: {
  ticketId: string;
  statusId: string;
  sortOrder: number;
}) {
  const res = await fetch(`/api/tickets/${params.ticketId}/move`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      statusId: params.statusId,
      sortOrder: params.sortOrder,
    }),
  });

  if (!res.ok) {
    throw new Error("Failed to move ticket");
  }

  return res.json();
}

export async function reorderBoard(params: {
  projectId: string;
  columns: {
    statusId: string;
    ticketIds: string[];
  }[];
}) {
  const res = await fetch(`/api/projects/${params.projectId}/board/reorder`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      columns: params.columns,
    }),
  });

  if (!res.ok) {
    throw new Error("Failed to reorder board");
  }

  return res.json();
}

export async function createTicket(params: {
  projectId: string;
  statusId: string;
  title: string;
  description?: string;
  priority?: string;
  type?: string;
  dueDate?: string | null;
  milestoneId?: string | null;
}): Promise<Ticket> {
  const res = await fetch(`/api/projects/${params.projectId}/tickets`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      statusId: params.statusId,
      title: params.title,
      description: params.description,
      priority: params.priority ?? "Medium",
      type: params.type ?? "Task",
      dueDate: params.dueDate ?? null,
      milestoneId: params.milestoneId ?? null,
    }),
  });

  if (!res.ok) {
    throw new Error("Failed to create ticket");
  }

  return res.json();
}
