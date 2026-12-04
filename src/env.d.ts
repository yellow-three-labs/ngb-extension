/// <reference types="vite/client" />
/// <reference types="chrome" />

declare module '@alpinejs/csp' {
  interface AlpineInstance {
    data(name: string, callback: () => Record<string, unknown>): void
    start(): void
  }
  const Alpine: AlpineInstance
  export default Alpine
}

declare module '*.css' {
  const css: string
  export default css
}
