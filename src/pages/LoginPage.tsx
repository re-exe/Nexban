import { Link } from "react-router-dom";

export function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-6 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-sm dark:bg-slate-900">
        <h1 className="text-2xl font-bold">ログイン</h1>

        <div className="mt-6 space-y-3">
          <button
            onClick={() => {
              window.location.href = "/api/auth/github";
            }}
            className="w-full rounded-lg border px-4 py-2"
          >
            GitHubでログイン
          </button>
          <button
            onClick={() => {
              window.location.href = "/api/auth/google";
            }}
            className="w-full rounded-lg border px-4 py-2"
          >
            Googleでログイン
          </button>
        </div>

        <Link to="/signup" className="mt-6 block text-sm text-slate-500">
          アカウントを作成する
        </Link>
      </div>
    </div>
  );
}