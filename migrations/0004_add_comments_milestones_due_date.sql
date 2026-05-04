-- Migration number: 0004 	 2026-05-04T13:16:44.520Z
CREATE TABLE IF NOT EXISTS Milestones (
  Id TEXT PRIMARY KEY,
  ProjectId TEXT NOT NULL,
  Name TEXT NOT NULL,
  Description TEXT,
  DueDate TEXT,
  CreatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UpdatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (ProjectId) REFERENCES Projects(Id)
);

CREATE TABLE IF NOT EXISTS TicketComments (
  Id TEXT PRIMARY KEY,
  TicketId TEXT NOT NULL,
  Body TEXT NOT NULL,
  CreatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UpdatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (TicketId) REFERENCES Tickets(Id)
);

ALTER TABLE Tickets ADD COLUMN DueDate TEXT;
ALTER TABLE Tickets ADD COLUMN MilestoneId TEXT;

CREATE INDEX IF NOT EXISTS idx_ticket_comments_ticket_created
ON TicketComments(TicketId, CreatedAt);

CREATE INDEX IF NOT EXISTS idx_tickets_project_due_date
ON Tickets(ProjectId, DueDate);

CREATE INDEX IF NOT EXISTS idx_milestones_project
ON Milestones(ProjectId);