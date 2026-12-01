// Single source for the legal pages (/privacy, /voorwaarden) and the registration consent.
// Bump LEGAL_VERSION whenever the text changes in substance: registrations store which version was accepted.

/** Company identity required by art. XII.6 WER. Fill in before launch; null = not yet provided by the owner. */
export const OPERATOR: { name: string | null; address: string | null; enterpriseNumber: string | null; email: string | null } = {
  name: 'Vincent Grobben',
  address: 'Frederik Maldersstraat 47, 3680 Maaseik',
  enterpriseNumber: '1037.138.549',
  email: 'contact@kotstart.be',
}

import { formatIsoDate } from './format'

/** Stored as ISO (registrations keep it in their metadata); shown to people as dd-mm-jjjj. */
export const LEGAL_VERSION = '2026-12-01'
export const LEGAL_VERSION_LABEL = formatIsoDate(LEGAL_VERSION)

/** Upper bound the contract (Art. 19) and the cleanup reminder use for tenant data after the lease ends. */
export const TENANT_RETENTION_YEARS = 5
/** Days after which a delegated inspection the landlord never reviewed is cleared (see cron migration). */
export const UNREVIEWED_SUBMISSION_DAYS = 30
export const isOperatorComplete = Object.values(OPERATOR).every(Boolean)
export const operatorValue = (value: string | null) => value ?? '[nog in te vullen]'

export interface LegalSection {
  title: string
  paragraphs?: string[]
  bullets?: string[]
}

const op = OPERATOR
const contact = operatorValue(op.email)

export const PRIVACY_SECTIONS: LegalSection[] = [
  {
    title: 'Wie zijn wij',
    paragraphs: [
      `KotStart is een online toepassing voor verhuurders van studentenkamers in Vlaanderen. KotStart wordt uitgebaat door ${operatorValue(op.name)}, ${operatorValue(op.address)}, ondernemingsnummer ${operatorValue(op.enterpriseNumber)}. Vragen over privacy stuur je naar ${contact}.`,
      'Deze verklaring legt uit welke persoonsgegevens we verwerken, waarom, hoelang en welke rechten je hebt, volgens de Algemene Verordening Gegevensbescherming (AVG/GDPR) en de Belgische Wet van 30 juli 2018.',
    ],
  },
  {
    title: 'Twee rollen: verantwoordelijke en verwerker',
    bullets: [
      'Voor je eigen account (verhuurder) zijn wij verwerkingsverantwoordelijke.',
      'Voor de gegevens van je huurders, hun ouders of voogd en de plaatsbeschrijvingen ben jij als verhuurder de verwerkingsverantwoordelijke. KotStart verwerkt die gegevens alleen in jouw opdracht, als verwerker. De afspraken daarover staan in de verwerkersovereenkomst in onze voorwaarden.',
    ],
  },
  {
    title: 'Welke gegevens over verhuurders',
    bullets: [
      'Accountgegevens: e-mailadres, wachtwoord (alleen versleuteld opgeslagen), datum van registratie en laatste aanmelding, en welke versie van de voorwaarden je aanvaardde.',
      'Verhuurdersprofiel: naam, adres, telefoon, e-mailadres en IBAN, omdat die wettelijk in het huurcontract horen.',
      'Je panden en kamers met huurprijzen en kosten.',
      'Technische gegevens: een beperkt logboek van verstuurde e-mails (tijdstip en soort, maximaal 1 dag bewaard) om misbruik te voorkomen.',
    ],
  },
  {
    title: 'Welke gegevens over huurders (in opdracht van de verhuurder)',
    bullets: [
      'Identiteit en contact: naam, geboortedatum, e-mail, telefoon, domicilieadres, onderwijsinstelling en studentennummer. De geboortedatum is nodig om te weten of een ouder of voogd mee moet tekenen.',
      'Bij minderjarige huurders: naam en contactgegevens van een ouder of voogd.',
      'Een pasfoto als de verhuurder die toevoegt (niet verplicht).',
      'Het huurcontract, de handtekeningen en de plaatsbeschrijving met foto’s van de kamer.',
      'KotStart vraagt geen rijksregisternummer en geen gevoelige gegevens in de zin van artikel 9 AVG.',
    ],
  },
  {
    title: 'Waarom en op welke grond',
    bullets: [
      'Je account en de dienst leveren: uitvoering van de overeenkomst met jou (art. 6.1.b AVG).',
      'Huurcontract en plaatsbeschrijving opmaken: voor de verhuurder de uitvoering van de huurovereenkomst en de wettelijke verplichtingen uit het Vlaams Woninghuurdecreet (art. 6.1.b en 6.1.c AVG).',
      'Beveiliging en misbruikpreventie: ons gerechtvaardigd belang (art. 6.1.f AVG).',
      'Geanonimiseerde gebruikscijfers (bijvoorbeeld het aantal actieve accounts) om de dienst te verbeteren: ons gerechtvaardigd belang. Daarvoor gebruiken we alleen totalen, nooit inhoud van contracten of gegevens van huurders.',
      'We gebruiken je gegevens niet voor reclame, verkopen ze niet en maken geen profielen.',
    ],
  },
  {
    title: 'Met wie we gegevens delen',
    paragraphs: ['We werken met deze verwerkers, telkens met een verwerkersovereenkomst:'],
    bullets: [
      'Supabase: database, aanmelding en bestandsopslag. Servers in Frankfurt (Duitsland).',
      'Railway: hosting van de app. Servers in Amsterdam (Nederland).',
      'Resend: verzending van e-mails (contracten en links). Resend is een Amerikaans bedrijf; doorgifte buiten de EER gebeurt op basis van de standaardcontractbepalingen van de Europese Commissie. Resend bewaart verstuurde e-mails, met bijlage, een beperkte tijd in zijn eigen logboek.',
      'Google, alleen als je zelf kiest om met Google aan te melden.',
      'De Belgische gezondheidsindex halen we op bij Statbel. Daarbij worden geen persoonsgegevens gedeeld.',
    ],
  },
  {
    title: 'Hoelang we gegevens bewaren',
    bullets: [
      'Zolang je account bestaat. Verwijder je je account, dan wissen we meteen alle gegevens en bestanden uit onze productiedatabase. Kopieën in back-ups verdwijnen wanneer die back-ups volgens de vaste cyclus van onze hostingpartner worden overschreven.',
      `Delegatielinks voor een plaatsbeschrijving verlopen na 30 dagen. Een ingevulde plaatsbeschrijving die de verhuurder na ${UNREVIEWED_SUBMISSION_DAYS} dagen nog niet beoordeelde, wissen we automatisch. Een afgewezen inzending wissen we meteen.`,
      'Het logboek van verstuurde e-mails wissen we elke dag automatisch na 24 uur.',
      `Als verhuurder bepaal jij hoelang je huurcontracten en plaatsbeschrijvingen bijhoudt. Bewaar ze niet langer dan nodig: tot alle rechten en plichten uit de huur zijn afgehandeld, en niet langer dan ${TENANT_RETENTION_YEARS} jaar na het einde van de huur. KotStart toont je welke contracten die termijn voorbij zijn, zodat je ze kunt opruimen.`,
    ],
  },
  {
    title: 'Cookies en lokale opslag',
    paragraphs: [
      'KotStart plaatst geen tracking- of advertentiecookies. We gebruiken alleen lokale opslag in je browser die strikt nodig is: je aanmeldsessie en enkele voorkeuren (zoals je laatst gebruikte aanmeldmethode). Daarvoor is geen toestemming nodig.',
    ],
  },
  {
    title: 'Beveiliging',
    paragraphs: [
      'Gegevens gaan altijd versleuteld over het internet (HTTPS). In de database ziet elke verhuurder alleen zijn eigen gegevens (row level security). Foto’s en handtekeningen staan in afgeschermde opslag en zijn alleen bereikbaar via tijdelijke links. Merken we een datalek met risico voor jou, dan melden we dat binnen 72 uur aan de Gegevensbeschermingsautoriteit en verwittigen we de betrokken verhuurders zonder onnodige vertraging.',
    ],
  },
  {
    title: 'Je rechten',
    bullets: [
      'Inzage en overdraagbaarheid: download al je gegevens via Account › Mijn gegevens downloaden. Foto’s en handtekeningen zitten erbij als downloadlinks die 7 dagen geldig zijn.',
      'Verbetering: pas je gegevens aan in de app.',
      'Wissing: verwijder je account via Account › Account verwijderen.',
      `Beperking en bezwaar: stuur een mail naar ${contact}. We antwoorden binnen een maand.`,
      'Ben je huurder? Richt je dan eerst tot je verhuurder; die is verantwoordelijk voor jouw gegevens. We helpen de verhuurder om je verzoek te beantwoorden.',
      'Klacht: je kunt een klacht indienen bij de Gegevensbeschermingsautoriteit, Drukpersstraat 35, 1000 Brussel, www.gegevensbeschermingsautoriteit.be.',
    ],
  },
  {
    title: 'Wijzigingen',
    paragraphs: [`Passen we deze verklaring wezenlijk aan, dan laten we dat vooraf weten in de app of per e-mail. Versie van ${LEGAL_VERSION_LABEL}.`],
  },
]

export const TERMS_SECTIONS: LegalSection[] = [
  {
    title: 'Over deze voorwaarden',
    paragraphs: [
      `Deze voorwaarden gelden voor het gebruik van KotStart, uitgebaat door ${operatorValue(op.name)}, ${operatorValue(op.address)}, ondernemingsnummer ${operatorValue(op.enterpriseNumber)}, e-mail ${contact}. Door een account aan te maken aanvaard je deze voorwaarden.`,
    ],
  },
  {
    title: 'De dienst',
    bullets: [
      'KotStart helpt verhuurders van studentenkamers met huurcontracten, plaatsbeschrijvingen, huurindexatie, ondertekening en verzending per e-mail.',
      'KotStart is momenteel gratis. Komt er ooit een betalend aanbod, dan lees je de prijs en de voorwaarden vooraf, en kies je zelf of je verdergaat.',
      'We doen ons best om KotStart beschikbaar en foutloos te houden, maar kunnen geen ononderbroken werking garanderen. Onderhoud kondigen we waar mogelijk aan.',
    ],
  },
  {
    title: 'Jouw verantwoordelijkheid als verhuurder',
    bullets: [
      'Je vult juiste en volledige gegevens in en houdt je wachtwoord geheim.',
      'De modellen volgen het Vlaams Woninghuurdecreet, maar KotStart geeft geen juridisch advies. Jij blijft verantwoordelijk voor de inhoud van je contract en voor wettelijke stappen zoals de registratie van de huurovereenkomst en de waarborgregeling.',
      'Je informeert je huurders over de verwerking van hun gegevens. Je mag de link in onze privacyverklaring daarvoor gebruiken.',
      'Je gebruikt KotStart niet voor onwettige doeleinden en niet om anderen te hinderen.',
    ],
  },
  {
    title: 'Verwerkersovereenkomst (art. 28 AVG)',
    paragraphs: [
      'Voor de gegevens van je huurders ben jij verwerkingsverantwoordelijke en is KotStart verwerker. Deze bepalingen vormen samen de verwerkersovereenkomst tussen jou en ons:',
    ],
    bullets: [
      'Onderwerp en duur: het opmaken, bewaren en versturen van huurcontracten en plaatsbeschrijvingen, zolang je account bestaat.',
      'Gegevens en betrokkenen: identiteits- en contactgegevens, domicilieadres, onderwijsinstelling, foto’s, handtekeningen en gegevens over de staat van de kamer, van huurders en hun ouders of voogd.',
      'We verwerken de gegevens alleen volgens jouw instructies, zoals je die via de app geeft, tenzij de wet ons iets anders oplegt.',
      'Iedereen die bij ons toegang heeft tot de gegevens is tot geheimhouding verplicht.',
      'We nemen passende technische en organisatorische maatregelen (art. 32 AVG), zoals versleuteling tijdens transport, afscherming per verhuurder en afgeschermde bestandsopslag.',
      'Je geeft ons algemene toestemming om de subverwerkers uit de privacyverklaring in te schakelen. Een nieuwe subverwerker melden we vooraf; je kunt bezwaar maken en je account stopzetten.',
      'We helpen je bij verzoeken van betrokkenen en bij een gegevensbeschermingseffectbeoordeling waar dat redelijkerwijs kan.',
      'Een inbreuk op de beveiliging melden we je zonder onnodige vertraging, zodat jij je eigen meldplicht kunt nakomen.',
      'Bij het einde van de overeenkomst kun je al je gegevens downloaden. Daarna wissen we ze, tenzij de wet bewaring verplicht.',
      'We geven je de informatie die nodig is om aan te tonen dat we deze verplichtingen nakomen, en werken mee aan een redelijke audit.',
    ],
  },
  {
    title: 'Aansprakelijkheid',
    bullets: [
      'We zijn aansprakelijk voor schade door onze opzettelijke of zware fout. Voor andere fouten is onze aansprakelijkheid beperkt tot rechtstreekse schade, en niet voor gederfde winst of verlies van huurinkomsten.',
      'Ben je consument, dan doet niets in deze voorwaarden afbreuk aan de rechten die het consumentenrecht je geeft.',
    ],
  },
  {
    title: 'Stopzetten',
    bullets: [
      'Je kunt je account op elk moment zelf verwijderen via Account › Account verwijderen.',
      'Wij kunnen een account opschorten of beëindigen bij ernstige of herhaalde schending van deze voorwaarden, na een verwittiging als dat redelijk is.',
    ],
  },
  {
    title: 'Wijzigingen',
    paragraphs: ['Wezenlijke wijzigingen melden we minstens 30 dagen vooraf. Ga je niet akkoord, dan kun je je account verwijderen voor de wijziging ingaat.'],
  },
  {
    title: 'Toepasselijk recht',
    paragraphs: [
      `Het Belgisch recht is van toepassing. Geschillen behoren tot de bevoegdheid van de rechtbanken van het arrondissement van onze zetel; ben je consument, dan kun je ook terecht bij de rechter van je woonplaats. Versie van ${LEGAL_VERSION_LABEL}.`,
    ],
  },
]
