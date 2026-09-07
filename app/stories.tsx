import { Redirect } from 'expo-router';

/** Legacy route — status home lives on the Status tab. */
export default function StoriesScreen() {
  return <Redirect href="/(tabs)/status" />;
}
