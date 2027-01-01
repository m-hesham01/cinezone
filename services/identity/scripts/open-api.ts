import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { createOpenApi } from '@cinezone/http';
import { AUTH_ROUTES } from '../src/http/auth-routes';
import { PASSWORD_ROUTES } from '../src/http/password-routes';
import { SESSION_ROUTES } from '../src/http/session-routes';

export const openApi = createOpenApi({ title: 'CineZone Identity', version: '1' }, [
  ...AUTH_ROUTES,
  ...PASSWORD_ROUTES,
  ...SESSION_ROUTES,
]);

// `pnpm openapi` runs this. The gateway reads the file, because it can't import another service.
if (require.main === module) {
  const file = path.join(__dirname, '../openapi.json');
  writeFileSync(file, `${JSON.stringify(openApi, null, 2)}\n`);
}
