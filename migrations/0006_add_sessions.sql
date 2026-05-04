-- Migration number: 0006 	 2026-05-04T18:01:54.800Z
CREATE TABLE IF NOT EXISTS Sessions (
  Id TEXT PRIMARY KEY,
  UserId TEXT NOT NULL,
  ExpiresAt TEXT NOT NULL,
  CreatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (UserId) REFERENCES Users(Id)
);

CREATE INDEX IF NOT EXISTS idx_sessions_user
ON Sessions(UserId);

CREATE INDEX IF NOT EXISTS idx_sessions_expires
ON Sessions(ExpiresAt);
