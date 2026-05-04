import { useQuery } from "@tanstack/react-query";
import {
  FiArrowRight,
  FiCheckCircle,
  FiClock,
  FiGitPullRequest,
} from "react-icons/fi";
import { Link, useParams } from "react-router-dom";
import { fetchDashboard } from "../api/dashboardApi";
import { useCurrentProject } from "../hooks/useCurrentProject";

export function DashboardPage() {
  const { projectId, isLoading: isProjectLoading } = useCurrentProject();

  const { data, isLoading, isError } = useQuery({
    queryKey: ["dashboard", projectId],
    queryFn: () => fetchDashboard(projectId!),
    enabled: Boolean(projectId),
    staleTime: 30_000,
    gcTime: 5 * 60_000,
  });

  const { workspaceSlug } = useParams();
  const base = `/${workspaceSlug}`;

  if (isProjectLoading || isLoading) {
    return <div className="p-6">Loading...</div>;
  }

  if (!projectId) {
    return <div className="p-6">Project not found.</div>;
  }

  if (isError || !data) {
    return <div className="p-6">Dashboardの取得に失敗しました。</div>;
  }

  return (
    <div className="p-6">
      <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-sm text-slate-500">
            今日やること、最近の更新、レビュー待ちをまとめて確認できます。
          </p>
        </div>

        <Link
          to={`${base}/tickets/new`}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white dark:bg-white dark:text-slate-950"
        >
          New Ticket
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <SummaryCard
          icon={<FiClock />}
          label="Today Tasks"
          value={String(data.summary.todayTasks)}
        />
        <SummaryCard
          icon={<FiGitPullRequest />}
          label="Review Waiting"
          value={String(data.summary.reviewWaiting)}
        />
        <SummaryCard
          icon={<FiCheckCircle />}
          label="Done This Week"
          value={String(data.summary.doneThisWeek)}
        />
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl bg-white p-4 shadow-sm dark:bg-slate-900">
          <h2 className="mb-4 font-semibold">今日付けのタスク</h2>

          {data.todayTasks.length === 0 ? (
            <EmptyText text="今日表示するタスクはありません。" />
          ) : (
            <div className="space-y-3">
              {data.todayTasks.map((ticket) => (
                <TaskRow
                  key={ticket.Id}
                  keyName={ticket.TicketKey}
                  title={ticket.Title}
                />
              ))}
            </div>
          )}

          <Link
            to={`${base}/board`}
            className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            Boardを見る <FiArrowRight />
          </Link>
        </section>

        <section className="rounded-xl bg-white p-4 shadow-sm dark:bg-slate-900">
          <h2 className="mb-4 font-semibold">最近の履歴</h2>

          {data.recentActivities.length === 0 ? (
            <EmptyText text="まだ履歴はありません。" />
          ) : (
            <div className="space-y-3 text-sm">
              {data.recentActivities.map((activity) => (
                <ActivityRow key={activity.Id} text={activity.Message} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl bg-white p-4 shadow-sm dark:bg-slate-900">
      <div className="mb-3 text-xl text-slate-500">{icon}</div>
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-sm text-slate-500">{label}</div>
    </div>
  );
}

function TaskRow({ keyName, title }: { keyName: string; title: string }) {
  return (
    <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
      <div className="text-xs font-semibold text-slate-500">{keyName}</div>
      <div className="text-sm font-medium">{title}</div>
    </div>
  );
}

function ActivityRow({ text }: { text: string }) {
  return (
    <div className="rounded-lg bg-slate-100 px-3 py-2 dark:bg-slate-800">
      {text}
    </div>
  );
}

function EmptyText({ text }: { text: string }) {
  return <p className="text-sm text-slate-500">{text}</p>;
}