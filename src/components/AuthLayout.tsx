import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

// One frame for every sign-in screen: the room photo top to bottom, the logo, and the controls low in thumb reach.
export default function AuthLayout({ heading, carded, children, footer }: {
  heading: string
  // Forms and messages sit on the frosted card so they stay readable; bare buttons float on the photo with the heading hidden.
  carded: boolean
  children?: ReactNode
  // Lines under the card; the plain voorwaarden/privacy links when left out.
  footer?: ReactNode
}) {
  return (
    <div className="relative min-h-[100dvh] overflow-hidden">
      {/* Wide screens: a blurred copy of the room fills the whole viewport, so the portrait art never leaves bare edges. */}
      <img
        src="/art/login-room.webp"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden h-full w-full scale-110 object-cover object-[50%_30%] opacity-70 blur-2xl sm:block"
      />
      {/* The room fills the page top to bottom; on wide screens its sides fade into the blurred copy. */}
      <div className="pointer-events-none absolute inset-0 mx-auto sm:max-w-4xl sm:[mask-image:linear-gradient(to_right,transparent,#000_22%,#000_78%,transparent)] sm:portrait:max-w-none sm:portrait:[mask-image:none]">
        <img
          src="/art/login-room.webp"
          alt=""
          width={720}
          height={964}
          className="h-full w-full object-cover object-[50%_35%]"
        />
      </div>
      {/* Soft light veil behind the logo and buttons, so they read well on the photo. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-white/85 via-white/50 to-transparent" />

      <main
        className="relative mx-auto flex min-h-[100dvh] w-full max-w-sm flex-col px-5"
        style={{ paddingTop: 'max(1.25rem, env(safe-area-inset-top))', paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
      >
        <div className="flex-1" />

        <section className={carded ? 'glass rounded-3xl p-5 sm:p-6' : ''}>
          <div className={`flex items-center justify-center gap-2 ${carded ? 'mb-5' : 'mb-8'}`}>
            <img src="/favicon.svg" alt="" width={30} height={30} className="h-[30px] w-[30px]" />
            <span className="text-[28px] font-bold tracking-tight text-slate-900">KotStart</span>
          </div>
          <h1 className={carded ? 'mb-1 text-xl font-bold tracking-tight text-slate-900' : 'sr-only'}>{heading}</h1>
          {children}
        </section>

        {footer ?? (
          <p className="mt-3 text-center text-xs text-slate-500">
            <Link to="/voorwaarden" className="inline-flex min-h-11 items-center underline-offset-2 hover:underline">Voorwaarden</Link>
            <span aria-hidden="true" className="mx-2">·</span>
            <Link to="/privacy" className="inline-flex min-h-11 items-center underline-offset-2 hover:underline">Privacyverklaring</Link>
          </p>
        )}
      </main>
    </div>
  )
}

const PILL_BASE =
  'relative flex min-h-[3.25rem] w-full items-center justify-center gap-3 rounded-full text-[15px] transition active:scale-[0.99] disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
export const AUTH_PRIMARY_BUTTON = `${PILL_BASE} bg-gradient-to-b from-accent to-accent-dark font-bold text-white shadow-[0_6px_20px_-6px_rgba(79,70,229,0.6)] hover:brightness-110`
export const AUTH_WHITE_BUTTON = `${PILL_BASE} bg-white font-semibold text-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.35)] hover:shadow-[0_8px_24px_-8px_rgba(15,23,42,0.45)]`
export const AUTH_SOFT_BUTTON = `${PILL_BASE} bg-slate-900/[0.06] font-semibold text-slate-800 ring-1 ring-inset ring-slate-900/10 backdrop-blur hover:bg-slate-900/10`
// text-base (16px) keeps iOS from zooming in on focus.
export const AUTH_INPUT = 'min-h-12 rounded-xl border border-slate-200 bg-white/90 px-3.5 text-base text-slate-900 outline-none transition focus:border-accent focus:ring-4 focus:ring-accent/25'
export const AUTH_ERROR = 'rounded-xl bg-red-50 px-3 py-2.5 text-sm font-semibold text-red-700'
export const AUTH_SUCCESS = 'rounded-xl bg-green-50 px-3 py-2.5 text-sm font-semibold text-green-800'
