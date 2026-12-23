import type { PlaygroundLocaleSchema } from './zh-CN'

type PlaygroundRouteMessages = PlaygroundLocaleSchema['route']
type PlaygroundPageMessages = PlaygroundLocaleSchema['page']

declare module '@panova/framework/locales' {
  interface LocaleRouteSchema extends PlaygroundRouteMessages {}
  interface LocalePageSchema extends PlaygroundPageMessages {}
}
