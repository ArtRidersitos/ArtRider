import { KeyboardViewport, FormScrollView } from '@/components/ui/KeyboardViewport';
import type { ReactNode, RefObject } from 'react';
import { View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Spacing } from '@/constants/theme';
import { useLayout } from '@/hooks/use-layout';
import { useTheme } from '@/hooks/use-theme';

export type AuthScreenProps = {
  children: ReactNode;
  /** Del `useForm` de la pantalla: permite desplazarse hasta el primer campo con error. */
  scrollRef?: RefObject<ScrollViewInstance | null>;
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /** Centra el contenido en vertical (pantallas cortas como la de entrada). */
  centered?: boolean;
};

/**
 * Contenedor común de las pantallas de autenticación: área segura, ancho máximo de 480 y teclado.
 */
export function AuthScreen({ children, scrollRef, onScroll, centered = false }: AuthScreenProps) {
  const colors = useTheme();
  const { gutter } = useLayout();

  const scroll = (
    <FormScrollView
      ref={scrollRef}
      onScroll={onScroll}
      scrollEventThrottle={16}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ flexGrow: 1, justifyContent: centered ? 'center' : 'flex-start' }}
    >
      <View
        style={{
          paddingHorizontal: gutter,
          paddingTop: Spacing.three,
          paddingBottom: Spacing.five,
          maxWidth: 480,
          width: '100%',
          alignSelf: 'center',
          gap: Spacing.three,
        }}
      >
        {children}
      </View>
    </FormScrollView>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardViewport>{scroll}</KeyboardViewport>
    </SafeAreaView>
  );
}
