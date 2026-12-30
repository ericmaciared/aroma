import type { NextConfig } from "next";
import bottleSizes from "./src/lib/catalog/bottle-sizes.json";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The atlas chapters were folded into /notes and its globe.
  async redirects() {
    return [{ source: "/notes/atlas", destination: "/notes", permanent: true }];
  },
  images: {
    // Bottles come in ready-made sizes from the storage bucket, so Vercel never resizes a picture.
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    imageSizes: bottleSizes.slice(0, -1),
    deviceSizes: bottleSizes.slice(-1),
  },
};

export default nextConfig;
