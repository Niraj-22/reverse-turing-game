import type { ReactNode } from 'react'

/** The question is the host's message: a large display line in a speech block with a hard tail. */
export function HostMessage({ children }: { children: ReactNode }) {
  return (
    <div className="relative mt-4 rounded-lg border-2 border-line bg-surface px-5 py-5 shadow-hard">
      <span aria-hidden="true" className="absolute -top-[11px] left-7 block size-5 rotate-45 border-t-2 border-l-2 border-line bg-surface" />
      <p className="type-heading relative text-[2rem] text-balance break-words sm:text-5xl">{children}</p>
    </div>
  )
}
