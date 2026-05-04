export type TicketStatus = {
  Id: string;
  ProjectId: string;
  Name: string;
  SortOrder: number;
};

export type Ticket = {
  Id: string;
  ProjectId: string;
  StatusId: string;
  TicketKey: string;
  Title: string;
  Description?: string | null;
  Priority: string;
  Type: string;
  SortOrder: number;
  DueDate?: string | null;
  MilestoneId?: string | null;
  CreatedAt?: string;
  UpdatedAt?: string;
};

export type TicketComment = {
  Id: string;
  TicketId: string;
  Body: string;
  CreatedAt: string;
  UpdatedAt: string;
};

export type Milestone = {
  Id: string;
  ProjectId: string;
  Name: string;
  Description?: string | null;
  DueDate?: string | null;
};

export type BoardResponse = {
  statuses: TicketStatus[];
  tickets: Ticket[];
};