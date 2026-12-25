import type { NextConfig } from "next";

const config: NextConfig = {
  // The finished site is plain files. The engine runs in the visitor's browser, so no server is needed.
  output: "export",
  devIndicators: false,
};
export default config;
