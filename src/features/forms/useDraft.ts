import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useEffectEvent } from 'react';
import { type FieldValues, type UseFormReturn } from 'react-hook-form';

/**
 * Formulaire long gardé sur l'appareil pendant qu'on l'écrit : un appel, un retour en arrière ou une page rechargée ne coûtent
 * rien. À n'utiliser ni pour un mot de passe, ni pour rien de secret.
 */
export function useDraft<T extends FieldValues>(
  name: string,
  form: UseFormReturn<T, unknown, T>,
): { forget: () => void } {
  const key = `hkeya.draft.${name}`;
  const { reset, subscribe } = form;
  const restore = useEffectEvent((raw: string | null) => {
    if (!raw || form.formState.isDirty) return;
    try {
      reset({ ...form.getValues(), ...(JSON.parse(raw) as Partial<T>) }, { keepDefaultValues: true });
    } catch {
      // Brouillon illisible : on repart d'un formulaire vide.
    }
  });
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    AsyncStorage.getItem(key).then(restore, () => undefined);
    const stop = subscribe({
      formState: { values: true },
      callback: ({ values }) => {
        clearTimeout(timer);
        timer = setTimeout(() => void AsyncStorage.setItem(key, JSON.stringify(values)).catch(() => undefined), 400);
      },
    });
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [key, subscribe]);
  return { forget: () => void AsyncStorage.removeItem(key).catch(() => undefined) };
}
