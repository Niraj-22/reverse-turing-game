import type * as React from 'react'
import { Slot } from 'radix-ui'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

/** Chunky: 2px border, hard offset shadow, and a press that moves the button 2px into it. */
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md border-2 text-base font-bold transition-[transform,box-shadow,background-color] duration-75 outline-none select-none active:translate-x-0.5 active:translate-y-0.5 active:shadow-hard-sm disabled:pointer-events-none disabled:opacity-45 disabled:shadow-none [&_svg]:pointer-events-none [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: 'border-ink bg-primary text-primary-foreground shadow-hard hover:bg-white',
        secondary: 'border-line bg-secondary text-secondary-foreground shadow-hard hover:border-paper',
        outline: 'border-line bg-surface text-foreground shadow-hard hover:border-paper',
        danger: 'border-ink bg-coral text-ink shadow-hard hover:brightness-105',
        ghost: 'border-transparent hover:bg-surface-2',
      },
      size: { default: 'h-11 px-5', sm: 'h-11 px-4 text-sm', lg: 'h-14 px-7 text-lg', icon: 'size-11' },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

type Props = React.ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }

function Button({ className, variant, size, asChild = false, ...props }: Props) {
  const Comp = asChild ? Slot.Root : 'button'
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />
}

export { Button, buttonVariants }
