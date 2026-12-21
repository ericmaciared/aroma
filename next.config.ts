import type { NextConfig } from "next";

const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL;

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The atlas chapters became the globe beside the list on /notes.
  async redirects() {
    return [{ source: "/notes/atlas", destination: "/notes", permanent: true }];
  },
  images: {
    // Bottle cut-outs live in the public "bottles" storage bucket.
    remotePatterns: supabase ? [new URL(`${supabase}/storage/v1/object/public/bottles/**`)] : [],
  },
};

export default nextConfig;
