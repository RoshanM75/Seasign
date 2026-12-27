import { type Artist, type Work, type Terms } from './model'

export const studios: Artist[] = [
  {
    id: 'studio-03',
    name: 'Studio 03',
    location: 'Penang, Malaysia',
    bio: 'A fictional print studio for exploring brushwork on cloth. The Tide series looks at how a single painted line changes direction as it folds.',
    demo: true,
  },
  {
    id: 'field-notes',
    name: 'Field Notes',
    location: 'Bandung, Indonesia',
    bio: 'A fictional colour workshop for the Ember collection. Small dots follow drawn contours across larger fields of colour.',
    demo: true,
  },
  {
    id: 'paper-garden',
    name: 'Paper Garden',
    location: 'Phnom Penh, Cambodia',
    bio: 'A fictional design account exploring the shapes left between blocks of printed colour.',
    demo: true,
  },
]
export function seed(currency: string): Work[] {
  return [
    [
      'tide',
      'Tide Study 03',
      'Brush painting',
      'Indigo',
      'Wave',
      'Tide',
      'Broad sweeps of indigo leave slivers of ivory between them. A fine persimmon edge traces the hem, so you can follow the turn of the fabric as it falls across the shoulder.',
    ],
    [
      'ember',
      'Ember Lines',
      'Dot painting',
      'Vermilion',
      'Contour',
      'Ember',
      'Trails of cream dots gather into islands on a red ground. Look for the small changes in their spacing where the lines turn.',
    ],
    [
      'grove',
      'Grove No. 2',
      'Block print',
      'Olive',
      'Leaves',
      'Garden',
      'Two greens overlap in loose, angular shapes. Between the edges, the yellow ground opens up like a path.',
    ],
    [
      'check',
      'Evening Check',
      'Brush painting',
      'Plum',
      'Check',
      'Tide',
      'Fine lines cross blocks of plum and apricot. This demonstration piece is for close looking only.',
    ],
  ].map(([id, title, technique, colour, motif, collection, story], i) => {
    const maker = studios[i % 3]
    const basic: Terms['allow'] = i === 3 ? [] : ['preview', 'placement', 'scale', 'repeat']
    if (i === 1 || i === 2) basic.push('rotate', 'recolour', 'share')
    const personal: Terms = {
      price: 2000,
      allow: basic,
      conditions: 'One private, non-resale study. Credit the maker. No manufacturing.',
    }
    const commercial: Terms = {
      price: [10000, 12500, 8500, 10000][i],
      allow: i === 3 ? [] : [...basic, 'commercial'],
      conditions: 'One approved design and territory. Credit on every label. No sublicensing.',
    }
    return {
      id,
      series: id,
      version: 1,
      maker,
      listed: true,
      study: true,
      currency,
      title,
      technique,
      colour,
      motif,
      story,
      origin: maker.location.split(', ')[1],
      collection,
      credit:
        title + ' — ' + maker.name + ', ' + maker.location + ' · ' + technique + ' (SEASIGN demo)',
      personal,
      commercial,
    }
  })
}
