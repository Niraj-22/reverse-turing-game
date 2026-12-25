/** The oversized round numeral. The heading's real name is the sr-only text; the big numeral is decoration. */
export function RoundNumeral({ round, rounds, suffix, heading }: { round: number; rounds: number; suffix?: string; heading: (el: HTMLHeadingElement | null) => void }) {
  return (
    <h1 ref={heading} tabIndex={-1}>
      <span className="sr-only">Round {round} of {rounds}{suffix}</span>
      <span aria-hidden="true" className="block">
        <span className="block text-lg leading-none font-bold text-muted-foreground">Round</span>
        <span className="type-display block text-[6.5rem] leading-[0.85] sm:text-[8rem]">
          {round}
          <span className="text-4xl text-muted-foreground sm:text-5xl">/{rounds}</span>
          {suffix && <span className="ml-3 font-sans text-3xl font-bold tracking-normal text-muted-foreground sm:text-4xl">{suffix.replace(/^:\s*/, '')}</span>}
        </span>
      </span>
    </h1>
  )
}
