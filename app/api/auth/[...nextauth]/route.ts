import { handlers } from "@/app/lib/auth";
import { consumeRateLimit, getClientIp } from "@/app/lib/rate-limit";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export const { GET } = handlers;

export async function POST(req: NextRequest) {
  // 凭证登录按 IP 限流：15 分钟内最多 30 次
  if (req.nextUrl.pathname.endsWith("/callback/credentials")) {
    const limit = consumeRateLimit(`login-ip:${getClientIp(req)}`, 30, 15 * 60);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `请求过于频繁，请 ${Math.ceil(limit.retryAfter / 60)} 分钟后再试` },
        { status: 429, headers: { "Retry-After": String(limit.retryAfter) } }
      );
    }
  }
  return handlers.POST(req);
}
