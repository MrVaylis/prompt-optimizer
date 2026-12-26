import 'vue-i18n'

type LocalizedStringSchema<T> = T extends string ? string : { [Key in keyof T]: LocalizedStringSchema<T[Key]> }
type MessageSchema = LocalizedStringSchema<typeof import('../i18n/locales/ru-RU').default>

declare module 'vue-i18n' {
  export interface DefineLocaleMessage extends MessageSchema {}
  export function useI18n(): {
    t: (key: string, ...args: unknown[]) => string;
    locale: import('vue').Ref<string>;
  }
} 
