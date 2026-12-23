import path from "node:path";
import tailwind from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const at = (p: string) => path.resolve(import.meta.dirname, p);

/** Puts script and styles into the HTML, so the app is a single file. */
const singleFile: Plugin = {
  name: "single-file",
  enforce: "post",
  generateBundle(_, bundle) {
    const html = bundle["index.html"];
    if (html?.type !== "asset") return;
    let page = String(html.source).replace(/<script[^>]*src=[^>]*><\/script>|<link rel="(stylesheet|modulepreload)"[^>]*>/g, "");
    for (const [name, f] of Object.entries(bundle)) {
      if (f.type === "asset" && name.endsWith(".css")) page = page.replace("</head>", () => `<style>${f.source}</style>\n</head>`);
      else if (f.type === "chunk") page = page.replace("</body>", () => `<script type="module">${f.code.replace(/__VITE_PRELOAD__\w*/g, "void 0").replaceAll("\uFFFD", "\\uFFFD").replaceAll("</script", "<\\/script")}</script>\n</body>`);
      else continue;
      delete bundle[name];
    }
    html.source = page;
  },
};

export default defineConfig({
  root: at("."),
  base: "./",
  publicDir: false,
  plugins: [react(), tailwind(), singleFile],
  resolve: {
    alias: [
      { find: "@/lib/platform", replacement: at("platform.ts") },
      { find: "@web/platform", replacement: at("../lib/platform.ts") },
      { find: "next/link", replacement: at("shims/navigation.tsx") },
      { find: "next/navigation", replacement: at("shims/navigation.tsx") },
      { find: "next/dynamic", replacement: at("shims/dynamic.tsx") },
      { find: /^@\//, replacement: at("..") + "/" },
    ],
  },
  build: { outDir: at("../phone-dist"), emptyOutDir: true, assetsInlineLimit: 10_000_000, cssCodeSplit: false, modulePreload: false, chunkSizeWarningLimit: 5000, rollupOptions: { output: { codeSplitting: false } } },
});
