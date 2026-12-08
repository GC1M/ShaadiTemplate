import type { Section } from '../types'
import type { Design } from './designs'
import type { Template } from '../templates'
import trPhoolonKiHaldi from './tr/phoolon-ki-haldi-invitation'

// Phoolon Ki Haldi Invitation, an animated English haldi invitation copied from the owner's video: a rose-petal pool
// with two pink elephants (the function's name typed over it for a while), the striped panel with its garlands, and
// at last the invitation card in its vine frame. Like the other video cards, the editor's preview plays the video with
// its words taken out and types them back in on cue (Motion video, motion.ts), so every word stays editable and
// translatable; stills and downloads are the video's last frame, the card, with the words typed on it. The pool's
// title is the page's first section, an intro box that shows only while the pool does.

const BASE = import.meta.env.BASE_URL
const src = (file: string) => `${BASE}templates/phoolon-ki-haldi/${file}`
const plum = '#6e2a4a'
const None = () => null
const design: Design = {
  id: 'phoolon-ki-haldi',
  sky: '#ece6dd',
  colors: { title: plum, heading: plum, text: plum, accent: plum, muted: plum },
  fonts: { title: '"Marcellus", serif', heading: '"Cormorant Garamond", serif', body: '"Libre Caslon Text", serif', names: '"Pinyon Script", cursive' },
  type: { body: 1, heading: 1, lists: 'left', script: 1.7 },
  Top: None,
  Bottom: None,
  safe: { story: { top: 0, bottom: 0, x: 34 }, print: { top: 0, bottom: 0, x: 28 } },
  pages: [
    {
      src: src('1.jpg'),
      top: 258,
      bottom: 208,
      x: [22, 22],
      head: 'lang',
      size: 1,
      gap: 1.1,
      print: { src: src('1-print.jpg'), top: 212, bottom: 160, size: 1 },
      motion: {
        video: src('1.mp4'),
        music: src('music.m4a'),
        // The title over the pool, typed from 8.3 s and gone as the stripes sweep in; then every block of the card in turn.
        start: [19.75, 19.7, 19.8, 19.55, 19.65, 19.9, 19.95],
        pace: [30, 35, 22, 40, 20, 28, 14],
        intro: [{ box: [100, 232, 340, 104], at: [8.3, 11.9] }],
      },
    },
  ],
}
export const designs: Design[] = [design]

const b = (body: string, size?: number, more: Partial<Section> = {}): Section => ({ heading: '', body, size, ...more })

export const templates: Template[] = [
  {
    id: 'phoolon-ki-haldi-invitation',
    name: 'Phoolon Ki Haldi Invitation',
    design: 'phoolon-ki-haldi',
    lang: 'en',
    event: 'haldi',
    symbol: 'floral',
    tr: trPhoolonKiHaldi,
    pages: [
      {
        title: 'Phoolon Ki Haldi',
        sections: [
          b('^^VARMALA^^\n&\n^^PHOOLON KI HALDI^^', 1.35, { face: 'title', ink: '#9a5774', leading: 1.2 }),
          b('^^BAHARON PHOOL BARSAO^^', 0.82, { spaced: '0.1em' }),
          b('~Varmala &~\n~Phoolon Ki Haldi~', 1, { leading: 1.55 }),
          b('Celebrating love in full bloom.', 0.78, { italic: true }),
          b('~Harika~\n&\n~Arjun~', 0.85, { leading: 1.6 }),
          b('Saturday, *22nd August 2026*\n*10:30 AM* onwards', 0.84, { leading: 1.4 }),
          b('Mahishmati Farmstays', 0.88),
          b('Dress Code:\nSunset Palette\nPink is reserved for the couple,\nkindly refrain', 0.8, { leading: 1.4 }),
        ],
      },
    ],
  },
]
