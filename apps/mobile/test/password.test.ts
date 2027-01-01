import { checkPassword, isEasyToGuess, measureStrength } from '../src/password';

it.each(['1234567890', 'qwertyuiop', 'PassWord123', 'aaaaaaaaaaaa', 'abababababab'])(
  'finds %s easy to guess',
  (password) => {
    expect(isEasyToGuess(password)).toBe(true);
  },
);

it.each([
  ['', [false, false]],
  ['password', [false, false]],
  ['password123', [true, false]],
  ['blue-seats', [true, true]],
])('checks "%s" off the list', (password, met) => {
  expect(checkPassword(password).map(({ isMet }) => isMet)).toEqual(met);
});

it.each([
  ['password123', 'weak'],
  ['blue-seats', 'fair'],
  ['Blue-seats', 'good'],
  ['blue-seats-two', 'good'],
  ['Blue-seats-two', 'strong'],
  ['three blue velvet seats', 'strong'],
])('measures %s as %s', (password, strength) => {
  expect(measureStrength(password)).toBe(strength);
});
