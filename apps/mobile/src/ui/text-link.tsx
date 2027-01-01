import { Link, type LinkProps } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { fonts } from './fonts';
import { colors, spacing } from './theme';

interface TextLinkProps extends Pick<LinkProps, 'href' | 'onPress' | 'dismissTo'> {
  question?: string;
  label: string;
}

/** A link, often the answer to a question, such as "Not a user? Register instead". */
export function TextLink({ question, label, ...link }: TextLinkProps) {
  return (
    <Text style={styles.question}>
      {question !== undefined && `${question} `}
      <Link {...link} style={styles.link}>
        {label}
      </Link>
    </Text>
  );
}

const styles = StyleSheet.create({
  question: {
    color: colors.softText,
    fontFamily: fonts.text,
    fontSize: 16,
    paddingVertical: spacing.small,
    textAlign: 'center',
  },
  link: { color: colors.accent, fontFamily: fonts.label },
});
