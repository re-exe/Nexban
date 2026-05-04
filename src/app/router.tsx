import { lazy, Suspense } from "react";
import { createBrowserRouter } from "react-router-dom";
import { AppLayout } from "./AppLayout";

const DashboardPage = lazy(() =>
  import("../pages/DashboardPage").then((m) => ({
    default: m.DashboardPage,
  }))
);

const BoardPage = lazy(() =>
  import("../pages/BoardPage").then((m) => ({
    default: m.BoardPage,
  }))
);

const TicketDetailPage = lazy(() =>
  import("../pages/TicketDetailPage").then((m) => ({
    default: m.TicketDetailPage,
  }))
);

const NewTicketPage = lazy(() =>
  import("../pages/NewTicketPage").then((m) => ({
    default: m.NewTicketPage,
  }))
);

const SettingsPage = lazy(() =>
  import("../pages/SettingsPage").then((m) => ({
    default: m.SettingsPage,
  }))
);

const LandingPage = lazy(() =>
  import("../pages/LandingPage").then((m) => ({ default: m.LandingPage }))
);

const SignupPage = lazy(() =>
  import("../pages/SignupPage").then((m) => ({ default: m.SignupPage }))
);

const LoginPage = lazy(() =>
  import("../pages/LoginPage").then((m) => ({ default: m.LoginPage }))
);

const WorkspacesPage = lazy(() =>
  import("../pages/WorkspacesPage").then((m) => ({ default: m.WorkspacesPage }))
);

const NewWorkspacePage = lazy(() =>
  import("../pages/NewWorkspacePage").then((m) => ({
    default: m.NewWorkspacePage,
  }))
);

function PageLoader() {
  return <div className="p-6">Loading...</div>;
}

function withSuspense(element: React.ReactNode) {
  return <Suspense fallback={<PageLoader />}>{element}</Suspense>;
}

export const router = createBrowserRouter([
  {
    path: "/",
    element: withSuspense(<LandingPage />),
  },
  {
    path: "/signup",
    element: withSuspense(<SignupPage />),
  },
  {
    path: "/login",
    element: withSuspense(<LoginPage />),
  },
  {
    path: "/workspaces",
    element: withSuspense(<WorkspacesPage />),
  },
  {
    path: "/workspaces/new",
    element: withSuspense(<NewWorkspacePage />),
  },
  {
    path: "/:workspaceSlug",
    element: <AppLayout />,
    children: [
      {
        index: true,
        element: withSuspense(<DashboardPage />),
      },
      {
        path: "board",
        element: withSuspense(<BoardPage />),
      },
      {
        path: "tickets/new",
        element: withSuspense(<NewTicketPage />),
      },
      {
        path: "tickets/:ticketId",
        element: withSuspense(<TicketDetailPage />),
      },
      {
        path: "settings",
        element: withSuspense(<SettingsPage />),
      },
    ],
  },
]);