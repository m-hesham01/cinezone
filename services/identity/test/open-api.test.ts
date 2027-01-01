import committed from '../openapi.json';
import { openApi } from '../scripts/open-api';

it('has API docs that match the code; if not, run `pnpm openapi` and commit the result', () => {
  expect(committed).toEqual(JSON.parse(JSON.stringify(openApi)));
});
