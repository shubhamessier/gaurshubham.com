import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv, transformWithEsbuild } from "vite";
import react from "@vitejs/plugin-react";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

function localApiPlugin() {
  return {
    name: "local-vercel-api-contact",
    configureServer(server) {
      server.middlewares.use("/api/contact", (req, res) => {
        const env = loadEnv(server.config.mode, __dirname, "");
        for (const [key, val] of Object.entries(env)) {
          process.env[key] = val;
        }

        const chunks = [];
        req.on("data", (chunk) => chunks.push(chunk));
        req.on("end", async () => {
          req.body = Buffer.concat(chunks).toString("utf8");
          const apiPath = path.resolve(__dirname, "api/contact.js");
          if (fs.existsSync(apiPath)) {
            delete require.cache[apiPath];
          }
          const handler = require(apiPath);
          const wrappedRes = Object.assign(res, {
            status(code) {
              res.statusCode = code;
              return wrappedRes;
            },
            json(payload) {
              if (!res.headersSent) {
                res.setHeader("Content-Type", "application/json; charset=utf-8");
              }
              res.end(JSON.stringify(payload));
              return wrappedRes;
            },
          });
          await handler(req, wrappedRes);
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [
    localApiPlugin(),
    {
      name: "treat-js-files-as-jsx",
      async transform(code, id) {
        if (!/\/src\/.*\.js$/.test(id)) return null;
        return transformWithEsbuild(code, id, {
          loader: "jsx",
          jsx: "automatic",
        });
      },
    },
    react(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  optimizeDeps: {
    esbuildOptions: {
      loader: {
        ".js": "jsx",
      },
    },
  },
  server: {
    host: true,
    port: 3000,
  },
  preview: {
    host: true,
    port: 3000,
  },
  build: {
    outDir: "build",
    emptyOutDir: true,
  },
});
