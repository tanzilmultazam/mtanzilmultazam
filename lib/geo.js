// Where the talks happened: statistics and a static SVG world map, built at build time.
// Counting rule: a talk counts toward a city or country when its mode is not online or hybrid
// (the speaker's physical presence is recorded only by the forum location). Visits without a
// talk are kept separate and never added to the talk counts.
import fs from "node:fs";
import yaml from "js-yaml";
import { geoEqualEarth, geoGraticule10, geoMercator, geoPath } from "d3-geo";
import { feature } from "topojson-client";

const read = (f) => yaml.load(fs.readFileSync(new URL(`../src/_data/${f}`, import.meta.url), "utf8"));
const atlas = (res) => JSON.parse(fs.readFileSync(new URL(`../node_modules/world-atlas/countries-${res}.json`, import.meta.url), "utf8"));

const inPerson = (a) => a.mode !== "online" && a.mode !== "hybrid";

export function computeGeo() {
  const activities = read("activities.yml");
  const visits = read("visits.yml");
  const places = read("places.yml");
  const countries = read("countries.yml");

  const cities = new Map(places.map((p) => [p.name, { ...p, talks: [], remote: [], visits: [] }]));
  for (const a of activities) {
    if (!a.city) continue;
    const c = cities.get(a.city);
    (inPerson(a) ? c.talks : c.remote).push(a);
  }
  for (const v of visits) for (const name of v.cities ?? []) cities.get(name).visits.push(v);
  for (const c of cities.values()) {
    c.kind = c.talks.length ? "talk" : c.remote.length ? "remote" : c.visits.length ? "visit" : "none";
    c.count = c.talks.length;
  }

  // Per-country statistics
  const byCountry = new Map();
  const ensure = (code) => {
    if (!byCountry.has(code)) byCountry.set(code, { code, ...countries[code], talks: 0, talkCities: [], visitCities: [], talksWithoutCity: 0 });
    return byCountry.get(code);
  };
  for (const a of activities) {
    if (!inPerson(a)) continue;
    for (const code of a.countries ?? []) {
      const row = ensure(code);
      row.talks += 1;
      if (!a.city) row.talksWithoutCity += 1;
    }
  }
  for (const c of cities.values()) {
    if (c.kind === "talk") ensure(c.country).talkCities.push({ name: c.name, name_en: c.name_en, count: c.count });
    else if (c.kind === "visit") ensure(c.country).visitCities.push({ name: c.name, name_en: c.name_en });
  }
  const rows = [...byCountry.values()]
    .map((r) => ({
      ...r,
      talkCities: r.talkCities.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
      // Every city physically visited in the country: talk cities plus academic visits.
      citiesVisited: r.talkCities.length + r.visitCities.length,
    }))
    .sort((a, b) => b.talks - a.talks || a.en.localeCompare(b.en));

  const spoken = rows.filter((r) => r.talks > 0);
  return {
    countries: rows,
    cities: [...cities.values()].filter((c) => c.kind !== "none"),
    totals: {
      talks: activities.length,
      talksInPerson: activities.filter(inPerson).length,
      talksRemote: activities.filter((a) => !inPerson(a)).length,
      countriesSpoken: spoken.length,
      citiesSpoken: spoken.reduce((n, r) => n + r.talkCities.length, 0),
      countriesInternational: spoken.filter((r) => r.code !== "ID").length,
      countriesVisited: rows.length,
      citiesVisited: [...cities.values()].filter((c) => c.kind === "talk" || c.kind === "visit").length,
    },
  };
}

// ---------- map ----------
const W = 1000;
export const VIEWS = {
  world: { w: W, h: 470, res: "110m", proj: "equal", box: null },
  asia: { w: W, h: 620, res: "110m", proj: "mercator", box: [[58, -11], [136, 56]] },
  indonesia: { w: W, h: 440, res: "50m", proj: "mercator", box: [[94.5, -11.5], [141.5, 6.5]] },
};

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const cityLabel = (c, lang) => (lang === "en" && c.name_en ? c.name_en : c.name);

function projectionFor(view, world) {
  const v = VIEWS[view];
  if (v.proj === "equal") {
    return geoEqualEarth().fitExtent([[6, 6], [v.w - 6, v.h - 6]], { type: "FeatureCollection", features: world });
  }
  const [[x0, y0], [x1, y1]] = v.box;
  const p = geoMercator().fitExtent([[0, 0], [v.w, v.h]], { type: "MultiPoint", coordinates: [[x0, y0], [x1, y1]] });
  return p.clipExtent([[0, 0], [v.w, v.h]]);
}

export function renderMap(geo, view, lang, labels) {
  const v = VIEWS[view];
  const topo = atlas(v.res);
  const world = feature(topo, topo.objects.countries).features.filter((f) => f.id !== "010");
  const proj = projectionFor(view, world);
  const path = geoPath(proj).digits(1);
  const spokenIds = new Set(geo.countries.filter((r) => r.talks > 0).map((r) => r.iso_n3));
  const visitedIds = new Set(geo.countries.map((r) => r.iso_n3));
  const regional = view !== "world";

  // Sea: the globe outline on the world view, the whole sheet on regional views.
  const sea = regional
    ? `<rect class="sea" width="${v.w}" height="${v.h}"/>`
    : `<path class="sea" d="${path({ type: "Sphere" })}"/>`;
  const grid = `<path class="graticule" d="${path(geoGraticule10())}"/>`;
  const rim = "";

  const shapes = world.map((f) => {
    const d = path(f);
    if (!d) return "";
    const cls = spokenIds.has(f.id) ? "c-spoken" : visitedIds.has(f.id) ? "c-visited" : "c-land";
    return `<path class="${cls}" d="${d}"/>`;
  }).join("");

  const placed = geo.cities
    .map((c) => ({ c, xy: proj([c.lon, c.lat]) }))
    .filter(({ xy }) => xy && xy[0] >= 0 && xy[0] <= v.w && xy[1] >= 0 && xy[1] <= v.h)
    .sort((a, b) => b.c.count - a.c.count); // big circles underneath

  // Marker size, then push apart markers that sit on top of each other (Toluca and Mexico City
  // are 60 km apart, one pixel on the world map), so every city stays visible and clickable.
  const size = (c) => c.kind === "talk"
    ? (regional ? 4.6 : 3.2) + Math.sqrt(c.count - 1) * (regional ? 2.6 : 1.8)
    : regional ? 4.6 : 3.4;
  // Only near-identical points are separated, and by a few pixels at most, so dense regions
  // such as Java keep their true shape.
  const cap = regional ? 5 : 3;
  for (const p of placed) { p.at = [...p.xy]; p.xy = [...p.xy]; p.r = size(p.c); }
  const clamp = (p) => {
    const dx = p.xy[0] - p.at[0], dy = p.xy[1] - p.at[1], d = Math.hypot(dx, dy);
    if (d > cap) { p.xy[0] = p.at[0] + (dx / d) * cap; p.xy[1] = p.at[1] + (dy / d) * cap; }
  };
  for (let pass = 0; pass < 30; pass++) {
    let moved = false;
    for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
      const a = placed[i], b = placed[j];
      let dx = b.xy[0] - a.xy[0], dy = b.xy[1] - a.xy[1];
      let d = Math.hypot(dx, dy);
      const min = 0.6 * (a.r + b.r) + 1;
      if (d >= min) continue;
      if (d < 0.01) { dx = 1; dy = 0; d = 1; }
      const push = (min - d) / 2;
      a.xy[0] -= (dx / d) * push; a.xy[1] -= (dy / d) * push;
      b.xy[0] += (dx / d) * push; b.xy[1] += (dy / d) * push;
      clamp(a); clamp(b);
      moved = true;
    }
    if (!moved) break;
  }

  // Hit areas shrink where markers are close, so one city's tap target never covers another's.
  for (const p of placed) {
    const near = Math.min(Infinity, ...placed.filter((q) => q !== p).map((q) => Math.hypot(q.xy[0] - p.xy[0], q.xy[1] - p.xy[1])));
    p.hitR = Math.max(p.r + 1, Math.min(regional ? 12 : 8, near / 2));
  }

  const markers = placed.map(({ c, xy, r, hitR }) => {
    const [x, y] = xy;
    const name = cityLabel(c, lang);
    const country = labels.country(c.country);
    const desc = c.kind === "talk" ? labels.talks(c.count) : c.kind === "remote" ? labels.remote : labels.visit;
    const aria = esc(`${name}, ${country}: ${desc}`);
    let mark;
    if (c.kind === "talk") {
      mark = `<circle class="m-talk" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}"/>`;
    } else if (c.kind === "remote") {
      mark = `<circle class="m-remote" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}"/>`;
    } else {
      const sz = r;
      mark = `<rect class="m-visit" x="${(x - sz).toFixed(1)}" y="${(y - sz).toFixed(1)}" width="${(2 * sz).toFixed(1)}" height="${(2 * sz).toFixed(1)}" transform="rotate(45 ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
    }
    // invisible larger hit area so small markers are easy to tap
    const hit = `<circle class="m-hit" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${hitR.toFixed(1)}"/>`;
    return `<g class="marker" data-city="${esc(c.name)}" tabindex="0" role="button" aria-label="${aria}"><title>${aria}</title>${hit}${mark}</g>`;
  }).join("");

  // City names in the old-map manner, only where they will not collide.
  const labelled = [];
  // Keep names clear of the overlays: view tabs (top-left), flag cartouche (bottom-left), compass (bottom-right).
  const boxes = [[0, 0, 240, 58], [v.w - 135, v.h - 135, v.w, v.h]];
  if (view === "asia") boxes.push([0, v.h - 300, 245, v.h]); // flag list, bottom-left
  if (view === "world") boxes.push([0, v.h - 215, 190, v.h]); // compact flag list, South Pacific
  // (the flag list is collapsed on the Indonesia sheet)
  const fontSize = regional ? 15 : 11;
  const wanted = placed.filter(({ c }) => {
    if (view === "world") return c.kind === "talk" && (c.country !== "ID" ? c.count >= 2 : c.count >= 4);
    if (view === "asia") return c.country !== "ID" && c.kind !== "remote";
    return c.kind === "talk";
  });
  for (const { c, xy } of wanted) {
    const name = cityLabel(c, lang);
    const w = name.length * fontSize * 0.5;
    const h = fontSize;
    for (const [dx, anchor] of [[9, "start"], [-9, "end"]]) {
      const x0 = anchor === "start" ? xy[0] + dx : xy[0] + dx - w;
      const box = [x0, xy[1] - h * 0.75, x0 + w, xy[1] + h * 0.35];
      const inside = box[0] > 4 && box[2] < v.w - 4 && box[1] > 4 && box[3] < v.h - 4;
      const clash = boxes.some((b) => !(box[2] < b[0] || box[0] > b[2] || box[3] < b[1] || box[1] > b[3]));
      const onMarker = placed.some(({ xy: m }) => m !== xy && m[0] > box[0] - 3 && m[0] < box[2] + 3 && m[1] > box[1] - 3 && m[1] < box[3] + 3);
      if (inside && !clash && !onMarker) {
        boxes.push(box);
        labelled.push(`<text class="m-label" x="${(xy[0] + dx).toFixed(1)}" y="${(xy[1] + h * 0.3).toFixed(1)}" text-anchor="${anchor}" font-size="${fontSize}">${esc(name)}</text>`);
        break;
      }
    }
  }

  return `<svg class="map-svg" viewBox="0 0 ${v.w} ${v.h}" role="img" aria-label="${esc(labels.mapTitle)}" preserveAspectRatio="xMidYMid meet">`
    + `${sea}${grid}<g class="countries">${shapes}</g>${rim}<g class="labels" aria-hidden="true">${labelled.join("")}</g><g class="markers">${markers}</g></svg>`;
}


// World map of co-authors' countries for the Publications page, in the same vintage style as the
// talks map: co-authors' countries washed green, a wax seal on each sized by joint works.
// rows: [{ code, iso_n3, home, institutions, works }].
export function renderCoauthorMap(rows, labels) {
  const v = VIEWS.world;
  const topo = atlas(v.res);
  const world = feature(topo, topo.objects.countries).features.filter((f) => f.id !== "010");
  const proj = projectionFor("world", world);
  const path = geoPath(proj).digits(1);
  const byId = new Map(rows.map((r) => [r.iso_n3, r]));
  const shapes = world.map((f) => {
    const d = path(f);
    if (!d) return "";
    return `<path class="${byId.has(f.id) ? "c-spoken" : "c-land"}" d="${d}"/>`;
  }).join("");
  // Seal and label positions: the country's centroid, moved where the centroid falls badly.
  const at = { MY: [102.2, 4.2], ID: [113.5, -1.5], AU: [134, -25], UZ: [64, 41.5] };
  const label = { MY: [97, 10], ID: [118, -10.5], AU: [130, -33], UZ: [64, 47] };
  const seals = [], names = [];
  for (const f of world) {
    const r = byId.get(f.id);
    if (!r) continue;
    const [x, y] = at[r.code] ? proj(at[r.code]) : path.centroid(f);
    const rad = 3.4 + Math.sqrt(r.works - 1) * 1.8;
    const t = esc(`${labels.country(r.code)}: ${labels.summary(r)}`);
    seals.push(`<g class="marker co-seal" tabindex="0" role="img" aria-label="${t}"><title>${t}</title>`
      + `<circle class="m-hit" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(rad + 5).toFixed(1)}"/>`
      + `<circle class="m-talk" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rad.toFixed(1)}"/></g>`);
    const [lx, ly] = label[r.code] ? proj(label[r.code]) : [x, y - rad - 4];
    names.push(`<text class="m-label" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" font-size="12" text-anchor="middle">${esc(labels.country(r.code))}</text>`);
  }
  return `<svg class="map-svg co-map" viewBox="0 0 ${v.w} ${v.h}" role="img" aria-label="${esc(labels.title)}" preserveAspectRatio="xMidYMid meet">`
    + `<path class="sea" d="${path({ type: "Sphere" })}"/><path class="graticule" d="${path(geoGraticule10())}"/>${shapes}${seals.join("")}${names.join("")}</svg>`;
}

// Annual report map: countries where talks took place, a wax seal per country sized by the number of talks.
// Fixed points per country, since small countries (Singapore) have no shape at 110m.
const POINT = { ID: [112.5, -2.2], IN: [78.5, 22.5], KZ: [67.5, 48], SG: [103.8, 1.35], TH: [100.9, 15.2], UZ: [64, 41.3], MY: [102.2, 4.2], AU: [134, -25], MX: [-99.6, 19.3] };
const LABEL = { ID: [116.5, -10.4, "middle"], SG: [102.4, -0.6, "end"], TH: [97.3, 17.5, "end"], IN: [78.5, 13.5, "middle"], KZ: [67.5, 53.6, "middle"], UZ: [61.7, 37.6, "middle"] };
export function renderReportMap(rows, labels) {
  const v = { w: 1000, h: 900, box: [[54, -13], [128, 57]] };
  const topo = atlas("110m");
  const world = feature(topo, topo.objects.countries).features.filter((f) => f.id !== "010");
  const [[x0, y0], [x1, y1]] = v.box;
  const proj = geoMercator().fitExtent([[0, 0], [v.w, v.h]], { type: "MultiPoint", coordinates: [[x0, y0], [x1, y1]] }).clipExtent([[0, 0], [v.w, v.h]]);
  const path = geoPath(proj).digits(1);
  const ids = new Set(rows.map((r) => r.iso_n3));
  const shapes = world.map((f) => {
    const d = path(f);
    return d ? `<path class="${ids.has(f.id) ? "c-spoken" : "c-land"}" d="${d}"/>` : "";
  }).join("");
  const marks = rows.map((r) => {
    const [x, y] = proj(POINT[r.code] ?? [0, 0]);
    const rad = 13 + Math.sqrt(r.n - 1) * 7;
    const t = esc(`${labels.country(r.code)}: ${labels.talks(r.n)}`);
    const [lx, ly, anchor] = LABEL[r.code] ?? [POINT[r.code][0], POINT[r.code][1] - 4, "middle"];
    const [tx, ty] = proj([lx, ly]);
    return `<g class="ar-seal" role="img" aria-label="${t}"><title>${t}</title>`
      + `<circle class="ar-seal-ring" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(rad + 4).toFixed(1)}"/>`
      + `<circle class="m-talk" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rad.toFixed(1)}"/>`
      + `<text class="ar-seal-n" x="${x.toFixed(1)}" y="${(y + rad * 0.36).toFixed(1)}" font-size="${Math.max(15, rad * 0.95).toFixed(0)}" text-anchor="middle">${r.n}</text></g>`
      + `<text class="m-label" x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" font-size="25" text-anchor="${anchor}">${esc(labels.country(r.code))}</text>`;
  }).join("");
  return `<svg class="map-svg ar-map-svg" viewBox="0 0 ${v.w} ${v.h}" role="img" aria-label="${esc(labels.title)}" preserveAspectRatio="xMidYMid slice">`
    + `<path class="graticule" d="${path(geoGraticule10())}"/>${shapes}${marks}</svg>`;
}
