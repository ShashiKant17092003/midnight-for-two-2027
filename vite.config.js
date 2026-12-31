import { defineConfig, loadEnv } from "vite";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  for (const k of ["ADMIN_EMAIL", "ADMIN_PASSWORD_HASH", "SESSION_SECRET"])
    if (env[k]) process.env[k] = env[k];
  return {
    optimizeDeps: {
      include: [
        "@vercel/blob/client",
        "three",
        "three/addons/utils/BufferGeometryUtils.js",
        "three/addons/loaders/GLTFLoader.js",
      ],
    },
    server: {
      fs: {
        deny: [
          ".env",
          ".env.*",
          "*.{crt,pem}",
          "**/.git/**",
          "**/Admin-Login.txt",
          "**/.afterglow/**",
        ],
      },
    },
    plugins: [
      {
        name: "local-file-api",
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            const route = req.url.split("?")[0];
            if (
              ![
                "/api/content",
                "/api/session",
                "/api/media",
                "/api/upload",
              ].includes(route)
            )
              return next();
            try {
              const handler = await server.ssrLoadModule(route + ".js");
              await handler.default(req, res);
            } catch (e) {
              next(e);
            }
          });
        },
      },
    ],
  };
});
