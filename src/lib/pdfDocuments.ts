import type { Inspection, InspectionItem, InspectionMeterUnit, LandlordProfile, Property, Room, Student, Contract } from '../types'
import { formatAddress, formatResidence } from './residence'
import { formatBirthDate, formatEuroCents } from './format'
import { isMinor } from '../pages/wizard/types'
import { TENANT_RETENTION_YEARS } from './legal'

export interface ContractBundle {
  contract: Contract
  room: Room
  property: Property
  student: Student
  secondStudent?: Student
  inspection?: Inspection
  inspectionItems?: InspectionItem[]
  landlord?: LandlordProfile
  signatureDataUrl?: string
  landlordSignatureDataUrl?: string
  studentSignatureDataUrl?: string
  secondStudentSignatureDataUrl?: string
}

export interface InspectionDocumentItem {
  category: string
  itemName: string
  condition: string | null
  keyCount: number | null
  meterValue: number | null
  meterUnit: InspectionMeterUnit | null
  photoUrl: string | null
}

export interface InspectionDocumentData {
  title: string
  type: 'start' | 'end'
  createdAt?: string
  overviewPhotoUrls: string[]
  items: InspectionDocumentItem[]
  /** Identifies the goods and the parties; a plaatsbeschrijving without them proves nothing. */
  parties?: { property: Property; room: Room; landlord?: LandlordProfile; tenants: Student[] }
}

const CONDITION_LABEL: Record<string, string> = {
  good: 'Goed',
  moderate: 'Matig',
  bad: 'Slecht',
  unusable: 'Onbruikbaar',
}

function inspectionValueLabel(
  itemName: string,
  condition: string | null,
  keyCount: number | null | undefined,
  meterValue?: number | null,
  meterUnit?: string | null,
): string {
  if (meterValue != null) {
    return `${formatMeterValue(meterValue)} ${meterUnit ?? ''}`.trim()
  }

  if (itemName === 'Sleutels') {
    const count = keyCount ?? 0
    return `${count} ${count === 1 ? 'stuk' : 'stuks'}`
  }

  return condition ? (CONDITION_LABEL[condition] ?? condition) : ''
}

const ROOM_TYPE_LABEL: Record<Room['roomType'], string> = {
  studio: 'Studio',
  single: 'Enkelpersoonskamer',
  double: 'Tweepersoonskamer',
}

const MOCK_LANDLORD: LandlordProfile = {
  firstName: '',
  lastName: '',
  street: '',
  number: '',
  postalCode: '',
  city: '',
  phone: '',
  email: '',
  ibanCountry: 'BE',
  iban: '',
}

function formatLandlordName(landlord: LandlordProfile): string {
  const first = landlord.firstName.trim()
  const last = landlord.lastName.trim()
  if (!first && !last) return ''
  if (!first) return last
  if (!last) return first
  return `${last}, ${first}`
}

function formatIban(landlord: LandlordProfile): string {
  const rest = landlord.iban.trim()
  if (!rest) return ''
  return `${landlord.ibanCountry}${rest}`
}

/** Belgian notation: 12.345,6 */
export function formatMeterValue(value: number): string {
  return value.toLocaleString('nl-BE', { maximumFractionDigits: 3 })
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

function renderHuurderInfoBlock(person: Student, heading?: string): string {
  return `${heading ? `<p style="margin-top:8px;"><strong>${escapeHtml(heading)}</strong></p>` : ''}
<div class="field-row"><span class="field-label">Naam en voornamen:</span><span>${escapeHtml(person.lastName)}, ${escapeHtml(person.firstName)}</span></div>
<div class="field-row"><span class="field-label">Geboortedatum:</span><span>${escapeHtml(formatBirthDate(person.dateOfBirth))}</span></div>
${person.institution ? `<div class="field-row"><span class="field-label">Onderwijsinstelling:</span><span>${escapeHtml(person.institution)}</span></div>` : ''}
${person.faculty ? `<div class="field-row"><span class="field-label">Faculteit:</span><span>${escapeHtml(person.faculty)}</span></div>` : ''}
${person.studentNumber ? `<div class="field-row"><span class="field-label">Studentennummer:</span><span>${escapeHtml(person.studentNumber)}</span></div>` : ''}
${formatResidence(person) ? `<div class="field-row"><span class="field-label">Hoofdverblijf:</span><span>${escapeHtml(formatResidence(person))}</span></div>` : ''}
<div class="field-row"><span class="field-label">Telefoon / gsm:</span><span>${escapeHtml(person.phone)}</span></div>
<div class="field-row"><span class="field-label">E-mailadres:</span><span>${escapeHtml(person.email)}</span></div>
${person.guardianName && isMinor(person.dateOfBirth) ? `<div class="field-row"><span class="field-label">Minderjarig, vertegenwoordigd door:</span><span>${escapeHtml(person.guardianName)} (wettelijke vertegenwoordiger)</span></div>
${person.guardianEmail ? `<div class="field-row"><span class="field-label">E-mailadres vertegenwoordiger:</span><span>${escapeHtml(person.guardianEmail)}</span></div>` : ''}
${person.guardianPhone ? `<div class="field-row"><span class="field-label">Telefoon vertegenwoordiger:</span><span>${escapeHtml(person.guardianPhone)}</span></div>` : ''}` : ''}`
}

function schoolYearStartDate(schoolYear: string): string {
  const year = parseInt(schoolYear.split('–')[0].trim(), 10)
  if (isNaN(year)) return `september ${schoolYear}`
  const sep1 = new Date(year, 8, 1)
  const day = sep1.getDay()
  const daysToFirstMonday = day === 1 ? 0 : day === 0 ? 1 : 8 - day
  const thirdMonday = 1 + daysToFirstMonday + 14
  return `${thirdMonday} september ${year}`
}

function schoolYearEndDate(schoolYear: string): string {
  const endYear = parseInt(schoolYear.split('–')[1]?.trim() ?? '', 10)
  return isNaN(endYear) ? '30 juni' : `30 juni ${endYear}`
}

function formatDocumentDate(value: string | undefined): string {
  if (!value) return '_____ / _____ / _____'
  return new Date(value).toLocaleDateString('nl-BE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

/** Who signs for a tenant: the tenant, or for a minor their guardian. Shared by the signature screen and the PDF. */
export function signatoryFor(person: Student): { title: string; name: string; isGuardian: boolean } {
  const fullName = `${person.firstName} ${person.lastName}`
  if (person.guardianName && isMinor(person.dateOfBirth)) {
    return { title: `Handtekening wettelijke vertegenwoordiger van ${fullName}`, name: person.guardianName, isGuardian: true }
  }
  return { title: 'Handtekening huurder', name: fullName, isGuardian: false }
}

export function generateContractHtml(bundle: ContractBundle, options?: { isConcept?: boolean }): string {
  const isConceptDoc = options?.isConcept ?? false
  const {
    contract,
    room,
    property,
    student,
    secondStudent,
    signatureDataUrl,
    landlordSignatureDataUrl,
    studentSignatureDataUrl,
    secondStudentSignatureDataUrl,
  } = bundle
  const landlord = bundle.landlord ?? MOCK_LANDLORD
  const landlordSignature = landlordSignatureDataUrl ?? signatureDataUrl
  const effectiveMonthlyRent = contract.monthlyRent ?? room.monthlyRent
  const effectiveFixedCosts = contract.fixedCosts ?? room.fixedCosts
  const effectiveStudentTax = contract.studentTax ?? room.studentTax
  const totalMonthly = effectiveMonthlyRent + effectiveFixedCosts
  const startDate = schoolYearStartDate(contract.schoolYear)
  const endDate = schoolYearEndDate(contract.schoolYear)
  const signedDate = formatDocumentDate(contract.signedAt)
  const tenantSignatures = [
    { signatory: signatoryFor(student), image: studentSignatureDataUrl },
    ...(secondStudent ? [{ signatory: signatoryFor(secondStudent), image: secondStudentSignatureDataUrl }] : []),
  ]

  const contractCity = property.city.trim()
  const signingPlace = contractCity || '_____________________'
  const studentTaxAuthority = contractCity ? `Stad ${contractCity}` : 'de bevoegde gemeente'

  return `<!doctype html>
<html lang="nl">
<head>
  <meta charset="utf-8" />
  <title>Huurovereenkomst ${escapeHtml(student.firstName)} ${escapeHtml(student.lastName)}</title>
  <style>
    @media print { @page { size: A4; margin: 2cm; } button { display: none; } }
    /* No body padding: page margins are applied per-page by the print engine's
       @page rule and by html2pdf's margin option below — body padding would
       only show at the very top of page 1 and bottom of the last page. */
    /* Force grayscale text antialiasing: html2canvas captures the browser's
       subpixel/ClearType RGB antialiasing as literal pixel colours, which shows
       up as rainbow (blue/green/pink/purple) fringing behind every glyph once
       rasterised into the PDF. Grayscale AA blends glyphs with black/white only. */
    * { -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; text-rendering: optimizeLegibility; }
    /* html2pdf renders a clone of the app page; without this the app's gradient shows through the contract. */
    html, body { background: #fff !important; }
    body { margin: 0; padding: 0; font-family: Arial, sans-serif; font-size: 10pt; color: #000; line-height: 1.5; }
    h1 { font-size: 15pt; text-align: center; margin: 0 0 4px; page-break-inside: avoid; break-inside: avoid; }
    h2 { font-size: 11pt; text-align: center; margin: 0 0 6px; page-break-inside: avoid; break-inside: avoid; }
    .subtitle { text-align: center; font-size: 9pt; color: #444; margin-bottom: 20px; }
    .warning { border: 1px solid #000; padding: 10px 14px; font-size: 9pt; margin-bottom: 18px; page-break-inside: avoid; break-inside: avoid; }
    .field-row { display: flex; gap: 8px; margin: 2px 0; font-size: 9.5pt; page-break-inside: avoid; break-inside: avoid; }
    .field-label { min-width: 200px; color: #333; }
    article { margin-bottom: 10px; text-align: justify; page-break-inside: avoid; break-inside: avoid; }
    .art-title { font-weight: bold; }
    .sign-block { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 40px; page-break-inside: avoid; break-inside: avoid; }
    .sign-line { border-top: 1px solid #000; padding-top: 8px; font-size: 9pt; page-break-inside: avoid; break-inside: avoid; }
    .page-break { page-break-before: always; margin-top: 0; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 9.5pt; }
    th { background: #1e3a5f; color: #fff; padding: 7px 10px; text-align: left; }
    tr { page-break-inside: avoid; break-inside: avoid; }
  </style>
</head>
<body>

<h1>${isConceptDoc ? 'CONCEPT ' : ''}HUUROVEREENKOMST STUDENTENKAMER</h1>
<h2>ACADEMIEJAAR ${escapeHtml(contract.schoolYear)}</h2>
<p class="subtitle">Conform het Vlaams Woninghuurdecreet van 9 november 2018</p>

<div class="warning">
  <strong>BELANGRIJK — LEES VOOR ONDERTEKENING</strong><br/>
  Deze overeenkomst werd opgemaakt conform het Vlaams Woninghuurdecreet (9 november 2018).
  Eventuele wijzigingen moeten zichtbaar aangebracht en door beide partijen geparafeerd worden.
  Bepalingen in strijd met het decreet zijn niet rechtsgeldig. De verhuurder is verplicht
  deze overeenkomst binnen twee maanden na ondertekening gratis te laten registreren.
</div>

<p><strong>TUSSEN DE ONDERGETEKENDE PARTIJEN:</strong></p>

<p><strong>ENERZIJDS, de VERHUURDER:</strong></p>
<div class="field-row"><span class="field-label">Naam en voornaam:</span><span>${escapeHtml(formatLandlordName(landlord))}</span></div>
<div class="field-row"><span class="field-label">Adres:</span><span>${escapeHtml(formatAddress(landlord))}</span></div>
<div class="field-row"><span class="field-label">Telefoonnummer:</span><span>${escapeHtml(landlord.phone)}</span></div>
<div class="field-row"><span class="field-label">E-mailadres:</span><span>${escapeHtml(landlord.email)}</span></div>

<p style="margin-top:12px;"><strong>ANDERZIJDS, de ${secondStudent ? 'HUURDERS' : 'HUURDER'}:</strong></p>
${secondStudent
  ? renderHuurderInfoBlock(student, 'Huurder 1') + renderHuurderInfoBlock(secondStudent, 'Huurder 2')
  : renderHuurderInfoBlock(student)}

<p style="margin-top:14px;"><strong>Wordt overeengekomen wat volgt:</strong></p>

<article>
  <span class="art-title">Art. 1. BESCHRIJVING VAN HET GEHUURDE GOED</span><br/>
  De verhuurder geeft in huur een ${escapeHtml(ROOM_TYPE_LABEL[room.roomType].toLowerCase())}
  gelegen: <strong>${escapeHtml(formatAddress(property))}, kamer ${escapeHtml(room.roomNumber)}</strong>
  (${escapeHtml(property.name)}).<br/>
  Het gehuurde goed kan enkel gebruikt worden als studieverblijf. Het is de huurder niet
  toegestaan er zijn hoofdverblijf te nemen.
</article>

<article>
  <span class="art-title">Art. 2. INVENTARIS VAN HET GEHUURDE GOED</span><br/>
  De inventaris van het gehuurde goed wordt vastgelegd in een afzonderlijke, tegensprekelijke
  plaatsbeschrijving. Dat document wordt apart opgemaakt, ondertekend en geregistreerd.
</article>

<article>
  <span class="art-title">Art. 3. HUURPERIODE</span><br/>
  Het gehuurde goed wordt verhuurd voor academiejaar ${escapeHtml(contract.schoolYear)},
  van <strong>${escapeHtml(startDate)}</strong> tot en met <strong>${escapeHtml(endDate)}</strong>.
  De huurovereenkomst eindigt op ${escapeHtml(endDate)} zonder opzegging.
</article>

<article>
  <span class="art-title">Art. 4. HUURPRIJS EN KOSTEN</span><br/>
  De huurprijs bedraagt <strong>${formatEuroCents(effectiveMonthlyRent)} per maand</strong>.<br/>
  Vaste kosten per maand: ${formatEuroCents(effectiveFixedCosts)} (water, elektriciteit, verwarming en internet).<br/>
  Studentenbelasting (${escapeHtml(studentTaxAuthority)}): ${formatEuroCents(effectiveStudentTax)} per maand.<br/>
  <strong>Totaal maandelijkse betaling: ${formatEuroCents(totalMonthly)}</strong><br/>
  Conform art. 60 Vlaams Woninghuurdecreet dienen alle kosten en lasten verrekend te worden.
</article>

<article>
  <span class="art-title">Art. 5. BETALING</span><br/>
  ${formatEuroCents(totalMonthly)} wordt maandelijks betaald door overschrijving, uiterlijk binnen vijf
  kalenderdagen na de aanvang van de huurmaand.<br/>
  Bankrekeningnummer: <strong>${escapeHtml(formatIban(landlord))}</strong><br/>
  Op naam van: ${escapeHtml(formatLandlordName(landlord))}
</article>

<article>
  <span class="art-title">Art. 6. WAARBORG</span><br/>
  De huurwaarborg bedraagt <strong>${formatEuroCents(room.deposit)}</strong> (twee maanden huurprijs: 2 × ${formatEuroCents(effectiveMonthlyRent)})
  en wordt gestort op een geblokkeerde waarborgrekening op naam van de huurder vóór de aanvang van de huurperiode.
  De waarborg wordt vrijgemaakt binnen drie maanden nadat de huurder het goed verlaten heeft,
  tenzij de verhuurder de teruggave betwist bij aangetekende brief.
</article>

<article>
  <span class="art-title">Art. 7. BELASTING OP TWEEDE VERBLIJVEN</span><br/>
  De belasting op tweede verblijven is niet inbegrepen in de huurprijs en wordt door de huurder
  rechtstreeks verrekend. Het geldende studententarief van ${escapeHtml(studentTaxAuthority)} is van toepassing.
</article>

<article>
  <span class="art-title">Art. 8. BRANDVERZEKERING</span><br/>
  De verhuurder dekt in zijn brandverzekering de aansprakelijkheid van de huurder tegenover
  de verhuurder en derden. De huurder zorgt zelf voor de verzekering van zijn persoonlijke inboedel.
</article>

<article>
  <span class="art-title">Art. 9. PLAATSBESCHRIJVING</span><br/>
  Gedurende de eerste maand worden beide partijen verplicht een omstandige en tegensprekelijke
  beginplaatsbeschrijving op te maken. De plaatsbeschrijving wordt als afzonderlijk document
  bewaard en maakt geen inline onderdeel uit van dit contract-PDF.
</article>

<article>
  <span class="art-title">Art. 10. EINDE VAN DE OVEREENKOMST</span><br/>
  De huurovereenkomst eindigt op ${escapeHtml(endDate)} zonder opzegging. De huurder dient
  het goed volledig ontruimd te hebben en de sleutels terug te bezorgen op die datum.
</article>

<article>
  <span class="art-title">Art. 11. REGELING DERDE EXAMENPERIODE EN VAKANTIE</span><br/>
  Indien de huurder examens aflegt in de derde examenperiode, heeft hij het recht te
  beschikken over een gelijkwaardige kamer aan 1/4 van de maandelijkse betaling per
  begonnen week. Gebruik tijdens de zomervakantie is mogelijk mits uitdrukkelijk akkoord
  van de verhuurder aan dezelfde weekprijs.
</article>

<article>
  <span class="art-title">Art. 12. ONDERVERHUREN EN HUUROVERDRACHT</span><br/>
  De huurder heeft het recht zijn kamer onder te verhuren aan een andere student-huurder
  bij studie-uitwisseling of verplichte stage. In alle andere gevallen is schriftelijke
  toestemming van de verhuurder vereist.
</article>

<article>
  <span class="art-title">Art. 13. VOORTIJDIGE BEËINDIGING</span><br/>
  De huurder kan voortijdig beëindigen via schriftelijke opzegging conform art. 39 van het
  Vlaams Woninghuurdecreet. Bij opzegging minder dan drie maanden vóór de startdatum is een
  vergoeding van twee maanden huur (${formatEuroCents(effectiveMonthlyRent * 2)}) verschuldigd.
</article>

<article>
  <span class="art-title">Art. 14. ONDERHOUD, HERSTELLINGEN EN SCHADE</span><br/>
  Technisch onderhoud en herstellingen zijn ten laste van de verhuurder. De huurder is
  verantwoordelijk voor kleine herstellingen conform de lijst van het Vlaams Woninghuurdecreet.
</article>

<article>
  <span class="art-title">Art. 15. VEILIGHEIDSVOORSCHRIFTEN EN EPC</span><br/>
  De verhuurder verklaart dat het pand uitgerust is met rookmelders conform de Vlaamse regelgeving.
  De huurder staat in voor het onderhoud van de rookmelder in zijn kamer.
  De verhuurder overhandigt de brandveiligheidsvoorschriften aan de huurder.
</article>

<article>
  <span class="art-title">Art. 16. RUSTIG GENOT</span><br/>
  De verhuurder verbindt er zich toe het rustig genot te verzekeren. Hij heeft slechts
  toegang tot de kamer in geval van overmacht of mits toestemming van de huurder.
</article>

<article>
  <span class="art-title">Art. 17. COMFORT EN KWALITEITSNORMEN</span><br/>
  De kamer is in overeenstemming met de geldende kwaliteits- en veiligheidsnormen voor
  studentenkamers conform de Vlaamse Codex Wonen.
</article>

<article>
  <span class="art-title">Art. 18. REGISTRATIE</span><br/>
  De verhuurder is verplicht de huurovereenkomst en bijlagen te registreren binnen twee
  maanden na ondertekening. De registratie is gratis.
  Meer informatie: www.vlaanderen.be/studentenhuurovereenkomsten
</article>

<article>
  <span class="art-title">Art. 19. PERSOONSGEGEVENS</span><br/>
  De verhuurder, ${escapeHtml(formatLandlordName(landlord))}${landlord.email ? ` (${escapeHtml(landlord.email)})` : ''}, is
  verwerkingsverantwoordelijke voor de persoonsgegevens van de huurder en, bij een minderjarige huurder, van diens
  ouder of voogd. Het gaat om identiteits- en contactgegevens, geboortedatum, domicilieadres, onderwijsinstelling,
  handtekeningen en de plaatsbeschrijving met foto's. De geboortedatum is nodig om te bepalen of een ouder of voogd
  mee moet tekenen. De gegevens worden enkel gebruikt om deze huurovereenkomst op te maken, uit te voeren en te
  bewijzen, en om de wettelijke verplichtingen uit het Vlaams Woninghuurdecreet na te komen (art. 6.1.b en 6.1.c AVG).
  De verhuurder bewaart ze tot alle rechten en plichten uit de huur zijn afgehandeld, en niet langer dan
  ${TENANT_RETENTION_YEARS} jaar na het einde van de huur. De verhuurder gebruikt het platform KotStart als verwerker;
  de gegevens worden in de Europese Unie opgeslagen, e-mails gaan via een verzenddienst met de
  standaardcontractbepalingen van de Europese Commissie. De gegevens worden niet verkocht of voor reclame gebruikt. De huurder heeft
  recht op inzage, verbetering, wissing, beperking, bezwaar en overdraagbaarheid, via de verhuurder, en kan een
  klacht indienen bij de Gegevensbeschermingsautoriteit (www.gegevensbeschermingsautoriteit.be).
</article>

<article>
  <span class="art-title">Art. 20. SLOTBEPALINGEN</span><br/>
  Deze huurovereenkomst kan aangevuld worden met een huisreglement, op voorwaarde dat de
  huurder hiervan kennis had vóór ondertekening. De inhoud mag niet strijdig zijn met het
  Vlaams Woninghuurdecreet.
</article>

<p style="margin-top:20px;"><strong>ONDERTEKENING</strong><br/>
Opgemaakt te ${escapeHtml(signingPlace)}, in twee originelen. Elke partij erkent één exemplaar ontvangen te hebben.</p>

<div class="sign-block">
  <div class="sign-line">
    <strong>Handtekening verhuurder</strong><br/>
    ${landlordSignature ? `<img src="${escapeHtml(landlordSignature)}" alt="Handtekening verhuurder" style="max-height:70px;max-width:200px;display:block;margin:6px 0;" />` : '<br/><br/>'}
    Naam: ${escapeHtml(formatLandlordName(landlord))}<br/>
    Datum: ${escapeHtml(signedDate)}<br/>
    Plaats: ${escapeHtml(signingPlace)}
  </div>
  ${tenantSignatures.map(({ signatory, image }) => `<div class="sign-line">
    <strong>${escapeHtml(signatory.title)}</strong><br/>
    ${image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(signatory.title)}" style="max-height:70px;max-width:200px;display:block;margin:6px 0;" />` : '<br/><br/>'}
    Naam: ${escapeHtml(signatory.name)}<br/>
    Datum: ${escapeHtml(signedDate)}<br/>
    Plaats: _____________________
  </div>`).join('\n  ')}
</div>
</body>
</html>`
}

function openPrintableDocument(_title: string, html: string) {
  const printWindow = window.open('', '_blank')
  if (!printWindow) return

  printWindow.document.open()
  printWindow.document.write(html)
  printWindow.document.close()
  printWindow.focus()
  window.setTimeout(() => printWindow.print(), 250)
}

export function printContractDocument(bundle: ContractBundle) {
  openPrintableDocument(
    `Contract ${bundle.student.firstName} ${bundle.student.lastName}`,
    generateContractHtml(bundle),
  )
}

/**
 * Generates a PDF from the contract HTML and returns it as a base64 string.
 * Uses html2pdf.js (client-side, no server needed).
 */
export async function generateContractPdfBase64(bundle: ContractBundle, options?: { isConcept?: boolean }): Promise<string> {
  // Dynamically import to avoid SSR issues
  const html2pdf = (await import('html2pdf.js')).default

  const html = generateContractHtml(bundle, options)

  // Render the full HTML document inside a hidden, on-screen iframe. An off-screen
  // (-9999px) container or a bare <div> with innerHTML makes html2canvas capture a
  // blank page; an iframe keeps the <head> styles intact and gives html2canvas real,
  // positively-positioned content at A4 width (794px = A4 at 96dpi).
  const iframe = document.createElement('iframe')
  iframe.setAttribute('aria-hidden', 'true')
  iframe.style.cssText =
    'position:fixed;top:0;left:0;width:794px;height:1123px;border:0;opacity:0;pointer-events:none;z-index:-1;'
  document.body.appendChild(iframe)

  try {
    const doc = iframe.contentWindow!.document
    doc.open()
    doc.write(html)
    doc.close()

    // Wait for the iframe document (and its inline signature images) to be ready,
    // otherwise html2canvas can snapshot before layout/paint and produce a blank PDF.
    await new Promise<void>(resolve => {
      const finish = () => window.setTimeout(resolve, 250)
      if (doc.readyState === 'complete') finish()
      else iframe.contentWindow!.addEventListener('load', finish, { once: true })
    })

    const blob: Blob = await html2pdf()
      .set({
        // 20mm = 2cm on every side, applied per page (matches the print path's
        // @page margin). The body has no padding, so this is the only margin.
        margin: 20,
        filename: `huurovereenkomst_${bundle.student.firstName}_${bundle.student.lastName}.pdf`,
        // PNG (lossless) instead of JPEG: JPEG's chroma subsampling introduces
        // colour noise (greens/purples/pinks) at the sharp white/black edges of
        // text and margins — PNG keeps the background pure white and text pure black.
        // scale: 1 (not 2): html2pdf embeds one full-page PNG per page via
        // pdf.addImage. At scale 2 those rasters became large enough that the
        // resulting attachment intermittently broke the edge function (non-2xx)
        // and got bounced by recipient mail servers ("content not allowed").
        // scale 1 keeps the text crisp at A4 print size while quartering the
        // pixel count (and therefore the PNG/attachment size).
        image: { type: 'png' },
        html2canvas: { scale: 1, useCORS: true, backgroundColor: '#ffffff', windowWidth: 794 },
        // compress: deflates the page PNGs; without it jsPDF stores raw RGBA pixels (~9x larger, over the mail limit).
        // (`compress` works at runtime but is missing from html2pdf.js's .d.ts)
        ...({ jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait', compress: true } } as Record<string, unknown>),
        // Respect the document's page-break-inside CSS so html2pdf doesn't slice
        // a field row, article, or sign block in half across a page boundary.
        // (`pagebreak` is supported at runtime but missing from html2pdf.js's .d.ts)
        ...({ pagebreak: { mode: ['css', 'legacy'] } } as Record<string, unknown>),
      })
      // Pass the <html> root, not <body>: html2pdf clones only the element
      // handed to .from(), so <body> alone drops the <head>/<style> block —
      // the clone then renders with zero custom CSS (wrong fonts/margins, and
      // none of the page-break-inside rules above ever take effect).
      .from(doc.documentElement)
      .output('blob')

    // Convert blob to base64
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => {
        const result = reader.result as string
        // Strip the data URL prefix (e.g. "data:application/pdf;base64,")
        resolve(result.split(',')[1])
      }
      reader.onerror = reject
      reader.readAsDataURL(blob)
    })
  } finally {
    document.body.removeChild(iframe)
  }
}

export function generateInspectionHtml({ title, type, createdAt, overviewPhotoUrls, items, parties }: InspectionDocumentData): string {
  const row = (label: string, value: string) =>
    `<div style="display:flex;gap:8px;margin:2px 0;"><span style="min-width:150px;color:#333;">${escapeHtml(label)}</span><span>${escapeHtml(value)}</span></div>`
  const partiesBlock = parties
    ? `<section style="border:1px solid #000;padding:10px 14px;margin:12px 0 18px;">
        ${row('Gehuurd goed:', `${formatAddress(parties.property)}, kamer ${parties.room.roomNumber} (${parties.property.name})`)}
        ${parties.landlord ? row('Verhuurder:', `${parties.landlord.firstName} ${parties.landlord.lastName}`.trim()) : ''}
        ${parties.tenants
          .map((tenant, index) => {
            const signatory = signatoryFor(tenant)
            const label = parties.tenants.length > 1 ? `Huurder ${index + 1}:` : 'Huurder:'
            return row(label, `${tenant.firstName} ${tenant.lastName}`) +
              (signatory.isGuardian ? row('', `minderjarig, vertegenwoordigd door ${signatory.name}`) : '')
          })
          .join('')}
      </section>`
    : ''
  const signatureLines = [
    'Handtekening verhuurder',
    ...(parties?.tenants.length ? parties.tenants.map(tenant => `${signatoryFor(tenant).title} (${signatoryFor(tenant).name})`) : ['Handtekening huurder']),
  ]

  const grouped = items.reduce<Record<string, InspectionDocumentItem[]>>((acc, item) => {
    acc[item.category] = [...(acc[item.category] ?? []), item]
    return acc
  }, {})

  const overviewGallery = overviewPhotoUrls.length
    ? `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 0;">
        ${overviewPhotoUrls
          .map(url => `<img style="width:100%;height:160px;object-fit:cover;border-radius:6px;" src="${escapeHtml(url)}" alt="Overzichtsfoto" />`)
          .join('')}
      </div>`
    : ''

  const body = `
    <main style="font-family:Arial,sans-serif;font-size:10pt;color:#000;margin:2cm;">
      <h1 style="font-size:15pt;">${escapeHtml(title)}</h1>
      <p style="color:#444;">${type === 'start' ? 'Opgemaakt bij het begin van de huur' : 'Opgemaakt bij het einde van de huur'}, op ${new Date(createdAt ?? Date.now()).toLocaleDateString('nl-BE')}</p>
      ${partiesBlock}

      ${overviewGallery}

      ${Object.entries(grouped)
        .map(
          ([category, categoryItems]) => `
          <h2 style="font-size:11pt;margin:20px 0 6px;">${escapeHtml(category)}</h2>
          ${categoryItems
            .map(
              item => `
              <div style="border:1px solid #e2e8f0;border-radius:8px;padding:10px;margin-bottom:8px;">
                <div style="display:flex;justify-content:space-between;">
                  <span style="font-weight:bold;">${escapeHtml(item.itemName)}</span>
                  <span>${escapeHtml(inspectionValueLabel(item.itemName, item.condition, item.keyCount, item.meterValue, item.meterUnit))}</span>
                </div>
                ${item.photoUrl ? `<img style="width:100%;max-height:220px;object-fit:cover;margin-top:8px;border-radius:6px;" src="${escapeHtml(item.photoUrl)}" alt="${escapeHtml(item.itemName)}" />` : ''}
              </div>
            `,
            )
            .join('')}
        `,
        )
        .join('')}

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:40px;page-break-inside:avoid;">
        ${signatureLines.map(label => `<div style="border-top:1px solid #000;padding-top:8px;margin-top:40px;font-size:9pt;">${escapeHtml(label)}</div>`).join('')}
      </div>
    </main>`

  return `<!doctype html><html lang="nl"><head><meta charset="utf-8"/><title>${escapeHtml(title)}</title><style>html,body{background:#fff;}@media print{@page{size:A4;margin:2cm;}main{margin:0 !important;}button{display:none;}}</style></head><body>${body}</body></html>`
}

export function printInspectionDocument(data: InspectionDocumentData) {
  openPrintableDocument(data.title, generateInspectionHtml(data))
}
