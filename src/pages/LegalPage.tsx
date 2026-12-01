import { Link } from 'react-router-dom'
import { isOperatorComplete, LEGAL_VERSION_LABEL, PRIVACY_SECTIONS, TERMS_SECTIONS } from '../lib/legal'

const DOCS = {
  privacy: { title: 'Privacyverklaring', sections: PRIVACY_SECTIONS, other: { to: '/voorwaarden', label: 'Voorwaarden' } },
  voorwaarden: { title: 'Gebruiksvoorwaarden', sections: TERMS_SECTIONS, other: { to: '/privacy', label: 'Privacyverklaring' } },
}

/** Public page: privacy statement or terms. Standalone, like the other public routes. */
export default function LegalPage({ doc }: { doc: keyof typeof DOCS }) {
  const { title, sections, other } = DOCS[doc]
  return (
    <main className="mx-auto max-w-2xl px-5 pb-16 pt-[calc(env(safe-area-inset-top)+2rem)]">
      <Link to="/login" className="inline-flex min-h-11 items-center text-sm font-semibold text-accent-dark hover:underline">
        ← KotStart
      </Link>
      <article className="glass mt-3 rounded-3xl p-6 sm:p-8">
        <h1 className="text-3xl font-bold text-slate-900">{title}</h1>
        <p className="mt-1 text-sm text-slate-500">Versie van {LEGAL_VERSION_LABEL}</p>
        {!isOperatorComplete && (
          <p role="note" className="mt-4 rounded-xl bg-amber-50 px-3 py-2.5 text-sm font-semibold text-amber-800">
            Concept: de gegevens van de uitbater worden nog aangevuld.
          </p>
        )}
        {sections.map(section => (
          <section key={section.title} className="mt-7">
            <h2 className="text-lg font-bold text-slate-900">{section.title}</h2>
            {section.paragraphs?.map(text => (
              <p key={text} className="mt-2 text-[15px] leading-relaxed text-slate-700">{text}</p>
            ))}
            {section.bullets && (
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-slate-700">
                {section.bullets.map(text => <li key={text}>{text}</li>)}
              </ul>
            )}
          </section>
        ))}
      </article>
      <p className="mt-4 text-center text-sm">
        <Link to={other.to} className="inline-flex min-h-11 items-center font-semibold text-accent-dark hover:underline">{other.label}</Link>
      </p>
    </main>
  )
}
