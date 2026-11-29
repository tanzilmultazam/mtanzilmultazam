// Where the talks happened: statistics and a static SVG world map, built at build time.
// Counting rule: a talk counts toward a city or country when its mode is not online or hybrid
// (the speaker's physical presence is recorded only by the forum location). Visits without a
// talk are kept separate and never added to the talk counts.
import fs from "node:fs";
import yaml from "js-yaml";
import { geoEqualEarth, geoMercator, geoPath } from "d3-geo";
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
    .map((r) => ({ ...r, talkCities: r.talkCities.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)) }))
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

  const shapes = world.map((f) => {
    const d = path(f);
    if (!d) return "";
    const cls = spokenIds.has(f.id) ? "c-spoken" : visitedIds.has(f.id) ? "c-visited" : "c-land";
    return `<path class="${cls}" d="${d}"/>`;
  }).join("");

  const markers = geo.cities
    .map((c) => ({ c, xy: proj([c.lon, c.lat]) }))
    .filter(({ xy }) => xy && xy[0] >= 0 && xy[0] <= v.w && xy[1] >= 0 && xy[1] <= v.h)
    .sort((a, b) => b.c.count - a.c.count) // big circles underneath
    .map(({ c, xy }) => {
      const [x, y] = xy.map((n) => n.toFixed(1));
      const name = cityLabel(c, lang);
      const country = labels.country(c.country);
      const desc = c.kind === "talk" ? labels.talks(c.count) : c.kind === "remote" ? labels.remote : labels.visit;
      const aria = esc(`${name}, ${country}: ${desc}`);
      let mark;
      if (c.kind === "talk") {
        const r = (view === "world" ? 3.2 : 5) + Math.sqrt(c.count - 1) * (view === "world" ? 2 : 3);
        mark = `<circle class="m-talk" cx="${x}" cy="${y}" r="${r.toFixed(1)}"/>`;
      } else if (c.kind === "remote") {
        mark = `<circle class="m-remote" cx="${x}" cy="${y}" r="${view === "world" ? 3.5 : 5}"/>`;
      } else {
        const s = view === "world" ? 3.6 : 5.2;
        mark = `<rect class="m-visit" x="${(x - s).toFixed(1)}" y="${(y - s).toFixed(1)}" width="${(2 * s).toFixed(1)}" height="${(2 * s).toFixed(1)}" transform="rotate(45 ${x} ${y})"/>`;
      }
      return `<g class="marker" data-city="${esc(c.name)}" tabindex="0" role="button" aria-label="${aria}"><title>${aria}</title>${mark}</g>`;
    }).join("");

  return `<svg class="map-svg" viewBox="0 0 ${v.w} ${v.h}" role="img" aria-label="${esc(labels.mapTitle)}" preserveAspectRatio="xMidYMid meet"><g class="countries">${shapes}</g><g class="markers">${markers}</g></svg>`;
}
