INSERT OR IGNORE INTO Users (Id, Name, Email, AvatarUrl)
VALUES (
  'user_001',
  'Developer',
  'developer@example.com',
  NULL
);

INSERT OR IGNORE INTO WorkspaceMembers (Id, WorkspaceId, UserId, Role)
VALUES (
  'wm_001',
  'ws_001',
  'user_001',
  'Owner'
);