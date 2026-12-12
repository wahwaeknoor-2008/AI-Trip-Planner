import { build } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { copyFile, writeFile } from "node:fs/promises";

// Keep the HTML, styles and startup code together across Pages cache updates.
// The model files still load on demand when someone uses the AI planner.
await build({
  mode: "pages",
  base: "./",
  plugins: [viteSingleFile({ useRecommendedBuildConfig: false })],
  build: {
    outDir: "docs",
    // Cached versions of index.html can still request the previous assets.
    emptyOutDir: false,
    modulePreload: false,
    rolldownOptions: {
      output: {
        codeSplitting: false,
        entryFileNames: "[name].js",
        assetFileNames: ({ names }) =>
          names[0]?.endsWith(".css")
            ? "[name].css"
            : "assets/[name]-[hash][extname]",
      },
    },
  },
});
await copyFile("server/model/LICENSE", "docs/model-license.txt");
await writeFile("docs/.nojekyll", "");
