import type { NextRequest } from "next/server";
import { searchPerfumes } from "@/lib/catalog";

/** The first page of a search, for pickers that look things up as you type. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim().slice(0, 100);
  return Response.json(q ? (await searchPerfumes({ q })).items : []);
}
