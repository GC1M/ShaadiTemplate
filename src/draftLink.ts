import { coupleNames, PAID, paidBy, paidFaces, unlock, unlocked } from './price'
import { api } from './site/api'
import type { Invite } from './types'
import { tag } from './utm'

// A card draft as a link, so a family can start on one device and finish on another: the invite without its photos and
// cut-out faces, deflated into the address's fragment (#draft=...), which browsers never send to a server. Photos stay behind; they
// would make the link far too long to send. "z" marks deflated text, "j" plain JSON from a browser without
// CompressionStream. A paid design's link also carries the Razorpay link id that paid for it (`paid`), so the card stays
// unlocked on the device that opens it, once the worker confirms that payment with Razorpay (only for a card with
// the paid card's couple names, price.ts NAMES). `faced`: the payment covered the family's own faces, which the link
// leaves out, so that device keeps the faces open until its first download with faces (price.ts fixNames).
const b64 = (bytes: Uint8Array) => {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const pipe = async (bytes: Uint8Array, t: CompressionStream | DecompressionStream) => new Uint8Array(await new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(t)).arrayBuffer())

export async function draftLink(invite: Invite) {
  const { photos: _photos, faces: _faces, ...rest } = invite
  const json = new TextEncoder().encode(JSON.stringify({ ...rest, paid: paidBy(invite), faced: paidFaces(invite) || undefined }))
  const z = typeof CompressionStream === 'function'
  return `${tag(`${location.origin}/`, 'whatsapp', 'share', 'draft_link')}#draft=${z ? 'z' : 'j'}${b64(z ? await pipe(json, new CompressionStream('deflate-raw')) : json)}`
}

let pending = ''
// Takes the draft off the address. land() calls it before analytics starts, so no report ever carries a family's names.
export function catchDraft() {
  if (!location.hash.startsWith('#draft=')) return
  pending = location.hash.slice(7)
  history.replaceState(null, '', location.pathname + location.search)
}

// The draft from the link this page was opened with, once; null if there was none or it is damaged (cut short in a
// message, say).
export async function takeDraft(): Promise<Invite | null> {
  const code = pending
  pending = ''
  if (!code) return null
  try {
    let bytes = unb64(code.slice(1))
    if (code[0] === 'z') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'))
    const { paid, faced, ...inv } = JSON.parse(new TextDecoder().decode(bytes))
    const kind = PAID[inv?.templateId]
    const names = kind && typeof paid === 'string' && inv.pages ? coupleNames(inv, false) : null
    if (kind && names && !unlocked(inv, kind))
      await api<{ paid: boolean }>('cards/paid', { method: 'POST', body: { id: paid, template: inv.templateId, kind } }).then(
        (r) => r.paid && unlock(inv.templateId, kind, `${paid}|${names}${faced ? '|f:*' : ''}`),
        () => {}, // not confirmed now: the download asks for the payment as usual
      )
    const ok = inv?.version === 2 && typeof inv.templateId === 'string' && Array.isArray(inv.pages) && inv.pages.length > 0 && inv.pages.every((p: { kind?: string }) => p?.kind === 'cover' || p?.kind === 'sections')
    return ok ? inv : null
  } catch {
    return null
  }
}
