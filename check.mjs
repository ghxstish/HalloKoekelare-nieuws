#!/usr/bin/env node
/**
 * Controleert nieuws.json voor Hallo Koekelare. Geen afhankelijkheden: draait met gewone Node.
 *   node check.mjs nieuws.json
 * Stopt met een foutmelding als het bestand niet klopt; de app zou het dan weigeren.
 */
import { readFileSync } from 'node:fs';

const file = process.argv[2] ?? 'nieuws.json';
const problems = [];
const bad = (msg) => problems.push(msg);
const isDay = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T12:00:00Z`));
const text = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
// Zelfde regel als in de app (src/content/fresh.ts): enkel https-links naar koekelare.be.
const source = (v) => v === undefined || (typeof v === 'string' && v.length <= 500 && /^https:\/\/(www\.)?koekelare\.be(\/[^\s"'<>\\]*)?$/.test(v));

let data;
try {
  data = JSON.parse(readFileSync(file, 'utf8'));
} catch (e) {
  console.error(`✗ ${file} is geen geldige JSON: ${e.message}`);
  process.exit(1);
}

if (typeof data.at !== 'number' || data.at < Date.parse('2026-01-01')) bad('"at" moet een tijdstip in milliseconden zijn (Date.now()).');
if (!Array.isArray(data.news) || data.news.length === 0) bad('"news" moet minstens één bericht bevatten.');
if (!Array.isArray(data.events)) bad('"events" moet een lijst zijn (mag leeg).');

// Nieuws blijft drie maanden staan: vandaag 12 december → oudste dag 12 september.
// NIEUWS_VANDAAG=jjjj-mm-dd doet alsof het die dag is (voor tests).
const now = process.env.NIEUWS_VANDAAG ? new Date(`${process.env.NIEUWS_VANDAAG}T12:00:00`) : new Date();
const pad = (n) => String(n).padStart(2, '0');
const cut = new Date(now.getFullYear(), now.getMonth() - 3, now.getDate());
const oldest = `${cut.getFullYear()}-${pad(cut.getMonth() + 1)}-${pad(cut.getDate())}`;

// Alles staat ook in het Engels, Frans, Duits en Indonesisch (veld "tr"), zodat de app het in elke taal toont.
const LANGS = ['en', 'fr', 'de', 'id'];
function checkTr(at, tr, kind) {
  if (!tr || typeof tr !== 'object') return bad(`${at}: tr (vertalingen in ${LANGS.join(', ')}) ontbreekt.`);
  for (const l of LANGS) {
    const v = tr[l];
    if (!v || !text(v.title, 120)) { bad(`${at}: tr.${l}.title ontbreekt of is te lang.`); continue; }
    if (!Array.isArray(v.body) || v.body.length < 1 || v.body.length > 30 || !v.body.every((p) => text(p, 1100))) bad(`${at}: tr.${l}.body moet 1 tot 30 alinea's hebben.`);
    if (kind === 'event') for (const k of ['text', 'where']) if (v[k] !== undefined && !text(v[k], 500)) bad(`${at}: tr.${l}.${k} is leeg of te lang.`);
  }
  for (const k of Object.keys(tr)) if (!LANGS.includes(k)) bad(`${at}: tr.${k} is geen taal van de app (${LANGS.join(', ')}).`);
}

const ids = new Set();
for (const [i, a] of (data.news ?? []).entries()) {
  const at = `news[${i}] (${a?.id})`;
  if (!text(a?.id, 120) || !/^[a-z0-9-]+$/.test(a.id)) bad(`${at}: id moet kleine letters, cijfers en streepjes zijn.`);
  if (ids.has(a?.id)) bad(`${at}: id komt twee keer voor.`);
  ids.add(a?.id);
  if (!text(a?.title, 100)) bad(`${at}: titel ontbreekt of is langer dan 100 tekens.`);
  if (!isDay(a?.date)) bad(`${at}: date (de dag waarop het bericht op de site geplaatst werd) is verplicht, als jjjj-mm-dd.`);
  else if (a.date < oldest) bad(`${at}: ouder dan drie maanden (vóór ${oldest}); haal het weg.`);
  else if (i > 0 && isDay(data.news[i - 1]?.date) && a.date > data.news[i - 1].date) bad(`${at}: nieuwste bericht moet bovenaan; sorteer "news" op date, nieuwste eerst.`);
  if (!Array.isArray(a?.body) || a.body.length < 1 || a.body.length > 30 || !a.body.every((p) => text(p, 900))) bad(`${at}: body moet 1 tot 30 alinea's van hoogstens 900 tekens hebben.`);
  if (!source(a?.source)) bad(`${at}: source moet een https-link naar koekelare.be zijn.`);
  checkTr(at, a?.tr, 'news');
  if (a?.tr && Array.isArray(a.body)) for (const l of LANGS) if (Array.isArray(a.tr[l]?.body) && a.tr[l].body.length !== a.body.length) bad(`${at}: tr.${l}.body heeft niet even veel alinea's als body.`);
}
if ((data.news ?? []).length > 40) bad('Hoogstens 40 berichten: haal de oudste weg.');

const eids = new Set();
for (const [i, e] of (data.events ?? []).entries()) {
  const at = `events[${i}] (${e?.id})`;
  if (!text(e?.id, 120) || !/^[a-z0-9-]+$/.test(e.id)) bad(`${at}: id moet kleine letters, cijfers en streepjes zijn.`);
  if (eids.has(e?.id)) bad(`${at}: id komt twee keer voor.`);
  eids.add(e?.id);
  if (!text(e?.title, 100)) bad(`${at}: titel ontbreekt of is langer dan 100 tekens.`);
  if (!isDay(e?.day)) bad(`${at}: day moet jjjj-mm-dd zijn.`);
  if (e?.end !== undefined && (!isDay(e.end) || e.end < e.day)) bad(`${at}: end moet jjjj-mm-dd zijn en niet vóór day.`);
  if (e?.time !== undefined && !/^\d{2}:\d{2}$/.test(e.time)) bad(`${at}: time moet uu:mm zijn.`);
  for (const k of ['where', 'organizer']) if (e?.[k] !== undefined && !text(e[k], 120)) bad(`${at}: ${k} is leeg of te lang.`);
  if (e?.text !== undefined && !text(e.text, 400)) bad(`${at}: text is leeg of langer dan 400 tekens.`);
  if (!source(e?.source)) bad(`${at}: source moet een https-link naar koekelare.be zijn.`);
  // Het volledige bericht staat in de app zelf: beschrijving, prijs, adres en contact.
  if (!Array.isArray(e?.body) || e.body.length < 1 || e.body.length > 30 || !e.body.every((p) => text(p, 900))) bad(`${at}: body (de volledige info) moet 1 tot 30 alinea's van hoogstens 900 tekens hebben.`);
  checkTr(at, e?.tr, 'event');
  if (e?.tr && Array.isArray(e.body)) for (const l of LANGS) if (Array.isArray(e.tr[l]?.body) && e.tr[l].body.length !== e.body.length) bad(`${at}: tr.${l}.body heeft niet even veel alinea's als body.`);
}

if (problems.length) {
  console.error(`✗ ${file}: ${problems.length} probleem/problemen`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`✓ ${file}: ${data.news.length} berichten, ${data.events.length} activiteiten.`);
