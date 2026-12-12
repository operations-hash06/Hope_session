import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Routes /api/* to the same handler files Vercel runs in production,
// so `npm run dev` exercises the real API locally.
const API_ROUTES = {
  '/api/admin/login': '/api/admin/login.js',
  '/api/admin/logout': '/api/admin/logout.js',
  '/api/admin/me': '/api/admin/me.js',
  '/api/sessions': '/api/sessions.js',
  '/api/client': '/api/client.js'
};

function localApiPlugin() {
  return {
    name: 'hope-session-local-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/')) return next();
        const url = new URL(req.url, 'http://localhost');
        const file = API_ROUTES[url.pathname];
        if (!file) return next();

        req.query = Object.fromEntries(url.searchParams.entries());
        res.status = function status(code) {
          this.statusCode = code;
          return this;
        };
        res.json = function json(data) {
          this.setHeader('Content-Type', 'application/json; charset=utf-8');
          this.end(JSON.stringify(data));
          return this;
        };

        if (req.method !== 'GET' && req.method !== 'HEAD') {
          const chunks = [];
          for await (const chunk of req) chunks.push(chunk);
          const raw = Buffer.concat(chunks).toString('utf8');
          try {
            req.body = raw ? JSON.parse(raw) : {};
          } catch {
            req.body = {};
          }
        }

        try {
          const mod = await server.ssrLoadModule(file);
          await mod.default(req, res);
        } catch (err) {
          console.error('[local api]', err);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Local API error', message: err?.message }));
        }
      });
    }
  };
}

export default defineConfig({
  plugins: [react(), localApiPlugin()],
  server: {
    port: 5180,
    watch: { ignored: ['**/data/**'] }
  },
  build: {
    target: 'es2020',
    sourcemap: false
  }
});
