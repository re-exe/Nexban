-- Migration number: 0003 	 2026-05-04T12:29:20.462Z
CREATE TABLE IF NOT EXISTS Activities (
  Id TEXT PRIMARY KEY,
  ProjectId TEXT NOT NULL,
  TicketId TEXT,
  Action TEXT NOT NULL,
  Message TEXT NOT NULL,
  CreatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (ProjectId) REFERENCES Projects(Id),
  FOREIGN KEY (TicketId) REFERENCES Tickets(Id)
);

CREATE INDEX IF NOT EXISTS idx_activities_project_created
ON Activities(ProjectId, CreatedAt);
