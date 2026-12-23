import type { LocaleSchema } from '@panova/framework/locales'

declare module 'vue-i18n' {
  export interface DefineLocaleMessage extends LocaleSchema {}
}
