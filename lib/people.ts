/** The demo is public, so a booking takes one of these invented names and never free text. */
export const CUSTOMERS = [
  'Amara Quill',
  'Benedikt Osei',
  'Clio Hartmann',
  'Dario Fenn',
  'Elke Moreau',
  'Farid Lindqvist',
  'Greta Sallow',
  'Hugo Brandt',
] as const;

/** Real keys would be secret. These two open invented shops, so the page simply holds them. */
export const DEMO_SHOPS = [
  { slug: 'pell-street-clocks', name: 'Pell Street Clocks', ownerKey: 'demo-key-clocks' },
  { slug: 'marrow-lane-dogs', name: 'Marrow Lane Dogs', ownerKey: 'demo-key-dogs' },
] as const;

export type DemoShop = (typeof DEMO_SHOPS)[number];
