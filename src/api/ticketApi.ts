import type { Ticket, TicketComment } from "../types/board";

export type TicketDetailResponse = {
  ticket: Ticket & {
    MilestoneName?: string | null;
  };
  comments: TicketComment[];
};

export async function fetchTicket(ticketId: string): Promise<TicketDetailResponse> {
  const res = await fetch(`/api/tickets/${ticketId}`);

  if (!res.ok) {
    throw new Error("Failed to fetch ticket");
  }

  return res.json();
}

export async function createTicketComment(params: {
  ticketId: string;
  body: string;
}): Promise<TicketComment> {
  const res = await fetch(`/api/tickets/${params.ticketId}/comments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      body: params.body,
    }),
  });

  if (!res.ok) {
    throw new Error("Failed to create comment");
  }

  return res.json();
}

export async function updateTicket(params: {
  ticketId: string;
  title?: string;
  description?: string;
  priority?: string;
  type?: string;
  statusId?: string;
  dueDate?: string | null;
  milestoneId?: string | null;
}): Promise<Ticket> {
  const res = await fetch(`/api/tickets/${params.ticketId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      title: params.title,
      description: params.description,
      priority: params.priority,
      type: params.type,
      statusId: params.statusId,
      dueDate: params.dueDate,
      milestoneId: params.milestoneId,
    }),
  });

  if (!res.ok) {
    throw new Error("Failed to update ticket");
  }

  return res.json();
}