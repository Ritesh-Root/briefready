import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The project uses Next's webpack pipeline with the StyleX Babel and PostCSS plugins.
};
export default config;
