export type CurrentUser = {
  Id: string;
  Name: string;
  Email: string;
  AvatarUrl?: string | null;
};

export async function fetchMe(): Promise<CurrentUser> {
  const res = await fetch("/api/me");

  if (res.status === 401) {
    throw new Error("Unauthorized");
  }

  if (!res.ok) {
    throw new Error("Failed");
  }

  return res.json();
}

export async function logout() {
  const res = await fetch("/api/auth/logout", {
    method: "POST",
  });

  if (!res.ok) {
    throw new Error("Failed to logout");
  }

  return res.json();
}