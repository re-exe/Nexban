import type { Ticket } from "./board";

export type Activity = {
  Id: string;
  ProjectId: string;
  TicketId?: string | null;
  Action: string;
  Message: string;
  CreatedAt: string;
};

export type DashboardResponse = {
  summary: {
    todayTasks: number;
    reviewWaiting: number;
    doneThisWeek: number;
  };
  todayTasks: Ticket[];
  recentActivities: Activity[];
};