import { useNarrow, useTiny } from '../lib/layout';
import { Txt } from './Txt';

/** Tadej Pogačar → T. Pogačar */
export const withInitial = (name: string) => {
  const i = name.indexOf(' ');
  return i > 1 ? `${name[0]}. ${name.slice(i + 1)}` : name;
};

/** Nombre de un ciclista en una lista. En los móviles estrechos, los largos van con la inicial: lo importante es el apellido */
export function RiderName({ name }: { name: string }) {
  const narrow = useNarrow();
  const tiny = useTiny();
  return (
    <Txt variant="lead" numberOfLines={1} accessibilityLabel={name} style={[{ flexShrink: 1 }, narrow && { fontSize: tiny ? 14 : 16, letterSpacing: 0 }]}>
      {narrow && name.length > 11 ? withInitial(name) : name}
    </Txt>
  );
}
