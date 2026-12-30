import type { NextConfig } from "next";
import { withBotId } from "botid/next/config";
import { spanishRewrites } from "./src/content/routes";
import { defaultLocale } from "@doctrina/core/locale";

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next",
  experimental: { globalNotFound: true },
  serverExternalPackages: ["onnxruntime-web"],
  async rewrites() {
    return spanishRewrites();
  },
  async redirects() {
    return [{ source: "/", destination: `/${defaultLocale}`, permanent: false }];
  },
};

export default withBotId(nextConfig);
