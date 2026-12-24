import AsyncStorage from '@react-native-async-storage/async-storage';

/** Un navigateur n'a pas de trousseau : la version web sert au développement et à la démonstration. */
export const sessionStorage = AsyncStorage;
