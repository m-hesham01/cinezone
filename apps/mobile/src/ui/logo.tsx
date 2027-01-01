import { Link } from 'expo-router';
import { Image, Pressable, StyleSheet } from 'react-native';
import sideBySide from '../../assets/logo-side-by-side.png';
import stacked from '../../assets/logo-stacked.png';

export function StackedLogo() {
  return <Image accessibilityLabel="CineZone" source={stacked} style={styles.stacked} />;
}

/** Takes people home, because someone who followed a link has no back button. */
export function HeaderLogo() {
  return (
    <Link href="/" asChild>
      <Pressable accessibilityLabel="CineZone home">
        <Image source={sideBySide} style={styles.header} />
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  stacked: { width: 260, height: 'auto', aspectRatio: 840 / 694, alignSelf: 'center' },
  header: { width: 'auto', height: 32, aspectRatio: 632 / 128 },
});
