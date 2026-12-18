# Hallo Koekelare – nieuws

Dit bestand voedt het nieuws en de activiteiten in de app **Hallo Koekelare**. De app haalt
`nieuws.json` op via
`https://raw.githubusercontent.com/ghxstish/HalloKoekelare-nieuws/main/nieuws.json`
en kijkt elk uur of er iets nieuws is. Er is geen server: alleen dit openbare bestand.

## Hoe het bijgewerkt wordt

Niets loopt automatisch. De bestanden worden alleen bijgewerkt wanneer erom gevraagd wordt: dan worden
de berichten, activiteiten en pagina's op koekelare.be nagekeken, in eigen formulering herschreven in vijf
talen, gecontroleerd met `check.mjs` en `check-gemeente.mjs` en daarna hier gezet. Er is geen sleutel,
geen server en geen betaald abonnement nodig.

## Regels voor elke tekst

- **Eigen woorden.** Feiten (wat, wanneer, waar, wie organiseert, hoe inschrijven) mogen;
  zinnen overnemen niet. Geen enkele zin letterlijk of bijna letterlijk.
- **Volledig, maar zonder omhaal.** Wie een bericht of activiteit opent, moet alle informatie in de
  app zelf vinden, zonder naar de site te moeten: bij nieuws de volledige inhoud, bij activiteiten de
  beschrijving, prijs, adres, contact (telefoon of mail) en hoe je inschrijft. Duidelijke zinnen, geen
  vakjargon, geen hoofdletters voor nadruk; geen herhaling en geen reclamepraat. Een alinea die begint
  met "## " is een tussenkop, een alinea die begint met "- " een opsomming. Titel hoogstens 100 tekens,
  `body` 1 tot 30 alinea's. Geen links naar formulieren: wie iets moet aanvragen of melden, krijgt een
  telefoonnummer of mailadres.
- **Geen foto's, logo's of bijlagen.** Alleen tekst.
- **Altijd een bronlink** (`source`) naar de pagina op koekelare.be.
- **Staat een bericht of activiteit niet meer op koekelare.be, dan gaat het ook hier weg.** Bij elke
  update wordt elke bronpagina opnieuw gecontroleerd.
- Geen persoonsgegevens van privépersonen (geen privéadressen, telefoonnummers of mailadressen
  van inwoners). Adressen en mailadressen van de gemeente, overheid of zalen mogen, net als de
  contactgegevens die een vereniging zelf als contact voor een activiteit op koekelare.be zet.
  Geen namenlijsten van kinderen.
- Geen meningen, geen reclame, geen politieke kleur.
- **In vijf talen.** De app bestaat in het Nederlands, Engels, Frans, Duits en Indonesisch. Elk bericht
  en elke activiteit krijgt een vertaling in `tr` (`en`, `fr`, `de`, `id`): dezelfde feiten, even veel
  alinea's, in natuurlijke, eenvoudige taal. Namen van zalen, straten, verenigingen en evenementen
  blijven zoals ze ter plaatse heten; een beschrijvend woord ervoor mag vertaald worden
  ("Cultuurzaal De Balluchon" → "De Balluchon cultural hall"). `check.mjs` weigert een item zonder alle vier.

## Vorm

```json
{
  "at": 1765540800000,
  "news": [
    { "id": "kleine-letters-met-streepjes", "title": "…", "date": "2026-12-07",
      "body": ["Alinea 1", "Alinea 2"], "source": "https://www.koekelare.be/nieuws/detail/…",
      "tr": { "en": { "title": "…", "body": ["…", "…"] }, "fr": { … }, "de": { … }, "id": { … } } }
  ],
  "events": [
    { "id": "naam-jjjj-mm-dd", "title": "…", "day": "2026-12-21", "end": "2026-12-23",
      "time": "09:00", "where": "…", "organizer": "…", "text": "Eén of twee zinnen.",
      "body": ["Volledige beschrijving", "Prijs: € 5.", "Info: naam@voorbeeld.be, 051 00 00 00."],
      "source": "https://www.koekelare.be/activiteiten/detail/…",
      "tr": { "en": { "title": "…", "text": "…", "where": "…", "body": ["…", "…", "…"] }, "fr": { … }, "de": { … }, "id": { … } } }
  ]
}
```

- `at`: tijdstip van de laatste wijziging in milliseconden (`Date.now()`). Alleen verhogen als
  er echt iets veranderde, want de app meldt nieuwe berichten.
- **Datums zijn verplicht.** Elk bericht krijgt `date`: de dag waarop het op koekelare.be geplaatst
  werd (de regel "Gepubliceerd op …" op de detailpagina), niet de dag van het evenement waarover het gaat.
  Elke activiteit krijgt `day` (en `end` als ze meer dagen duurt). Zonder datum weigert de app het item.
- `news`: gesorteerd op `date`, nieuwste bovenaan. **Berichten ouder dan 3 maanden worden
  verwijderd** (vandaag 12 december → alles vóór 12 september gaat weg); `check.mjs` weigert ze.
  De app verbergt ze ook zelf. Een `id` verandert nooit meer.
- `events`: gesorteerd op dag; voorbije activiteiten (ook `end` voorbij) worden weggehaald.
  `end` alleen bij meerdaagse activiteiten, `time` alleen als het beginuur bekend is.

## Controleren

```sh
node check.mjs nieuws.json
```

Geen afhankelijkheden nodig. Alleen pushen als de controle slaagt: de app weigert een fout bestand
en blijft dan het vorige tonen.

## Gemeente-info, nieuwe plaatsen en meldingen

Naast `nieuws.json` haalt de app nog twee bestanden op:

- **`gemeente2.json`**: het tabblad Gemeente. `categories` is de indeling: elke
  categorie heeft een `icon`, een `text` (`title`, `sub`, `intro`) in de vijf talen, eventueel een
  `contact` en `groups` met de ids van de pagina's. Elke pagina staat in precies één categorie; enkel
  `gemeentehuis` en `contactgids` niet, die opent het overzicht zelf. `pages` zijn de pagina's (zie
  onder), `places` plaatsen die niet op OpenStreetMap staan.
- **`updates.json`**: wat er nieuw is in Koekelare, als melding in de app:
  - `kind: "place"`: een nieuwe plaats op de kaart, met `place` (`name`, `lat`, `lon`) en eventueel `tag`.
  - `kind: "info"`: nieuwe of gewijzigde info bij een categorie (`topic`, bv. `help` of `documents`), met `tr` in vier talen.
  Meldingen ouder dan 90 dagen worden weggehaald.

Controleren (geen afhankelijkheden):

```sh
node check-gemeente.mjs
```

## Pagina's (gemeente2.json → "pages")

`pages` bevat de uitleg per dienst of onderwerp, herschreven in het Nederlands, Engels, Frans, Duits en Indonesisch. Elke pagina heeft `facts` (adres, telefoon, e-mail): de app toont die onderaan als contactkaartje met bellen, mailen en route. Zet die gegevens dus niet nog eens als losse zin in de tekst. Formulieren, betalingen en documenten (pdf) staan nooit in de app. De pagina's worden enkel bijgewerkt wanneer erom gevraagd wordt.

## Geen doorverwijzingen (gaat boven alle andere regels)

De app verwijst nergens naar een website: geen knoppen of links naar koekelare.be of andere sites, geen e-loket, geen formulieren, meldingen of aanvragen buiten de app, geen documenten. In `gemeente2.json` staan dus geen `url`-links, geen `official` en geen `actions` bij pagina's; de app negeert ze ook als ze er toch in staan. Wat een bewoner moet doen, staat als uitleg in de tekst, met het telefoonnummer of e-mailadres van de dienst (bellen en mailen mag). Bronnen blijven wel: de app toont bij nieuws, activiteiten en elke gemeentepagina een bronlink naar de pagina waarop de informatie gebaseerd is. Daarom is "source" verplicht en moet ze altijd kloppen. Dit is de enige link naar een website.
