import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

/** A grey placeholder bar; pulses unless the user prefers reduced motion. */
export function SkeletonBar({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('rounded-md bg-slate-200/80 motion-safe:animate-pulse', className)} />
}

/** Announces the loading state to screen readers while the placeholders show the page's shape. */
function LoadingRegion({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="status" aria-live="polite" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  )
}

/** Rows shaped like the dashboard student list: name, room, three action buttons. */
export function SkeletonRows({ label, count = 5 }: { label: string; count?: number }) {
  return (
    <LoadingRegion label={label}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex items-center justify-between border-b border-slate-200/55 px-4 py-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            <SkeletonBar className={cn('h-3.5', index % 2 ? 'w-36' : 'w-44')} />
            <SkeletonBar className="h-3 w-12 md:hidden" />
          </div>
          <SkeletonBar className="mr-4 hidden h-3.5 w-10 md:block" />
          <div className="flex w-[136px] justify-end gap-1.5">
            {[0, 1, 2].map(button => <SkeletonBar key={button} className="h-9 w-9 rounded-xl" />)}
          </div>
        </div>
      ))}
    </LoadingRegion>
  )
}

/** Cards shaped like the property overview. */
export function SkeletonCards({ label, count = 2 }: { label: string; count?: number }) {
  return (
    <LoadingRegion label={label} className="grid gap-4 sm:grid-cols-2">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="rounded-2xl border border-white/70 bg-white/45 p-4">
          <div className="flex justify-between">
            <SkeletonBar className="h-9 w-9 rounded-xl" />
            <SkeletonBar className="h-6 w-20 rounded-full" />
          </div>
          <SkeletonBar className="mt-4 h-5 w-32" />
          <SkeletonBar className="mt-2 h-3.5 w-48" />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <SkeletonBar className="h-14 rounded-xl" />
            <SkeletonBar className="h-14 rounded-xl" />
          </div>
        </div>
      ))}
    </LoadingRegion>
  )
}

/** A detail page: title, subtitle and a few content blocks. */
export function SkeletonDetail({ label }: { label: string }) {
  return (
    <LoadingRegion label={label} className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4">
      <div className="rounded-2xl border border-white/70 bg-white/45 p-4">
        <SkeletonBar className="h-6 w-48" />
        <SkeletonBar className="mt-2 h-3.5 w-32" />
      </div>
      {[0, 1, 2].map(block => (
        <div key={block} className="space-y-2.5 rounded-2xl border border-white/70 bg-white/45 p-4">
          <SkeletonBar className="h-3.5 w-24" />
          <SkeletonBar className="h-10 w-full rounded-xl" />
          <SkeletonBar className="h-10 w-full rounded-xl" />
        </div>
      ))}
    </LoadingRegion>
  )
}
