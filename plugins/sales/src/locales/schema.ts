import type { SalesLocaleSchema } from './zh-CN'

type SalesCommonEntityMessages = SalesLocaleSchema['common']['entity']

type SalesCommonEntityBatchMessages = SalesLocaleSchema['common']['entityBatch']

type SalesRouteMessages = SalesLocaleSchema['route']

type SalesMenuButtonMessages = SalesLocaleSchema['menuButton']

type SalesPageMessages = SalesLocaleSchema['page']

declare module '@panova/framework/locales' {
  interface LocaleCommonEntitySchema extends SalesCommonEntityMessages {}
  interface LocaleCommonEntityBatchSchema extends SalesCommonEntityBatchMessages {}
  interface LocaleRouteSchema extends SalesRouteMessages {}
  interface LocaleMenuButtonSchema extends SalesMenuButtonMessages {}
  interface LocalePageSchema extends SalesPageMessages {}
}
