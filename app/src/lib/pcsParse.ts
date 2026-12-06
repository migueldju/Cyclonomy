// Lectura de páginas de ProCyclingStats que el administrador abre él mismo (en el navegador de la app o copiando la
// página con Ctrl+A en el ordenador). Funciones puras: reciben el HTML y devuelven los datos; no piden nada a PCS.
//
// Páginas que entiende:
//   · resultados de una etapa o clásica: un bloque «resultCont» por clasificación, con pestañas (Stage, GC, Points,
//     KOM…) que dicen qué bloque es cada una. Al copiar con Ctrl+A solo viene el bloque visible
//   · lista de salida: «ul.startlist_v4», un bloque por equipo con dorsal, bandera y ciclista
//   · información de la etapa (también en la de resultados): fecha, hora de salida, distancia y desnivel

export type Kind = 'stage' | 'gc' | 'points' | 'kom';
export type Row = { slug: string; position: number; name: string };
export type StartRow = { slug: string; name: string; nationality: string | null; bib: number | null; team: string };
export type StageInfo = { date: string | null; startTime: string | null; distanceKm: number | null; verticalM: number | null };

const RIDER = /rider\/([A-Za-z0-9\-_.]+)/;
const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
const text = (s: string) => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

/** «VAN AERT Wout» → «Wout Van Aert» (como el nombre que enseña el juego) */
export function displayName(full: string): string {
  const words = full.trim().split(/\s+/);
  const isUpper = (w: string) => /[A-Za-zÀ-ÿ]/.test(w) && w === w.toUpperCase();
  let i = 0;
  while (i < words.length && isUpper(words[i])) i += 1;
  if (i === 0 || i === words.length) return full.trim();
  const last = words.slice(0, i).map((w) => w.charAt(0) + w.slice(1).toLowerCase()).join(' ');
  return `${words.slice(i).join(' ')} ${last}`;
}

/** Filas (puesto, ciclista) de un trozo de tabla de resultados: las que empiezan por un puesto y enlazan a un ciclista */
function rows(html: string): Row[] {
  const out: Row[] = [];
  const seen = new Set<string>();
  for (const tr of html.match(/<tr[^>]*>[\s\S]*?<\/tr>/g) ?? []) {
    const first = tr.match(/<td[^>]*>([\s\S]*?)<\/td>/);
    const pos = first ? Number(text(first[1]).replace(/\.$/, '')) : NaN;
    const link = tr.match(/<a[^>]*href="[^"]*rider\/([A-Za-z0-9\-_.]+)[^"]*"[^>]*>([\s\S]*?)<\/a>/);
    if (!Number.isInteger(pos) || pos <= 0 || !link || seen.has(link[1])) continue;
    seen.add(link[1]);
    out.push({ slug: link[1], position: pos, name: displayName(text(link[2])) });
  }
  return out;
}

const TAB_KIND: Record<string, Kind> = { stage: 'stage', result: 'stage', gc: 'gc', points: 'points', kom: 'kom' };

/**
 * Clasificaciones de una página de resultados. Con la página entera (navegador de la app), las de las pestañas Stage,
 * GC, Points y KOM; con un trozo copiado (solo el bloque visible), las filas de ese bloque como `only`, para que quien
 * pega diga qué clasificación es.
 */
export function parseResults(html: string): { byKind: Partial<Record<Kind, Row[]>>; only: Row[] } {
  // pestañas: <a class="resultNav" … data-navid="N" …> … <center>GC</center></a>
  const navOf: Partial<Record<Kind, string>> = {};
  for (const m of html.matchAll(/<a[^>]*class="resultNav"[^>]*>[\s\S]*?<\/a>/g)) {
    const id = m[0].match(/data-navid="(\d+)"/)?.[1];
    const label = text(m[0]).toLowerCase();
    const kind = TAB_KIND[label];
    if (id && kind && !navOf[kind]) navOf[kind] = id;
  }
  // bloques de clasificación, en orden
  const starts = [...html.matchAll(/<div[^>]*class="resultCont[^"]*"[^>]*>/g)];
  const blocks = starts.map((m, i) => ({
    id: m[0].match(/data-navid="(\d+)"/)?.[1] ?? null,
    hidden: /class="resultCont[^"]*\bhide\b/.test(m[0]),
    html: html.slice(m.index ?? 0, starts[i + 1]?.index ?? html.length),
  }));
  const byKind: Partial<Record<Kind, Row[]>> = {};
  for (const [kind, id] of Object.entries(navOf) as [Kind, string][]) {
    const block = blocks.find((b) => b.id === id);
    const r = block ? rows(block.html) : [];
    if (r.length) byKind[kind] = r;
  }
  // el bloque visible (lo que se copia con Ctrl+A); sin bloques, toda la página (clásicas antiguas, trozos sueltos)
  const visible = blocks.find((b) => !b.hidden);
  const only = rows(visible ? visible.html : html);
  // clásica (sin pestañas): lo visible es el resultado
  if (!Object.keys(navOf).length && only.length) byKind.stage = only;
  return { byKind, only };
}

/** Lista de salida: [{slug, name, nationality, bib, team}] */
export function parseStartlist(html: string): StartRow[] {
  const out: StartRow[] = [];
  const seen = new Set<string>();
  const start = html.search(/class="startlist_v4"/);
  const body = start >= 0 ? html.slice(start) : html;
  // un bloque por equipo: <a class="team" …>Equipo (WT)</a> … <ul> filas </ul>
  const teams = [...body.matchAll(/<a[^>]*class="team"[^>]*>([\s\S]*?)<\/a>/g)];
  teams.forEach((t, i) => {
    const team = text(t[1]).replace(/\s*\((WT|PRT|CT|NAT|CLUB)\)\s*$/, '');
    const chunk = body.slice(t.index ?? 0, teams[i + 1]?.index ?? body.length);
    for (const li of chunk.match(/<li[^>]*>[\s\S]*?<\/li>/g) ?? []) {
      const link = li.match(/<a[^>]*href="[^"]*rider\/([A-Za-z0-9\-_.]+)[^"]*"[^>]*>([\s\S]*?)<\/a>/);
      if (!link || seen.has(link[1])) continue;
      seen.add(link[1]);
      const bib = li.match(/class="bib"[^>]*>\s*(\d+)/)?.[1];
      const flag = li.match(/class="flag ([a-z]{2})"/)?.[1] ?? null;
      out.push({ slug: link[1], name: displayName(text(link[2])), nationality: flag, bib: bib ? Number(bib) : null, team });
    }
  });
  return out;
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october',
  'november', 'december'];

/** Fecha, hora de salida (hora de España, como la da PCS), distancia y desnivel de una etapa o clásica */
export function parseStageInfo(html: string): StageInfo {
  const t = text(html);
  const date = t.match(/Date:?\s*(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)\s+(\d{4})/i);
  const month = date ? MONTHS.indexOf(date[2].toLowerCase()) + 1 : 0;
  const start = t.match(/Start\s*time:?\s*(\d{1,2})[:.h](\d{2})/i);
  const km = t.match(/Distance:?\s*(\d+(?:[.,]\d+)?)\s*km/i);
  const vert = t.match(/Vertical\s*meters:?\s*(\d+)/i);
  const startTime = start && !(start[1] === '00' && start[2] === '00') && !(start[1] === '01' && start[2] === '00')
    ? `${start[1].padStart(2, '0')}:${start[2]}` : null;     // 00:00 / 01:00 = PCS aún no tiene la hora
  return {
    date: date && month ? `${date[3]}-${String(month).padStart(2, '0')}-${date[1].padStart(2, '0')}` : null,
    startTime,
    distanceKm: km ? Number(km[1].replace(',', '.')) : null,
    verticalM: vert && Number(vert[1]) > 0 ? Number(vert[1]) : null,
  };
}

/** Qué página es (para el navegador de la app, que la lee entera) */
export function pageType(html: string): 'results' | 'startlist' | 'other' {
  if (/class="startlist_v4"/.test(html)) return 'startlist';
  if (/class="resultCont/.test(html) || /<table[^>]*class="[^"]*results/.test(html)) return 'results';
  return 'other';
}

export const RIDER_SLUG = RIDER;
