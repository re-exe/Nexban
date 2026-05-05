import { Hono } from "hono";
import type { Context } from "hono";
import { z } from "zod";
import { zValidator } from "@hono/zod-validator";
import {
  canChangeMemberRole,
  canDeleteWorkspace,
  canManageMembers,
  canRemoveMember,
  type WorkspaceRole,
} from "./permissions";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";

const SESSION_COOKIE_NAME = "nexban_session";

type Bindings = {
  DB: D1Database;
  ASSETS: Fetcher;
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
  SESSION_SECRET: string;
  APP_URL: string;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
};

type AppEnv = {
  Bindings: Bindings;
};

const app = new Hono<AppEnv>({ strict: false });

// 生きてるか確認用
app.get("/api/health", (context) => {
  return context.json({ ok: true });
});

// ダッシュボードの情報
app.get("/api/projects/:projectId/dashboard", async (c) => {
  const projectId = c.req.param("projectId");

  const todayTasksQuery = c.env.DB.prepare(`
    SELECT *
    FROM Tickets
    WHERE ProjectId = ?
      AND StatusId != 'status_done'
    ORDER BY UpdatedAt DESC
    LIMIT 5
  `).bind(projectId);

  const reviewWaitingQuery = c.env.DB.prepare(`
    SELECT COUNT(*) as count
    FROM Tickets
    WHERE ProjectId = ?
      AND StatusId = 'status_review'
  `).bind(projectId);

  const doneThisWeekQuery = c.env.DB.prepare(`
    SELECT COUNT(*) as count
    FROM Tickets
    WHERE ProjectId = ?
      AND StatusId = 'status_done'
      AND datetime(UpdatedAt) >= datetime('now', '-7 days')
  `).bind(projectId);

  const recentActivitiesQuery = c.env.DB.prepare(`
    SELECT *
    FROM Activities
    WHERE ProjectId = ?
    ORDER BY CreatedAt DESC
    LIMIT 10
  `).bind(projectId);

  const [
    todayTasks,
    reviewWaiting,
    doneThisWeek,
    recentActivities,
  ] = await c.env.DB.batch([
    todayTasksQuery,
    reviewWaitingQuery,
    doneThisWeekQuery,
    recentActivitiesQuery,
  ]);
  const reviewWaitingRow = reviewWaiting.results[0] as { count: number } | undefined;
  const doneThisWeekRow = doneThisWeek.results[0] as { count: number } | undefined;

  return c.json({
    summary: {
      todayTasks: todayTasks.results.length,
      reviewWaiting: Number(reviewWaitingRow?.count ?? 0),
      doneThisWeek: Number(doneThisWeekRow?.count ?? 0),
    },
    todayTasks: todayTasks.results,
    recentActivities: recentActivities.results,
  });
});

// かんばんボード
app.get("/api/projects/:projectId/board", async (context) => {
  const projectId = context.req.param("projectId");

  const statuses = await context.env.DB
    .prepare(`
      SELECT *
      FROM TicketStatuses
      WHERE ProjectId = ?
      ORDER BY SortOrder ASC
    `)
    .bind(projectId)
    .all();

  const tickets = await context.env.DB
    .prepare(`
      SELECT *
      FROM Tickets
      WHERE ProjectId = ?
      ORDER BY StatusId ASC, SortOrder ASC
    `)
    .bind(projectId)
    .all();

  return context.json({
    statuses: statuses.results,
    tickets: tickets.results
  });
});

const moveTicketSchema = z.object({
  statusId: z.string(),
  sortOrder: z.number().int(),
});

app.patch(
  "/api/tickets/:ticketId/move",
  zValidator("json", moveTicketSchema),
  async (c) => {
    const ticketId = c.req.param("ticketId");
    const body = c.req.valid("json");

    await c.env.DB.prepare(`
      UPDATE Tickets
      SET StatusId = ?, SortOrder = ?, UpdatedAt = CURRENT_TIMESTAMP
      WHERE Id = ?
    `).bind(body.statusId, body.sortOrder, ticketId).run();

    return c.json({ ok: true });
  }
);

// チケット個別取得
app.get("/api/tickets/:ticketId", async (c) => {
  const ticketId = c.req.param("ticketId");

  const ticketQuery = c.env.DB.prepare(`
    SELECT
      Tickets.*,
      Milestones.Name AS MilestoneName
    FROM Tickets
    LEFT JOIN Milestones ON Tickets.MilestoneId = Milestones.Id
    WHERE Tickets.Id = ?
  `).bind(ticketId);

  const commentsQuery = c.env.DB.prepare(`
    SELECT *
    FROM TicketComments
    WHERE TicketId = ?
    ORDER BY CreatedAt ASC
  `).bind(ticketId);

  const [ticketResult, commentsResult] = await c.env.DB.batch([
    ticketQuery,
    commentsQuery,
  ]);

  const ticket = ticketResult.results[0];

  if (!ticket) {
    return c.json({ message: "Ticket not found" }, 404);
  }

  return c.json({
    ticket,
    comments: commentsResult.results,
  });
});

const updateTicketSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  description: z.string().optional(),
  priority: z.enum(["Low", "Medium", "High", "Critical"]).optional(),
  type: z.enum(["Task", "Bug", "Feature", "Refactor", "Research"]).optional(),
  statusId: z.string().optional(),
  dueDate: z.string().nullable().optional(),
  milestoneId: z.string().nullable().optional(),
});

// チケット編集
app.patch(
  "/api/tickets/:ticketId",
  zValidator("json", updateTicketSchema),
  async (c) => {
    const ticketId = c.req.param("ticketId");
    const body = c.req.valid("json");

    const current = await c.env.DB.prepare(`
      SELECT *
      FROM Tickets
      WHERE Id = ?
    `).bind(ticketId).first<{
      Id: string;
      ProjectId: string;
      StatusId: string;
      Title: string;
      Description: string | null;
      Priority: string;
      Type: string;
      DueDate: string | null;
      MilestoneId: string | null;
    }>();

    if (!current) {
      return c.json({ message: "Ticket not found" }, 404);
    }

    const nextTitle = body.title ?? current.Title;
    const nextDescription = body.description ?? current.Description;
    const nextPriority = body.priority ?? current.Priority;
    const nextType = body.type ?? current.Type;
    const nextStatusId = body.statusId ?? current.StatusId;
    const nextDueDate = body.dueDate ?? current.DueDate;
    const nextMilestoneId = body.milestoneId ?? current.MilestoneId;

    await c.env.DB.prepare(`
      UPDATE Tickets
      SET
        Title = ?,
        Description = ?,
        Priority = ?,
        Type = ?,
        StatusId = ?,
        DueDate = ?,
        MilestoneId = ?,
        UpdatedAt = CURRENT_TIMESTAMP
      WHERE Id = ?
    `).bind(
      nextTitle,
      nextDescription,
      nextPriority,
      nextType,
      nextStatusId,
      nextDueDate,
      nextMilestoneId,
      ticketId
    ).run();

    const updated = await c.env.DB.prepare(`
      SELECT
        Tickets.*,
        Milestones.Name AS MilestoneName
      FROM Tickets
      LEFT JOIN Milestones ON Tickets.MilestoneId = Milestones.Id
      WHERE Tickets.Id = ?
    `).bind(ticketId).first();

    return c.json(updated);
  }
);

const createCommentSchema = z.object({
  body: z.string().min(1).max(5000),
});

// コメント追加
app.post(
  "/api/tickets/:ticketId/comments",
  zValidator("json", createCommentSchema),
  async (c) => {
    const ticketId = c.req.param("ticketId");
    const body = c.req.valid("json");

    const ticket = await c.env.DB.prepare(`
      SELECT Id, ProjectId, TicketKey
      FROM Tickets
      WHERE Id = ?
    `).bind(ticketId).first<{
      Id: string;
      ProjectId: string;
      TicketKey: string;
    }>();

    if (!ticket) {
      return c.json({ message: "Ticket not found" }, 404);
    }

    const commentId = crypto.randomUUID();

    await c.env.DB.batch([
      c.env.DB.prepare(`
        INSERT INTO TicketComments (Id, TicketId, Body)
        VALUES (?, ?, ?)
      `).bind(commentId, ticketId, body.body),

      c.env.DB.prepare(`
        INSERT INTO Activities (Id, ProjectId, TicketId, Action, Message)
        VALUES (?, ?, ?, ?, ?)
      `).bind(
        crypto.randomUUID(),
        ticket.ProjectId,
        ticketId,
        "ticket_commented",
        `${ticket.TicketKey} にコメントが追加されました`
      ),
    ]);

    const comment = await c.env.DB.prepare(`
      SELECT *
      FROM TicketComments
      WHERE Id = ?
    `).bind(commentId).first();

    return c.json(comment, 201);
  }
);

const reorderBoardSchema = z.object({
  columns: z.array(
    z.object({
      statusId: z.string(),
      ticketIds: z.array(z.string()),
    })
  ),
});

app.patch(
  "/api/projects/:projectId/board/reorder",
  zValidator("json", reorderBoardSchema),
  async (c) => {
    const projectId = c.req.param("projectId");
    const body = c.req.valid("json");

    const statements = body.columns.flatMap((column) =>
      column.ticketIds.map((ticketId, index) =>
        c.env.DB.prepare(`
          UPDATE Tickets
          SET StatusId = ?, SortOrder = ?, UpdatedAt = CURRENT_TIMESTAMP
          WHERE Id = ? AND ProjectId = ?
        `).bind(column.statusId, index + 1, ticketId, projectId)
      )
    );

    if (statements.length === 0) {
      return c.json({ ok: true });
    }

    await c.env.DB.batch(statements);

    return c.json({ ok: true });
  }
);

const createTicketSchema = z.object({
  statusId: z.string(),
  title: z.string().min(1).max(120),
  description: z.string().optional(),
  priority: z.enum(["Low", "Medium", "High", "Critical"]).default("Medium"),
  type: z.enum(["Task", "Bug", "Feature", "Refactor", "Research"]).default("Task"),
  dueDate: z.string().nullable().optional(),
  milestoneId: z.string().nullable().optional(),
});

// チケット作成
app.post(
  "/api/projects/:projectId/tickets",
  zValidator("json", createTicketSchema),
  async (c) => {
    const projectId = c.req.param("projectId");
    const body = c.req.valid("json");

    const project = await c.env.DB.prepare(`
      SELECT ProjectKey
      FROM Projects
      WHERE Id = ?
    `).bind(projectId).first<{ ProjectKey: string }>();

    if (!project) {
      return c.json({ message: "Project not found" }, 404);
    }

    const countResult = await c.env.DB.prepare(`
      SELECT COUNT(*) as Count
      FROM Tickets
      WHERE ProjectId = ?
    `).bind(projectId).first<{ Count: number }>();

    const nextNumber = (countResult?.Count ?? 0) + 1;
    const ticketKey = `${project.ProjectKey}-${nextNumber}`;

    const sortResult = await c.env.DB.prepare(`
      SELECT COALESCE(MAX(SortOrder), 0) as MaxSortOrder
      FROM Tickets
      WHERE ProjectId = ? AND StatusId = ?
    `).bind(projectId, body.statusId).first<{ MaxSortOrder: number }>();

    const id = crypto.randomUUID();
    const sortOrder = (sortResult?.MaxSortOrder ?? 0) + 1;
    
    const status = await c.env.DB.prepare(`
      SELECT Id
      FROM TicketStatuses
      WHERE Id = ?
        AND ProjectId = ?
    `).bind(body.statusId, projectId).first();

    if (!status) {
      return c.json({ message: "Invalid status" }, 400);
    }

    if (body.milestoneId) {
      const milestone = await c.env.DB.prepare(`
        SELECT Id
        FROM Milestones
        WHERE Id = ?
          AND ProjectId = ?
      `).bind(body.milestoneId, projectId).first();

      if (!milestone) {
        return c.json({ message: "Invalid milestone" }, 400);
      }
    }

    await c.env.DB.prepare(`
      INSERT INTO Tickets (
        Id,
        ProjectId,
        StatusId,
        TicketKey,
        Title,
        Description,
        Priority,
        Type,
        SortOrder,
        DueDate,
        MilestoneId
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      id,
      projectId,
      body.statusId,
      ticketKey,
      body.title,
      body.description ?? null,
      body.priority,
      body.type,
      sortOrder,
      body.dueDate ?? null,
      body.milestoneId ?? null
    ).run();

    await c.env.DB.prepare(`
      INSERT INTO Activities (
        Id,
        ProjectId,
        TicketId,
        Action,
        Message
      )
      VALUES (?, ?, ?, ?, ?)
    `).bind(
      crypto.randomUUID(),
      projectId,
      id,
      "ticket_created",
      `${ticketKey} が作成されました`
    ).run();

    const ticket = await c.env.DB.prepare(`
      SELECT *
      FROM Tickets
      WHERE Id = ?
    `).bind(id).first();

    return c.json(ticket, 201);
  }
);

const createMilestoneSchema = z.object({
  name: z.string().min(1).max(80),
  description: z.string().optional(),
  dueDate: z.string().nullable().optional(),
});

app.get("/api/projects/:projectId/milestones", async (c) => {
  const projectId = c.req.param("projectId");

  const result = await c.env.DB.prepare(`
    SELECT *
    FROM Milestones
    WHERE ProjectId = ?
    ORDER BY DueDate ASC, CreatedAt DESC
  `).bind(projectId).all();

  return c.json(result.results);
});

app.post(
  "/api/projects/:projectId/milestones",
  zValidator("json", createMilestoneSchema),
  async (c) => {
    const projectId = c.req.param("projectId");
    const body = c.req.valid("json");

    const id = crypto.randomUUID();

    await c.env.DB.prepare(`
      INSERT INTO Milestones (
        Id,
        ProjectId,
        Name,
        Description,
        DueDate
      )
      VALUES (?, ?, ?, ?, ?)
    `).bind(
      id,
      projectId,
      body.name,
      body.description ?? null,
      body.dueDate ?? null
    ).run();

    const milestone = await c.env.DB.prepare(`
      SELECT *
      FROM Milestones
      WHERE Id = ?
    `).bind(id).first();

    return c.json(milestone, 201);
  }
);

app.delete("/api/milestones/:milestoneId", async (c) => {
  const milestoneId = c.req.param("milestoneId");

  const milestone = await c.env.DB.prepare(`
    SELECT Id
    FROM Milestones
    WHERE Id = ?
  `).bind(milestoneId).first();

  if (!milestone) {
    return c.json({ message: "Milestone not found" }, 404);
  }

  await c.env.DB.batch([
    c.env.DB.prepare(`
      UPDATE Tickets
      SET MilestoneId = NULL,
          UpdatedAt = CURRENT_TIMESTAMP
      WHERE MilestoneId = ?
    `).bind(milestoneId),

    c.env.DB.prepare(`
      DELETE FROM Milestones
      WHERE Id = ?
    `).bind(milestoneId),
  ]);

  return c.json({ ok: true });
});

app.get("/api/me", async (c) => {
  const user = await getCurrentUser(c);

  if (!user) {
    return c.json({ message: "Unauthorized" }, 401);
  }

  return c.json(user);
});

// 自分のWorkspace一覧API
app.get("/api/workspaces", async (c) => {
  const user = await getCurrentUser(c);

  if (!user) {
    return c.json({ message: "Unauthorized" }, 401);
  }

  const userId = user.Id;
  
  const result = await c.env.DB.prepare(`
    SELECT
      Workspaces.*,
      WorkspaceMembers.Role
    FROM WorkspaceMembers
    INNER JOIN Workspaces
      ON WorkspaceMembers.WorkspaceId = Workspaces.Id
    WHERE WorkspaceMembers.UserId = ?
    ORDER BY Workspaces.CreatedAt DESC
  `).bind(userId).all();

  return c.json(result.results);
});

// Workspace詳細API
app.get("/api/workspaces/:workspaceSlug", async (c) => {
  const workspaceSlug = c.req.param("workspaceSlug");
  const user = await getCurrentUser(c);

  if (!user) {
    return c.json({ message: "Unauthorized" }, 401);
  }

  const userId = user.Id;

  const workspace = await c.env.DB.prepare(`
    SELECT
      Workspaces.*,
      WorkspaceMembers.Role
    FROM Workspaces
    INNER JOIN WorkspaceMembers
      ON WorkspaceMembers.WorkspaceId = Workspaces.Id
    WHERE Workspaces.Slug = ?
      AND WorkspaceMembers.UserId = ?
  `).bind(workspaceSlug, userId).first();

  if (!workspace) {
    return c.json({ message: "Workspace not found" }, 404);
  }

  return c.json(workspace);
});

const createWorkspaceSchema = z.object({
  name: z.string().min(1).max(80),
  slug: z
    .string()
    .min(3)
    .max(40)
    .regex(/^[a-z0-9-]+$/),
});

// Workspace作成API
app.post(
  "/api/workspaces",
  zValidator("json", createWorkspaceSchema),
  async (c) => {
    const body = c.req.valid("json");

    const exists = await c.env.DB.prepare(`
      SELECT Id
      FROM Workspaces
      WHERE Slug = ?
    `).bind(body.slug).first();

    if (exists) {
      return c.json({ message: "Workspace slug already exists" }, 409);
    }

    const workspaceId = crypto.randomUUID();
    const memberId = crypto.randomUUID();
    const projectId = crypto.randomUUID();

    const statusTodoId = crypto.randomUUID();
    const statusProgressId = crypto.randomUUID();
    const statusReviewId = crypto.randomUUID();
    const statusDoneId = crypto.randomUUID();

    const user = await getCurrentUser(c);

    if (!user) {
      return c.json({ message: "Unauthorized" }, 401);
    }

    const userId = user.Id;

    await c.env.DB.batch([
      c.env.DB.prepare(`
        INSERT INTO Workspaces (Id, Name, Slug)
        VALUES (?, ?, ?)
      `).bind(workspaceId, body.name, body.slug),

      c.env.DB.prepare(`
        INSERT INTO WorkspaceMembers (Id, WorkspaceId, UserId, Role)
        VALUES (?, ?, ?, ?)
      `).bind(memberId, workspaceId, userId, "Owner"),

      c.env.DB.prepare(`
        INSERT INTO Projects (Id, WorkspaceId, Name, ProjectKey)
        VALUES (?, ?, ?, ?)
      `).bind(projectId, workspaceId, "Default Project", "MAIN"),

      c.env.DB.prepare(`
        INSERT INTO TicketStatuses (Id, ProjectId, Name, SortOrder)
        VALUES
          (?, ?, 'Todo', 1),
          (?, ?, 'In Progress', 2),
          (?, ?, 'Review', 3),
          (?, ?, 'Done', 4)
      `).bind(
        statusTodoId,
        projectId,
        statusProgressId,
        projectId,
        statusReviewId,
        projectId,
        statusDoneId,
        projectId
      ),
    ]);

    const workspace = await c.env.DB.prepare(`
      SELECT
        Workspaces.*,
        WorkspaceMembers.Role
      FROM Workspaces
      INNER JOIN WorkspaceMembers
        ON WorkspaceMembers.WorkspaceId = Workspaces.Id
      WHERE Workspaces.Id = ?
    `).bind(workspaceId).first();

    return c.json(workspace, 201);
  }
);

const deleteWorkspaceSchema = z.object({
  confirmSlug: z.string(),
});

app.delete(
  "/api/workspaces/:workspaceSlug",
  zValidator("json", deleteWorkspaceSchema),
  async (c) => {
    const workspaceSlug = c.req.param("workspaceSlug");
    const body = c.req.valid("json");

    if (body.confirmSlug !== workspaceSlug) {
      return c.json({ message: "Workspace slug does not match" }, 400);
    }

    const workspace = await getWorkspaceBySlug({
      db: c.env.DB,
      workspaceSlug,
    });

    if (!workspace) {
      return c.json({ message: "Workspace not found" }, 404);
    }

    const user = await getCurrentUser(c);

    if (!user) {
      return c.json({ message: "Unauthorized" }, 401);
    }

    const userId = user.Id;

    const role = await getWorkspaceRole({
      db: c.env.DB,
      workspaceId: workspace.Id,
      userId: userId,
    });

    if (!role || !canDeleteWorkspace(role)) {
      return c.json({ message: "Forbidden" }, 403);
    }

    const projects = await c.env.DB.prepare(`
      SELECT Id
      FROM Projects
      WHERE WorkspaceId = ?
    `).bind(workspace.Id).all<{ Id: string }>();

    const projectIds = projects.results.map((project) => project.Id);

    const statements = [
      ...projectIds.flatMap((projectId) => [
        c.env.DB.prepare(`
          DELETE FROM TicketComments
          WHERE TicketId IN (
            SELECT Id FROM Tickets WHERE ProjectId = ?
          )
        `).bind(projectId),

        c.env.DB.prepare(`
          DELETE FROM Tickets
          WHERE ProjectId = ?
        `).bind(projectId),

        c.env.DB.prepare(`
          DELETE FROM TicketStatuses
          WHERE ProjectId = ?
        `).bind(projectId),

        c.env.DB.prepare(`
          DELETE FROM Milestones
          WHERE ProjectId = ?
        `).bind(projectId),

        c.env.DB.prepare(`
          DELETE FROM Activities
          WHERE ProjectId = ?
        `).bind(projectId),
      ]),

      c.env.DB.prepare(`
        DELETE FROM WorkspaceMembers
        WHERE WorkspaceId = ?
      `).bind(workspace.Id),

      c.env.DB.prepare(`
        DELETE FROM Projects
        WHERE WorkspaceId = ?
      `).bind(workspace.Id),

      c.env.DB.prepare(`
        DELETE FROM Workspaces
        WHERE Id = ?
      `).bind(workspace.Id),
    ];

    await c.env.DB.batch(statements);

    return c.json({ ok: true });
  }
);

const addWorkspaceMemberSchema = z.object({
  email: z.string().email(),
  role: z.enum(["Admin", "Member"]).default("Member"),
});

// メンバー一覧API
app.post(
  "/api/workspaces/:workspaceSlug/members",
  zValidator("json", addWorkspaceMemberSchema),
  async (c) => {
    const workspaceSlug = c.req.param("workspaceSlug");
    const body = c.req.valid("json");

    const workspace = await getWorkspaceBySlug({
      db: c.env.DB,
      workspaceSlug,
    });

    if (!workspace) {
      return c.json({ message: "Workspace not found" }, 404);
    }

    const currentUser = await getCurrentUser(c);

    if (!currentUser) {
      return c.json({ message: "Unauthorized" }, 401);
    }

    const userId = currentUser.Id;

    const currentUserRole = await getWorkspaceRole({
      db: c.env.DB,
      workspaceId: workspace.Id,
      userId: userId,
    });

    if (!currentUserRole || !canManageMembers(currentUserRole)) {
      return c.json({ message: "Forbidden" }, 403);
    }

    const user = await c.env.DB.prepare(`
      SELECT Id
      FROM Users
      WHERE Email = ?
    `).bind(body.email).first<{ Id: string }>();

    if (!user) {
      return c.json({ message: "User not found" }, 404);
    }

    const exists = await c.env.DB.prepare(`
      SELECT Id
      FROM WorkspaceMembers
      WHERE WorkspaceId = ?
        AND UserId = ?
    `).bind(workspace.Id, user.Id).first();

    if (exists) {
      return c.json({ message: "Already a member" }, 409);
    }

    const memberId = crypto.randomUUID();

    await c.env.DB.prepare(`
      INSERT INTO WorkspaceMembers (
        Id,
        WorkspaceId,
        UserId,
        Role
      )
      VALUES (?, ?, ?, ?)
    `).bind(memberId, workspace.Id, user.Id, body.role).run();

    const member = await c.env.DB.prepare(`
      SELECT
        WorkspaceMembers.Id,
        WorkspaceMembers.WorkspaceId,
        WorkspaceMembers.UserId,
        WorkspaceMembers.Role,
        WorkspaceMembers.CreatedAt,
        Users.Name,
        Users.Email,
        Users.AvatarUrl
      FROM WorkspaceMembers
      INNER JOIN Users
        ON WorkspaceMembers.UserId = Users.Id
      WHERE WorkspaceMembers.Id = ?
    `).bind(memberId).first();

    return c.json(member, 201);
  }
);

// ロール変更API
const updateMemberRoleSchema = z.object({
  role: z.enum(["Owner", "Admin", "Member"]),
});

app.patch(
  "/api/workspaces/:workspaceSlug/members/:memberId/role",
  zValidator("json", updateMemberRoleSchema),
  async (c) => {
    const workspaceSlug = c.req.param("workspaceSlug");
    const memberId = c.req.param("memberId");
    const body = c.req.valid("json");

    const workspace = await getWorkspaceBySlug({
      db: c.env.DB,
      workspaceSlug,
    });

    if (!workspace) {
      return c.json({ message: "Workspace not found" }, 404);
    }

    const user = await getCurrentUser(c);

    if (!user) {
      return c.json({ message: "Unauthorized" }, 401);
    }

    const userId = user.Id;

    const currentUserRole = await getWorkspaceRole({
      db: c.env.DB,
      workspaceId: workspace.Id,
      userId: userId,
    });

    if (!currentUserRole || !canChangeMemberRole(currentUserRole)) {
      return c.json({ message: "Forbidden" }, 403);
    }

    const targetMember = await c.env.DB.prepare(`
      SELECT Id, UserId, Role
      FROM WorkspaceMembers
      WHERE Id = ?
        AND WorkspaceId = ?
    `).bind(memberId, workspace.Id).first<{
      Id: string;
      UserId: string;
      Role: WorkspaceRole;
    }>();

    if (!targetMember) {
      return c.json({ message: "Member not found" }, 404);
    }

    // 自分をOwner以外に落とす場合、他Ownerが必要
    if (targetMember.UserId === userId && body.role !== "Owner") {
      const ownerCount = await c.env.DB.prepare(`
        SELECT COUNT(*) as Count
        FROM WorkspaceMembers
        WHERE WorkspaceId = ?
          AND Role = 'Owner'
      `).bind(workspace.Id).first<{ Count: number }>();

      if ((ownerCount?.Count ?? 0) <= 1) {
        return c.json(
          { message: "Workspace must have at least one owner" },
          400
        );
      }
    }

    await c.env.DB.prepare(`
      UPDATE WorkspaceMembers
      SET Role = ?
      WHERE Id = ?
        AND WorkspaceId = ?
    `).bind(body.role, memberId, workspace.Id).run();

    const updated = await c.env.DB.prepare(`
      SELECT
        WorkspaceMembers.Id,
        WorkspaceMembers.WorkspaceId,
        WorkspaceMembers.UserId,
        WorkspaceMembers.Role,
        WorkspaceMembers.CreatedAt,
        Users.Name,
        Users.Email,
        Users.AvatarUrl
      FROM WorkspaceMembers
      INNER JOIN Users
        ON WorkspaceMembers.UserId = Users.Id
      WHERE WorkspaceMembers.Id = ?
    `).bind(memberId).first();

    return c.json(updated);
  }
);

// メンバー削除API
app.delete(
  "/api/workspaces/:workspaceSlug/members/:memberId",
  async (c) => {
    const workspaceSlug = c.req.param("workspaceSlug");
    const memberId = c.req.param("memberId");

    const workspace = await getWorkspaceBySlug({
      db: c.env.DB,
      workspaceSlug,
    });

    if (!workspace) {
      return c.json({ message: "Workspace not found" }, 404);
    }

    const user = await getCurrentUser(c);

    if (!user) {
      return c.json({ message: "Unauthorized" }, 401);
    }

    const userId = user.Id;

    const currentUserRole = await getWorkspaceRole({
      db: c.env.DB,
      workspaceId: workspace.Id,
      userId: userId,
    });

    if (!currentUserRole || !canRemoveMember(currentUserRole)) {
      return c.json({ message: "Forbidden" }, 403);
    }

    const targetMember = await c.env.DB.prepare(`
      SELECT Id, UserId, Role
      FROM WorkspaceMembers
      WHERE Id = ?
        AND WorkspaceId = ?
    `).bind(memberId, workspace.Id).first<{
      Id: string;
      UserId: string;
      Role: WorkspaceRole;
    }>();

    if (!targetMember) {
      return c.json({ message: "Member not found" }, 404);
    }

    if (targetMember.Role === "Owner") {
      const ownerCount = await c.env.DB.prepare(`
        SELECT COUNT(*) as Count
        FROM WorkspaceMembers
        WHERE WorkspaceId = ?
          AND Role = 'Owner'
      `).bind(workspace.Id).first<{ Count: number }>();

      if ((ownerCount?.Count ?? 0) <= 1) {
        return c.json(
          { message: "Workspace must have at least one owner" },
          400
        );
      }
    }

    // AdminはOwnerを削除できない
    if (currentUserRole === "Admin" && targetMember.Role === "Owner") {
      return c.json({ message: "Admin cannot remove owner" }, 403);
    }

    // AdminはAdminも削除できない運用にする
    if (currentUserRole === "Admin" && targetMember.Role === "Admin") {
      return c.json({ message: "Admin cannot remove admin" }, 403);
    }

    await c.env.DB.prepare(`
      DELETE FROM WorkspaceMembers
      WHERE Id = ?
        AND WorkspaceId = ?
    `).bind(memberId, workspace.Id).run();

    return c.json({ ok: true });
  }
);

// workspace配下のprojects API
app.get("/api/workspaces/:workspaceSlug/projects", async (c) => {
  const workspaceSlug = c.req.param("workspaceSlug");

  const workspace = await getWorkspaceBySlug({
    db: c.env.DB,
    workspaceSlug,
  });

  if (!workspace) {
    return c.json({ message: "Workspace not found" }, 404);
  }

  const user = await getCurrentUser(c);

  if (!user) {
    return c.json({ message: "Unauthorized" }, 401);
  }

  const userId = user.Id;

  const role = await getWorkspaceRole({
    db: c.env.DB,
    workspaceId: workspace.Id,
    userId: userId,
  });

  if (!role) {
    return c.json({ message: "Forbidden" }, 403);
  }

  const result = await c.env.DB.prepare(`
    SELECT *
    FROM Projects
    WHERE WorkspaceId = ?
    ORDER BY CreatedAt ASC
  `).bind(workspace.Id).all();

  return c.json(result.results);
});

// GitHub login API
app.get("/api/auth/github", async (c) => {
  const state = crypto.randomUUID();
  const isProduction = c.env.APP_URL.startsWith("https://");

  setCookie(c, "github_oauth_state", state, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "Lax",
    path: "/",
    maxAge: 60 * 10,
  });

  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", c.env.GITHUB_CLIENT_ID);
  url.searchParams.set("redirect_uri", `${c.env.APP_URL}/api/auth/github/callback`);
  url.searchParams.set("scope", "read:user user:email");
  url.searchParams.set("state", state);

  return c.redirect(url.toString());
});

// GitHub callback API
app.get("/api/auth/github/callback", async (c) => {
  const code = c.req.query("code");
  const state = c.req.query("state");
  const savedState = getCookie(c, "github_oauth_state");

  if (!code || !state || !savedState || state !== savedState) {
    return c.json({ message: "Invalid OAuth state" }, 400);
  }

  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: c.env.GITHUB_CLIENT_ID,
      client_secret: c.env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: `${c.env.APP_URL}/api/auth/github/callback`,
    }),
  });

  const tokenJson = await tokenRes.json<{
    access_token?: string;
    error?: string;
    error_description?: string;
  }>();

  if (!tokenJson.access_token) {
    return c.json(
      {
        message: "Failed to exchange GitHub token",
        error: tokenJson.error,
        description: tokenJson.error_description,
      },
      400
    );
  }

  const userRes = await fetch("https://api.github.com/user", {
    headers: {
      Authorization: `Bearer ${tokenJson.access_token}`,
      "User-Agent": "Nexban",
    },
  });

  const githubUser = await userRes.json<{
    id: number;
    name: string | null;
    login: string;
    avatar_url: string;
    email: string | null;
  }>();

  let email = githubUser.email;

  if (!email) {
    const emailsRes = await fetch("https://api.github.com/user/emails", {
      headers: {
        Authorization: `Bearer ${tokenJson.access_token}`,
        "User-Agent": "Nexban",
      },
    });

    const emails = await emailsRes.json<
      {
        email: string;
        primary: boolean;
        verified: boolean;
      }[]
    >();

    email =
      emails.find((item) => item.primary && item.verified)?.email ??
      emails.find((item) => item.verified)?.email ??
      null;
  }

  if (!email) {
    return c.json({ message: "GitHub email not found" }, 400);
  }

  const existingUser = await c.env.DB.prepare(`
    SELECT Id
    FROM Users
    WHERE Email = ?
  `).bind(email).first<{ Id: string }>();

  const userId = existingUser?.Id ?? crypto.randomUUID();
  const name = githubUser.name ?? githubUser.login;

  if (existingUser) {
    await c.env.DB.prepare(`
      UPDATE Users
      SET Name = ?,
          AvatarUrl = ?,
          UpdatedAt = CURRENT_TIMESTAMP
      WHERE Id = ?
    `).bind(name, githubUser.avatar_url, userId).run();
  } else {
    await c.env.DB.prepare(`
      INSERT INTO Users (Id, Name, Email, AvatarUrl)
      VALUES (?, ?, ?, ?)
    `).bind(userId, name, email, githubUser.avatar_url).run();
  }

  const session = await createSession({
    db: c.env.DB,
    userId,
  });

  deleteCookie(c, "github_oauth_state", {
    path: "/",
  });

  setCookie(c, SESSION_COOKIE_NAME, session.sessionId, {
    httpOnly: true,
    secure: false,
    sameSite: "Lax",
    path: "/",
    expires: session.expiresAt,
  });

  return c.redirect("/workspaces");
});

// Google login API
app.get("/api/auth/google", async (c) => {
  const state = crypto.randomUUID();

  setCookie(c, "google_oauth_state", state, {
    httpOnly: true,
    secure: false,
    sameSite: "Lax",
    path: "/",
    maxAge: 60 * 10,
  });

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");

  url.searchParams.set("client_id", c.env.GOOGLE_CLIENT_ID);
  url.searchParams.set(
    "redirect_uri",
    `${c.env.APP_URL}/api/auth/google/callback`
  );
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);

  return c.redirect(url.toString());
});

// Google Callback API
app.get("/api/auth/google/callback", async (c) => {
  const code = c.req.query("code");
  const state = c.req.query("state");
  const savedState = getCookie(c, "google_oauth_state");

  if (!code || !state || state !== savedState) {
    return c.json({ message: "Invalid OAuth state" }, 400);
  }

  const tokenBody = new URLSearchParams({
    code,
    client_id: c.env.GOOGLE_CLIENT_ID,
    client_secret: c.env.GOOGLE_CLIENT_SECRET,
    redirect_uri: `${c.env.APP_URL}/api/auth/google/callback`,
    grant_type: "authorization_code",
  });

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: tokenBody.toString(),
  });

  const tokenJson = await tokenRes.json<{
    access_token?: string;
    id_token?: string;
    error?: string;
    error_description?: string;
  }>();

  if (!tokenRes.ok || !tokenJson.id_token) {
    return c.json(
      {
        message: "Failed to exchange Google token",
        error: tokenJson.error,
        description: tokenJson.error_description,
      },
      400
    );
  }

  const payload = decodeJwtPayload<{
    email?: string;
    name?: string;
    picture?: string;
  }>(tokenJson.id_token);

  const email = payload.email;
  const name = payload.name ?? email;
  const avatar = payload.picture ?? null;

  if (!email) {
    return c.json({ message: "Email not found" }, 400);
  }

  const existingUser = await c.env.DB.prepare(`
    SELECT Id
    FROM Users
    WHERE Email = ?
  `).bind(email).first<{ Id: string }>();

  const userId = existingUser?.Id ?? crypto.randomUUID();

  if (existingUser) {
    await c.env.DB.prepare(`
      UPDATE Users
      SET Name = ?,
          AvatarUrl = ?,
          UpdatedAt = CURRENT_TIMESTAMP
      WHERE Id = ?
    `).bind(name, avatar, userId).run();
  } else {
    await c.env.DB.prepare(`
      INSERT INTO Users (Id, Name, Email, AvatarUrl)
      VALUES (?, ?, ?, ?)
    `).bind(userId, name, email, avatar).run();
  }

  const session = await createSession({
    db: c.env.DB,
    userId,
  });

  deleteCookie(c, "google_oauth_state", {
    path: "/",
  });

  const isProduction = c.env.APP_URL.startsWith("https://");

  setCookie(c, SESSION_COOKIE_NAME, session.sessionId, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "Lax",
    path: "/",
    expires: session.expiresAt,
  });

  return c.redirect("/workspaces");
});

// logout API
app.post("/api/auth/logout", async (c) => {
  const sessionId = getCookie(c, SESSION_COOKIE_NAME);

  if (sessionId) {
    await c.env.DB.prepare(`
      DELETE FROM Sessions
      WHERE Id = ?
    `).bind(sessionId).run();
  }

  deleteCookie(c, SESSION_COOKIE_NAME, {
    path: "/",
  });

  return c.json({ ok: true });
});

//#region RELOAD API
app.get("*", async (c) => {
  const url = new URL(c.req.url);
  url.pathname = "/";

  return c.env.ASSETS.fetch(new Request(url, c.req.raw));
});
//#endregion
export default app;

async function getWorkspaceRole(params: {
  db: D1Database;
  workspaceId: string;
  userId: string;
}) {
  const member = await params.db.prepare(`
    SELECT Role
    FROM WorkspaceMembers
    WHERE WorkspaceId = ?
      AND UserId = ?
  `).bind(params.workspaceId, params.userId).first<{
    Role: WorkspaceRole;
  }>();

  return member?.Role ?? null;
}

async function getWorkspaceBySlug(params: {
  db: D1Database;
  workspaceSlug: string;
}) {
  return params.db.prepare(`
    SELECT *
    FROM Workspaces
    WHERE Slug = ?
  `).bind(params.workspaceSlug).first<{
    Id: string;
    Name: string;
    Slug: string;
  }>();
}

async function getCurrentUser(c: Context<AppEnv>) {
  const sessionId = getCookie(c, SESSION_COOKIE_NAME);

  if (!sessionId) {
    return null;
  }

  const session = await c.env.DB.prepare(`
    SELECT
      Sessions.Id,
      Sessions.UserId,
      Sessions.ExpiresAt,
      Users.Name,
      Users.Email,
      Users.AvatarUrl
    FROM Sessions
    INNER JOIN Users
      ON Sessions.UserId = Users.Id
    WHERE Sessions.Id = ?
  `).bind(sessionId).first<{
    Id: string;
    UserId: string;
    ExpiresAt: string;
    Name: string;
    Email: string;
    AvatarUrl: string | null;
  }>();

  if (!session) return null;

  if (new Date(session.ExpiresAt).getTime() < Date.now()) {
    await c.env.DB.prepare(`
      DELETE FROM Sessions
      WHERE Id = ?
    `).bind(sessionId).run();

    return null;
  }

  return {
    Id: session.UserId,
    Name: session.Name,
    Email: session.Email,
    AvatarUrl: session.AvatarUrl,
  };
}

async function createSession(params: {
  db: D1Database;
  userId: string;
}) {
  const sessionId = crypto.randomUUID();
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 30);

  await params.db.prepare(`
    INSERT INTO Sessions (Id, UserId, ExpiresAt)
    VALUES (?, ?, ?)
  `).bind(sessionId, params.userId, expiresAt.toISOString()).run();

  return {
    sessionId,
    expiresAt,
  };
}

function decodeJwtPayload<T>(token: string): T {
  const payload = token.split(".")[1];

  const base64 = payload
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(payload.length / 4) * 4, "=");

  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  const json = new TextDecoder("utf-8").decode(bytes);

  return JSON.parse(json);
}