import { formatSeconds } from '../src/countdown';

it.each([
  [60, '1:00'],
  [59, '0:59'],
  [9, '0:09'],
  [0, '0:00'],
])('shows %i seconds as %s', (seconds, shown) => {
  expect(formatSeconds(seconds)).toBe(shown);
});
