import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { pageExists, type PageKind } from "@/lib/catalog/slugs";

export async function proxy(request: NextRequest) {
  // A perfume, house, note or perfumer that doesn't exist gets the not-found page with a real 404, before any loading state streams.
  const page = request.nextUrl.pathname.match(/^\/(perfume|house|note|perfumer)\/([^/]+)\/?$/);
  if (page && !(await pageExists(page[1] as PageKind, decodeURIComponent(page[2])))) {
    return NextResponse.rewrite(new URL("/_missing-page", request.url));
  }
  return updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|html)$).*)",
  ],
};
