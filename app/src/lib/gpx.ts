/** Perfil de una etapa ya procesado: una altitud cada «step_m» metros */
export interface Profile {
  step_m: number;
  elev: number[];
  total_km: number;
  gain_m: number;
}

const STEP_M = 100;

function haversineKm(a: [number, number], b: [number, number]): number {
  const r = Math.PI / 180;
  const dLat = (b[0] - a[0]) * r;
  const dLon = (b[1] - a[1]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/**
 * Lee un GPX (pistas o rutas, con altitud) y lo deja en un perfil: altitud remuestreada cada 100 m y suavizada con
 * una media de 500 m, la distancia total y el desnivel positivo. Lanza un error si el archivo no sirve.
 */
export function parseGpx(text: string): Profile {
  const pts: { lat: number; lon: number; ele: number }[] = [];
  const re = /<(?:trkpt|rtept)\b([^>]*)>([\s\S]*?)<\/(?:trkpt|rtept)>/g;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const lat = /lat\s*=\s*["']([-\d.eE+]+)["']/.exec(m[1]);
    const lon = /lon\s*=\s*["']([-\d.eE+]+)["']/.exec(m[1]);
    const ele = /<ele>\s*([-\d.eE+]+)\s*<\/ele>/.exec(m[2]);
    if (lat && lon && ele) pts.push({ lat: Number(lat[1]), lon: Number(lon[1]), ele: Number(ele[1]) });
  }
  if (pts.length < 2) throw new Error('gpx.noPoints');

  const d = [0];
  for (let i = 1; i < pts.length; i++) {
    d.push(d[i - 1] + haversineKm([pts[i - 1].lat, pts[i - 1].lon], [pts[i].lat, pts[i].lon]));
  }
  const total = d[d.length - 1];
  if (total < 1) throw new Error('gpx.tooShort');

  // remuestreo por distancia
  const step = STEP_M / 1000;
  const xs: number[] = [];
  for (let x = 0; x < total; x += step) xs.push(x);
  xs.push(total);
  const raw: number[] = [];
  let j = 0;
  for (const x of xs) {
    while (j < d.length - 2 && d[j + 1] < x) j++;
    const span = d[j + 1] - d[j];
    const f = span > 0 ? Math.min(Math.max((x - d[j]) / span, 0), 1) : 0;
    raw.push(pts[j].ele + f * (pts[j + 1].ele - pts[j].ele));
  }
  // media móvil de 5 muestras (500 m) para quitar el ruido del GPS
  const k = 2;
  const smooth = raw.map((_, i) => {
    const a = Math.max(0, i - k);
    const b = Math.min(raw.length, i + k + 1);
    let s = 0;
    for (let q = a; q < b; q++) s += raw[q];
    return s / (b - a);
  });
  let gain = 0;   // sobre la altitud sin redondear, para no sumar el ruido del redondeo en los llanos
  for (let i = 1; i < smooth.length; i++) gain += Math.max(0, smooth[i] - smooth[i - 1]);
  return { step_m: STEP_M, elev: smooth.map(Math.round), total_km: Math.round(total * 100) / 100, gain_m: Math.round(gain) };
}
