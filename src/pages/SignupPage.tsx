import { Link } from "react-router-dom";

export function SignupPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-6 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-sm dark:bg-slate-900">
        <h1 className="text-2xl font-bold">ユーザー登録</h1>
        <p className="mt-2 text-sm text-slate-500">
          Google / GitHubログインは次のステップで接続します。
        </p>

        <div className="mt-6 space-y-3">
          <button className="w-full rounded-lg border px-4 py-2">
            Googleで登録
          </button>
          <button className="w-full rounded-lg border px-4 py-2">
            GitHubで登録
          </button>
        </div>

        <Link to="/login" className="mt-6 block text-sm text-slate-500">
          すでにアカウントを持っている
        </Link>
      </div>
    </div>
  );
}