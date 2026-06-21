import 'hono'

declare module 'hono' {
  interface Env {
    Variables: {
      requestId: string
    }
  }
}
