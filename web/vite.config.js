import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

export default {
  server: { proxy: { "/api": "http://127.0.0.1:5184" } },
  build: { outDir: "../api/wwwroot", emptyOutDir: true },
  plugins: [
    {
      name: "lifeos-offline-shell",
      apply: "build",
      writeBundle({ dir }, bundle) {
        const files = [
          "index.html",
          "manifest.json",
          "life192.png",
          "life512.png",
          ...Object.keys(bundle).filter((name) =>
            /^assets\/.+\.(js|css)$/.test(name),
          ),
        ];
        const source = readFileSync("service-worker.js", "utf8");
        const hash = createHash("sha256").update(source);
        for (const name of files) hash.update(readFileSync(join(dir, name)));
        writeFileSync(
          join(dir, "sw.js"),
          source
            .replace(
              "BUILD_ID",
              JSON.stringify(hash.digest("hex").slice(0, 18)),
            )
            .replace(
              "SHELL_FILES",
              JSON.stringify(files.map((name) => "/" + name)),
            ),
        );
      },
    },
  ],
};
