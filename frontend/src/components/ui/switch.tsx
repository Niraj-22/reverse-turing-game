import type * as React from 'react'
import { Switch as SwitchPrimitive } from 'radix-ui'
import { cn } from '@/lib/utils'

function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        'peer inline-flex h-8 w-14 shrink-0 items-center rounded-full border-2 border-field bg-surface-2 outline-none transition-colors data-[state=checked]:border-ink data-[state=checked]:bg-paper',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="pointer-events-none block size-5 translate-x-1 rounded-full bg-muted-foreground transition-transform data-[state=checked]:translate-x-[28px] data-[state=checked]:bg-ink" />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
