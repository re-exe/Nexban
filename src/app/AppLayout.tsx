import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { NavLink, Outlet, useNavigate, useParams } from "react-router-dom";
import { FiHome, FiPlusSquare, FiSettings } from "react-icons/fi";
import { MdOutlineViewKanban } from "react-icons/md";
import { fetchWorkspaces } from "../api/workspaceApi";
import { fetchMe, logout } from "../api/authApi";
import { useEffect, useMemo } from "react";

export function AppLayout() {
   const { workspaceSlug } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const {
    data: me,
    isLoading: isMeLoading,
    isError: isMeError,
  } = useQuery({
    queryKey: ["me"],
    queryFn: fetchMe,
    retry: false,
  });

  const {
    data: workspaces = [],
    isLoading: isWorkspacesLoading,
  } = useQuery({
    queryKey: ["workspaces"],
    queryFn: fetchWorkspaces,
    enabled: Boolean(me),
    staleTime: 60_000,
    gcTime: 5 * 60_000,
  });

  const currentWorkspace = workspaces.find(
    (workspace) => workspace.Slug === workspaceSlug
  );

  const navItems = useMemo(() => {
    if (!workspaceSlug) return [];

    const base = `/${workspaceSlug}`;

    return [
      { to: base, label: "Home", icon: FiHome },
      { to: `${base}/board`, label: "Board", icon: MdOutlineViewKanban },
      { to: `${base}/tickets/new`, label: "New Ticket", icon: FiPlusSquare },
      { to: `${base}/settings`, label: "Settings", icon: FiSettings },
    ];
  }, [workspaceSlug]);

  useEffect(() => {
    if (isMeError) {
      navigate("/login");
    }
  }, [isMeError, navigate]);

  const logoutMutation = useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.clear();
      navigate("/");
    },
  });

  if (isMeLoading || isWorkspacesLoading) {
    return <div className="p-6">Loading...</div>;
  }

  if (isMeError) {
    return null;
  }

  if (!workspaceSlug || !currentWorkspace) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-6 dark:bg-slate-950">
        <div className="max-w-md rounded-xl bg-white p-6 text-center shadow-sm dark:bg-slate-900">
          <h1 className="text-2xl font-bold">Workspace not found</h1>
          <p className="mt-2 text-sm text-slate-500">
            このワークスペースは存在しないか、アクセス権がありません。
          </p>

          <button
            onClick={() => navigate("/workspaces")}
            className="mt-6 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white dark:bg-white dark:text-slate-950"
          >
            ワークスペース一覧へ
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <aside className="fixed left-0 top-0 hidden h-screen w-64 border-r border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 md:flex md:flex-col">
        
        <div className="mb-6">
          <div className="text-xl font-bold">Nexban</div>
          <div className="text-sm text-slate-500">Developer workspace</div>
        </div>

        <div className="mb-6">
          <label className="mb-1 block text-xs font-semibold text-slate-500">
            Workspace
          </label>

          <select
            value={workspaceSlug}
            onChange={(e) => {
              const value = e.target.value;

              if (value === "__new__") {
                navigate("/workspaces/new");
                return;
              }

              navigate(`/${value}`);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-800"
          >
            {workspaces.map((workspace) => (
              <option key={workspace.Id} value={workspace.Slug}>
                {workspace.Name}
              </option>
            ))}

            <option value="__new__">+ New Workspace</option>
          </select>

          {!currentWorkspace && (
            <p className="mt-2 text-xs text-red-500">
              Workspace not found.
            </p>
          )}
        </div>

         <nav className="flex-1 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === `/${workspaceSlug}`}
                className={({ isActive }) =>
                  [
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition",
                    isActive
                      ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950"
                      : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800",
                  ].join(" ")
                }
              >
                <Icon />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="mt-auto pt-4">
          {me && (
            <div className="mb-3 flex items-center gap-3 rounded-lg bg-slate-100 p-3 dark:bg-slate-800">
              {me.AvatarUrl ? (
                <img
                  src={me.AvatarUrl}
                  alt={me.Name}
                  className="h-8 w-8 rounded-full"
                />
              ) : (
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-300 text-sm font-bold dark:bg-slate-700">
                  {me.Name.slice(0, 1)}
                </div>
              )}

              <div className="min-w-0">
                <div className="truncate text-sm font-medium">{me.Name}</div>
                <div className="truncate text-xs text-slate-500">{me.Email}</div>
              </div>
            </div>
          )}

          <button
            onClick={() => logoutMutation.mutate()}
            className="w-full rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Logout
          </button>
        </div>
      </aside>

      <main className="pb-20 md:ml-64 md:pb-0">
        <Outlet />
      </main>

      <nav className="fixed bottom-0 left-0 right-0 grid grid-cols-4 border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 md:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === `/${workspaceSlug}`}
              className={({ isActive }) =>
                [
                  "flex flex-col items-center gap-1 px-2 py-3 text-xs",
                  isActive
                    ? "text-slate-950 dark:text-white"
                    : "text-slate-500",
                ].join(" ")
              }
            >
              <Icon className="text-lg" />
              {item.label}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}