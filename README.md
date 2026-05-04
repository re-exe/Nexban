# Project: Nexban

## Stack
- Frontend: React + Vite + Tailwind
- Backend: Hono (Cloudflare Workers)
- DB: D1

## Current Features
- Kanban board
- Ticket CRUD
- Markdown support
- Milestones / DueDate
- Workspace / Members / Roles

## Routing
- / (Landing)
- /workspaces
- /workspaces/new
- /:workspaceSlug/board
- /:workspaceSlug/tickets/:ticketId

## Auth
- Currently MOCK_USER_ID