import express from 'express';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync } from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const distDir   = join(__dirname, 'dist');
const indexHtml = join(distDir, 'index.html');

const app  = express();
const PORT = process.env.PORT || 3000;

// Servir les assets statiques (avec cache)
app.use(express.static(distDir, { maxAge: '7d', index: false }));

// SPA fallback — TOUTES les routes retournent index.html
// Cela permet à React Router (BrowserRouter) de gérer /finance/:id etc.
app.get('*', (_req, res) => {
  if (existsSync(indexHtml)) {
    res.sendFile(indexHtml);
  } else {
    res.status(503).send('App not built yet. Run npm run build.');
  }
});

app.listen(PORT, () => {
  console.log('Interlag running on port ' + PORT);
});
