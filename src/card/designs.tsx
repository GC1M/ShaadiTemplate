import type { Motion } from './motion'
import type { FC } from 'react'
import type { Lang } from '../types'
import { designs as batchD } from './designs-d'
import { designs as batchE } from './designs-e'
import { designs as batchF } from './designs-f'
import { designs as batchG } from './designs-g'
import { designs as batchK } from './designs-k'
import { designs as batchL } from './designs-l'
import { designs as batchM } from './designs-m'
import { designs as batchN } from './designs-n'
import { designs as batchO } from './designs-o'
import { designs as batchP } from './designs-p'
import { designs as batchQ } from './designs-q'
import { designs as batchR } from './designs-r'
import { designs as batchS } from './designs-s'
import { designs as batchT } from './designs-t'
import { designs as batchU } from './designs-u'
import { designs as batchV1 } from './designs-v1'
import { designs as batchV2 } from './designs-v2'
import { designs as batchV3 } from './designs-v3'
import { designs as batchV4 } from './designs-v4'
import { designs as batchV5 } from './designs-v5'
import { designs as batchV6 } from './designs-v6'
import { designs as batchV7 } from './designs-v7'
import { designs as batchV8 } from './designs-v8'
import { designs as batchV9 } from './designs-v9'
import { designs as batchW1 } from './designs-w1'
import { designs as batchW2 } from './designs-w2'
import { designs as batchW3 } from './designs-w3'
import { designs as batchW5 } from './designs-w5'
import { designs as batchW4 } from './designs-w4'
import { designs as batchH } from './designs-h'
import { designs as batchI } from './designs-i'
import { designs as batchJ } from './designs-j'

// A face on the artwork: [x, y, width, tilt, box], the midpoint of the eyes and the cheek-to-cheek width in px (story
// px, or the print art's own 540 x 756 px), tilt in degrees, and which of the sample's FACE boxes it shows (0 if left out).
export type FacePos = [number, number, number, number, number?]
// The box a face is kept in (card/faces.ts): FACE.w x FACE.h px, upright, eyes level at FACE.eye, cheek to cheek
// FACE.cheek px.
// fade: where a face fades out at its box's edges, in % of its width (x) and height (y): well below the chin, where the
// neck meets the body. (Card.tsx masks it so; video.ts draws it so.)
export const FACE = { w: 420, h: 540, eye: [210, 278], cheek: 210, fade: { x: [5, 95], y: [4, 84] } } as const
// A page whose couple are photo heads the family can swap their own faces onto (card/faces.ts), bride first, then groom.
// still and print: where each sample face sits on the still page and on its print art. sample: per person, the
// sample's face in a row of FACE boxes (the still, the print art, then each expression in the video), with where a
// face may go under each; marks: a JSON file of every box's points (faces.ts MARKS). video: each face through the
// page's video, [frame, bride, groom] at every frame it moves or changes expression, `fps` frames a second, and the
// couple's fade in, [delay, duration] ms. All of it is measured by scripts/faces.py.
export type Faces = {
  still: FacePos[]
  print: FacePos[]
  sample: string[]
  marks: string
  ink?: boolean // a drawn couple: their faces are drawn into the card's ink-and-wash style, hair and headwear stay the sample's
  video?: { fps: number; fade: [number, number]; track: [number, FacePos, FacePos][] }
}

export interface Design {
  id: string
  sky: string // CSS background of the whole card
  colors: { title: string; heading: string; text: string; accent: string; muted: string; names?: string } // names default to heading
  fonts: { title: string; heading: string; body: string; names: string } // Latin faces
  script?: Partial<Record<Lang, { title: string; body: string }>> // replaces the app-wide face for a script
  tracking?: string // letter-spacing for body text
  // Type sizes in em, where a design departs from the defaults (body .88, heading 1.05, names 1.95, RSVP heading .95).
  // script: size of ~words~ set inside a line (a script "the" between capitals); faceTracking: letter-spacing of
  // blocks in the title face (Section face).
  type?: { body?: number; heading?: number; names?: number; rsvpHeading?: number; plainDate?: boolean; lists?: 'left' | 'right'; grow?: number; title?: number; script?: number; faceTracking?: string }
  // Cover pieces a design draws in its own artwork instead (its hero replaces the small emblem and the flourish rule).
  cover?: { emblem?: false; flourish?: false }
  chip?: string // background of {{words}} in text (a boxed date)
  // CSS text-shadow on all text: letterpress on paper, a soft lift on velvet.
  press?: string
  // Cut-outs from the artwork, w in em. couple sits between the names, swirl-l/-r flank the RSVP heading;
  // any of them can be placed in text as [[name]].
  ornaments?: Ornaments
  Top: FC // full-width top decoration, natural height
  Bottom: FC // 540 x 340 scene anchored to the bottom (print crops its sky)
  Overlay?: FC<{ h: number }> // full-card frame, h in 540-wide units
  // Full-bleed 1080x1920 artwork, one per page (cycled), replacing Top/Bottom/Overlay.
  // top/bottom are the text-free band in 540x960 story px; print crops the image to 5:7.
  // head: the image already prints the page title, symbol and invocation, so the card leaves them out.
  // size: starting text size for that page, before shrinking to fit (pages differ in density).
  // head 'lang': the page images carry no title, the template's own sample places its cut-out title in the text,
  // so titles are left out only in that language. colors: this page's ink where it differs (a dark page in a light set).
  // gap: space between text blocks in em (default .55); spread: blocks share out the band's spare height evenly
  // (a print-shaped page stretched to 9:16, whose text was spaced down the whole page). x: left/right text margin in % of width where the page's
  // frame is off-centre. cols: up to this many headed sections share a row. photo: a see-through window in the
  // artwork, [x, y, w, h] in story px, filled with the couple's own photo (or the sample src) under the art; fade: the photo melts into the page at
  // its bottom instead of ending on a hard edge. plain: the same artwork with its painted words (title, invocation) removed,
  // used in every language but the template's own, with its own text band top; the page title is then typed.
  pages?: {
    src: string
    top: number
    bottom: number
    head?: boolean | 'lang'
    size?: number
    colors?: Partial<Design['colors']>
    gap?: number
    spread?: boolean
    x?: [number, number]
    cols?: number
    photo?: { box: [number, number, number, number]; src: string; fade?: boolean }
    // windows: several see-through photo windows on one page, each with its own photo (src is the sample's). key: where
    // the family's photo for it is kept in Invite.photos (a key shared by two pages shows one photo on both); label:
    // what the editor calls it. boxes: the page's first sections each in a fixed box [x, y, w, h] in story px, all
    // showing at once (a label beside a photo), where the page's text band would put them in a column.
    windows?: { box: [number, number, number, number]; src: string; key: number; label?: string }[]
    // stickers: photos set on top of the page's artwork (a cut-out of a person with a white edge, a snapshot stuck on), each
    // in a box [x, y, w, h] in story px, with the sample's own cut-out in src. The family's photo takes its place as a
    // sticker-framed rectangle (same key as a window: where it is kept in Invite.photos; one key may sit in several
    // boxes, so one photo shows in each). die: the family's cut-out gets the samples' die-cut edge painted in (faces.ts dieCut). at: seconds into the page's video it appears and, if given, goes (a sticker with
    // no end stays, and is the one the still shows); without a video it only shows when it has no end.
    stickers?: { box: [number, number, number, number]; src: string; key: number; label?: string; at?: [number, number?]; die?: boolean }[]
    boxes?: [number, number, number, number][]
    // faces: the couple's faces, which the family can swap for their own photos (Faces).
    faces?: Faces
    // plain head: the plain art paints no title either (only its painted signs differ), so the title stays left out.
    plain?: { src: string; top: number; head?: 'lang'; motion?: Motion; print?: NonNullable<Design['pages']>[number]['print'] }
    // print: the page's own 5:7 artwork (540x756 px) and text band, used whole in the print shape instead of cropping the 9:16 one.
    print?: { src: string; top: number; bottom: number; x?: [number, number]; size?: number; spread?: boolean; lead?: { box: [number, number, number, number] }; windows?: NonNullable<Design['pages']>[number]['windows']; stickers?: NonNullable<Design['pages']>[number]['stickers']; boxes?: [number, number, number, number][] }
    // lead: the first section in its own box [x, y, w, h] in story px (a title inside a painted frame), centred and fitted alone.
    lead?: { box: [number, number, number, number] }
    // motion: the page plays like the licensed video it was built from, in the editor's preview (see motion.ts).
    motion?: Motion
  }[]
  // Text safe area in px, per format (story 540x960, print 450x630).
  safe: { story: Box; print: Box }
}
type Box = { top: number; bottom: number; x: number }
// Cut-outs for [[name]] in text, w in em. lang: the cut-out carries words painted in that language, so in any other
// language it is swapped for plain (the same piece without the words, if there is one) and the words typed after the
// | in [[name|words]] are shown instead: over the plain piece, or under or above it (at).
// ink: words written over the piece in this colour, in the text's own weight and without a shadow (a date in a heart).
// stack: typed words standing in for the lettering go one word to a line, as the painted ones are stacked.
// svg: the piece's own markup, set into the card so motion.ts can draw it stroke by stroke (src is then empty).
export type Ornament = { src: string; svg?: string; w: number; lang?: Lang; plain?: string; at?: 'below' | 'above'; ink?: string; stack?: boolean }
export type Ornaments = Record<string, Ornament>

export const DESIGNS: Record<string, Design> = Object.fromEntries(
  [...batchD, ...batchE, ...batchF, ...batchG, ...batchH, ...batchI, ...batchJ, ...batchK, ...batchL, ...batchM, ...batchN, ...batchO, ...batchP, ...batchQ, ...batchR, ...batchS, ...batchT, ...batchU, ...batchV1, ...batchV2, ...batchV3, ...batchV4, ...batchV5, ...batchV6, ...batchV7, ...batchV8, ...batchV9, ...batchW1, ...batchW2, ...batchW3, ...batchW4, ...batchW5].map((d) => [d.id, d]),
)

