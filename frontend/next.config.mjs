import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: "standalone",

  // Prevent Next.js from scanning up to C:\Users\rajee as the workspace root
  // (avoids the "multiple lockfiles" warning and speeds up tracing).
  outputFileTracingRoot: __dirname,

  experimental: {
    // Tree-shake icon imports so only the icons actually used are bundled.
    optimizePackageImports: ["lucide-react"],
  },
};

export default nextConfig;
