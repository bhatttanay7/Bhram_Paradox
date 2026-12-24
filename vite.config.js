import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

const appRoutes = new Set([
  "/",
  "/movies",
  "/movies/true-stories",
  "/universes",
  "/stories",
  "/podcasts",
  "/books",
  "/urban-legends",
  "/me",
  "/register",
  "/login",
  "/search",
  "/suggestions/sent"
]);

function reactRouteRewrite() {
  return {
    name: "bhram-react-route-rewrite",
    enforce: "pre",
    configureServer(server) {
      server.middlewares.use((request, _response, next) => {
        const pathname = new URL(request.url || "/", "http://localhost").pathname;
        if (appRoutes.has(pathname) || pathname.startsWith("/stories/")) {
          request.url = "/index.html";
        }
        next();
      });
    }
  };
}

export default defineConfig({
  plugins: [
    reactRouteRewrite(),
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg"],
      manifest: {
        name: "Bhram Paradox",
        short_name: "Bhram",
        description: "Stories, films, folklore and podcasts from the edge of the unexplained.",
        theme_color: "#100d0d",
        background_color: "#100d0d",
        display: "standalone",
        start_url: "/",
        icons: [
          { src: "/favicon.svg", sizes: "any", type: "image/svg+xml", purpose: "any maskable" }
        ]
      },
      workbox: {
        navigateFallback: "/index.html",
        globPatterns: ["**/*.{js,css,html,svg,png,jpg,jpeg,webp,woff2}"],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith("/media/") && /\.(png|jpe?g|webp)$/i.test(url.pathname),
            handler: "CacheFirst",
            options: {
              cacheName: "bhram-artwork",
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 30 }
            }
          }
        ]
      }
    })
  ],
  server: {
    proxy: {
      "/api": "http://localhost:3001"
    }
  }
});
