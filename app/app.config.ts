// Every button, whatever its colour or variant, shows a 2 px focus outline with
// a gap. Its colour (ink, 3:1 or more) is set for every element in
// app/assets/main.css, because Nuxt UI's own is its colour at 25%.
const allColors = ['primary', 'secondary', 'success', 'info', 'warning', 'error', 'neutral']
const allVariants = ['solid', 'outline', 'soft', 'subtle', 'ghost', 'link']
const focusOutline = 'focus-visible:outline-2 focus-visible:outline-offset-2'

export default defineAppConfig({
  ui: {
    // The shop's colours (app/assets/main.css): the orange and the warm grey.
    colors: {
      primary: 'brand',
      neutral: 'paper'
    },
    button: {
      compoundVariants: [
        {
          color: allColors,
          variant: allVariants,
          class: focusOutline
        },
        // The main action: a darker orange on hover rather than Nuxt UI's
        // paler one (white text would drop below 4.5:1), a subtle tactile press
        // on click/tap, and grey when disabled so it reads as unavailable.
        {
          color: 'primary',
          variant: 'solid',
          class:
            'transition-[color,background-color,border-color,scale] duration-150 ease-[var(--motion-ease-out)] hover:bg-primary-700 active:scale-[0.97] active:bg-primary-700 disabled:bg-accented disabled:text-muted disabled:opacity-100 disabled:active:scale-100 aria-disabled:bg-accented aria-disabled:text-muted aria-disabled:opacity-100 aria-disabled:active:scale-100 motion-reduce:active:scale-100'
        }
      ]
    },
    // The close button of the panels (cart, favorites, the phone menu) and of
    // the pop-ups (the checkout's saved addresses, the account's forms): a 44 px
    // target, like the shop's other buttons on phones.
    slideover: {
      slots: {
        close: 'absolute top-2.5 end-2.5 size-11 justify-center'
      }
    },
    modal: {
      slots: {
        close: 'absolute top-2.5 end-2.5 size-11 justify-center'
      }
    },
    breadcrumb: {
      slots: {
        list: 'flex-nowrap overflow-hidden',
        item: 'shrink-0 last:min-w-0 last:shrink',
        separator: 'shrink-0',
        separatorIcon: 'size-4'
      }
    },
    toast: {
      slots: {
        root: 'rounded-sm border border-default bg-white px-4 py-3 shadow-md ring-0',
        title: 'text-sm font-medium text-highlighted',
        // Pulled in by its padding, so the X lines up with the first line of text.
        close: '-my-1 p-1 text-muted hover:text-highlighted'
      }
    }
  }
})
