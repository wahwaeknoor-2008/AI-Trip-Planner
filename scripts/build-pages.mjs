import { build } from "vite";
import { copyFile, writeFile } from "node:fs/promises";

await build({ mode: "pages", base: "./", build: { outDir: "docs" } });
await copyFile("server/model/LICENSE", "docs/model-license.txt");
await writeFile("docs/.nojekyll", "");
