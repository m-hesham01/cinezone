import { readFileSync } from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import openApi from '../openapi.json';

export const DOCS_PATH = '/docs';
const SWAGGER_UI_FOLDER = path.dirname(require.resolve('swagger-ui-dist/package.json'));
const SWAGGER_UI_FILES = ['swagger-ui.css', 'swagger-ui-bundle.js'];

// The page may only load its own files and only call this API.
const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join(';');

const PAGE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>CineZone API</title>
    <link rel="stylesheet" href="${DOCS_PATH}/swagger-ui.css" />
  </head>
  <body>
    <div id="docs"></div>
    <script src="${DOCS_PATH}/swagger-ui-bundle.js"></script>
    <script src="${DOCS_PATH}/start.js"></script>
  </body>
</html>
`;

// A file of its own, because the policy above refuses scripts inside the page.
const START_SCRIPT = `SwaggerUIBundle({ url: '${DOCS_PATH}/openapi.json', dom_id: '#docs' });\n`;

/** A page where people can read about the API and try it. */
export function createDocsRoutes(): Router {
  const routes = Router();

  routes.get('/', (_req, res) => {
    res.set('Content-Security-Policy', CONTENT_SECURITY_POLICY).type('html').send(PAGE);
  });
  routes.get('/start.js', (_req, res) => {
    res.type('js').send(START_SCRIPT);
  });
  routes.get('/openapi.json', (_req, res) => {
    res.json(openApi);
  });
  for (const file of SWAGGER_UI_FILES) {
    // Read once, so a flood of visits can't keep the disk busy.
    const content = readFileSync(path.join(SWAGGER_UI_FOLDER, file));
    routes.get(`/${file}`, (_req, res) => {
      res.type(path.extname(file)).send(content);
    });
  }
  return routes;
}
