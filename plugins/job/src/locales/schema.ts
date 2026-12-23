import type { JobLocaleSchema } from './zh-CN'

type JobRouteSystemMessages = JobLocaleSchema['route']['system']
type JobMenuButtonMessages = JobLocaleSchema['menuButton']
type JobPageMessages = JobLocaleSchema['page']

declare module '@panova/framework/locales' {
  interface LocaleRouteSystemSchema extends JobRouteSystemMessages {}
  interface LocaleMenuButtonSchema extends JobMenuButtonMessages {}
  interface LocalePageSchema extends JobPageMessages {}
}
