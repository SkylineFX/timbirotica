import { ro } from '@nuxt/ui/locale'
import { stripDiacriticsDeep } from '~~/shared/utils/diacritics'

// Nuxt UI's own labels (a panel's close button, the quantity steppers, the
// carousel dots, the breadcrumb), read by screen readers and shown in empty
// tables: Romanian, without diacritics like the rest of the shop. Without a
// locale they were English ("Close", "Increment", "Go to slide 1").
export const uiLocale = { ...ro, messages: stripDiacriticsDeep(ro.messages) }
