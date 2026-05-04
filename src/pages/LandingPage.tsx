import { useNavigate } from "react-router-dom";

export function LandingPage() {
  const navigate = useNavigate();

  const handleLogin = async () => {
    const res = await fetch("/api/me");

    if (res.ok) {
      navigate("/workspaces");
      return;
    }

    navigate("/login");
  };

  const handleCreateWorkspace = async () => {
    const res = await fetch("/api/me");

    if (res.status === 401) {
      navigate("/login");
      return;
    }

    if (res.status === 404) {
      navigate("/signup");
      return;
    }

    if (res.ok) {
      navigate("/workspaces/new");
      return;
    }

    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between p-6">
        <div className="text-xl font-bold">Nexban</div>

        <button
          onClick={handleLogin}
          className="rounded-lg px-4 py-2 text-sm hover:bg-white/10"
        >
          Login
        </button>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-24">
        <div className="max-w-3xl">
          <h1 className="text-4xl font-bold tracking-tight md:text-6xl">
            エンジニアのための、軽くて速いチケット管理。
          </h1>

          <p className="mt-6 text-lg text-slate-300">
            Backlogより軽く、GitHubより管理しやすく、開発チームの流れに馴染むタスク管理ツール。
          </p>

          <button
            onClick={handleCreateWorkspace}
            className="mt-8 rounded-xl bg-white px-6 py-3 font-semibold text-slate-950 hover:bg-slate-200"
          >
            ワークスペースを作る
          </button>
        </div>
      </main>
    </div>
  );
}