import type * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva('inline-flex items-center gap-1 whitespace-nowrap rounded-full border-2 px-3 py-0.5 text-sm font-bold', {
  variants: {
    variant: {
      default: 'border-line bg-surface text-foreground',
      accent: 'border-ink bg-paper text-ink',
      danger: 'border-ink bg-coral text-ink',
      low: 'border-line bg-surface text-muted-foreground',
    },
  },
  defaultVariants: { variant: 'default' },
})

function Badge({ className, variant, ...props }: React.ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge }
