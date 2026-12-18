#!/usr/bin/env node
/**
 * Controleert gemeente2.json en updates.json voor Hallo Koekelare. Geen afhankelijkheden.
 *   node check-gemeente.mjs
 * Dezelfde regels als in de app (src/content/online.ts): wat hier faalt, weigert de app.
 */
import { readFileSync } from 'node:fs';

const TOPIC_IDS = ['contact', 'requests', 'services', 'business', 'building', 'environment', 'mobility', 'recycling', 'social', 'health', 'accessible', 'education', 'leisure', 'library', 'tourism', 'about'];
const LANGS = ['en', 'fr', 'de', 'id'];
const AREA = { south: 51.03, west: 2.88, north: 51.15, east: 3.03 };

const problems = [];
const bad = (m) => problems.push(m);
const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const https = (v) => typeof v === 'string' && v.length <= 500 && /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/[^\s"'<>\\]*)?$/i.test(v);
const day = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T12:00:00Z`));
const CATEGORY_IDS = ['documents', 'waste', 'life', 'help', 'kids', 'housing', 'leisure', 'library', 'health', 'traffic', 'nature', 'safety', 'business', 'council'];
const ICONS = ['Baby', 'BriefcaseBusiness', 'HandHeart', 'HeartPulse', 'House', 'IdCard', 'Landmark', 'LibraryBig', 'Recycle', 'ShieldCheck', 'Sprout', 'TrafficCone', 'Users', 'Volleyball'];
// Een melding mag naar een oud onderwerp of een nieuwe categorie wijzen.
const known = (v) => TOPIC_IDS.includes(v) || CATEGORY_IDS.includes(v);
const inArea = (lat, lon) => typeof lat === 'number' && typeof lon === 'number' && lat > AREA.south && lat < AREA.north && lon > AREA.west && lon < AREA.east;
const phone = (v) => /^[+0-9 ()/.-]{6,25}$/.test(String(v));

function read(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    bad(`${file} is geen geldige JSON: ${e.message}`);
    return null;
  }
}

// ---------- gemeente2.json ----------
const ALL = ['nl', ...LANGS];
const g2 = read('gemeente2.json');
if (g2) {
  if (typeof g2.at !== 'number' || g2.at < Date.parse('2026-01-01')) bad('gemeente2.json: "at" moet Date.now() zijn.');
  const pages = obj(g2.pages) ? g2.pages : {};
  if (!obj(g2.pages)) bad('gemeente2.json: "pages" ontbreekt.');
  for (const [id, p] of Object.entries(pages)) {
    const at = `pagina ${id}`;
    if (!/^[a-z0-9-]{1,80}$/.test(id)) bad(`${at}: id moet kleine letters, cijfers en streepjes zijn.`);
    if (!obj(p) || !https(p.source)) { bad(`${at}: source moet een https-link zijn.`); continue; }
    const facts = p.facts ?? [];
    for (const f of facts) {
      if (f.kind === 'tel' && !phone(f.value)) bad(`${at}: telefoon "${f.value}" klopt niet.`);
      if (f.kind === 'mail' && !/^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}$/i.test(f.value)) bad(`${at}: e-mail "${f.value}" klopt niet.`);
    }
    let shape = null;
    for (const l of ALL) {
      const tx = p[l];
      if (!obj(tx) || !text(tx.title, 120) || !Array.isArray(tx.body) || tx.body.length < 1 || tx.body.length > 60 || !tx.body.every((b) => text(b, 2000))) { bad(`${at} (${l}): titel of tekst ontbreekt.`); continue; }
      const sh = tx.body.map((b) => (b.startsWith('## ') ? 'h' : 'p')).join('');
      if (shape === null) shape = sh;
      else if (sh !== shape) bad(`${at} (${l}): tussenkoppen en alinea's moeten overeenkomen met het Nederlands.`);
      if ((tx.facts ?? []).length !== facts.length) bad(`${at} (${l}): ${facts.length} labels voor de gegevens nodig.`);
    }
  }
  const seen = new Set();
  const cats = Array.isArray(g2.categories) ? g2.categories : [];
  if (!cats.length) bad('gemeente2.json: "categories" ontbreekt.');
  for (const c of cats) {
    const at = `categorie ${c?.id}`;
    if (!obj(c) || typeof c.id !== 'string' || !/^[a-z-]{2,40}$/.test(c.id)) { bad(`${at}: id ontbreekt.`); continue; }
    if (!ICONS.includes(c.icon)) bad(`${at}: icoon moet een van ${ICONS.join(', ')} zijn.`);
    for (const l of ALL) {
      const tx = c.text?.[l];
      if (!obj(tx) || !text(tx.title, 120) || !text(tx.sub, 120) || !text(tx.intro, 600)) bad(`${at} (${l}): title, sub en intro zijn nodig.`);
    }
    for (const grp of c.groups ?? []) {
      if (grp.title !== undefined && !ALL.every((l) => text(grp.title[l], 80))) bad(`${at}: kop van een groep moet in alle 5 talen.`);
      for (const p of grp.pages ?? []) {
        if (!obj(pages[p])) bad(`${at}: pagina "${p}" bestaat niet.`);
        if (seen.has(p)) bad(`${at}: pagina "${p}" staat twee keer in de indeling.`);
        seen.add(p);
      }
    }
  }
  const places = g2.places ?? [];
  if (!Array.isArray(places) || places.length > 200) bad('gemeente2.json: places moet een lijst van hoogstens 200 zijn.');
  else {
    const pids = new Set();
    for (const p of places) {
      const at = `plaats ${p?.id ?? p?.name}`;
      if (!obj(p) || typeof p.id !== 'string' || !/^[a-z0-9-]{1,80}$/.test(p.id)) bad(`${at}: id moet kleine letters, cijfers en streepjes zijn.`);
      if (pids.has(p?.id)) bad(`${at}: id komt twee keer voor.`);
      pids.add(p?.id);
      if (!text(p?.name, 120)) bad(`${at}: naam ontbreekt.`);
      if (typeof p?.tag !== 'string' || !/^(amenity|shop|tourism|craft|club|leisure|man_made|historic|office|healthcare)=[a-z_]{2,40}$/.test(p.tag)) bad(`${at}: tag zoals "amenity=fast_food" (OpenStreetMap).`);
      if (!inArea(p?.lat, p?.lon)) bad(`${at}: lat/lon liggen niet in Koekelare.`);
      if (p?.address !== undefined && !text(p.address, 120)) bad(`${at}: adres te lang of leeg.`);
      if (p?.phone !== undefined && !phone(p.phone)) bad(`${at}: telefoon klopt niet.`);
      if (p?.website !== undefined && !https(p.website)) bad(`${at}: website moet https zijn.`);
    }
  }
}

// ---------- updates.json ----------
const u = read('updates.json');
if (u) {
  if (typeof u.at !== 'number') bad('updates.json: "at" moet Date.now() zijn.');
  if (!Array.isArray(u.items) || u.items.length > 100) bad('updates.json: items moet een lijst van hoogstens 100 zijn.');
  const seen = new Set();
  const cut = new Date(Date.now() - 90 * 86_400_000).toISOString().slice(0, 10);
  for (const it of Array.isArray(u.items) ? u.items : []) {
    const at = `update ${it?.id}`;
    if (typeof it?.id !== 'string' || !/^[a-z0-9-]{1,120}$/.test(it.id)) bad(`${at}: id moet kleine letters, cijfers en streepjes zijn.`);
    if (seen.has(it?.id)) bad(`${at}: id komt twee keer voor.`);
    seen.add(it?.id);
    if (!day(it?.date)) bad(`${at}: date moet jjjj-mm-dd zijn.`);
    else if (it.date < cut) bad(`${at}: ouder dan 90 dagen; haal het weg.`);
    if (!text(it?.title, 120)) bad(`${at}: titel ontbreekt of is te lang.`);
    if (it?.body !== undefined && !text(it.body, 600)) bad(`${at}: body te lang of leeg.`);
    if (it?.topic !== undefined && !known(it.topic)) bad(`${at}: onbekend onderwerp.`);
    if (it?.kind === 'place') {
      if (!obj(it.place) || !text(it.place.name, 120) || !inArea(it.place.lat, it.place.lon)) bad(`${at}: place {name, lat, lon} in Koekelare is nodig.`);
    } else if (it?.kind === 'info') {
      for (const l of LANGS) if (!obj(it.tr?.[l]) || !text(it.tr[l].title, 120) || (it.tr[l].body !== undefined && !text(it.tr[l].body, 600))) bad(`${at}: tr.${l} met title (en eventueel body) is verplicht.`);
    } else bad(`${at}: kind moet "place" of "info" zijn.`);
  }
}

if (problems.length) {
  console.error(`✗ ${problems.length} probleem/problemen`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`✓ gemeente2.json: ${g2.categories.length} categorieën, ${Object.keys(g2.pages).length} pagina's, ${(g2.places ?? []).length} extra plaatsen. updates.json: ${u.items.length} meldingen.`);
