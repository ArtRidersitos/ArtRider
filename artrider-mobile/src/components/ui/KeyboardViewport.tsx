import { createContext, useCallback, useContext, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Keyboard, Platform, ScrollView, View, type KeyboardEvent, type ScrollViewInstance, type ScrollViewProps, type TextInputInstance } from 'react-native';

import { Spacing } from '@/constants/theme';

/** Android usa adjustResize; sumar otro margen encima deja el formulario sin espacio. */
export function KeyboardViewport({ children }: { children: ReactNode }) {
  if (Platform.OS !== 'ios') return <View style={{ flex: 1 }}>{children}</View>;
  return <IOSKeyboardViewport>{children}</IOSKeyboardViewport>;
}

/** En iOS medimos el borde real, incluso dentro de modales y bajo una cabecera variable. */
function IOSKeyboardViewport({ children }: { children: ReactNode }) {
  const frame = useRef<ComponentRef<typeof View>>(null);
  const keyboardTop = useRef<number | null>(null);
  const [overlap, setOverlap] = useState(0);

  const measure = useCallback(() => {
    const edge = keyboardTop.current;
    if (edge === null) return;
    frame.current?.measureInWindow((_x, top, _width, height) => {
      if (edge === keyboardTop.current) setOverlap(Math.max(0, Math.min(height, top + height - edge)));
    });
  }, []);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardWillShow', (event: KeyboardEvent) => {
      keyboardTop.current = event.endCoordinates.screenY;
      Keyboard.scheduleLayoutAnimation(event);
      measure();
    });
    const hide = Keyboard.addListener('keyboardWillHide', (event) => {
      keyboardTop.current = null;
      Keyboard.scheduleLayoutAnimation(event);
      setOverlap(0);
    });
    keyboardTop.current = Keyboard.metrics()?.screenY ?? null;
    measure();
    return () => { show.remove(); hide.remove(); };
  }, [measure]);

  return (
    <View ref={frame} collapsable={false} onLayout={measure} style={{ flex: 1 }}>
      <View style={{ flex: 1, marginBottom: overlap }}>{children}</View>
    </View>
  );
}

const FieldFocus = createContext<(input: TextInputInstance | null) => void>(() => {});
export const useFieldFocus = () => useContext(FieldFocus);

/** Mantiene la referencia y onScroll de useForm para seguir enfocando el primer error. */
export function FormScrollView({ ref, children, ...props }: ScrollViewProps & { ref?: React.RefObject<ScrollViewInstance | null> }) {
  const fallback = useRef<ScrollViewInstance>(null);
  const scroll = ref ?? fallback;
  const focused = useRef<TextInputInstance | null>(null);

  const reveal = useCallback(() => {
    const input = focused.current;
    const inner = scroll.current?.getInnerViewRef();
    if (!input?.isFocused() || !inner) return;
    input.measureLayout(inner, (_x, y) => {
      if (focused.current === input && input.isFocused()) {
        scroll.current?.scrollTo({ y: Math.max(0, y - Spacing.six), animated: true });
      }
    });
  }, [scroll]);

  const focus = useCallback((input: TextInputInstance | null) => {
    focused.current = input;
    if (input && Keyboard.isVisible()) reveal();
  }, [reveal]);

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', reveal);
    return () => shown.remove();
  }, [reveal]);

  return (
    <ScrollView
      ref={scroll}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}
      onLayout={reveal}
      {...props}
    >
      <FieldFocus.Provider value={focus}>{children}</FieldFocus.Provider>
    </ScrollView>
  );
}
