import { NextResponse } from "next/server";
import { auth } from "./auth";

// 管理实例（端口 3091）：由 Cloudflare Zero Trust 在外层认证，应用层跳过
function skipAuth(): boolean {
  return process.env.ADMIN_MODE === "true";
}

export async function requireAdmin(): Promise<NextResponse | null> {
  if (skipAuth()) return null;

  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }
  const role = (session.user as any).role;
  if (role !== "admin") {
    return NextResponse.json({ error: "无权限" }, { status: 403 });
  }
  return null;
}

export async function isAdmin(): Promise<boolean> {
  const session = await auth();
  if (!session?.user) return false;
  const role = (session.user as any).role;
  return role === "admin";
}
