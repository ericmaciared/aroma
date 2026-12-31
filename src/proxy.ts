import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { ingredientSlug } from "@/lib/catalog/ingredients";
import { pageExists, type PageKind } from "@/lib/catalog/slugs";

export async function proxy(request: NextRequest, event: NextFetchEvent) {
  // An ingredient has one page: "sumatran-benzoin" goes to "benzoin".
  const note = request.nextUrl.pathname.match(/^\/note\/([^/]+)\/?$/)?.[1];
  if (note && ingredientSlug(note) !== note) {
    const url = request.nextUrl.clone();
    url.pathname = `/note/${ingredientSlug(note)}`;
    return NextResponse.redirect(url, 308);
  }
  // A perfume, house, note or perfumer that doesn't exist gets the not-found page with a real 404, before any loading state streams.
  const page = request.nextUrl.pathname.match(/^\/(perfume|house|note|perfumer)\/([^/]+)(?:\/similar)?\/?$/);
  if (page && !(await pageExists(page[1] as PageKind, decodeURIComponent(page[2]), (work) => event.waitUntil(work)))) {
    return NextResponse.rewrite(new URL("/_missing-page", request.url));
  }
  return updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|html)$).*)",
  ],
};
