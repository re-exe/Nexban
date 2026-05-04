-- Migration number: 0002 	 2026-05-04T10:56:15.338Z
CREATE INDEX IF NOT EXISTS idx_tickets_project_status_sort
ON Tickets(ProjectId, StatusId, SortOrder);

CREATE INDEX IF NOT EXISTS idx_ticket_statuses_project_sort
ON TicketStatuses(ProjectId, SortOrder);