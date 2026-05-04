import {
  closestCorners,
  DndContext,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useMutation, useQuery } from "@tanstack/react-query";
import { fetchBoard, reorderBoard, createTicket } from "../api/boardApi";
import { fetchMilestones } from "../api/milestoneApi";
import { useDebouncedCallback } from "../hooks/useDebouncedCallback";
import type { BoardResponse, Ticket, TicketStatus } from "../types/board";
import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useCurrentProject } from "../hooks/useCurrentProject";

type BoardColumnState = {
  status: TicketStatus;
  tickets: Ticket[];
};

export function BoardPage() {
  const [columns, setColumns] = useState<BoardColumnState[]>([]);

  const [searchText, setSearchText] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [dueTodayOnly, setDueTodayOnly] = useState(false);
  const [milestoneFilter, setMilestoneFilter] = useState("");

  const { projectId, isLoading: isProjectLoading } = useCurrentProject();

  const { data, isLoading } = useQuery({
    queryKey: ["board", projectId],
    queryFn: () => fetchBoard(projectId!),
    enabled: Boolean(projectId),
    staleTime: 30_000,
    gcTime: 5 * 60_000,
  });

  const { data: milestones = [] } = useQuery({
    queryKey: ["milestones", projectId],
    queryFn: () => fetchMilestones(projectId!),
    staleTime: 60_000,
    gcTime: 5 * 60_000,
  });

  const filteredColumns = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();

    return columns.map((column) => ({
      ...column,
      tickets: column.tickets.filter((ticket) => {
        const matchesKeyword =
          !keyword ||
          ticket.Title.toLowerCase().includes(keyword) ||
          ticket.TicketKey.toLowerCase().includes(keyword) ||
          (ticket.Description ?? "").toLowerCase().includes(keyword);

        const matchesType = !typeFilter || ticket.Type === typeFilter;
        const matchesPriority =
          !priorityFilter || ticket.Priority === priorityFilter;

        const matchesDueToday = !dueTodayOnly || isDueToday(ticket.DueDate);

        const matchesMilestone =
          !milestoneFilter || ticket.MilestoneId === milestoneFilter;

        return (
          matchesKeyword &&
          matchesType &&
          matchesPriority &&
          matchesDueToday &&
          matchesMilestone
        );
      }),
    }));
  }, [
    columns,
    searchText,
    typeFilter,
    priorityFilter,
    dueTodayOnly,
    milestoneFilter,
  ]);

  const isFiltering =
    Boolean(searchText.trim()) ||
    Boolean(typeFilter) ||
    Boolean(priorityFilter) ||
    Boolean(milestoneFilter) ||
    dueTodayOnly;

  const reorderMutation = useMutation({
    mutationFn: reorderBoard,
  });

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 6,
      },
    })
  );

  useEffect(() => {
    if (!data) return;
    setColumns(toColumns(data));
  }, [data]);

  const saveReorder = useDebouncedCallback((nextColumns: BoardColumnState[]) => {
    reorderMutation.mutate({
      projectId: projectId!,
      columns: nextColumns.map((column) => ({
        statusId: column.status.Id,
        ticketIds: column.tickets.map((ticket) => ticket.Id),
      })),
    });
  }, 500);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeTicketId = String(active.id);
    const overId = String(over.id);

    setColumns((prev) => {
      const fromColumnIndex = prev.findIndex((column) =>
        column.tickets.some((ticket) => ticket.Id === activeTicketId)
      );

      const toColumnIndex = prev.findIndex(
        (column) =>
          column.status.Id === overId ||
          column.tickets.some((ticket) => ticket.Id === overId)
      );

      if (fromColumnIndex === -1 || toColumnIndex === -1) return prev;

      const next = prev.map((column) => ({
        ...column,
        tickets: [...column.tickets],
      }));

      const fromColumn = next[fromColumnIndex];
      const toColumn = next[toColumnIndex];

      const activeIndex = fromColumn.tickets.findIndex(
        (ticket) => ticket.Id === activeTicketId
      );

      if (activeIndex === -1) return prev;

      // 同じカラム内の並び替え
      if (fromColumnIndex === toColumnIndex) {
        const overIndex = fromColumn.tickets.findIndex(
          (ticket) => ticket.Id === overId
        );

        if (overIndex === -1 || activeIndex === overIndex) return prev;

        fromColumn.tickets = arrayMove(fromColumn.tickets, activeIndex, overIndex);

        saveReorder(next);
        return next;
      }

      // 別カラムへ移動
      const [movedTicket] = fromColumn.tickets.splice(activeIndex, 1);

      const overIndex = toColumn.tickets.findIndex(
        (ticket) => ticket.Id === overId
      );

      const insertIndex = overIndex >= 0 ? overIndex : toColumn.tickets.length;

      toColumn.tickets.splice(insertIndex, 0, {
        ...movedTicket,
        StatusId: toColumn.status.Id,
      });

      saveReorder(next);
      return next;
    });
  };

  const createTicketMutation = useMutation({
    mutationFn: createTicket,
    onSuccess: (ticket) => {
      setColumns((prev) =>
        prev.map((column) => {
          if (column.status.Id !== ticket.StatusId) {
            return column;
          }

          return {
            ...column,
            tickets: [...column.tickets, ticket],
          };
        })
      );
    },
  });

  if (isProjectLoading || isLoading) {
    return <div className="p-6">Loading...</div>;
  }

  if (!projectId) {
    return <div className="p-6">Project not found.</div>;
  }

  return (
    <div className="bg-slate-100 p-6 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Nexban Board</h1>
          <p className="text-sm text-slate-500">
            Drag tickets. Changes are saved automatically.
          </p>
        </div>

        <div className="mb-6 rounded-xl bg-white p-4 shadow-sm dark:bg-slate-900">
          <div className="grid gap-3 md:grid-cols-[1fr_160px_160px_180px_auto]">
            <input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search tickets..."
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-800"
            />

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">All Types</option>
              <option value="Task">Task</option>
              <option value="Bug">Bug</option>
              <option value="Feature">Feature</option>
              <option value="Refactor">Refactor</option>
              <option value="Research">Research</option>
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">All Priorities</option>
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
            </select>

            <select
              value={milestoneFilter}
              onChange={(e) => setMilestoneFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">All Milestones</option>
              {milestones.map((milestone) => (
                <option key={milestone.Id} value={milestone.Id}>
                  {milestone.Name}
                </option>
              ))}
            </select>

            <label className="flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700">
              <input
                type="checkbox"
                checked={dueTodayOnly}
                onChange={(e) => setDueTodayOnly(e.target.checked)}
              />
              Due Today
            </label>
          </div>

          {(searchText || typeFilter || priorityFilter || milestoneFilter || dueTodayOnly) && (
            <button
              onClick={() => {
                setSearchText("");
                setTypeFilter("");
                setPriorityFilter("");
                setMilestoneFilter("");
                setDueTodayOnly(false);
              }}
              className="mt-3 text-sm text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              Clear filters
            </button>
          )}
        </div>

        {reorderMutation.isPending && (
          <div className="rounded-full bg-slate-200 px-3 py-1 text-xs dark:bg-slate-800">
            Saving...
          </div>
        )}
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragEnd={isFiltering ? undefined : handleDragEnd}
      >
        <div className="grid gap-4 md:grid-cols-4">
          {filteredColumns.map((column) => (
            <BoardColumn
              key={column.status.Id}
              status={column.status}
              tickets={column.tickets}
              onCreateTicket={(title) => {
                createTicketMutation.mutate({
                  projectId: projectId!,
                  statusId: column.status.Id,
                  title,
                  priority: "Medium",
                  type: "Task",
                });
              }}
            />
          ))}
        </div>
      </DndContext>
    </div>
  );
}

function BoardColumn({
  status,
  tickets,
  onCreateTicket,
}: {
  status: TicketStatus;
  tickets: Ticket[];
  onCreateTicket: (title: string) => void;
}) {
  const [title, setTitle] = useState("");

  const { setNodeRef } = useDroppable({
    id: status.Id,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const trimmed = title.trim();
    if (!trimmed) return;

    onCreateTicket(trimmed);
    setTitle("");
  };

  return (
    <div
      ref={setNodeRef}
      className="min-h-96 rounded-xl bg-slate-200 p-3 dark:bg-slate-900"
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold">{status.Name}</h2>
        <span className="text-sm text-slate-500">{tickets.length}</span>
      </div>

      <form onSubmit={handleSubmit} className="mb-3">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add ticket..."
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-slate-500 dark:border-slate-700 dark:bg-slate-800"
        />
      </form>

      <SortableContext
        items={tickets.map((ticket) => ticket.Id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="space-y-3">
          {tickets.map((ticket) => (
            <TicketCard key={ticket.Id} ticket={ticket} />
          ))}
        </div>
      </SortableContext>
    </div>
  );
}

function TicketCard({ ticket }: { ticket: Ticket }) {
  const navigate = useNavigate();
  const { workspaceSlug } = useParams();
  
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({
      id: ticket.Id,
    });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onDoubleClick={() => {
        if (!workspaceSlug) return;
        navigate(`/${workspaceSlug}/tickets/${ticket.Id}`);
      }}
      className="cursor-grab rounded-lg bg-white p-4 shadow-sm active:cursor-grabbing dark:bg-slate-800"
    >
      <div className="mb-2 text-xs font-semibold text-slate-500">
        {ticket.TicketKey}
      </div>

      <div className="font-medium">{ticket.Title}</div>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <span>{ticket.Type}</span>
        <span>/</span>
        <span>{ticket.Priority}</span>

        {isDueToday(ticket.DueDate) && (
          <span className="rounded-full bg-red-100 px-2 py-1 font-semibold text-red-700 dark:bg-red-950 dark:text-red-300">
            Due Today
          </span>
        )}
      </div>
    </div>
  );
}

function toColumns(data: BoardResponse): BoardColumnState[] {
  return data.statuses.map((status) => ({
    status,
    tickets: data.tickets
      .filter((ticket) => ticket.StatusId === status.Id)
      .sort((a, b) => a.SortOrder - b.SortOrder),
  }));
}

function isDueToday(dueDate?: string | null) {
  if (!dueDate) return false;

  const today = new Date();
  const due = new Date(dueDate);

  return (
    today.getFullYear() === due.getFullYear() &&
    today.getMonth() === due.getMonth() &&
    today.getDate() === due.getDate()
  );
}