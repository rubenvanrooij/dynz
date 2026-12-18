import { defineConfig } from "tsdown";

/** Internal, never published: bundled into this package, code and types. */
const BUNDLED = "@dynz/form-resources";

const EXTERNAL = ["react", "react-dom", "react/jsx-runtime", "react-hook-form", "dynz"];

export default defineConfig([
  {
    entry: ["./src/index.tsx"],
    clean: true,
    format: ["esm", "cjs"],
    external: EXTERNAL,
    noExternal: [BUNDLED],
    minify: false,
    dts: { resolve: [BUNDLED] },
    outDir: "./dist",
  },
  {
    entry: ["./src/index.tsx"],
    clean: true,
    format: ["esm", "cjs"],
    external: EXTERNAL,
    noExternal: [BUNDLED],
    minify: true,
    dts: false,
    outDir: "./dist",
    outExtensions: ({ format }) => ({
      js: format === "cjs" ? ".min.cjs" : ".min.js",
    }),
  },
]);
