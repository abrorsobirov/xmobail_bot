export default {
  agentRules: false,
  experimental: { agentUpgrade: false },
  devIndicators: false,
  poweredByHeader: false,
  serverExternalPackages: ["tesseract.js"],
  // tesseract.js loads its worker, wasm and language data by path at run time, so tracing cannot see them.
  outputFileTracingIncludes: {
    "/api/admin/units": ["./data/tac.tsv.gz"],
    "/api/orders": ["./ocr/**", "./node_modules/tesseract.js/**", "./node_modules/tesseract.js-core/**", "./node_modules/{wasm-feature-detect,regenerator-runtime,is-url,bmp-js,zlibjs,node-fetch,whatwg-url,tr46,webidl-conversions}/**"] },
  headers: async () => [{ source: "/face/:file*", headers: [{ key: "cache-control", value: "public, max-age=2592000" }] }],
};
