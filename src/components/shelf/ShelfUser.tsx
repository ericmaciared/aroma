"use client";
import { useEffect } from "react";
import { setShelfUser } from "@/lib/shelf/store";

/** Hands the session the server read to the collection store. Draws nothing. */
export function ShelfUser({ user }: { user: string | null }) {
  useEffect(() => setShelfUser(user), [user]);
  return null;
}
