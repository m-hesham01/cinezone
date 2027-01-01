import { StyleSheet, Text, View } from 'react-native';
import { checkPassword, measureStrength, STRENGTHS } from '../password';
import { fonts } from './fonts';
import { colors, spacing } from './theme';

const LABELS = { weak: 'Weak', fair: 'Fair', good: 'Good', strong: 'Strong' };

/** Changes with every key, so nobody waits for an answer to learn what a password needs. */
export function PasswordFeedback({ password }: { password: string }) {
  const strength = measureStrength(password);
  const level = password === '' ? 0 : STRENGTHS.indexOf(strength) + 1;
  const color = colors.strength[strength];

  return (
    <View style={styles.feedback}>
      <View style={styles.meter}>
        {STRENGTHS.map((step, index) => (
          <View key={step} style={[styles.step, index < level && { backgroundColor: color }]} />
        ))}
        <Text accessibilityLiveRegion="polite" style={[styles.strength, { color }]}>
          {level > 0 && LABELS[strength]}
        </Text>
      </View>
      <View role="list" style={styles.checks}>
        {checkPassword(password).map(({ label, isMet }) => (
          <View key={label} role="listitem" aria-label={`${label}: ${isMet ? 'done' : 'not yet'}`}>
            <Text style={[styles.check, isMet && styles.met]}>
              {isMet ? '✓' : '•'} {label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  feedback: { gap: spacing.small },
  // A fixed height, so nothing moves when the word appears.
  meter: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 20 },
  step: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.field },
  // As wide as the longest word, so the bar keeps its length.
  strength: { width: 52, textAlign: 'right', fontFamily: fonts.label, fontSize: 14 },
  checks: { gap: 4 },
  check: { color: colors.softText, fontFamily: fonts.text, fontSize: 14, lineHeight: 20 },
  met: { color: colors.strength.strong },
});
