// Makes the smaller sizes of every bottle already in the "bottles" bucket that lacks them. load-catalogue.mjs does
// this for the bottles it loads, so this is for the ones loaded before, or after changing bottle-sizes.json.
// Usage: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... bun scripts/bottle-sizes.mjs [--dry-run]
// (both are also read from .env.local). Only adds files, never changes a bottle, and is safe to stop and re-run.
import { createClient } from "@supabase/supabase-js";
import { houseFolders, syncSizes } from "./catalogue/bottle-sizes.mjs";

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are needed, here or in .env.local");
const dryRun = process.argv.includes("--dry-run");
const bucket = createClient(url, key, { auth: { persistSession: false } }).storage.from("bottles");
const files = await syncSizes(bucket, await houseFolders(bucket), { dryRun, log: console.log });
console.log(dryRun ? "Nothing was uploaded (dry run)." : `Done: ${files} files added.`);
