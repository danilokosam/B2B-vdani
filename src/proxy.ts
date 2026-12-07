import type { NextRequest } from "next/server";
import { handleSessionRefresh } from "@/server/session-proxy";

export function proxy(request: NextRequest) {
  return handleSessionRefresh(request);
}

export const config = {
  // Skip static assets and images: they never need the session.
  matcher: ["/((?!salud$|_next/static|_next/image|favicon.ico|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
