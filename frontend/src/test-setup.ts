/// <reference types="node" />
// The isolated test environment lacks some web APIs that Node itself has. Supply them from Node.
import { ReadableStream, TransformStream, WritableStream } from 'node:stream/web'
import { TextDecoder, TextEncoder } from 'node:util'

const provided: Record<string, unknown> = { ReadableStream, TransformStream, WritableStream, TextDecoder, TextEncoder }
for (const [name, value] of Object.entries(provided)) {
  if (!(name in globalThis)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
}

// jsdom has no layout, scrolling or modal dialogs. These stand-ins let components that use them render.
if (typeof Element !== 'undefined') {
  Element.prototype.scrollTo ??= () => {}
  Element.prototype.scrollIntoView ??= () => {}
}
if (typeof HTMLDialogElement !== 'undefined') {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.show ??= function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
}

// Some Astryx components ask the browser's CSS helpers what it supports.
if (typeof globalThis.CSS === 'undefined') {
  Object.defineProperty(globalThis, 'CSS', {
    value: { supports: () => false, escape: (value: string) => value },
    configurable: true,
  })
}

// Parts of the app load on demand. In a cold test context the first import can take longer than
// testing-library's default second, which made a test fail one run in three.
import { configure } from '@testing-library/react'
configure({ asyncUtilTimeout: 6000 })

// A few DOM matchers, in place of a jest-dom dependency.
import { expect } from 'vitest'
expect.extend({
  toBeInTheDocument(el: Element | null) {
    return { pass: !!el && el.isConnected, message: () => 'expected element to be in the document' }
  },
  toHaveTextContent(el: Element, text: string | RegExp) {
    const got = el.textContent ?? ''
    return { pass: typeof text === 'string' ? got.includes(text) : text.test(got), message: () => `expected text "${got}" to match ${String(text)}` }
  },
  toHaveValue(el: HTMLInputElement, value: string) {
    return { pass: el.value === value, message: () => `expected value "${el.value}" to be "${value}"` }
  },
})
declare module 'vitest' {
  interface Assertion {
    toBeInTheDocument(): void
    toHaveTextContent(text: string | RegExp): void
    toHaveValue(value: string): void
  }
}
