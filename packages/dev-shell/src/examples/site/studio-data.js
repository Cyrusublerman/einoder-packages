export const STUDIO = {
  title: 'Harbour Ceramics',
  footer: 'Open Thursday to Sunday',
  collections: [
    { id: 'bowls', title: 'Bowls', blurb: 'Wheel-thrown stoneware, ash and celadon glazes', layout: 'grid',
      items: [{ label: 'Ash bowl' }, { label: 'Celadon bowl' }, { label: 'Tea bowl' }] },
    { id: 'tiles', title: 'Tiles', layout: 'masonry',
      items: [0.75, 1, 1.5, 0.66, 1.33, 1, 0.8].map((aspect, i) => ({ label: `Tile ${i + 1}`, aspect })) },
    { id: 'studio', title: 'Studio', layout: 'grid', items: [{ label: 'Kiln' }, { label: 'Wheel room' }] },
  ],
};
