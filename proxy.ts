import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

export default function proxy(request: NextRequest) {
  // www 统一跳转到裸域（308 保留方法）
  const host = request.headers.get("host")?.split(":")[0]?.toLowerCase();
  if (host === "www.liguiyu.com" && process.env.ADMIN_MODE !== "true") {
    const url = request.nextUrl.clone();
    url.protocol = "https:";
    url.host = "liguiyu.com";
    url.port = "";
    return NextResponse.redirect(url, 308);
  }

  // 管理实例（端口 3091）：根路径直接映射到管理后台
  if (process.env.ADMIN_MODE === "true" && request.nextUrl.pathname === "/") {
    return NextResponse.rewrite(new URL("/admin", request.url));
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
