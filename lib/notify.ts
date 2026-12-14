import { Alert, Platform } from 'react-native';

// Alert.alert no hace nada en web (react-native-web), así que usamos window.alert allí.
export function showAlert(title: string, message?: string) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.alert(message ? `${title}\n\n${message}` : title);
  } else {
    Alert.alert(title, message);
  }
}
