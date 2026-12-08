// Pagina Ofertas da extensao, em React. O build vai direto pra src/ofertas/
// (o manifest e o background abrem src/ofertas/ofertas.html). base "./":
// pagina de extensao abre por chrome-extension://, sem servidor.
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "url";

export default defineConfig({
  base: "./",
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  build: {
    outDir: "../src/ofertas",
    emptyOutDir: true,
    rollupOptions: { input: "ofertas.html" },
    // MV3 proibe script inline: tudo em arquivo.
    modulePreload: { polyfill: false },
  },
});
