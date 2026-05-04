INSERT INTO Workspaces (Id, Name, Slug)
VALUES ('ws_001', 'Nexbun Dev', 'nexbun');

INSERT INTO Projects (Id, WorkspaceId, Name, ProjectKey)
VALUES ('prj_001', 'ws_001', 'nexbun', 'FLOW');

INSERT INTO TicketStatuses (Id, ProjectId, Name, SortOrder)
VALUES
  ('status_todo', 'prj_001', 'Todo', 1),
  ('status_progress', 'prj_001', 'In Progress', 2),
  ('status_review', 'prj_001', 'Review', 3),
  ('status_done', 'prj_001', 'Done', 4);

INSERT INTO Tickets (Id, ProjectId, StatusId, TicketKey, Title, SortOrder)
VALUES
  ('ticket_001', 'prj_001', 'status_todo', 'FLOW-1', 'ワークスペース作成画面を作る', 1),
  ('ticket_002', 'prj_001', 'status_todo', 'FLOW-2', 'チケット作成APIを作る', 2),
  ('ticket_003', 'prj_001', 'status_progress', 'FLOW-3', 'カンバンUIを作る', 1),
  ('ticket_004', 'prj_001', 'status_review', 'FLOW-4', 'D1接続確認', 1);