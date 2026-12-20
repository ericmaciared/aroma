import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { perfumeExists } from "@/lib/catalog/slugs";

export async function proxy(request: NextRequest) {
  // A perfume that doesn't exist gets the not-found page with a real 404, before any loading state streams.
  const perfume = request.nextUrl.pathname.match(/^\/perfume\/([^/]+)\/?$/);
  if (perfume && !(await perfumeExists(decodeURIComponent(perfume[1])))) {
    return NextResponse.rewrite(new URL("/_missing-perfume", request.url));
  }
  return updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|html)$).*)",
  ],
};
