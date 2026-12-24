import { getLang, t } from '../i18n';

// Códigos ISO de 2 letras (como los de los ciclistas) de todos los países, en el orden de sus nombres en
// `country.names`, que está en el fichero de cada idioma (datos de CLDR). Los que se pueden elegir, más abajo
const CODES = [
  'af al de ad ao ai ag sa dz ar am aw au at az bs bd bb bh be bz bj bm by bo ba bw br bn bg bf bi bt cv kh cm',
  'ca bq qa td cz cl cn cy co km cg kp kr ci cr hr cu cw dk dm ec eg sv ae er sk si es us ee sz et ph fi fj fr',
  'ga gm ge gh gi gd gr gl gp gu gt gf gg gn gq gw gy ht hn hk hu in id iq ir ie im cx nf is ax ky cc ck fo fk',
  'mp mh pn sb tc vg vi il it jm jp je jo kz ke kg ki xk kw la ls lv lb lr ly li lt lu mk mg my mw mv ml mt ma',
  'mq mu mr yt mx fm md mc mn me ms mz mm na nr np ni ne ng nu no nc nz om nl pk pw ps pa pg py pe pf pl pt pr',
  'mo gb cf cd do re rw ro ru eh ws as bl kn sm mf pm vc sh lc st sn rs sc sl sg sx sy so lk za sd ss se ch sr',
  'th tw tz tj io tl tg tk to tt tn tm tr tv ua ug uy uz vu va ve vn wf ye dj zm zw',
].join(' ').split(' ');

// Federaciones nacionales miembro de la UCI (207), por confederación: solo esos países se pueden elegir
const UCI = new Set([
  // asiáticas
  'af', 'bd', 'bt', 'bh', 'bn', 'kh', 'cn', 'hk', 'id', 'in', 'ir', 'iq', 'jo', 'jp', 'kz', 'kg', 'kr', 'sa', 'kw',
  'la', 'lb', 'mo', 'my', 'mv', 'mn', 'mm', 'np', 'om', 'pk', 'ph', 'ps', 'kp', 'qa', 'sg', 'lk', 'sy', 'th', 'tj',
  'tm', 'tl', 'tw', 'ae', 'uz', 'vn', 'ye',
  // africanas
  'dz', 'ao', 'bi', 'bj', 'bw', 'bf', 'cf', 'cg', 'td', 'ci', 'cm', 'cd', 'km', 'cv', 'dj', 'eg', 'er', 'et', 'ga',
  'gm', 'gw', 'gq', 'gh', 'gn', 'ke', 'ly', 'lr', 'ls', 'mg', 'ma', 'mw', 'ml', 'mz', 'mu', 'mr', 'na', 'ng', 'ne',
  'za', 'rw', 'sn', 'sc', 'sl', 'so', 'ss', 'st', 'sd', 'sz', 'tz', 'tg', 'tn', 'ug', 'zm', 'zw',
  // americanas
  'ai', 'ag', 'ar', 'aw', 'bs', 'bb', 'bm', 'bz', 'bo', 'br', 'ca', 'ky', 'cl', 'co', 'cr', 'cu', 'cw', 'dm', 'do',
  'ec', 'sv', 'gd', 'gt', 'gy', 'ht', 'hn', 'vi', 'vg', 'jm', 'lc', 'mx', 'ni', 'pa', 'py', 'pe', 'pr', 'kn', 'sr',
  'sx', 'tt', 'uy', 'us', 've', 'vc',
  // europeas
  'al', 'ad', 'am', 'at', 'az', 'be', 'ba', 'by', 'bg', 'hr', 'cy', 'cz', 'dk', 'es', 'ee', 'fi', 'fr', 'gb', 'ge',
  'de', 'gr', 'hu', 'ie', 'is', 'il', 'it', 'xk', 'lv', 'li', 'lt', 'lu', 'md', 'mk', 'mt', 'me', 'mc', 'nl', 'no',
  'pl', 'pt', 'ro', 'ru', 'si', 'sm', 'rs', 'ch', 'sk', 'se', 'tr', 'ua', 'va',
  // de Oceanía
  'as', 'au', 'ck', 'fj', 'gu', 'ki', 'nr', 'nz', 'pw', 'sb', 'ws', 'to', 'vu',
]);

// Primero, los 10 mejores países de la historia (puntos del ranking histórico de ciclistas de PCS, sumados por
// nacionalidad); después, todos en orden alfabético
const TOP = ['it', 'be', 'fr', 'es', 'nl', 'de', 'ch', 'au', 'gb', 'dk'];

let cache: { source: string; names: Map<string, string>; list: [string, string][] } | null = null;

/** Nombres y lista de países en el idioma de la app; se rehacen al cambiar de idioma */
function current() {
  const source = t('country.names');
  if (cache?.source === source) return cache;
  const translated = source.split('|');
  const names = new Map(CODES.map((code, i) => [code, translated[i]]));
  const rest = [...UCI].filter((c) => !TOP.includes(c)).sort((a, b) => names.get(a)!.localeCompare(names.get(b)!, getLang()));
  cache = { source, names, list: [...TOP, ...rest].map((c) => [c, names.get(c)!]) };
  return cache;
}

/** Países que se pueden elegir (código y nombre), en el idioma de la app */
export const countryList = () => current().list;

/** Nombre del país en el idioma de la app. Se busca entre todos: un equipo antiguo puede tener uno que ya no se ofrece */
export const countryName = (code: string | null | undefined): string | null => (code ? current().names.get(code) ?? null : null);
