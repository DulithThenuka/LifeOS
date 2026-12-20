export default {
  server: { proxy: { "/api": "http://127.0.0.1:5184" } },
  build: { outDir: "../api/wwwroot", emptyOutDir: true },
};
