// Nuxt UI 4.13 marks a focused solid button only with a pale halo, about 1.3:1
// against white, where WCAG asks for 3:1. These bring back the full-strength
// outline with a gap. They cover the two colors the app uses for solid buttons.
const solidFocus = 'focus-visible:outline-2 focus-visible:outline-offset-2'

export default defineAppConfig({
  ui: {
    button: {
      compoundVariants: [
        {
          color: 'primary',
          variant: 'solid',
          class: `${solidFocus} focus-visible:outline-primary`
        },
        {
          color: 'neutral',
          variant: 'solid',
          class: `${solidFocus} focus-visible:outline-inverted`
        }
      ]
    }
  }
})
