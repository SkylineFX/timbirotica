/**
 * TEMPORARY (the owner's decision): remove after a few more merges to master.
 * A version without these redirects answers 404 for the old links, so keep
 * them until we no longer expect to roll back to one from before they were
 * added. After that, the old links answer 404.
 * Remove this file and its test, its use in server/api/products/[slug].get.ts
 * and the slug check in app/pages/c/[category]/[slug].vue.
 *
 * Product slugs that changed in December 2026, and the new ones. They are only
 * used when no product has the old slug, so this can go live before the slugs
 * change in the database.
 */
export const RENAMED_PRODUCT_SLUGS: Readonly<Record<string, string>> = {
  'agenda-a4-nedatata-albastru-2026-premier-ego': 'agenda-a4-nedatata-albastru-premier-ego',
  'agenda-a4-nedatata-gri-2026-premier-ego': 'agenda-a4-nedatata-gri-premier-ego',
  'agenda-a4-nedatata-neagra-2026-premier-ego': 'agenda-a4-nedatata-neagra-premier-ego',
  'agenda-a4-nedatata-portocalie-2026-premier-ego': 'agenda-a4-nedatata-portocalie-premier-ego',
  'agenda-a4-nedatata-rosie-2026-premier-ego': 'agenda-a4-nedatata-rosie-premier-ego',
  'agenda-a4-saptamanala-albastru-petrol-2026-lux-ego':
    'agenda-a4-saptamanala-albastru-petrol-lux-ego',
  'agenda-a4-saptamanala-albastru-petrol-texturat-2026-lux-ego':
    'agenda-a4-saptamanala-albastru-petrol-texturat-lux-ego',
  'agenda-a4-saptamanala-neagra-texturata-2026-lux-ego':
    'agenda-a4-saptamanala-neagra-texturata-lux-ego',
  'agenda-a4-saptamanala-rosie-2026-lux-ego': 'agenda-a4-saptamanala-rosie-lux-ego',
  'agenda-a4-saptamanala-rosie-texturata-2026-lux-ego':
    'agenda-a4-saptamanala-rosie-texturata-lux-ego',
  'agenda-a4-saptamanala-verde-texturat-2026-lux-ego':
    'agenda-a4-saptamanala-verde-texturat-lux-ego',
  'agenda-a5-saptamanala-albastra-2026-avantaj-ego': 'agenda-a5-saptamanala-albastra-avantaj-ego',
  'agenda-a5-saptamanala-rosie-2026-avantaj-ego': 'agenda-a5-saptamanala-rosie-avantaj-ego',
  'agenda-a5-zilnica-albastra-2026-basic-ego': 'agenda-a5-zilnica-albastra-basic-ego',
  'agenda-a5-zilnica-albastru-2026-office-ego': 'agenda-a5-zilnica-albastru-office-ego',
  'agenda-a5-zilnica-albastru-petrol-texturat-2026-basic-ego':
    'agenda-a5-zilnica-albastru-petrol-texturat-basic-ego',
  'agenda-a5-zilnica-bordo-2026-basic-ego': 'agenda-a5-zilnica-bordo-basic-ego',
  'agenda-a5-zilnica-maro-2026-office-ego': 'agenda-a5-zilnica-maro-office-ego',
  'agenda-a5-zilnica-neagra-2026-basic-ego': 'agenda-a5-zilnica-neagra-basic-ego',
  'agenda-a5-zilnica-rosie-texturata-2026-basic-ego': 'agenda-a5-zilnica-rosie-texturata-basic-ego',
  'agenda-a5-zilnica-rosu-2026-office-ego': 'agenda-a5-zilnica-rosu-office-ego',
  'agenda-a5-zilnica-verde-2026-basic-ego': 'agenda-a5-zilnica-verde-basic-ego',
  'planner-birou-30-x-10-albastru-2026-hartie-ivory-bref-ego':
    'planner-birou-30-x-10-albastru-hartie-ivory-bref-ego',
  'planner-birou-30-x-10-maro-2026-hartie-ivory-bref-ego':
    'planner-birou-30-x-10-maro-hartie-ivory-bref-ego',
  'planner-birou-30-x-10-rosu-2026-hartie-ivory-bref-ego':
    'planner-birou-30-x-10-rosu-hartie-ivory-bref-ego',
  'planner-birou-30-x-10-verde-2026-hartie-ivory-bref-ego':
    'planner-birou-30-x-10-verde-hartie-ivory-bref-ego'
}

/** The new slug of a renamed product, or undefined for any other slug. */
export const newProductSlug = (slug: string): string | undefined =>
  Object.hasOwn(RENAMED_PRODUCT_SLUGS, slug) ? RENAMED_PRODUCT_SLUGS[slug] : undefined
