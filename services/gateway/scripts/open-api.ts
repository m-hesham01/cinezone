import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createOpenApi, type OpenApiDocument } from '@cinezone/http';
import { API_PATH, FORWARDED_ROUTES, health } from '../src/http/public-routes';

const DESCRIPTION =
  'Find a movie, pick your seats and book them. Everything the CineZone app does goes through this API.';

function readServiceDocument(service: string): OpenApiDocument {
  const file = path.join(__dirname, '../..', service, 'openapi.json');
  const document = JSON.parse(readFileSync(file, 'utf8')) as OpenApiDocument;
  return document;
}

/** The gateway's own routes, and only those routes of the services that it lets through. */
function createPublicOpenApi() {
  const info = { title: 'CineZone API', version: '1', description: DESCRIPTION };
  const document = createOpenApi(info, [health]);
  const paths = { ...document.paths };
  for (const { service, method, path: route } of FORWARDED_ROUTES) {
    const operation = readServiceDocument(service).paths[route]?.[method];
    if (!operation) throw new Error(`${service} doesn't describe ${method} ${route}`);
    paths[route] = { ...paths[route], [method]: operation };
  }
  const publicDocument = { ...document, servers: [{ url: API_PATH }], paths };
  return publicDocument;
}

export const openApi = createPublicOpenApi();

// `pnpm openapi` runs this, after the services have written theirs.
if (require.main === module) {
  const file = path.join(__dirname, '../src/openapi.json');
  writeFileSync(file, `${JSON.stringify(openApi, null, 2)}\n`);
}
