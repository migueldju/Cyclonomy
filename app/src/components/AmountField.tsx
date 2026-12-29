import { ReactNode, useRef, useState } from 'react';
import { Platform, Pressable, StyleProp, StyleSheet, TextInput, TextInputProps, ViewStyle } from 'react-native';
import { colors, themed } from '../theme';

/**
 * Cantidad de dinero en su caja, con lo que vaya detrás (el €). Al escribir se resalta la caja entera, como en el
 * buscador, y en la web no sale el recuadro del navegador alrededor del número.
 */
export function AmountField({ box, children, style, ...rest }: TextInputProps & { box: StyleProp<ViewStyle>; children?: ReactNode }) {
  const [focused, setFocused] = useState(false);
  const input = useRef<TextInput>(null);
  return (
    <Pressable onPress={() => input.current?.focus()} accessible={false} tabIndex={-1}
               style={[styles.box, box, focused && styles.boxOn]}>
      <TextInput {...rest} ref={input} keyboardType="number-pad" placeholder="0" placeholderTextColor={colors.inkSoft}
                 onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={[style, WEB_INPUT]} />
      {children}
    </Pressable>
  );
}

const WEB_INPUT = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

const styles = themed(() => StyleSheet.create({
  box: { borderWidth: 1.5, borderColor: 'transparent' },
  boxOn: { borderColor: colors.jersey },
}));
