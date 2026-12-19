import { Volume2, ArrowDown, ArrowLeft, ArrowUp, Check, ChevronRight, Clapperboard, Eye, SpellCheck, Pencil, X, FileDown, ImagePlus, ImageDown, Link2, Loader2, Plus, TriangleAlert, RotateCcw, Share2, Sparkles, Trash2 } from 'lucide-react'
import { flushSync } from 'react-dom'
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import { Wordmark } from './Hero'
import { play, stop } from './card/motion'
import { CardPage, PHOTO_FIT, SIZES, paintedHead, photoStyle, windowsOf } from './card/Card'
import { boxes } from './boxes'
import { DESIGNS } from './card/designs'
import { DATE_FORMATS, formatDate, type DateFormat } from './dates'
import { LANGS, SAMPLES } from './i18n'
import { SAMPLE_NAMES } from './card/sampleNames'
import { CITIES, cityNames, cityOf, setCity } from './cities'
import { keepEdits, samplePages, sectionsPage, stripIds, templateById, typedCover } from './templates'
import { TransliterateInput } from './transliterate'
import { fromPlain, toPlain } from './card/plain'
import { LANG_IDS, type CoverPage, type FontScale, type Format, type Invite, type Lang, type Page, type Photo, type SectionsPage } from './types'
import { Modal, modalLink, modalPrimary, modalTitle, ScaledCard, Segmented, useSplit } from './ui'
import { IN_APP as inApp, paid as gaPaid, track } from './analytics'
import { openPhoto } from './photo'
import { draftLink } from './draftLink'
import { API, api, liveLink } from './site/api'
import { tag } from './utm'
import { SONGS, useClipPlayer, youTubeClip } from './site/music'
import { CardPriceMark, OfferBanner } from './OfferBanner'
import { BUNDLE_PRICE, fixSet, setOther, setWaits, cardCouple, cardCover, checkoutJs, CREDIT_OFF, CURRENCY, MARK_PRICE, markLocked, cardPrice, cardValue, setOf, DESIGN_PRICE, coupleNames, facesFixed as fixedFaces, fixedBoxes, fixNames, forgetFriendCode, friendCode, hasCredit, keepNames, keepPremiumCode, NAMES, owes, PAID, PENDING, premiumCode, price, recheck, RUPEES, setCredit, TZ, unlock, unlocked, WHATSAPP, WORDS, type PaidKind } from './price'

// replaced: this browser's own card of the design, set aside when a draft link opened over it (App.tsx); offered
// back until onReplaced closes the note.
type Props = { invite: Invite; setInvite: Dispatch<SetStateAction<Invite | null>>; onBack: () => void; replaced?: Invite | null; onReplaced?: () => void }

// Instagram, Facebook and Android app browsers (inApp) often drop downloads and have no share menu; the family is told
// how out. iPhones save a download to the Files app, where families never look, and Safari drops all but the first of
// several downloads from one tap: there the images go through the share menu, whose "Save Images" puts them in Photos.
const ios = typeof navigator !== 'undefined' && (/iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1))

// The couple's published wedding website, if this browser made one (site/SiteEditor.tsx keeps it), for the card's QR code.
function ownSite() {
  try {
    const d = JSON.parse(localStorage.getItem('sitedraft') ?? 'null')
    return d?.key && d.slug ? liveLink(d.slug) : ''
  } catch {
    return ''
  }
}

// The visitor's time zone decides the currency of made-for-you prices (price.ts) and which Amazon store is linked.
// Amazon links stay India-only (INDIA).
const INDIA = /^Asia\/(Kolkata|Calcutta)$/.test(TZ)
// What families buy to print the card, on their own country's Amazon (affiliate tags shaaditemplat-21 / -20). Only
// India and the US: elsewhere (Canada and Latin America included) neither store ships well, so no link.
const US = /^(America\/(New_York|Chicago|Denver|Phoenix|Los_Angeles|Anchorage|Juneau|Sitka|Nome|Adak|Yakutat|Metlakatla|Boise|Detroit|Menominee|Indiana\/.+|Kentucky\/.+|North_Dakota\/.+)|Pacific\/Honolulu)$/.test(TZ)
const SHOP = INDIA
  ? { store: 'amazon.in', envelopes: 'https://www.amazon.in/dp/B0DG573K7Z?tag=shaaditemplat-21', paper: 'https://www.amazon.in/dp/B07YNPFLG1?tag=shaaditemplat-21' }
  : US
    ? { store: 'amazon.com', envelopes: 'https://www.amazon.com/s?k=A7+envelopes+5x7+ivory+invitation&tag=shaaditemplat-20', paper: 'https://www.amazon.com/s?k=5x7+cardstock+110lb+inkjet&tag=shaaditemplat-20' }
    : null
// The website's home page with the couple's names, offered after a download (loaded then, with the site's styles).
const SitePeek = lazy(() => import('./site/Websites').then((m) => ({ default: m.SitePeek })))

// A chai tip after a download, India only until Razorpay approves international cards. It opens our Razorpay Payment
// Page (UPI, cards, netbanking; receipts say ShaadiTemplate). worker/src/index.ts mails the same link.
const CHAI_URL = 'https://rzp.io/rzp/2831rlG'

// The shopping line after a PDF download, in the card's language: [before, envelopes, and, card paper, after]. The
// commission note stays in every language (Amazon requires the disclosure).
const SHOP_LINE: Record<Lang, [string, string, string, string, string]> = {
  en: ['', 'Envelopes', ' and ', 'card paper', ' on Amazon. We may earn a small commission.'],
  hi: ['', 'लिफ़ाफ़े', ' और ', 'कार्ड पेपर', ' Amazon पर। इससे हमें थोड़ा कमीशन मिल सकता है।'],
  mr: ['', 'लिफाफे', ' आणि ', 'कार्ड पेपर', ' Amazon वर. यातून आम्हाला थोडे कमिशन मिळू शकते.'],
  gu: ['', 'કવર', ' અને ', 'કાર્ડ પેપર', ' Amazon પર. આમાંથી અમને થોડું કમિશન મળી શકે છે.'],
  pa: ['', 'ਲਿਫ਼ਾਫ਼ੇ', ' ਅਤੇ ', 'ਕਾਰਡ ਪੇਪਰ', ' Amazon ਉੱਤੇ। ਇਸ ਤੋਂ ਸਾਨੂੰ ਥੋੜ੍ਹਾ ਕਮਿਸ਼ਨ ਮਿਲ ਸਕਦਾ ਹੈ।'],
  ta: ['Amazon-இல் ', 'உறைகள்', ' மற்றும் ', 'அட்டைத் தாள்', '. இதன் மூலம் எங்களுக்குச் சிறிய கமிஷன் கிடைக்கலாம்.'],
}
const inputCls = 'mt-1.5 w-full rounded-md border border-wine/20 bg-paper px-3.5 py-2.5 text-base outline-none transition-colors hover:border-wine/40 focus:border-wine focus:ring-2 focus:ring-zari/40'

export default function Editor({ invite, setInvite, onBack, replaced, onReplaced }: Props) {
  const t = templateById(invite.templateId)
  // The design's own soundtrack, the video download's music unless the family picks another (invite.music).
  const ownMusic = DESIGNS[t.design].pages?.find((p) => p.motion?.music)?.motion?.music
  // A YouTube song can't go inside the video file: Send carries its link instead.
  const songLink = invite.music && youTubeClip(invite.music) ? invite.music : ''
  const [current, setCurrent] = useState(invite.pages[0]?.id)
  const [zoom, setZoom] = useState<'fit' | '100'>('fit')
  const [phonetic, setPhonetic] = useState(true)
  const [busy, setBusy] = useState<'' | 'png' | 'pdf' | 'share' | 'video' | 'preview'>('')
  const [toast, setToast] = useState('')
  // After a download, a small panel says where the file went and what to do next.
  // photos: the images went through the share menu (iPhone). ready: made, waiting for a tap to open the share menu.
  const [saved, setSaved] = useState<'' | 'png' | 'pdf' | 'photos' | 'ready'>('')
  // The made-for-you offer after a paid unlock: due from the confirmed payment (or code) until the first download has
  // finished (the saved note), shown once per design (see offerDue).
  const [mfyOffer, setMfyOffer] = useState(false)
  useEffect(() => {
    if (!saved) return setMfyOffer(false)
    if (saved === 'ready' || !offerDue(invite.templateId)) return
    setMfyOffer(true)
    track('mfy_offer_shown', { template: invite.templateId })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved])
  // The images last made, kept until the card changes, so "Send" in the panel shares them at once (a tap's permission
  // to share runs out while a long card is being made).
  const made = useRef<File[] | null>(null)
  useEffect(() => {
    made.current = null
  }, [invite])
  const shareFiles = (files: File[], text: boolean) =>
    navigator.share({ files, title: 'Wedding invitation', ...(text && (credit || songLink) && { text: [songLink && `Our song: ${songLink}`, credit && `Made free at ${creditLink('share')}`].filter(Boolean).join('\n') }) }).then(
      () => 'done' as const,
      (e) => {
        // A second tap while the share menu is already open: the first menu is still the family's to use.
        if (e.name === 'AbortError' || (e.name === 'InvalidStateError' && /already in progress/i.test(e.message))) return 'cancel' as const
        if (e.name === 'NotAllowedError') return 'blocked' as const
        throw e
      },
    )
  // While the files are made, which page is being drawn: a long kankotri takes a while on a phone.
  const [progress, setProgress] = useState('')
  const step = (i: number, n: number) => n > 1 && setProgress(`Making page ${i} of ${n}`)
  // Both names typed on the card: the website offer shows them on a site's home page instead of a plain link.
  const peek = useMemo(() => (saved ? cardCouple(invite) : null), [saved, invite])
  const fromCard = !!saved && (!!peek || !!typedCover(invite))
  // Deleting a page or section, or resetting the words, happens at once and can be undone for a few seconds
  // (no confirm(): some in-app browsers never show it).
  const [undo, setUndo] = useState<{ label: string; pages: Page[]; current?: string } | null>(null)
  const remember = (label: string) => setUndo({ label, pages: invite.pages, current })
  useEffect(() => {
    if (!undo) return
    const id = setTimeout(() => setUndo(null), 8000)
    return () => clearTimeout(id)
  }, [undo])
  const exportRef = useRef<HTMLDivElement>(null)
  const previewRef = useRef<HTMLDivElement>(null)
  const formRef = useRef<HTMLElement>(null)
  const headRef = useRef<HTMLElement>(null)
  // A click on the card's words: the box they come from gets the cursor, at the end of the clicked line. Runs after
  // the click's page is in the form.
  // line: the clicked line's words, found in the box where they can be; caret: where that line starts otherwise.
  const [jump, setJump] = useState<{ field: string; caret: number; line: string } | null>(null)
  useEffect(() => {
    if (!jump) return
    setJump(null)
    const box = formRef.current?.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[data-field="${jump.field}"] :is(input, textarea)`)
    // Artwork with no box of its own: to the page's words, as a tap on the page does.
    if (!box) return void (stacked() && formRef.current?.scrollIntoView({ behavior: 'smooth' }))
    const found = jump.line ? box.value.indexOf(jump.line) : -1
    const end = box.value.indexOf('\n', found >= 0 ? found : Math.min(jump.caret, box.value.length))
    box.focus({ preventScroll: true })
    box.setSelectionRange(end < 0 ? box.value.length : end, end < 0 ? box.value.length : end)
    box.closest('[data-field]')!.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [jump])
  const asideRef = useRef<HTMLElement>(null)
  const split = useSplit('card')
  // Phones stack the preview under the form; a floating button jumps to it while it's out of view.
  const [previewSeen, setPreviewSeen] = useState(false)
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setPreviewSeen(e.isIntersecting))
    io.observe(asideRef.current!)
    return () => io.disconnect()
  }, [])
  // Sticky preview clears the velvet download header (and the offer banner via --offer-banner-h).
  useEffect(() => {
    const el = headRef.current
    if (!el) return
    const sync = () => document.documentElement.style.setProperty('--editor-header-h', `${el.offsetHeight}px`)
    sync()
    const ro = new ResizeObserver(sync)
    ro.observe(el)
    return () => {
      ro.disconnect()
      document.documentElement.style.removeProperty('--editor-header-h')
    }
  }, [])
  const stacked = () => !matchMedia('(min-width: 1024px)').matches
  // Where the family was in the form when they tapped Preview, so "Back to editing" returns them there.
  const editY = useRef<number | null>(null)
  const backToEditing = () => {
    if (editY.current === null) formRef.current?.scrollIntoView({ behavior: 'smooth' })
    else window.scrollTo({ top: editY.current, behavior: 'smooth' })
  }

  const page = invite.pages.find((p) => p.id === current) ?? invite.pages[0]
  const index = invite.pages.indexOf(page)
  const head = paintedHead(invite, page)
  // Only boxes whose words the card shows (boxes.ts).
  const shown = new Set(boxes(invite, page))
  const { w, h } = SIZES[invite.format]
  const L = invite.lang
  // Painted designs with a photo window on this page: index of the design page the photo belongs to.
  const artPages = DESIGNS[t.design].pages
  const artIndex = artPages ? index % artPages.length : -1
  // The photo windows on this page, each with its own photo (key: where it is kept in invite.photos).
  // Stickers (Design pages stickers) count here once per key, however many boxes show the photo.
  const photoSlots = [
    ...windowsOf(artPages?.[artIndex], artIndex).map((w) => ({ ...w, sticker: false })),
    ...(artPages?.[artIndex]?.stickers ?? []).filter((v, i, all) => all.findIndex((o) => o.key === v.key) === i).map((v) => ({ ...v, sticker: true })),
  ]
  const fitOf = (key: number) => ({ ...PHOTO_FIT, ...invite.photos?.[key] })
  const setFit = (key: number, f: Photo) => setInvite((i) => i && { ...i, photos: { ...i.photos, [key]: f } })
  const [cuttingPhoto, setCuttingPhoto] = useState(-1)
  const pickPhoto = async (key: number, file?: File, sticker?: boolean, die?: boolean) => {
    if (!file) return
    try {
      // A sticker photo is the person cut out of it, so only they show on the card (card/faces.ts).
      if (sticker) {
        setCuttingPhoto(key)
        try {
          const url = await import('./card/faces').then((m) => m.cutOut(file, 720, die))
          setFit(key, { ...PHOTO_FIT, src: url, cut: true, ...(die && { edge: true }) })
          track('photo_upload', { template: invite.templateId })
          return
        } catch (e) {
          if (String(e).includes('unreadable-photo') || String(e).includes('no-canvas')) throw e
          setToast(String(e).includes('no-person') ? 'Could not find a person in that photo, so it is used as it is. A photo with the person clearly in it cuts out best.' : 'Could not cut the person out of that photo, so it is used as it is. Check your connection and try again to have it cut out.')
        } finally {
          setCuttingPhoto(-1)
        }
      }
      const url = await shrinkPhoto(file)
      setFit(key, { ...PHOTO_FIT, y: 30, src: url })
      track('photo_upload', { template: invite.templateId })
    } catch {
      setToast('This phone could not open that photo (it may be a HEIC or a very large photo). Take a screenshot of it and upload the screenshot.')
    }
  }
  // Designs whose couple are photo heads (Shehar Sketch): the family's own faces, put on the couple's in this browser (card/faces.ts).
  const faceSlots = artPages?.[artIndex]?.faces
  // The photo last picked for each person (this visit only), whether their own hair is on the card from it, and their
  // open-mouthed photo for the surprised face in the video, if they added one.
  const [picked, setPicked] = useState<Record<number, { file: File; own: boolean; surprised?: File }>>({})
  const [cutting, setCutting] = useState(-1)
  // hair: their own hair or headwear (true) or the sample's (false); left out, their own when the photo shows it whole.
  const pickFace = async (i: number, file?: File, hair?: boolean, surprised?: File) => {
    if (!file) return
    setCutting(i)
    try {
      const [{ swapFace }, marks] = await Promise.all([import('./card/faces'), fetch(faceSlots!.marks).then((r) => r.json())])
      const { url, small, turned, own, tone } = await swapFace(file, faceSlots!.sample[i], marks[i], hair, surprised, faceSlots!.ink)
      set({ faces: { ...invite.faces, [i]: url }, tones: { ...invite.tones, [i]: tone } })
      setPicked((p) => ({ ...p, [i]: { file, own, surprised } }))
      if (turned) setToast('That face is turned to one side, so it may look stretched. A photo looking straight at the camera fits best.')
      else if (small) setToast('That face is small in the photo, so it may look soft on the card. A closer photo will be sharper.')
      track('face_upload', { template: invite.templateId, surprised: surprised ? 1 : 0 })
    } catch (e) {
      const why = String(e)
      // (A surprised photo's errors start "surprised-": the toast and the event are about that photo.)
      const bad = why.includes('surprised-') && surprised ? surprised : file
      const that = bad === surprised ? 'that surprised photo' : 'that photo'
      track('face_failed', { template: invite.templateId, error: why.slice(0, 100), type: bad.type || bad.name.split('.').pop() || '?', mb: Math.round(bad.size / 1e6) })
      setToast(
        why.includes('surprised-turned')
          ? 'The face in that surprised photo is turned away. Please use one looking straight at the camera.'
          : why.includes('surprised-cut')
            ? "That surprised photo cuts off the top of your head. Use one that shows your whole head, or switch to the sample's hair."
            : why.includes('no-face')
              ? `Could not find a face in ${that}. Try a clear photo looking at the camera.`
              : why.includes('many-faces')
                ? `${that[0].toUpperCase()}${that.slice(1)} has more than one face. Please use a photo of just this person.`
                : why.includes('unreadable-photo') || why.includes('no-canvas')
                  ? `This phone could not open ${that} (it may be a HEIC or a very large photo). Take a screenshot of it and upload the screenshot.`
                  : 'Something went wrong with that photo. Please try again, or try another photo.',
      )
    } finally {
      setCutting(-1)
    }
  }
  const resetFace = (i: number) => {
    const { [i]: _gone, ...rest } = invite.faces ?? {}
    const { [i]: _tone, ...tones } = invite.tones ?? {}
    set({ faces: rest, tones })
  }
  const resetPhoto = (key: number) => {
    const { [key]: _gone, ...rest } = invite.photos ?? {}
    set({ photos: rest })
  }

  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(''), 3500)
    return () => clearTimeout(id)
  }, [toast])

  // Keep the page being edited in view in the preview (centred in the phones' side-by-side row).
  useEffect(() => {
    const box = previewRef.current
    const el = box?.querySelector<HTMLElement>(`[data-page="${page.id}"]`)
    if (box && el) box.scrollTo({ top: el.offsetTop - 16, left: el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' })
  }, [page.id, zoom, invite.format])
  // Phones swipe through the pages side by side; the page that comes to rest in the middle is the one the form below
  // edits. Read once the row stops moving, so a jump across several pages doesn't stop at each one on the way.
  useEffect(() => {
    const box = previewRef.current!
    let id = 0
    const settle = () => {
      clearTimeout(id)
      id = window.setTimeout(() => {
        if (!stacked()) return
        const mid = box.scrollLeft + box.clientWidth / 2
        const at = [...box.querySelectorAll<HTMLElement>('[data-page]')].find((p) => p.offsetLeft <= mid && mid < p.offsetLeft + p.offsetWidth)?.dataset.page
        if (at) setCurrent(at)
      }, 150)
    }
    box.addEventListener('scroll', settle, { passive: true })
    return () => (box.removeEventListener('scroll', settle), clearTimeout(id))
  }, [])

  const set = (patch: Partial<Invite>) => setInvite((i) => i && { ...i, ...patch })
  // An unpaid animated card's free image and PDF always carry the small credit (its video never does): the free still is
  // a share that brings people to the site, the video is what the family pays for. Once paid, the checkbox is theirs again.
  const stillMark = PAID[invite.templateId] === 'video' && !!owes(invite, 'video')
  // A free design's card carries the mark until the family pays MARK_PRICE to remove it (rupees only; a saved "off" doesn't count).
  const markOn = API && markLocked(invite)
  const credit = stillMark || markOn || invite.credit !== false
  // The made-for-you offer: at the top on long cards (in the form on desktop, over the card pages on phones, dark), at the
  // foot of the form on every card. It quotes the lowest plan; the link says which plan the design needs (One card up
  // to 3 pages, Full set beyond, counted on the design's own pages, as on its design page) so the offer page shows it.
  // ?from= says which spot it was; the page itself sends made_for_you_open, so every way in is counted once.
  const fullSet = samplePages(t, invite.lang).length > 3
  const madeForYou = (from: string, dark = false) => (
    <p className={dark ? 'text-sm text-rose/80' : 'text-[15px] text-ink/70'}>
      Want this card made just for your family?{' '}
      <a href={`/made-for-you.html?design=${t.id}&size=${fullSet ? 'set' : 'card'}&from=${from}`} className={`underline underline-offset-4 ${dark ? 'text-rose hover:text-zari' : 'text-wine hover:text-wine-deep'}`}>
        We'll personalise it for you
      </a>
      , starting from {price('₹499', '$19')}. You pay only after you approve the proof.
    </p>
  )
  // Where the credit leads, tagged so analytics shows visits that came from a card (content: the design). A PNG can't
  // carry a link; the PDF's credit is clickable (GA4 "card / pdf") and Send adds it as text, which mostly goes to
  // WhatsApp ("whatsapp / share", campaign card_send).
  const creditLink = (medium: 'pdf' | 'share') =>
    medium === 'pdf' ? tag('https://shaaditemplate.com/', 'card', 'pdf', 'credit', invite.templateId) : tag('https://shaaditemplate.com/', 'whatsapp', 'share', 'card_send', invite.templateId)
  // The first change to a page's words, once per visit to the editor: tells an opened-and-left card from a started one.
  const edited = useRef(false)
  const editPage = (fn: (p: Page) => Page) => {
    if (!edited.current) (edited.current = true), track('editor_first_edit', { template: invite.templateId })
    setInvite((i) => i && { ...i, pages: i.pages.map((p) => (p.id === page.id ? fn(p) : p)) })
  }
  const editCover = (patch: Partial<CoverPage>) => editPage((p) => ({ ...(p as CoverPage), ...patch }))
  const editSections = (fn: (p: SectionsPage) => SectionsPage) => editPage((p) => fn(p as SectionsPage))
  // Phones open a card still in its sample words on a "Start with your names" panel over the card (once; Done closes it).
  const [start, setStart] = useState(() => stacked() && invite.pages.every((_, i) => !fixedBoxes(invite, i).length) && stripIds(invite.pages) === stripIds(samplePages(t, invite.lang)) && startBoxes(invite).length > 0)
  const startEdit = (id: string, put: StartBox['put'], v: string) => {
    if (!edited.current) (edited.current = true), track('editor_first_edit', { template: invite.templateId })
    setInvite((i) => i && { ...i, pages: i.pages.map((p) => (p.id === id ? put(p, v) : p)) })
  }
  // Puts back the words the page's painting shows, so the card shows the painting again (paintedHead).
  const keepPainted = () => {
    const was = head?.sample as Record<string, string> | undefined
    if (was) editPage((p) => ({ ...p, ...Object.fromEntries(head!.fields.map((f) => [f, was[f]])) }) as Page)
  }

  // Swap the sample wording into the new language and keep everything the family typed (names, venue, phone).
  const changeLang = (lang: Lang) => {
    let pages = keepNames(invite, keepEdits(invite.pages, samplePages(t, invite.lang), samplePages(t, lang)))
    if (t.cities) pages = cityNames(pages, t.cities, invite.lang, lang)
    const kept = stripIds(pages) !== stripIds(samplePages(t, lang))
    set({ lang, pages })
    if (kept) setToast(`Switched the wording to ${LANGS[lang].name}. Your names and details are kept as you typed them.`)
  }
  const reset = () => {
    remember('Every page is back to the sample text.')
    const pages = samplePages(t, invite.lang)
    set({ pages })
    setCurrent(pages[0].id)
  }

  const move = (dir: -1 | 1) =>
    setInvite((i) => {
      if (!i) return i
      const pages = [...i.pages]
      const j = index + dir
      ;[pages[index], pages[j]] = [pages[j], pages[index]]
      return { ...i, pages }
    })
  const remove = () => {
    if (invite.pages.length < 2) return
    remember(`Page ${index + 1} deleted.`)
    const pages = invite.pages.filter((p) => p.id !== page.id)
    set({ pages })
    setCurrent(pages[Math.max(0, index - 1)].id)
  }
  const s = SAMPLES[L]
  const PAGE_KINDS: { label: string; make: () => SectionsPage }[] = [
    { label: 'Event details', make: () => sectionsPage(s.functions.title, s.functions.sections.slice(0, 2)) },
    { label: 'Invitation letter', make: () => sectionsPage(s.letter.title, [['', s.letter.body]]) },
    { label: 'Family names', make: () => sectionsPage(s.family.title, s.family.sections) },
    { label: 'Message / RSVP', make: () => sectionsPage(s.message.title, [['', s.message.body]]) },
  ]
  const addPage = (make: () => SectionsPage) => {
    const p = make()
    set({ pages: [...invite.pages, p] })
    setCurrent(p.id)
  }

  const cover = invite.pages.find((p) => p.kind === 'cover') as CoverPage | undefined
  const slug =
    [cover?.bride.name, cover?.groom.name]
      .map((n) => (n ?? '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '')) // keeps Indic names
      .filter(Boolean)
      .join('-') || t.id

  // Renders every page off-screen at full size in this shape, then captures them.
  const [exportFormat, setExportFormat] = useState<Format | null>(null)
  // One download at a time: a second tap before the buttons grey out would unmount the first one's off-screen pages.
  const running = useRef(false)
  // While a download is being made, leaving the tab or switching apps can stop it (phones pause hidden tabs, and a
  // video is drawn frame by frame), so a box asks the family to stay, and closing the tab asks first.
  const making = busy === 'png' || busy === 'pdf' || busy === 'video' // not Send: its share sheet takes them to WhatsApp
  useEffect(() => {
    if (!making) return
    const stay = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener('beforeunload', stay)
    return () => removeEventListener('beforeunload', stay)
  }, [making])
  const run = async (kind: 'png' | 'pdf' | 'share' | 'video') => {
    if (running.current) return
    running.current = true
    setBusy(kind)
    if (kind !== 'share') setSaved('')
    track('export_start', { kind, template: invite.templateId, inapp: inApp })
    const t0 = performance.now() // how long a file takes to make (ms on the export event), so the pay screen's "a minute or two" stays true
    // The PDF is for printing, so it always comes out 5x7 in, even from a card shaped for phones. The video is for
    // phones, so it is always 9:16 (only that shape animates).
    const format = kind === 'pdf' ? 'print' : kind === 'video' ? 'story' : invite.format
    // Mount the off-screen pages (and run their auto-fit layout effects) before capturing.
    flushSync(() => setExportFormat(format))
    // Taken before any wait: the off-screen pages are mounted now, and stay until this run's finally.
    const el = exportRef.current
    // (Gone when the editor closed under a failed mount: nothing to capture, and nothing to report as broken.)
    if (!el) {
      running.current = false
      return setBusy('')
    }
    try {
      // A file from before a new release is gone: main.tsx reloads onto the new release and these come back empty. A page
      // kept open (or restored by the phone) since then gets a failed import instead, and reloads here.
      const fresh = <T,>(p: Promise<T>) =>
        p.catch((e) => {
          if (!navigator.onLine || !/dynamically imported module|Importing a module|error loading dynamically/i.test(String(e))) throw e
          location.reload()
          return null
        })
      const [m, v] = await Promise.all([fresh(import('./pdf')), kind === 'video' ? fresh(import('./video')) : null])
      if (!m || (kind === 'video' && !v)) return
      if (kind === 'pdf') {
        save(await m.buildPdf(el, format, `${slug}-invitation`, credit ? creditLink('pdf') : undefined, step))
        setSaved('pdf')
        track('export', { kind, format, pages: invite.pages.length, template: invite.templateId, credit: credit ? 'on' : 'off', ...(stillMark && { free_still: true }) })
      } else {
        const files =
          kind === 'video'
            ? [await v!.buildMp4(el, `${slug}-invitation`, ownMusic && !invite.music ? ownMusic : undefined, (i, n) => setProgress(`Making your video ${Math.floor((i * 100) / n)}%`))]
            : await m.buildPngs(el, format, `${slug}-invitation`, step)
        made.current = files
        // Counted once the files are made: the share menu below may never come back (the phone closes the page in WhatsApp).
        track('export', { kind, format, pages: invite.pages.length, template: invite.templateId, credit: credit && !(stillMark && kind === 'video') ? 'on' : 'off', ...(stillMark && kind !== 'video' && { free_still: true }), ms: Math.round(performance.now() - t0) })
        if ((kind === 'share' || ios) && navigator.canShare?.({ files })) {
          // (A share menu that fails to open is not a failed download: the files are made, and the panel's button shares them.)
          const r = await shareFiles(files, kind === 'share').catch(() => 'blocked' as const)
          // Safari opens the share menu only soon after a tap, and a long card can take longer than that to make: the
          // panel then offers a button that shares the finished files at once.
          // Closing the menu without saving leaves the same button, so the made files are one tap away.
          if (r === 'blocked' || (r === 'cancel' && kind !== 'share')) setSaved('ready')
          else if (r === 'done' && kind !== 'share') setSaved('photos')
        } else {
          files.forEach(save)
          setSaved('png')
        }
      }
      if (referDue) (setRefer(referDue), setReferDue(null))
    } catch (e) {
      console.error(e)
      // The family left the editor before it finished (its off-screen pages went with it): not a failure.
      if (!el.isConnected) return track('export_left', { kind, template: invite.templateId })
      track('export_failed', { kind, format, template: invite.templateId, error: (e instanceof Event ? `${e.type} event on ${(e.target as Element | null)?.tagName}` : String(e)).slice(0, 150) })
      setToast('Could not create the file. Please try again.')
    } finally {
      setBusy('')
      setProgress('')
      setExportFormat(null)
      running.current = false
    }
  }

  // A paid design not yet paid for: a small watermarked picture of the cover to show the family (free, not an export, and
  // never on a free design). Shared with a link back to this design (the card's own link once edited, else its page, tagged);
  // where files can't be shared, the picture is saved and WhatsApp opens with the text, which carries no names (wa.me).
  // Building it takes a few seconds, which makes browsers forget the tap (no share menu, no WhatsApp window), so the
  // finished picture opens in a box whose buttons share, send or save it on a fresh tap.
  const [preview, setPreview] = useState<{ file: File; text: string; url: string } | null>(null)
  const sharePreview = async () => {
    if (running.current) return
    running.current = true
    setBusy('preview')
    flushSync(() => setExportFormat(invite.format))
    const el = exportRef.current
    try {
      const file = await (await import('./pdf')).buildPreview(el!, slug)
      const page = tag(`${location.origin}/templates/${invite.templateId}.html`, 'whatsapp', 'preview', 'preview_share')
      const link = edited.current ? await draftLink(invite) : page
      setPreview({ file, text: `Which one should we pick for our wedding? A preview of the ${t.name} design. Open it here: ${link}`, url: URL.createObjectURL(file) })
    } catch (e) {
      console.error(e)
      setToast('Could not create the preview. Please try again.')
    } finally {
      setBusy('')
      setExportFormat(null)
      running.current = false
    }
  }
  // A link that opens this design's editor straight away (no names in it), to send someone who asks for exactly this design.
  const copyDesignLink = async () => {
    const link = tag(`${location.origin}/${invite.lang !== t.lang ? `?lang=${invite.lang}` : ''}#template/${invite.templateId}`, 'copy', 'design_link', 'design_link')
    const ok = await navigator.clipboard?.writeText(link).then(() => true, () => false)
    track('design_link', { template: invite.templateId, copied: !!ok })
    setToast(ok ? 'Design link copied. Anyone who opens it sees this design, without your names.' : `Copy this link: ${link}`)
  }
  const closePreview = () => (preview && URL.revokeObjectURL(preview.url), setPreview(null))

  // On phones the share menu goes straight to WhatsApp; elsewhere the link is copied and shown, to paste into the
  // family's own chat. Never sent through wa.me: its address would carry the family's names to WhatsApp's server.
  const [draftUrl, setDraftUrl] = useState<{ url: string; copied: boolean } | null>(null)
  const sendDraft = async () => {
    const url = await draftLink(invite)
    const text = `My ${t.name} card on ShaadiTemplate. Open this link to keep editing it:`
    track('draft_link', { template: invite.templateId, length: url.length })
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      const r = await navigator.share({ title: 'My card draft', text, url }).then(() => 'done', (e) => e.name)
      if (r === 'done' || r === 'AbortError') return
    }
    const copied = await navigator.clipboard?.writeText(`${text} ${url}`).then(() => true, () => false)
    setDraftUrl({ url, copied: !!copied })
  }

  // Before every download, a skippable ask for an email (and, optionally, a WhatsApp number): the family gets a link to
  // the card as it is now by email, and we can reach them. The last answer in this browser is filled in, so a repeat
  // download is one tap and sends a fresh link with the latest edits. Never blocks the download.
  const [ask, setAsk] = useState<'' | 'png' | 'pdf' | 'share' | 'video'>('')
  const [mailed, setMailed] = useState<'' | 'sent' | 'queued' | 'failed'>('')
  // export_ask: the ask was shown, so the ask's own drop-off (shown, but no card_reach) is measurable.
  // A paid design (price.ts) asks for its payment first, then goes on to the email ask and the download.
  // rename: the payment to change names a payment fixed (fixedBoxes).
  const [pay, setPay] = useState<{ need: PaidKind; kind: 'png' | 'pdf' | 'share' | 'video'; retry?: boolean; rename?: boolean } | null>(null)
  // A paid animated card's free image, PDF or Send first offers the video (once per visit), the free file one tap away.
  // The friend code is offered after the first download that follows a payment, never on top of the "Tap Download" note.
  const [refer, setRefer] = useState<{ id: string; template: string; kind: PaidKind } | null>(null)
  const [referDue, setReferDue] = useState<{ id: string; template: string; kind: PaidKind } | null>(null)
  // Send needs a fresh tap on iPhones, so after a payment it waits for one instead of starting itself.
  const [sendNow, setSendNow] = useState(false)
  const [nudge, setNudge] = useState<'png' | 'pdf' | 'share' | null>(null)
  const nudged = useRef(false)
  const sampleAsked = useRef(false)
  const download = (kind: 'png' | 'pdf' | 'share' | 'video', skipNudge?: boolean) => {
    if (API && stillMark && kind !== 'video' && !skipNudge && !nudged.current && owes(invite, 'video')) return ((nudged.current = true), setNudge(kind), track('video_nudge', { kind, template: invite.templateId }))
    const need = API ? owes(invite, kind) : null
    // Still the sample couple's names (Tanmay & Sejal...): a payment would fix them on the card. Ask for the family's own
    // names first, once per visit, so a real couple who share the sample's names can still go on with a second tap.
    if (need && !sampleAsked.current && stillSampleNames(invite)) {
      sampleAsked.current = true
      track('pay_sample_names', { kind, template: invite.templateId })
      if (canStart) setStart(true)
      else backToEditing()
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return setToast(`Type your own ${what} first: they are fixed on the card once you pay.`)
    }
    // A set card whose set holds other names: say whose, so paying again is a choice, not a surprise.
    const other = need ? setOther(invite) : ''
    if (other) setToast(`Your set is for ${other}. Use the same names to download this free.`)
    // A set card's first download fixes the couple's names for the whole set (the card, the other card and the website).
    if (!need && setWaits(invite)) {
      fixSet(invite).then(
        (ok) => (ok ? download(kind, skipNudge) : setToast('Your set already has other names fixed. Use the same names to download this free.')),
        (e: Error) => setToast(e.message),
      )
      return
    }
    if (need) return (setPay({ need, kind }), track('pay_ask', { kind, template: invite.templateId, item_id: invite.templateId, value: cardValue(need), currency: CURRENCY }))
    fixNames(invite, true) // names typed after a payment to change them are fixed from this download on
    return API ? (setAsk(kind), track('export_ask', { kind, template: invite.templateId })) : run(kind)
  }
  // A paid design's editor warms Checkout up while the browser is idle, so the Pay tap opens it at once.
  useEffect(() => {
    if (API && RUPEES && PAID[invite.templateId]) (window.requestIdleCallback ?? setTimeout)(() => void checkoutJs())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invite.templateId])
  // Back from Razorpay: ask it whether each payment started here went through, and unlock its download if it did.
  // Every started payment is kept (a second Pay after a slow UPI one, or another design), so one finishing late is
  // never lost to a newer link; one still unpaid after two days counts as given up.
  useEffect(() => {
    fixNames(invite)
    if (API) recheck(invite).then((locked) => locked && setToast('The payment for this card was refunded, so its download costs again.'))
    const all = pending()
      .map((p) => ({ ...p, at: p.at ?? Date.now() }))
      .filter((p) => Date.now() - p.at < 2 * 86400000)
    savePending(all)
    if (!all.length) return
    Promise.allSettled(all.map((p) => api<{ paid: boolean; pay?: string; credit?: boolean; bundle?: string }>('cards/paid', { method: 'POST', body: { id: p.id, template: p.template, kind: p.kind } }))).then((rs) => {
      rs.forEach((r) => r.status === 'fulfilled' && r.value.paid && keepPremiumCode(r.value.bundle))
      // A Checkout order (order_...) answers with the payment id (pay_...) that paid it; a payment link keeps its own id.
      const paid = all.flatMap((p, i) => (rs[i].status === 'fulfilled' && (rs[i] as PromiseFulfilledResult<{ paid: boolean }>).value.paid ? [{ ...p, pay: (rs[i] as PromiseFulfilledResult<{ pay?: string }>).value.pay ?? p.id }] : []))
      all.forEach((p, i) => rs[i].status === 'fulfilled' && (rs[i] as PromiseFulfilledResult<{ paid: boolean; credit?: boolean }>).value.paid && setCredit(p.template, !!(rs[i] as PromiseFulfilledResult<{ paid: boolean; credit?: boolean }>).value.credit))
      for (const { pay: id, template, kind, names, value, ref, creator } of paid) {
        unlock(template, kind, names ? `${id}|${names}` : id)
        if (gaPaid(id, template, kind, value ?? cardValue(kind), 'INR', { template, flow: id.startsWith('pay_') ? 'checkout_return' : 'link', ...(ref && { referral: true }), ...(creator && { creator }) }) && ref) track('referral_used', { template, kind })
        if (ref) forgetFriendCode()
        offerSoon(template)
      }
      if (paid[0] && paid[0].kind !== 'mark') setReferDue({ id: paid[0].pay, template: paid[0].template, kind: paid[0].kind })
      fixNames(invite) // a payment started before names were kept is tied to this card's names
      savePending(pending().filter((x) => !paid.some((p) => p.id === x.id)))
      if (paid.some((p) => p.names === '*')) setToast(`Payment received, thank you. Type the new ${what} now: they are fixed again at your next download.`)
      else if (paid.length && paid.every((p) => p.kind === 'mark')) setToast('Payment received, thank you. The mark is gone from this card.')
      else if (paid.length) setToast(`Payment received, thank you. Tap Download to get your card.${paid.some((p) => p.names) ? ` The ${what} on this card are now fixed.` : ''}`)
      else if (rs.some((r) => r.status === 'rejected')) setToast('Could not check your payment just now. Please open this card again in a minute.')
      else {
        // Back without paying for this design (most often a UPI app that never finished): offer Pay again, with the
        // card, netbanking and WhatsApp ways out, instead of a note that fades in a few seconds. Only within an hour of
        // pressing Pay (Razorpay's UPI wait is about 12 minutes), so a later visit isn't met by the popup every time.
        const mine = all.find((p) => p.template === invite.templateId && Date.now() - p.at < 3600000 && owes(invite, p.kind === 'video' ? 'video' : 'pdf'))
        if (mine) setPay({ need: mine.kind, kind: mine.kind === 'video' ? 'video' : 'pdf', retry: true })
        else setToast('Your payment has not come through yet. If you paid, wait a minute and open this card again.')
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const answer = (form?: { email: string; phone: string; marketing: boolean }) => {
    const kind = ask
    setAsk('')
    if (form)
      try {
        localStorage.setItem('cardreach', JSON.stringify(form))
      } catch {
        /* storage off: the next ask starts empty */
      }
    // The download starts from this tap. If the card takes too long for Safari's share menu, run() falls back to the
    // panel's own share button ('ready').
    run(kind || 'png')
    track('card_reach', { email: !!form?.email, phone: !!form?.phone, marketing: !!form?.marketing, template: invite.templateId })
    setMailed('')
    if (!form) return
    draftLink(invite)
      .then((link) => api<{ sent: boolean; queued?: boolean }>('cards/contact', { method: 'POST', body: { ...form, template: invite.templateId, draft: link.split('#draft=')[1], paid: !!PAID[invite.templateId] && !owes(invite, 'png') && !owes(invite, 'video') } }))
      .then(
        (r) => setMailed(r.sent ? 'sent' : r.queued ? 'queued' : 'failed'),
        (e) => {
          track('card_reach_failed', { error: String(e).slice(0, 100) })
          setMailed('failed')
        },
      )
  }

  const btn = 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-medium disabled:opacity-60 pointer-coarse:min-h-11'
  const canShare = typeof navigator !== 'undefined' && !!navigator.share
  // Any design with an animated page (now or added later) offers its video, where the browser can make one.
  const animated = !!DESIGNS[t.design].pages?.some((p) => p.motion || p.plain?.motion) && typeof VideoEncoder !== 'undefined'
  // "Replay with sound": the live card plays again from the start with the design's own music, so the family hears
  // what the paid video has before they are asked to pay. The card itself is muted; music is a separate clip.
  const replayAudio = useRef<HTMLAudioElement | null>(null)
  useEffect(() => () => replayAudio.current?.pause(), [])
  const replay = () => {
    const root = previewRef.current?.querySelector<HTMLElement>(`[data-page="${page.id}"] [data-motion]`)
    if (!root?.dataset.motion) return
    replayAudio.current?.pause()
    if (ownMusic && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const a = (replayAudio.current ??= new Audio())
      a.src = ownMusic
      a.currentTime = 0
      a.play().catch(() => {})
    }
    stop(root)
    play(root, JSON.parse(root.dataset.motion))
    track('replay_sound', { template: invite.templateId })
  }
  // Sending the card is the main action where the phone can share files; downloading is then the second choice.
  // What each download costs, shown on its button before the family taps it (empty once unlocked, or when free).
  // `dark` on the velvet header's outline buttons (rose text); omit on the zari fill buttons.
  const cost = (k: 'png' | 'pdf' | 'share' | 'video', dark?: boolean) => {
    const need = API ? owes(invite, k) : null
    return need ? (
      <>
        {' '}
        <CardPriceMark kind={need} dark={dark} />
      </>
    ) : null
  }
  const sendFirst = canShare && matchMedia('(pointer: coarse)').matches
  // Phones keep the one main action in a bar at the foot of the screen, under the thumb; the header keeps the rest.
  const primary: 'video' | 'share' | 'png' = animated ? 'video' : sendFirst ? 'share' : 'png'
  const onBar = (k: typeof primary) => (k === primary ? 'max-lg:hidden' : '')
  const seeCard = () => {
    editY.current = window.scrollY
    previewRef.current?.querySelector(`[data-page="${page.id}"]`)?.scrollIntoView({ behavior: 'smooth' })
  }
  const canStart = startBoxes(invite).length > 0 && !(API && invite.pages.some((_, i) => fixedBoxes(invite, i).length))
  const phoneStep = start && canStart ? 'names' : previewSeen ? 'send' : 'details'
  const steps = [
    ...(canStart ? [{ id: 'names', label: 'Names', go: () => (setStart(true), window.scrollTo({ top: 0, behavior: 'smooth' })) }] : []),
    { id: 'details', label: 'Date and venue', go: () => (setStart(false), backToEditing()) },
    { id: 'send', label: 'Send', go: () => (setStart(false), seeCard()) },
  ]
  // The name boxes a payment fixed on this page: read-only, with a way to pay to change them.
  const fixed = API ? fixedBoxes(invite, index) : []
  const paidKind = PAID[invite.templateId]
  // Faces (Shehar Sketch) are fixed with the names: their buttons hide while any name box is fixed (price.ts facesFixed).
  const facesFixed = API && fixedFaces(invite)
  const what = WORDS.has(invite.templateId) ? 'words' : 'names' // Safar fixes its words, having no names
  // A paid card whose two names are now the family's own shows, above the card, that it is ready, its price and one tap
  // to pay, so nobody has to find the download button. It waits until the names have rested a moment (not mid-word) and
  // until the phone's "Start with your names" panel is closed; once per visit, "Keep editing" closes it.
  const readyKind = paidKind === 'video' ? 'video' : 'pdf'
  const couple = useMemo(() => { const c = cardCover(invite); return c?.bride && c.groom ? ([c.bride, c.groom] as [string, string]) : null }, [invite]) // both names typed (a cover counts one as typed); capitals in name boxes read in normal case
  const sellable = !!API && !!owes(invite, readyKind) && (readyKind !== 'video' || animated)
  const [ready, setReady] = useState<'' | 'open' | 'shut'>('')
  useEffect(() => {
    if (ready || !sellable || !couple || start) return
    const id = setTimeout(() => (setReady('open'), track('ready_shown', { kind: readyKind, template: invite.templateId })), 1200)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, sellable, couple?.join('|'), start])
  const fixedNote = (field: string) =>
    fixed.includes(field) && (
      <p className="mt-1.5 text-[13px] text-ink/65">
        {what === 'words' ? 'The words are' : 'Names are'} fixed after payment.{' '}
        <button onClick={() => setPay({ need: paidKind, kind: paidKind === 'video' ? 'video' : 'pdf', rename: true })} className="text-wine underline underline-offset-2 pointer-coarse:min-h-11">
          Change {what} (<CardPriceMark kind={paidKind} />)
        </button>
      </p>
    )

  return (
    // Families' names, dates and venues never reach Clarity recordings; clicks and layout still do.
    <div className="min-h-screen max-lg:pb-24" data-clarity-mask="true">
      <OfferBanner />
      <header ref={headRef} className="offer-sticky-header velvet sticky top-0 z-20 text-rose shadow-[0_8px_24px_-12px_rgba(10,0,4,0.6)]">
        <div className="flex items-center gap-x-4 px-4 py-3 sm:px-6">
          <button onClick={onBack} className="inline-flex shrink-0 items-center gap-1.5 py-2 text-[15px] pointer-coarse:min-h-11 text-rose/80 hover:text-rose">
            <ArrowLeft className="size-4" aria-hidden /> <span className="hidden sm:inline">All designs</span>
            <span className="sm:hidden">Back</span>
          </button>
          {/* The logo starts afresh on the home page; the back button returns to the gallery as it was. */}
          <a href="/" aria-label="ShaadiTemplate home" className="hidden lg:inline">
            <Wordmark />
          </a>
          <div className="ml-auto flex flex-wrap justify-end gap-2">
            {animated && (
              <button onClick={() => download('video')} disabled={!!busy} className={`${btn} zari-button text-wine-deep ${onBar('video')}`}>
                {busy === 'video' ? <Loader2 className="size-4 animate-spin" /> : <Clapperboard className="size-4" />}
                <span>
                  <span className="hidden sm:inline">Download</span> Video{cost('video')}
                </span>
              </button>
            )}
            {/* Image and PDF are free on every animated card; paid ones sell only the video, so there they are a quiet line under the header. */}
            {!stillMark && (
              <>
                <button onClick={() => download('png')} disabled={!!busy} className={`${btn} ${onBar('png')} ${sendFirst || animated ? 'border border-zari/70 text-rose hover:bg-white/10' : 'zari-button text-wine-deep'}`}>
                  {busy === 'png' ? <Loader2 className="size-4 animate-spin" /> : <ImageDown className="size-4" />}
                  <span className="sm:hidden">Save{cost('png', !!(sendFirst || animated))}</span>
                  <span className="hidden sm:inline">Download {invite.pages.length > 1 ? `${invite.pages.length} images` : 'image'}{cost('png', !!(sendFirst || animated))}</span>
                </button>
                <button onClick={() => download('pdf')} disabled={!!busy} className={`${btn} border border-zari/70 text-rose hover:bg-white/10`}>
                  {busy === 'pdf' ? <Loader2 className="size-4 animate-spin" /> : <FileDown className="size-4" />}
                  <span>
                    <span className="hidden sm:inline">Print </span>PDF{cost('pdf', true)}
                  </span>
                </button>
              </>
            )}
            {PAID[invite.templateId] && !unlocked(invite, PAID[invite.templateId]) && (
              <button onClick={sharePreview} disabled={!!busy} className={`${btn} border border-zari/70 text-rose hover:bg-white/10`}>
                {busy === 'preview' ? <Loader2 className="size-4 animate-spin" /> : <Share2 className="size-4" />}
                <span>Share preview<span className="hidden sm:inline"> with family</span></span>
              </button>
            )}
            <button onClick={copyDesignLink} className={`${btn} border border-zari/70 text-rose hover:bg-white/10`}>
              <Link2 className="size-4" />
              <span><span className="hidden sm:inline">Copy design </span>link</span>
            </button>
            {canShare && (
              <button onClick={() => download('share')} disabled={!!busy} aria-label="Send the card" className={`${btn} ${onBar('share')} ${sendFirst ? 'zari-button text-wine-deep' : 'border border-zari/70 text-rose hover:bg-white/10'}`}>
                {busy === 'share' ? <Loader2 className="size-4 animate-spin" /> : <Share2 className="size-4" />}
                <span className={sendFirst ? '' : 'hidden sm:inline'}>{sendFirst ? 'Send' : 'Share'}{cost('share', !sendFirst)}</span>
              </button>
            )}
          </div>
        </div>
        {stillMark && (
          <p className="px-4 pb-2 text-right text-[13px] text-rose/75 sm:px-6">
            or save a free{' '}
            {(['png', 'pdf'] as const).map((k, i) => (
              <span key={k}>
                {i > 0 && ' or '}
                <button onClick={() => download(k)} disabled={!!busy} className="inline-flex items-center justify-center gap-1 underline underline-offset-2 hover:text-rose disabled:opacity-60 pointer-coarse:min-h-11 pointer-coarse:min-w-11">
                  {busy === k && <Loader2 className="size-3.5 animate-spin" />}
                  {k === 'png' ? 'image' : 'PDF'}
                </button>
              </span>
            ))}{' '}
            with our mark
          </p>
        )}
        {/* Phones: where the family is in making the card. Names (the start panel), then the rest of the words, then the card to send. */}
        <nav aria-label="Steps" className="flex border-t border-zari/25 lg:hidden">
          {steps.map((s, i) => (
            <button key={s.id} type="button" onClick={s.go} aria-current={phoneStep === s.id ? 'step' : undefined} className={`flex min-h-11 flex-1 items-center justify-center gap-1.5 border-b-2 text-[13px] ${phoneStep === s.id ? 'border-zari text-rose' : 'border-transparent text-rose/60'}`}>
              <span className={`inline-flex size-5 items-center justify-center rounded-full text-[11px] ${phoneStep === s.id ? 'bg-zari text-wine-deep' : 'ring-1 ring-rose/40'}`}>{i + 1}</span>
              {s.label}
            </button>
          ))}
        </nav>
      </header>
      {replaced && (
        <Modal id="replaced-title">
          <h2 id="replaced-title" className={modalTitle}>Which card do you want?</h2>
          <p className="mt-2">You opened a card from a link. You also have a card in progress on this phone or computer. Pick the one to keep editing. The other is kept until you leave this page.</p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <button type="button" autoFocus onClick={onReplaced} className={modalPrimary}>Use the card from the link</button>
            <button type="button" onClick={() => (setInvite(replaced), onReplaced?.())} className={modalLink}>Use my earlier card</button>
          </div>
        </Modal>
      )}
      {inApp && (
        <p role="note" className="border-b border-zari/40 bg-paper px-4 py-2.5 text-center text-sm text-ink/80 sm:px-6">
          Inside an app like Instagram or Facebook, downloads can fail. Tap <strong className="font-medium">⋯</strong> and choose <strong className="font-medium">Open in browser</strong> to save your card.
        </p>
      )}

      {/* An ivory workbench on the left, and the card on a velvet display on the right. */}
      <main className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_min(var(--pane,min(46vw,640px)),calc(100vw-420px))]" style={split.style}>
        <div className="min-w-0 px-4 pb-16 pt-8 sm:px-8 lg:px-12">
          <div className="mx-auto max-w-2xl space-y-12">
            <div className="flex flex-col gap-6">
              <h1 className="font-display text-[34px] leading-tight tracking-[-0.015em] sm:text-[42px]">{t.name}</h1>
              {/* Phones stack the card under the form, and families tap the card expecting to type on it. Say where the words go. */}
              <p className="rounded-md bg-zari/15 px-4 py-3 text-[15px] text-ink/85 ring-1 ring-zari/40 lg:hidden">
                Type your names and details in the boxes below. Your card updates as you type: tap <span className="font-medium text-wine">Preview</span> to see it.
              </p>
              {/* The paid offer (public/made-for-you.html) comes after the free path's own instructions, never before them.
                  Up here only on long cards (4+ pages), where families give up; on short ones it would distract from the
                  free path, so it waits at the foot of the form. Phones see it over the card pages instead. */}
              {invite.pages.length >= 4 && <div className="max-lg:hidden">{madeForYou('editor_top')}</div>}
            </div>

            <section ref={formRef} className="scroll-mt-24 max-lg:scroll-mt-[calc(var(--editor-header-h,96px)+8px)] space-y-5">
              <Step n={1} title={`Words on page ${index + 1}`} />
              {L !== 'en' && (
                <label className="flex items-start gap-3 rounded-md bg-wine/[0.04] p-4 text-[15px] text-ink/85 ring-1 ring-wine/10">
                  <input type="checkbox" checked={phonetic} onChange={(e) => setPhonetic(e.target.checked)} className="mt-1 size-4 shrink-0 accent-wine pointer-coarse:size-6 pointer-coarse:mt-0" />
                  <span>
                    Type in English letters and get {LANGS[L].native}. Press space to accept a word, or tap the English word in the list to keep it.
                    <span className="mt-1 block text-[13px] text-ink/55">Each word you type is sent to Google's transliteration service.</span>
                  </span>
                </label>
              )}
              {photoSlots.map((slot) => {
                const fit = fitOf(slot.key)
                const ownPhoto = fit.src
                const what = slot.label ? `${slot.label}'s photo` : 'photo'
                return (
                  <div key={slot.key} className="flex flex-wrap items-start gap-4 rounded-md bg-wine/[0.04] p-4 ring-1 ring-wine/10">
                    <div className={facesFixed ? 'pointer-events-none' : ''}><PhotoCrop slot={slot} art={artPages![artIndex].src} fit={fit} onChange={(f) => setFit(slot.key, f)} /></div>
                    <div className="min-w-48 flex-1 space-y-2 text-[15px]">
                      <p className="text-ink/85">{ownPhoto ? `Your ${what} is on this page.` : `This page has a ${what}. Add your own in place of the sample.`}</p>
                      {facesFixed && (
                        <p className="text-[13px] text-ink/65">
                          Photos are fixed after payment.{' '}
                          <button onClick={() => setPay({ need: paidKind, kind: paidKind === 'video' ? 'video' : 'pdf', rename: true })} className="text-wine underline underline-offset-2 pointer-coarse:min-h-11">
                            Change photos (<CardPriceMark kind={paidKind} />)
                          </button>
                        </p>
                      )}
                      <div className={`flex flex-wrap gap-2 ${facesFixed ? 'hidden' : ''}`}>
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-wine px-4 py-2 text-sm pointer-coarse:min-h-11 text-rose hover:bg-wine-deep focus-within:ring-2 focus-within:ring-zari/60">
                          {cuttingPhoto === slot.key ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ImagePlus className="size-4" aria-hidden />} {cuttingPhoto === slot.key ? 'Cutting out…' : ownPhoto ? 'Change photo' : 'Upload photo'}
                          <input type="file" accept="image/*" className="sr-only" disabled={cuttingPhoto >= 0} onChange={(e) => (pickPhoto(slot.key, e.target.files?.[0], slot.sticker, 'die' in slot && slot.die), (e.target.value = ''))} />
                        </label>
                        {invite.photos?.[slot.key] && (
                          <button onClick={() => resetPhoto(slot.key)} className="rounded-full px-4 py-2 text-sm pointer-coarse:min-h-11 text-wine ring-1 ring-wine/25 hover:bg-wine/5">
                            {ownPhoto ? 'Use sample photo' : 'Reset'}
                          </button>
                        )}
                      </div>
                      <p className={`text-[13px] text-ink/55 ${facesFixed ? 'hidden' : ''}`}>{slot.sticker && fit.cut ? 'The person is cut out of the photo for the card. A photo with only them in it, standing clear of the background, cuts out best. ' : 'Drag the photo to choose what shows in the frame, and use the slider to zoom. '}Your photo stays in this browser. It is not uploaded anywhere.</p>
                    </div>
                  </div>
                )
              })}
              {faceSlots && (
                <div className="space-y-3 rounded-md bg-wine/[0.04] p-4 text-[15px] text-ink/85 ring-1 ring-wine/10">
                  <p>Put your own faces on the couple. Use a clear, well lit photo of each of you looking at the camera, with nothing over your face. {faceSlots.ink ? 'Your face is drawn into the card’s sketch style; the veil and turban stay as drawn.' : 'When the photo shows your whole head, your own hair, turban or veil comes along too.'}{faceSlots.video && ' For the surprised moment in the video, add a second photo of yourself with your mouth open, as if saying "Oh!".'}</p>
                  {facesFixed && (
                    <p className="text-[13px] text-ink/65">
                      Faces are fixed after payment.{' '}
                      <button onClick={() => setPay({ need: paidKind, kind: paidKind === 'video' ? 'video' : 'pdf', rename: true })} className="text-wine underline underline-offset-2 pointer-coarse:min-h-11">
                        Change photos (<CardPriceMark kind={paidKind} />)
                      </button>
                    </p>
                  )}
                  {(['Bride', 'Groom'] as const).map((who, i) => (
                    <div key={who} className={`flex flex-wrap items-center gap-3 ${facesFixed ? '[&>:not(:first-child)]:hidden' : ''}`}>
                      <span className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-full bg-paper ring-1 ring-wine/15">
                        {invite.faces?.[i] ? <img src={invite.faces[i]} alt={`${who}'s face`} className="absolute -top-[48%] -left-[20%] h-[180%] max-w-none" /> : <span className="text-[12px] text-ink/50">Sample</span>}
                      </span>
                      <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-wine px-4 py-2 text-sm pointer-coarse:min-h-11 text-rose hover:bg-wine-deep focus-within:ring-2 focus-within:ring-zari/60 ${cutting >= 0 ? 'pointer-events-none opacity-60' : ''}`}>
                        {cutting === i ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ImagePlus className="size-4" aria-hidden />} {cutting === i ? 'Finding the face…' : invite.faces?.[i] ? `Change ${who.toLowerCase()}'s photo` : `${who}'s photo`}
                        <input type="file" accept="image/*" className="sr-only" disabled={cutting >= 0} onChange={(e) => (pickFace(i, e.target.files?.[0], undefined, picked[i]?.surprised), (e.target.value = ''))} />
                      </label>
                      {invite.faces?.[i] && picked[i] && !faceSlots?.ink && (
                        <button onClick={() => pickFace(i, picked[i].file, !picked[i].own, picked[i].surprised)} disabled={cutting >= 0} className="rounded-full px-4 py-2 text-sm pointer-coarse:min-h-11 text-wine ring-1 ring-wine/25 hover:bg-wine/5 disabled:opacity-60">
                          {picked[i].own ? "Use the sample's hair" : 'Use my own hair'}
                        </button>
                      )}
                      {invite.faces?.[i] && picked[i] && faceSlots?.video && (
                        <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-sm pointer-coarse:min-h-11 text-wine ring-1 ring-wine/25 hover:bg-wine/5 focus-within:ring-2 focus-within:ring-zari/60 ${cutting >= 0 ? 'pointer-events-none opacity-60' : ''}`}>
                          {picked[i].surprised ? 'Change surprised photo' : 'Add a surprised photo'}
                          <input type="file" accept="image/*" className="sr-only" disabled={cutting >= 0} onChange={(e) => (e.target.files?.[0] && pickFace(i, picked[i].file, picked[i].own, e.target.files[0]), (e.target.value = ''))} />
                        </label>
                      )}
                      {invite.faces?.[i] && (
                        <button onClick={() => resetFace(i)} disabled={cutting >= 0} className="disabled:opacity-50 rounded-full px-4 py-2 text-sm pointer-coarse:min-h-11 text-wine ring-1 ring-wine/25 hover:bg-wine/5">
                          Use sample
                        </button>
                      )}
                    </div>
                  ))}
                  <p className="text-[13px] text-ink/55">The face is found and fitted on this device. Your photos are not uploaded anywhere. The first photo takes a few seconds while the face tools load.</p>
                </div>
              )}
              {head && (
                <div className="rounded-md bg-wine/[0.04] p-4 text-[15px] text-ink/85 ring-1 ring-wine/10">
                  {head.typed ? (
                    <>
                      <p>Your words are on this page in place of the painted lettering.</p>
                      <button onClick={keepPainted} className="mt-2 rounded-full px-4 py-2 text-sm pointer-coarse:min-h-11 text-wine ring-1 ring-wine/25 hover:bg-wine/5">
                        Use the painted lettering
                      </button>
                    </>
                  ) : (
                    <p>{page.kind === 'cover' ? 'The shlok and title' : 'The page title'} on this page are painted lettering. Type your own words in {page.kind === 'cover' ? 'those boxes, or the invocation box,' : 'the Page title box'} and the card shows your words instead.</p>
                  )}
                </div>
              )}
              {page.kind === 'cover' ? (
                <CoverForm p={page} on={editCover} lang={L} phonetic={phonetic} shown={shown} fixed={fixedNote} />
              ) : (
                <SectionsForm p={page} on={editSections} lang={L} phonetic={phonetic} shown={shown} fixed={fixedNote} onRemove={(n) => remember(`Section ${n} removed.`)} />
              )}
              <button onClick={reset} className="inline-flex items-center gap-1.5 pt-2 text-sm pointer-coarse:min-h-11 text-ink/60 hover:text-wine">
                <RotateCcw className="size-4" aria-hidden /> Reset every page to the sample text
              </button>
            </section>

            <section className="space-y-5">
              <Step n={2} title="Pages" />
              <ol className="flex flex-wrap gap-2">
                {invite.pages.map((p, i) => (
                  <li key={p.id}>
                    <button
                      onClick={() => setCurrent(p.id)}
                      aria-current={p.id === page.id}
                      className={`flex max-w-[13rem] items-center gap-2 rounded-full py-2 pl-2 pr-4 text-sm pointer-coarse:min-h-11 transition-colors ${p.id === page.id ? 'bg-wine text-rose' : 'bg-paper text-ink/80 ring-1 ring-wine/15 hover:ring-wine/40'}`}
                    >
                      <span className={`grid size-6 shrink-0 place-items-center rounded-full font-display text-[13px] italic ${p.id === page.id ? 'bg-zari text-wine-deep' : 'bg-wine/[0.07]'}`}>{i + 1}</span>
                      <span className="truncate">{toPlain(p.title ?? '') || 'Untitled'}</span>
                    </button>
                  </li>
                ))}
              </ol>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="mr-1 text-ink/60">This page:</span>
                <button onClick={() => move(-1)} disabled={index === 0} className={iconBtn} aria-label="Move page earlier">
                  <ArrowUp className="size-4" />
                </button>
                <button onClick={() => move(1)} disabled={index === invite.pages.length - 1} className={iconBtn} aria-label="Move page later">
                  <ArrowDown className="size-4" />
                </button>
                <button onClick={remove} disabled={invite.pages.length < 2} className={iconBtn} aria-label="Delete page">
                  <Trash2 className="size-4" />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="mr-1 text-ink/60">Add a page:</span>
                {PAGE_KINDS.map((k) => (
                  <button key={k.label} onClick={() => addPage(k.make)} className="inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-wine pointer-coarse:min-h-11 ring-1 ring-wine/25 hover:bg-wine/5 hover:ring-wine/50">
                    <Plus className="size-3.5" aria-hidden /> {k.label}
                  </button>
                ))}
              </div>
            </section>

            <section className="space-y-6">
              <Step n={3} title="Card settings" />
              <div className="flex flex-wrap items-end gap-x-8 gap-y-5">
                <label className="block">
                  <span className="text-[13px] text-ink/65">Card language</span>
                  <select value={L} onChange={(e) => changeLang(e.target.value as Lang)} className={`${inputCls} select-chevron w-auto pr-10`}>
                    {LANG_IDS.map((l) => (
                      <option key={l} value={l}>
                        {l === 'en' ? 'English' : `${LANGS[l].name} (${LANGS[l].native})`}
                      </option>
                    ))}
                  </select>
                </label>
                {t.cities && t.cities.slots.map((c, k) => (
                  <label key={c.who} className="block">
                    <span className="text-[13px] text-ink/65">{c.who}’s city</span>
                    <select value={cityOf(invite.pages, t.cities!, k)} onChange={(e) => set({ pages: setCity(invite.pages, t.cities!, k, e.target.value, L) })} className={`${inputCls} select-chevron w-auto pr-10`}>
                      {CITIES.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.id === 'other' ? 'Other (type it)' : x.n[L]}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
                <Control label="Card shape">
                  <Segmented<Format>
                    label="Card shape"
                    value={invite.format}
                    onChange={(format) => set({ format })}
                    options={[
                      { id: 'story', label: 'For WhatsApp' },
                      { id: 'print', label: 'For printing (5x7 in)' },
                    ]}
                  />
                </Control>
                <Control label="Text size">
                  <Segmented<FontScale>
                    label="Text size"
                    value={invite.scale}
                    onChange={(scale) => set({ scale })}
                    options={[
                      { id: 's', label: 'S' },
                      { id: 'm', label: 'M' },
                      { id: 'l', label: 'L' },
                    ]}
                  />
                </Control>
              </div>
              {animated && <CardMusic value={invite.music} own={ownMusic} onChange={(music) => set({ music })} />}
              {/* The credit is on unless the family unticks it; the card shows it exactly as the download will. Kept with
                  the card settings, last in the form, rather than beside the card. */}
              {stillMark ? (
                <p className="text-[13px] text-ink/65">The free image and PDF carry a small “shaaditemplate.com” mark at the foot. Your video has none.</p>
              ) : markOn ? (
                <p className="text-[13px] text-ink/65">
                  A small “shaaditemplate.com” mark sits at the foot of the card.{' '}
                  <button type="button" onClick={() => (setPay({ need: 'mark', kind: 'png' }), track('pay_ask', { kind: 'mark', template: invite.templateId, item_id: invite.templateId, value: MARK_PRICE, currency: CURRENCY }))} className="text-wine underline underline-offset-2 pointer-coarse:min-h-11 hover:text-wine-deep">
                    Remove it for ₹{MARK_PRICE}
                  </button>
                </p>
              ) : (
                <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-ink/65 pointer-coarse:min-h-11">
                  <input type="checkbox" checked={credit} onChange={(e) => set({ credit: e.target.checked })} className="size-4 accent-wine" />
                  Show “shaaditemplate.com” at the foot of the card
                </label>
              )}
              {/* Off unless the family ticks it. A small code in the last page's lower corner; guests scan it to open the link. */}
              <div className="space-y-2">
                <label className="flex cursor-pointer items-center gap-2.5 text-[15px] text-ink/85 pointer-coarse:min-h-11">
                  <input type="checkbox" checked={invite.qr !== undefined} onChange={(e) => set({ qr: e.target.checked ? ownSite() : undefined })} className="size-4 accent-wine" />
                  Add a QR code for your wedding website
                </label>
                {invite.qr !== undefined && (
                  <label className="block pl-6">
                    <span className="text-[13px] text-ink/65">Website or function link</span>
                    <input type="url" inputMode="url" value={invite.qr} onChange={(e) => set({ qr: e.target.value.trim() })} placeholder="https://shaaditemplate.com/w/your-names" className={inputCls} />
                    <span className="mt-1 block text-[13px] text-ink/55">
                      It goes in the corner of the last page. No website yet?{' '}
                      <a href="/websites/" className="text-wine underline underline-offset-2">
                        Make one free
                      </a>
                      .
                    </span>
                  </label>
                )}
              </div>
            </section>

            {/* Drafts live in this browser only. A link carries one to another phone or computer (draftLink.ts). */}
            <section className="space-y-3">
              <Step n={4} title="Finish on another device" />
              <p className="text-[15px] text-ink/75">Send yourself a link to this card. Open it on any phone or computer to keep editing. Photos are not included: add them again there.</p>
              <button type="button" onClick={sendDraft} className="inline-flex items-center gap-2 rounded-full bg-wine px-4 py-2.5 text-sm text-rose pointer-coarse:min-h-11 hover:bg-wine-deep">
                <Link2 className="size-4" aria-hidden /> Send this draft to my WhatsApp
              </button>
              {draftUrl && (
                <label className="block">
                  <span className="text-[13px] text-ink/65">{draftUrl.copied ? 'Copied. Paste it in your own WhatsApp chat, or copy it from here:' : 'Copy this link and paste it in your own WhatsApp chat:'}</span>
                  <input readOnly value={draftUrl.url} onFocus={(e) => e.target.select()} className={`${inputCls} text-sm`} />
                </label>
              )}
            </section>
            {madeForYou('editor_end')}
          </div>
        </div>

        {/* Phones open on the card the family picked, with the form below it (it used to sit four screens down). */}
        <aside ref={asideRef} className="velvet relative min-w-0 scroll-mt-16 max-lg:scroll-mt-[calc(var(--editor-header-h,96px)+8px)] text-rose max-lg:order-first">
          {split.handle}
          <div className="offer-sticky-preview flex flex-col lg:sticky">
            {start && !(API && invite.pages.some((_, i) => fixedBoxes(invite, i).length)) && ( // a payment that fixes the names closes it
              <div className="space-y-3 px-5 pt-5 text-ink sm:px-8 lg:hidden">
                <div className="space-y-3 rounded-md bg-paper p-4">
                  <p className="font-display text-xl italic">Start with your names</p>
                  {startBoxes(invite).map((b) => (
                    <Field key={`${b.id}:${b.field}`} label={b.label} field={b.field} value={b.value} onChange={(v) => startEdit(b.id, b.put, v)} lang={L} phonetic={phonetic} person={b.person} />
                  ))}
                  <button onClick={() => (setStart(false), stacked() && backToEditing())} className="inline-flex w-full items-center justify-center rounded-full bg-wine px-4 py-2.5 text-sm font-medium text-rose pointer-coarse:min-h-11 hover:bg-wine-deep">
                    Next: date and venue
                  </button>
                </div>
              </div>
            )}
            {ready === 'open' && sellable && couple && (
              <div className="px-5 pt-5 text-ink sm:px-8">
                <div role="status" className="rounded-md bg-paper p-4">
                  <p className="font-display text-xl italic">
                    {couple[0]} &amp; {couple[1]}, your {readyKind === 'video' ? 'video' : 'card'} is ready
                  </p>
                  <p className="mt-1 text-[14px] text-ink/70">{readyKind === 'video' ? 'HD video with music, made in a minute or two. Send it on WhatsApp.' : 'Print-ready PDF and pictures. Send it on WhatsApp.'}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                    <button onClick={() => (track('ready_click', { kind: readyKind, template: invite.templateId }), download(readyKind))} disabled={!!busy} className="inline-flex items-center justify-center gap-2 rounded-full bg-wine px-5 py-2.5 text-sm font-medium text-rose pointer-coarse:min-h-11 hover:bg-wine-deep">
                      {readyKind === 'video' ? <Clapperboard className="size-4" aria-hidden /> : <FileDown className="size-4" aria-hidden />}
                      <span>
                        Get my {readyKind === 'video' ? 'video' : 'card'} <CardPriceMark kind={paidKind} dark />
                      </span>
                    </button>
                    <button onClick={() => setReady('shut')} className="py-2 text-sm text-ink/65 underline underline-offset-2 pointer-coarse:min-h-11 hover:text-wine">
                      Keep editing
                    </button>
                  </div>
                </div>
              </div>
            )}
            <div className="flex items-center justify-between px-5 pb-3 pt-5 sm:px-8">
              <p className="text-sm text-rose/70">
                Page {index + 1} of {invite.pages.length}
                <span className="block text-rose/90">Tap any words on the card to edit them</span>
                {invite.pages.length > 1 && <span className="block text-rose/70 lg:hidden">Swipe to see the other pages</span>}
              </p>
              {ownMusic && (
                <button type="button" onClick={replay} className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-rose ring-1 ring-rose/40 hover:bg-rose/10 pointer-coarse:min-h-11 lg:mr-3">
                  <Volume2 className="size-4" /> Replay with sound
                </button>
              )}
              {/* Phones pinch to zoom; the control only crowded the row. */}
              <div className="max-lg:hidden">
                <Segmented<'fit' | '100'>
                  label="Zoom"
                  dark
                  value={zoom}
                  onChange={setZoom}
                  options={[
                    { id: 'fit', label: 'Fit' },
                    { id: '100', label: '100%' },
                  ]}
                />
              </div>
            </div>
            {/* Phones show the card pages first, so on a long card the form's offer would sit screens down. */}
            {invite.pages.length >= 4 && <div className="px-5 sm:px-8 lg:hidden">{madeForYou('editor_phone', true)}</div>}
            {/* Every page in one column, like a PDF viewer. Click a page to edit it. Only desktop's sticky panel scrolls by
                itself. Phones show the pages side by side, a swipe apart, with the next one peeking in: stacked, a long
                kankotri put the word boxes seven screens down, and most phone visitors left before typing. */}
            <div ref={previewRef} className="relative min-h-0 flex-1 overflow-x-auto px-5 pb-10 pt-4 max-lg:flex max-lg:snap-x max-lg:snap-mandatory max-lg:gap-4 sm:px-8 lg:space-y-8 lg:overflow-auto">
              {invite.pages.map((p, i) => (
                <button
                  key={p.id}
                  data-page={p.id}
                  onClick={(e) => {
                    setCurrent(p.id)
                    const at = (e.target as Element).closest('[data-field]')
                    const field = at?.getAttribute('data-field')
                    const text = field && (field.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], p) as string | undefined)
                    if (typeof text === 'string') {
                      // Where the clicked line starts in the box's plain words.
                      const line = (e.target as Element).closest('[data-line]')
                      const n = Number(line?.getAttribute('data-line') ?? 0)
                      const before = toPlain(text.split('\n').slice(0, n).join('\n'))
                      setJump({ field: field!, caret: before ? before.length + 1 : 0, line: line?.textContent?.trim() ?? '' })
                    } else if (stacked()) formRef.current?.scrollIntoView({ behavior: 'smooth' })
                  }}
                  aria-label={`Edit page ${i + 1}`}
                  aria-current={p.id === page.id}
                  className={`mx-auto block scroll-mt-24 max-lg:scroll-mt-[calc(var(--editor-header-h,96px)+8px)] transition-[outline-color] max-lg:shrink-0 max-lg:snap-center ${invite.pages.length > 1 ? 'max-lg:w-[82%]!' : ''} ${p.id === page.id ? 'outline outline-1 outline-offset-[7px] outline-zari' : 'opacity-80 hover:opacity-100'}`}
                  style={zoom === 'fit' ? { width: '100%', maxWidth: invite.format === 'story' ? 400 : 480 } : { width: w }}
                >
                  {/* The words a tap would edit show a dashed outline under the pointer. */}
                  <div className="[&_*]:cursor-text [&_img]:pointer-events-none [&_[data-field]:hover]:outline-1 [&_[data-field]:hover]:outline-offset-2 [&_[data-field]:hover]:outline-zari/80 [&_[data-field]:hover]:outline-dashed">
                    {zoom === 'fit' ? (
                      <ScaledCard w={w} h={h} className="shadow-[0_30px_60px_-20px_rgba(0,0,0,0.8)]">
                        <CardPage invite={invite} page={p} animate credit={credit} />
                      </ScaledCard>
                    ) : (
                      <div className="shadow-[0_30px_60px_-20px_rgba(0,0,0,0.8)]">
                        <CardPage invite={invite} page={p} animate credit={credit} />
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </aside>
      </main>

      {exportFormat && (
        <div ref={exportRef} aria-hidden className="pointer-events-none fixed top-0" style={{ left: -100000 }}>
          {invite.pages.map((p) => (
            <div key={p.id}>
              <CardPage invite={{ ...invite, format: exportFormat }} page={p} credit={busy === 'video' && PAID[invite.templateId] === 'video' ? hasCredit(invite.templateId) : credit} animate={busy === 'video'} />
            </div>
          ))}
        </div>
      )}

      {/* Phones: switch between the card and its words, and the main action, in one bar under the thumb (hidden while typing). */}
      <div className="phone-bar velvet fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 text-rose shadow-[0_-8px_24px_-12px_rgba(10,0,4,0.6)] lg:hidden [body:has(:is(textarea,input:not([type])):focus)_&]:hidden">
        {previewSeen ? (
          <button type="button" onClick={backToEditing} className={`${btn} shrink-0 border border-zari/70 text-rose`}>
            <Pencil className="size-4" aria-hidden /> Edit words
          </button>
        ) : (
          <button
            type="button"
            // Straight to the page being edited: on phones the preview is part of the page, so its top shows page 1.
            onClick={seeCard}
            className={`${btn} shrink-0 border border-zari/70 text-rose`}
          >
            <Eye className="size-4" aria-hidden /> See card
          </button>
        )}
        <button type="button" onClick={() => download(primary)} disabled={!!busy} aria-label={primary === 'share' ? 'Send the card' : undefined} className={`${btn} zari-button flex-1 py-3 text-[15px] text-wine-deep`}>
          {busy === primary ? <Loader2 className="size-4 animate-spin" /> : primary === 'video' ? <Clapperboard className="size-4" /> : primary === 'share' ? <Share2 className="size-4" /> : <ImageDown className="size-4" />}
          <span>
            {primary === 'video' ? 'Get video' : primary === 'share' ? 'Send card' : 'Save image'}
            {cost(primary)}
          </span>
        </button>
      </div>

      {ask && <ReachAsk onAnswer={answer} />}
      {nudge && (
        <Modal id="nudge-title" onClose={() => setNudge(null)}>
          <h2 id="nudge-title" className={modalTitle}>Make it move: <CardPriceMark kind="video" /></h2>
          <p className="mt-1 text-ink/70">Moving card for WhatsApp, HD, your names. Pay once, then edit and download as often as you like.</p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <button type="button" autoFocus onClick={() => (setNudge(null), download('video'))} className={modalPrimary}>
              <Clapperboard className="size-4" /> Get the video <CardPriceMark kind="video" dark />
            </button>
            <button type="button" onClick={() => (setNudge(null), download(nudge, true))} className={modalLink}>
              {nudge === 'pdf' ? 'PDF (free)' : nudge === 'share' ? 'Send the still (free)' : 'Still image (free)'}
            </button>
          </div>
          <p className="mt-3 text-[13px] text-ink/60">The free file carries a small shaaditemplate.com mark. The video has none.</p>
        </Modal>
      )}
      {sendNow && (
        <Modal id="send-title" onClose={() => setSendNow(false)}>
          <h2 id="send-title" className={modalTitle}>Payment received</h2>
          <p className="mt-1 text-ink/70">Your card is unlocked. Tap to send it.</p>
          <div className="mt-6">
            <button type="button" autoFocus onClick={() => (setSendNow(false), download('share', true))} className={modalPrimary}>
              <Share2 className="size-4" /> Send now
            </button>
          </div>
        </Modal>
      )}
      {preview && <PreviewAsk {...preview} template={invite.templateId} onClose={closePreview} />}
      {refer && <ReferAsk {...refer} onClose={() => setRefer(null)} />}
      {pay && <PayAsk preview={pay.rename ? undefined : (keep) => <div className="mb-4 flex flex-col items-center gap-2"><div className="w-36 sm:w-44 [@media(max-height:760px)]:w-28 [@media(max-height:620px)]:w-20"><ScaledCard w={w} h={h} className="shadow-lg"><CardPage invite={invite} page={(pay.need === 'video' && invite.pages.find((_, i) => { const a = DESIGNS[t.design].pages; const g = a?.[i % a.length]; return g?.motion || g?.plain?.motion })) || invite.pages[0]} animate={pay.need === 'video'} credit={keep} /></ScaledCard></div><p className="text-center text-[13px] text-ink/70">{pay.need === 'video' ? (keep ? 'Your video, with the small mark on every frame.' : 'Your video, without the mark.') : pay.need === 'mark' ? 'Your card without the mark.' : 'With your names, as it prints.'}</p></div>} need={pay.need} name={t.name} template={invite.templateId} couple={pay.need === 'mark' || pay.rename ? null : couple} names={pay.need === 'mark' ? null : pay.rename ? '*' : coupleNames(invite)} retry={pay.retry} onClose={() => setPay(null)} onPaid={(id) => pay.need === 'mark' ? (setPay(null), celebrate(), setToast('Payment received, thank you. The mark is gone from this card.')) : (setPay(null), celebrate(), fixNames(invite), setReferDue({ id, template: invite.templateId, kind: pay.need }), pay.rename ? setToast(`Payment received, thank you. Type the new ${what} now: they are fixed again at your next download.`) : (setToast(`Payment received, thank you.${coupleNames(invite) ? ` The ${what} on this card are now fixed.` : ''}`), pay.kind === 'share' ? setSendNow(true) : download(pay.kind, true)))} onCode={() => (setPay(null), offerSoon(invite.templateId), setToast(pay.rename ? `Code accepted. Type the new ${what} now: they are fixed again at your next download.` : `Code accepted. Tap Download to get your card.${coupleNames(invite) ? ` The ${what} on this card are now fixed.` : ''}`))} />}

      {saved && !refer && ( // the friend-code box goes first; this note shows once it is closed
        <div role="status" className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-sm rounded-lg bg-paper text-[15px] text-ink/85 shadow-xl ring-1 ring-zari/50">
          <button type="button" onClick={() => setSaved('')} aria-label="Close" className="absolute right-2 top-2 z-10 inline-flex size-10 items-center justify-center rounded-full text-ink/60 hover:bg-wine/5 hover:text-wine">
            <X className="size-4" />
          </button>
          {/* Scrolls on short screens; the close button above stays put. */}
          <div className="max-h-[calc(100svh-2rem)] overflow-y-auto overscroll-contain rounded-lg p-4 pr-12">
          <p className="flex items-center gap-2 font-medium text-ink">
            <span className="inline-flex size-6 items-center justify-center rounded-full bg-wine text-rose"><Check className="size-3.5" aria-hidden /></span> {saved === 'pdf' ? 'Your PDF is saved' : saved === 'ready' ? 'Your card is ready' : saved === 'photos' ? 'Done' : made.current?.[0]?.type === 'video/mp4' ? 'Your video is saved' : invite.pages.length > 1 ? 'Your images are saved' : 'Your image is saved'}
          </p>
          {saved === 'ready' ? (
            <>
              <p className="mt-1 text-ink/70">Tap below, then choose Save Images to keep it in Photos, or WhatsApp to send it.</p>
              <button
                type="button"
                onClick={() => made.current && shareFiles(made.current, false).then((r) => r === 'done' && setSaved('photos'), () => setToast('Could not open the share menu. Please try again.'))}
                className="mt-3 inline-flex items-center gap-2 rounded-full bg-wine px-4 py-2 text-sm text-rose pointer-coarse:min-h-11 hover:bg-wine-deep"
              >
                <Share2 className="size-4" aria-hidden /> Save or send
              </button>
            </>
          ) : saved === 'photos' ? (
            <p className="mt-1 text-ink/70">If you chose Save Images, your card is in the Photos app.</p>
          ) : (
            <p className="mt-1 text-ink/70">Look in your Downloads folder. On iPhone, open the Files app.</p>
          )}
          {saved === 'pdf' ? (
            <>
              <p className="mt-1 text-ink/70">To print, ask for 5x7 in card stock at actual size.</p>
              {/* Families about to print a long set worry most about mistakes: the one paid ask after a download. */}
              {invite.pages.length >= 3 && (
                <a
                  href={`/made-for-you.html?plan=check&design=${t.id}&from=after_pdf`}
                  className="-ml-4 -mr-12 mt-4 flex items-center gap-3 border-y border-zari/40 bg-zari/10 px-4 py-3 hover:bg-zari/20"
                >
                  <SpellCheck className="size-5 shrink-0 text-wine" aria-hidden />
                  <span className="min-w-0 flex-1 text-[14px] leading-snug text-ink/80">
                    <span className="block font-medium text-ink">Printing the whole set?</span>
                    We'll read every page and send you a list of fixes within 24 hours, for {price('₹199', '$9')}. Pay after you get the list.
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-wine" aria-hidden />
                </a>
              )}
              {/* One quiet line, never in the card files (Amazon forbids links in PDFs) and no prices (forbidden in pages). */}
              {SHOP && (
                <p lang={invite.lang} className="mt-2 text-[13px] text-ink/60">
                  {SHOP_LINE[invite.lang][0]}
                  <a href={SHOP.envelopes} target="_blank" rel="sponsored nofollow noopener" onClick={() => track('affiliate_click', { from: 'after_pdf', item: 'envelopes', store: SHOP.store, template: t.id })} className="inline-block py-1 text-wine underline underline-offset-2">
                    {SHOP_LINE[invite.lang][1]}
                  </a>
                  {SHOP_LINE[invite.lang][2]}
                  <a href={SHOP.paper} target="_blank" rel="sponsored nofollow noopener" onClick={() => track('affiliate_click', { from: 'after_pdf', item: 'paper', store: SHOP.store, template: t.id })} className="inline-block py-1 text-wine underline underline-offset-2">
                    {SHOP_LINE[invite.lang][3]}
                  </a>
                  {SHOP_LINE[invite.lang][4]}
                </p>
              )}
            </>
          ) : saved !== 'png' ? null : canShare ? (
            <button type="button" onClick={() => (made.current ? shareFiles(made.current, true).catch(() => setToast('Could not open the share menu. Please try again.')) : run('share'))} disabled={!!busy} className="mt-3 inline-flex items-center gap-2 rounded-full bg-wine px-4 py-2 text-sm text-rose pointer-coarse:min-h-11 hover:bg-wine-deep disabled:opacity-60">
              {busy === 'share' ? <Loader2 className="size-4 animate-spin" /> : <Share2 className="size-4" aria-hidden />} Send on WhatsApp
            </button>
          ) : null}
          {/* WhatsApp shrinks and blurs an image sent as a photo; sent as a document it arrives exactly as made. */}
          {saved !== 'pdf' && (
            <p className="mt-2 text-ink/70">
              To send it on WhatsApp, open a chat, tap attach, choose <strong className="font-medium text-ink">Document</strong> and pick your card: it stays sharp. Sent as a photo, WhatsApp makes it blurry.
            </p>
          )}
          {/* A paid card's family is the likeliest to want the rest of the set: one calm note, once per design, only after
              the download has finished. The offer page counts the visit (made_for_you_open, from=after_pay). */}
          {mfyOffer && (
            <a
              href={`/made-for-you.html?design=${t.id}&size=set&from=after_pay`}
              className="-ml-4 -mr-12 mt-4 flex items-center gap-3 border-y border-zari/40 bg-zari/10 px-4 py-3 hover:bg-zari/20"
            >
              <Sparkles className="size-5 shrink-0 text-wine" aria-hidden />
              <span className="min-w-0 flex-1 text-[14px] leading-snug text-ink/80">
                <span className="block font-medium text-ink">Want the full set designed to match?</span>
                Made for you, {price('₹999', '$49')}. You pay only after you approve the proof.
              </span>
              <ChevronRight className="size-4 shrink-0 text-wine" aria-hidden />
            </a>
          )}
          {INDIA && CHAI_URL && (
            <p className="mt-2 text-[13px] text-ink/60">
              Liked your free card?{' '}
              <a
                href={CHAI_URL}
                target="_blank"
                rel="noopener"
                onClick={() => track('tip_click', { from: `after_${saved}`, template: t.id, item_id: 'tip', value: 51, currency: 'INR' })}
                className="inline-block py-1 text-wine underline underline-offset-2"
              >
                Buy us a chai, ₹51
              </a>{' '}
              by UPI or card
            </p>
          )}
          {mailed === 'sent' && <p className="mt-2 text-ink/70">We emailed you a link to keep editing this card.</p>}
          {mailed === 'queued' && <p className="mt-2 text-ink/70">We'll email you a link to keep editing this card within a day.</p>}
          {mailed === 'failed' && <p className="mt-2 text-ink/70">We could not email your link. Use "Send this draft to my WhatsApp" in the form instead.</p>}
          {premiumCode() && <p className="mt-2 text-ink/70">Your Premium code for the website: <span className="font-medium text-ink">{premiumCode()}</span>. It is kept in this browser and goes in the website editor's Premium section.</p>}
          {(() => {
            const set = setOf(invite.templateId)
            if (!set) return null
            // The matching pieces of this card's set, each at its own price (no set discount), after the family has a card in hand.
            const others = set.cards.filter((id) => id !== invite.templateId)
            return (
              <div className="mt-4 rounded-sm border border-zari/40 bg-white/60 px-4 py-3 text-sm">
                <p className="font-medium text-ink">Same look, other pieces</p>
                <ul className="mt-1.5 space-y-1">
                  {others.map((id) => (
                    <li key={id}>
                      <a href={`/#template/${id}`} onClick={() => track('set_next', { from: invite.templateId, to: id })} className="text-wine underline underline-offset-2">
                        {id.endsWith('save-the-date') ? 'Save the date video' : 'Wedding invitation'}
                      </a>{' '}
                      <span className="text-ink/60">{PAID[id] ? `${cardPrice(PAID[id])} to download` : 'Free'}</span>
                    </li>
                  ))}
                  <li>
                    <a href={`/websites/${set.site}/edit/`} onClick={() => track('set_next', { from: invite.templateId, to: 'website' })} className="text-wine underline underline-offset-2">
                      Wedding website
                    </a>{' '}
                    <span className="text-ink/60">{DESIGN_PRICE}</span>
                  </li>
                </ul>
              </div>
            )
          })()}
          <a
            href="/websites/"
            onClick={() => {
              track('card_to_website', { from_card: !!fromCard, ...(peek && { peek: true }) })
              track('bundle_cross_sell_click', { from: 'card', design: invite.templateId })
              // The website editor fills itself in from this card (SiteEditor.tsx).
              try {
                if (fromCard) sessionStorage.setItem('sitefromcard', invite.templateId)
              } catch {
                /* storage off: the editor still offers the card */
              }
            }}
            className={peek ? '-ml-4 -mr-12 mt-4 flex items-center gap-3 border-y border-zari/40 bg-zari/10 px-4 py-3 hover:bg-zari/20' : 'mt-3 block text-sm font-medium text-wine underline underline-offset-2'}
          >
            {peek ? (
              <>
                <Suspense fallback={<span className="h-[250px] w-[125px] shrink-0" />}>
                  <SitePeek couple={peek} />
                </Suspense>
                <span className="min-w-0 flex-1 text-[14px] leading-snug text-ink/80">
                  <span className="block font-medium text-ink">Your wedding website, with your names</span>
                  {premiumCode()
                    ? 'Your Premium is paid: every function, venue map and RSVP on one link, kept forever, with a link for each guest.'
                    : <>Every function, venue map and RSVP on one link. Free to publish; Premium {price('₹149', '$9')} keeps it forever, takes off our footer and gives each guest their own link.</>}
                  <span className="mt-2 inline-flex items-center gap-1 font-medium text-wine">
                    Make it from this card <ChevronRight className="size-4" aria-hidden />
                  </span>
                </span>
              </>
            ) : fromCard ? (
              'Make a website from this card'
            ) : (
              'Make a free wedding website'
            )}
          </a>
          </div>
        </div>
      )}

      {undo && (
        <div role="status" className="fixed bottom-6 left-1/2 z-50 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-4 rounded-full bg-wine-deep py-2 pl-5 pr-2 text-sm text-rose shadow-xl ring-1 ring-zari/40">
          {undo.label}
          <button
            type="button"
            onClick={() => {
              set({ pages: undo.pages })
              setCurrent(undo.current ?? undo.pages[0].id)
              setUndo(null)
            }}
            className="rounded-full px-4 py-2 font-medium text-zari ring-1 ring-zari/50 hover:bg-white/10 pointer-coarse:min-h-11"
          >
            Undo
          </button>
        </div>
      )}

      {making ? (
        <div role="alert" className="fixed bottom-6 left-1/2 z-50 w-[min(92vw,26rem)] -translate-x-1/2 rounded-2xl bg-wine-deep px-5 py-4 text-rose shadow-2xl ring-2 ring-zari">
          <p className="flex items-center gap-2 font-medium text-zari">
            <TriangleAlert className="size-5 shrink-0" aria-hidden /> Don't close or leave this tab
          </p>
          <p className="mt-1 text-sm">{busy === 'video' ? 'Your video is being made on this phone or computer.' : 'Your card is being made.'} Keep this page open and on screen, or the download can stop.</p>
          <p className="mt-2 flex items-center gap-2 text-sm text-rose/80">
            <Loader2 className="size-4 animate-spin text-zari" aria-hidden /> {progress || 'Getting it ready'}
          </p>
        </div>
      ) : (
        progress && (
          <div role="status" className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-wine-deep px-5 py-3 text-sm text-rose shadow-xl ring-1 ring-zari/40">
            <Loader2 className="size-4 animate-spin text-zari" aria-hidden /> {progress}
          </div>
        )
      )}

      {toast && (
        <div role="status" className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-wine-deep px-5 py-3 text-sm text-rose shadow-xl ring-1 ring-zari/40">
          <Check className="size-4 text-zari" aria-hidden /> {toast}
        </div>
      )}
    </div>
  )
}

// A short burst of marigold, rose and gold paper when a payment goes through (skipped for reduced motion).
function celebrate() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const c = document.createElement('canvas')
  c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999'
  const [w, h] = [(c.width = innerWidth), (c.height = innerHeight)]
  document.body.append(c)
  const ctx = c.getContext('2d')!
  const colors = ['#f59e0b', '#fbbf24', '#e11d48', '#f472b6', '#d4af37', '#ea580c']
  const bits = Array.from({ length: 160 }, (_, i) => {
    const left = i % 2 === 0
    const a = (left ? -1 : -Math.PI) + (left ? 1 : -1) * Math.random() * 0.9 - (left ? 0.2 : -0.2)
    const v = 9 + Math.random() * 9
    return { x: left ? 0 : w, y: h * 0.75, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 4, r: Math.random() * 6, spin: Math.random() - 0.5, s: 5 + Math.random() * 6, color: colors[i % colors.length] }
  })
  const end = performance.now() + 3000
  const step = (now: number) => {
    ctx.clearRect(0, 0, w, h)
    for (const b of bits) {
      b.vy += 0.3
      b.vx *= 0.99
      b.x += b.vx
      b.y += b.vy
      b.r += b.spin * 0.3
      ctx.save()
      ctx.translate(b.x, b.y)
      ctx.rotate(b.r)
      ctx.fillStyle = b.color
      ctx.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2)
      ctx.restore()
    }
    if (now < end) requestAnimationFrame(step)
    else c.remove()
  }
  requestAnimationFrame(step)
}

function save(file: File) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = file.name
  a.click()
  // Some browsers (Samsung Internet, app browsers) read a big video well after the tap, so the file is kept a minute.
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}

const iconBtn = 'inline-flex size-10 pointer-coarse:size-11 items-center justify-center rounded-full bg-paper text-ink/80 ring-1 ring-wine/15 hover:text-wine hover:ring-wine/40 disabled:opacity-30'

// The editor is a sequence (words, pages, settings), so its sections carry their step number.
const Step = ({ n, title }: { n: number; title: string }) => (
  <h2 className="flex items-baseline gap-3 border-b border-zari/40 pb-3 font-display text-2xl">
    <span className="font-display text-xl italic text-zari">{n}</span>
    {title}
  </h2>
)

const Control = ({ label, children }: { label: string; children: ReactNode }) => (
  <div>
    <span className="mb-1.5 block text-[13px] text-ink/65">{label}</span>
    {children}
  </div>
)

// field: where the words live in the page ("bride.name", "sections.2.body"), matching the card's data-field, so a
// click on the card's words moves the cursor here.
// note: shown under a box a payment fixed (Editor's fixedNote), which is then read-only.
type FieldProps = { label: string; field: string; value: string; onChange: (v: string) => void; lang: Lang; phonetic: boolean; multiline?: boolean; rows?: number; person?: boolean; note?: ReactNode }
type Fixed = (field: string) => ReactNode

// The boxes the phone's "Start with your names" panel asks for: the couple's names, then the date and venue where the
// design's cover has them. Names live where NAMES says (the cover, or [page, section] boxes); a design not listed there
// has no panel. Each is a Field, so no formatting marks show (Field, plain.ts).
type StartBox = { id: string; label: string; field: string; value: string; put: (p: Page, v: string) => Page; person?: boolean }
// True while the card still shows the design's sample couple (SAMPLE_NAMES) in its own language, in any case.
function stillSampleNames(inv: Invite) {
  const names = SAMPLE_NAMES[inv.templateId]?.[inv.lang]
  if (!names?.length || WORDS.has(inv.templateId)) return false
  const text = JSON.stringify(inv.pages).toLowerCase()
  return names.every((n) => text.includes(n.toLowerCase()))
}

function startBoxes(inv: Invite): StartBox[] {
  const at = NAMES[inv.templateId]
  if (!at || WORDS.has(inv.templateId)) return []
  if (at === 'cover') {
    const c = inv.pages.find((p): p is CoverPage => p.kind === 'cover')
    if (!c) return []
    const shown = new Set(boxes(inv, c))
    const out: StartBox[] = []
    for (const who of ['bride', 'groom'] as const)
      if (shown.has(`${who}.name`)) out.push({ id: c.id, label: who === 'bride' ? "Bride's name" : "Groom's name", field: `${who}.name`, value: c[who].name, put: (p, name) => ({ ...(p as CoverPage), [who]: { ...(p as CoverPage)[who], name } }), person: true })
    for (const [key, label] of [['date', 'Date'], ['venue', 'Venue']] as const)
      if (shown.has(key)) out.push({ id: c.id, label, field: key, value: c[key], put: (p, v) => ({ ...(p as CoverPage), [key]: v }) })
    return out
  }
  return at.flatMap(([i, j]) => {
    const p = inv.pages[i]
    return p?.kind === 'sections' && p.sections[j] ? [{ id: p.id, label: at.length > 1 ? `Names on page ${i + 1}` : 'Names', field: `sections.${j}.body`, value: p.sections[j].body, put: (q: Page, body: string) => ({ ...(q as SectionsPage), sections: (q as SectionsPage).sections.map((s, n) => (n === j ? { ...s, body } : s)) }), person: true }] : []
  })
}

// The box shows plain words; the card's formatting marks stay in the saved text around them (plain.ts).
function Field({ label, field, value, onChange, lang, phonetic, multiline, rows = 3, person, note }: FieldProps) {
  return (
    <label className="block scroll-mt-24 max-lg:scroll-mt-[calc(var(--editor-header-h,96px)+8px)]" data-field={field}>
      <span className="text-[13px] text-ink/65">{label}</span>
      <TransliterateInput lang={lang} enabled={phonetic} person={person} value={toPlain(value)} onChange={(v) => onChange(fromPlain(v, value))} multiline={multiline} rows={multiline ? rows : undefined} readOnly={!!note} className={`${inputCls}${note ? ' opacity-70' : ''}`} />
      {note}
    </label>
  )
}

// Picks a date and writes it into "Date & day" in the chosen day-first format, in the card's language.
function DatePicker({ lang, onPick }: { lang: Lang; onPick: (date: string) => void }) {
  const [iso, setIso] = useState('')
  const [fmt, setFmt] = useState<DateFormat>('dd/mm/yyyy')
  const pick = (i: string, f: DateFormat) => {
    setIso(i)
    setFmt(f)
    if (i) onPick(formatDate(i, f, lang))
  }
  return (
    <div className="mt-2 flex flex-wrap items-end gap-x-4 gap-y-2">
      <label className="block">
        <span className="text-[13px] text-ink/65">Choose from calendar</span>
        <input type="date" value={iso} onChange={(e) => pick(e.target.value, fmt)} className={`${inputCls} w-auto`} />
      </label>
      <label className="block">
        <span className="text-[13px] text-ink/65">Date format</span>
        <select value={fmt} onChange={(e) => pick(iso, e.target.value as DateFormat)} className={`${inputCls} select-chevron w-auto pr-10`}>
          {DATE_FORMATS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

function CoverForm({ p, on, lang, phonetic, shown, fixed }: { p: CoverPage; on: (patch: Partial<CoverPage>) => void; lang: Lang; phonetic: boolean; shown: Set<string>; fixed: Fixed }) {
  const f = (label: string, key: keyof CoverPage, multiline = false) => shown.has(key) && (
    <Field label={label} field={key} value={p[key] as string} onChange={(v) => on({ [key]: v })} lang={lang} phonetic={phonetic} multiline={multiline} rows={2} />
  )
  const person = (who: 'bride' | 'groom', title: string) => (
    <fieldset className="space-y-3">
      <legend className="mb-1 font-display text-xl italic">{title}</legend>
      <Field label="Name" field={`${who}.name`} value={p[who].name} onChange={(name) => on({ [who]: { ...p[who], name } })} lang={lang} phonetic={phonetic} person note={fixed(`${who}.name`)} />
      <Field label="Parents (optional)" field={`${who}.parents`} value={p[who].parents} onChange={(parents) => on({ [who]: { ...p[who], parents } })} lang={lang} phonetic={phonetic} />
    </fieldset>
  )
  return (
    <div className="space-y-4">
      {shown.has('title') && (
        <div className="grid gap-4 sm:grid-cols-2">
          {f('Sacred invocation / header', 'invocation')}
          {f('Event title', 'title')}
        </div>
      )}
      {f('Shlok (optional)', 'shlok', true)}
      {f('Host / parents line', 'hostLine', true)}
      <div className="grid gap-6 sm:grid-cols-2">
        {person('bride', 'Bride')}
        {person('groom', 'Groom')}
      </div>
      {f('Word between the names', 'joiner')}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          {f('Date & day', 'date')}
          <DatePicker lang={lang} onPick={(date) => on({ date })} />
        </div>
        {f('Time / Shubh Muhurat', 'time')}
        {f('Venue name', 'venue')}
        {f('Full address', 'address')}
        {f('RSVP heading', 'rsvpTitle')}
      </div>
      {f('RSVP / family contact details', 'rsvp', true)}
    </div>
  )
}

// Sections that are only artwork get no boxes (boxes.ts), and the rest are numbered as the family sees them.
function SectionsForm({ p, on, lang, phonetic, shown, fixed, onRemove }: { p: SectionsPage; on: (fn: (p: SectionsPage) => SectionsPage) => void; lang: Lang; phonetic: boolean; shown: Set<string>; fixed: Fixed; onRemove: (n: number) => void }) {
  const setSection = (i: number, patch: Partial<SectionsPage['sections'][number]>) =>
    on((q) => ({ ...q, sections: q.sections.map((s, j) => (j === i ? { ...s, ...patch } : s)) }))
  const visible = p.sections.map((_, i) => i).filter((i) => shown.has(`sections.${i}.heading`) || shown.has(`sections.${i}.body`))
  return (
    <div className="space-y-5">
      {shown.has('title') && <Field label="Page title" field="title" value={p.title} onChange={(title) => on((q) => ({ ...q, title }))} lang={lang} phonetic={phonetic} />}
      {visible.map((i, k) => {
        const s = p.sections[i]
        return (
          <fieldset key={i} className="space-y-3 rounded-md bg-paper/70 p-4 ring-1 ring-wine/10">
            <div className="flex items-end gap-2">
              <div className="flex-1">
                {shown.has(`sections.${i}.heading`) ? (
                  <Field label={`Section ${k + 1} heading (optional)`} field={`sections.${i}.heading`} value={s.heading} onChange={(heading) => setSection(i, { heading })} lang={lang} phonetic={phonetic} />
                ) : (
                  <span className="text-[13px] text-ink/65">Section {k + 1}</span>
                )}
              </div>
              <button
                onClick={() => (onRemove(k + 1), on((q) => ({ ...q, sections: q.sections.filter((_, j) => j !== i) })))}
                className="mb-0.5 inline-flex size-11 items-center justify-center rounded-full text-ink/60 ring-1 ring-wine/15 hover:text-wine hover:ring-wine/40"
                aria-label={`Remove section ${k + 1}`}
              >
                <Trash2 className="size-4" />
              </button>
            </div>
            {shown.has(`sections.${i}.body`) && (
              <Field label="Text" field={`sections.${i}.body`} value={s.body} onChange={(body) => setSection(i, { body })} lang={lang} phonetic={phonetic} multiline rows={Math.min(10, Math.max(3, toPlain(s.body).split('\n').length + 1))} note={fixed(`sections.${i}.body`)} />
            )}
          </fieldset>
        )
      })}
      <button
        onClick={() => on((q) => ({ ...q, sections: [...q.sections, { heading: '', body: '' }] }))}
        className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm text-wine pointer-coarse:min-h-11 ring-1 ring-wine/25 hover:bg-wine/5 hover:ring-wine/50"
      >
        <Plus className="size-4" aria-hidden /> Add section
      </button>
    </div>
  )
}

// Photos are kept in the saved draft (localStorage), so they are scaled down to a phone-card size first.
async function shrinkPhoto(file: File) {
  return (await openPhoto(file, 1600)).toDataURL('image/jpeg', 0.85)
}

// The photo window as it looks on the card (artwork on top), at a small size. Dragging pans the photo; the slider zooms.
function PhotoCrop({ slot, art, fit, onChange }: { slot: { box: number[]; src: string; fade?: boolean; sticker?: boolean }; art: string; fit: Photo; onChange: (f: Photo) => void }) {
  const [bx, by, bw, bh] = slot.box
  const fw = 160
  const fh = (fw * bh) / bw
  const img = useRef<HTMLImageElement>(null)
  const drag = useRef<{ x: number; y: number; fit: Photo } | null>(null)
  const move = (e: React.PointerEvent) => {
    const d = drag.current
    const el = img.current
    if (!d || !el?.naturalWidth) return
    // How far the cover-fitted, zoomed photo overhangs the frame: dragging across that distance pans 0..100%.
    const c = Math.max(fw / el.naturalWidth, fh / el.naturalHeight) * d.fit.zoom
    const pan = (v: number, delta: number, over: number) => (over > 1 ? Math.min(100, Math.max(0, v - (delta * 100) / over)) : v)
    onChange({ ...d.fit, x: pan(d.fit.x, e.clientX - d.x, el.naturalWidth * c - fw), y: pan(d.fit.y, e.clientY - d.y, el.naturalHeight * c - fh) })
  }
  return (
    <div className="space-y-2">
      <div
        className={`relative cursor-grab touch-none rounded ring-1 ring-wine/15 active:cursor-grabbing ${fit.edge ? '' : 'overflow-hidden'}`}
        style={{ width: fw, height: fh }}
        onPointerDown={(e) => (e.currentTarget.setPointerCapture(e.pointerId), (drag.current = { x: e.clientX, y: e.clientY, fit }))}
        onPointerMove={move}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <img ref={img} src={fit.src ?? slot.src} alt="" draggable={false} className={`size-full ${fit.cut ? 'object-contain' : 'object-cover'}`} style={fit.cut ? { objectPosition: '50% 100%', ...(fit.edge && { transform: `scale(${fit.zoom})`, transformOrigin: '50% 100%' }) } : photoStyle(fit)} />
        {/* The artwork around the window, cropped to the frame, so the couple sees where the arch cuts the photo. */}
        {!slot.sticker && <div
          className="pointer-events-none absolute inset-0"
          style={{ background: `url("${art}") ${bw < 540 ? (bx * 100) / (540 - bw) : 0}% ${(by * 100) / (960 - bh)}% / ${(540 * 100) / bw}% auto no-repeat` }}
        />}
      </div>
      {/* A painted-edge sticker zooms smaller or a little bigger, about the foot of its box, as it sits on the card. */}
      {(!fit.cut || fit.edge) && <input type="range" min={fit.edge ? 0.6 : 1} max={fit.edge ? 1.2 : 3} step={0.05} value={fit.zoom} aria-label="Zoom photo" className="w-full accent-wine" onChange={(e) => onChange({ ...fit, zoom: +e.target.value })} />}
    </div>
  )
}

// The payments started in this browser and not yet confirmed (PENDING). An older version kept only the latest one.
// names: the couple's names paid for (price.ts NAMES); only a card with those names stays unlocked.
type Pending = { id: string; template: string; kind: PaidKind; at?: number; names?: string | null; value?: number; ref?: boolean; creator?: string; code?: string; key?: string }
// The made-for-you offer after a paid unlock, once per design: 'due' from the confirmed payment or code until its first
// download has finished, then 'done'. Per browser, like the unlock itself.
const mfyKey = (template: string) => `mfy:${template}`
function offerSoon(template: string) {
  try {
    if (!localStorage.getItem(mfyKey(template))) localStorage.setItem(mfyKey(template), 'due')
  } catch {
    /* storage off: no offer */
  }
}
function offerDue(template: string) {
  try {
    if (localStorage.getItem(mfyKey(template)) !== 'due') return false
    localStorage.setItem(mfyKey(template), 'done')
    return true
  } catch {
    return false
  }
}
function pending(): Pending[] {
  try {
    const v = JSON.parse(localStorage.getItem(PENDING) ?? '[]')
    return (Array.isArray(v) ? v : [v]).filter((p) => p?.id && p.template && p.kind)
  } catch {
    return []
  }
}
function savePending(all: Pending[]) {
  try {
    if (all.length) localStorage.setItem(PENDING, JSON.stringify(all))
    else localStorage.removeItem(PENDING)
  } catch {
    /* storage off */
  }
}

// Asked before each download: the email to send a link to keep editing the card (a WhatsApp number is optional), filled
// in with this browser's last answer. "Just download" skips it. The download starts either way. The news tick starts
// ticked in the US (the same time-zone check as the Amazon store) and unticked elsewhere, and stays as the family left
// it last time (public/privacy.html#cards says the same).
// The payment before a paid design's download: rupees by Razorpay (UPI, card, netbanking) in India and its
// neighbours; elsewhere, or before the worker has its keys, a WhatsApp message and the owner sends the file.
// A one-time code from the team (worker cardCoupon) unlocks it like a payment, for families who had trouble paying.
function PayAsk({ preview, need, name, template, couple, names, retry, onClose, onCode, onPaid }: { preview?: (credit: boolean) => React.ReactNode; need: PaidKind; name: string; template: string; couple?: [string, string] | null; names: string | null; retry?: boolean; onClose: () => void; onCode: () => void; onPaid: (id: string) => void }) {
  // A friend's code (FR-, 10% off) or a creator's code kept from the link it came on opens the code box already filled in and applied.
  const [code, setCode] = useState<string | null>(() => (RUPEES && need !== 'mark' && friendCode()) || null)
  const [off, setOff] = useState<{ code: string; off: number; pay: number; by?: string } | null>(null)
  const redeem = async (e2?: React.FormEvent) => {
    e2?.preventDefault()
    setBusy(true)
    setError('')
    try {
      // Every code but the team's one-time ST- codes is a discount: a friend's FR- code or a creator's code.
      if (!/^ST-/i.test(code?.trim() ?? '')) {
        const c = (code ?? '').trim().toUpperCase()
        // This family's own unpaid order with the code (Checkout closed, page reloaded): its price, without asking the
        // Worker, which refuses a code on hold, so Pay reopens that order.
        const mine = pending().find((x) => x.id.startsWith('order_') && x.key && x.template === template && x.kind === need && x.code === c && x.value != null && Date.now() - (x.at ?? 0) < 30 * 60000)
        const r = mine ? { off: cardValue(need) - mine.value!, pay: mine.value! } : await api<{ off: number; pay: number; by?: string }>('cards/discount', { method: 'POST', body: { code: c, template, kind: need } })
        setOn(false) // a friend's code, the ₹9 mark discount and the Premium bundle don't go together
        setBundle(false)
        setOff({ code: c, ...r })
        return setBusy(false)
      }
      const r = await api<{ code: string }>('cards/coupon', { method: 'POST', body: { code, template, kind: need } })
      unlock(template, need, names ? `${r.code}|${names}` : r.code)
      track('pay_code', { kind: need, template })
      onCode()
    } catch (e) {
      setBusy(false)
      const msg = (e as Error).message
      // The kept code (from a link), when used up or no longer working, is forgotten so the next pay dialog doesn't try
      // it again. Tried by itself as the dialog opened, it fails quietly: the family never typed it.
      const kept = (code ?? '').trim().toUpperCase() === friendCode()
      if (kept && /already used|not right/.test(msg)) forgetFriendCode()
      if (!e2 && kept) return setCode(null)
      setError(msg)
    }
  }
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  useEffect(() => {
    if (code) redeem()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // Shown when the family came back from Razorpay without paying: say how to get through this time.
  const [again, setAgain] = useState(!!retry)
  // Back from Razorpay's page by the browser's Back button, the page comes back as it was left: Pay pressed.
  useEffect(() => {
    const back = (e: PageTransitionEvent) => e.persisted && (setBusy(false), setAgain(true))
    addEventListener('pageshow', back)
    return () => removeEventListener('pageshow', back)
  }, [])
  const [error, setError] = useState('')
  // The video's lower price in rupees, for keeping the mark on the whole video (worker payCard); off unless the family ticks it.
  const [credit, setOn] = useState(false)
  // The Premium website bundle (rupees, worker BUNDLE_PAISE): one offer per payment, so ticking it hides the mark discount and the code box.
  const [bundle, setBundle] = useState(false)
  // Checkout's script loads as soon as this opens, and the order is made ahead (a plain one, once per ending choice; a
  // friend's code holds its order, so that one is made on Pay), so Pay opens Razorpay at once.
  const ahead = useRef<{ k: string; p: Promise<{ order?: string; key: string; id: string; url: string } | null> } | null>(null)
  useEffect(() => {
    if (!RUPEES) return
    const k = `${credit}${bundle}`
    if (off || code || ahead.current?.k === k) return void checkoutJs()
    ahead.current = { k, p: checkoutJs().then((ok) => (ok ? api<{ order?: string; key: string; id: string; url: string }>('cards/pay', { method: 'POST', body: { template, kind: need, credit, bundle, flow: 'checkout' } }) : null)).catch(() => null) }
  }, [credit, bundle, off, code])
  const cost = cardPrice(need)
  const costMark = <CardPriceMark kind={need} />
  const costOnWine = <CardPriceMark kind={need} dark /> // modalPrimary is bg-wine — needs zari/rose, not wine-on-wine
  const what = need === 'video' ? 'video' : 'card'
  const mark = need === 'mark'
  const whatsApp = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Hi! I'd like to ${mark ? 'remove the mark from' : 'download'} my ${name} ${what} (${cost}).`)}`
  // A friend's code and the ₹9 mark discount are one or the other: with a code the box is gone (worker refuses both).
  const value = off ? off.pay : cardValue(need) - (credit ? CREDIT_OFF : 0) + (bundle ? BUNDLE_PRICE : 0)
  const go = async () => {
    const friend = !!off && off.code.startsWith('FR-')
    track('pay_click', { kind: need, template, rupees: RUPEES, item_id: template, value, currency: CURRENCY, credit, bundle, ...(friend && { referral: true }), ...(off && !friend && { creator: off.code }) })
    if (!RUPEES) return void (location.href = whatsApp)
    setBusy(true)
    setError('')
    try {
      // Standard Checkout in the page (UPI apps open directly on Android); Razorpay's own page when it can't load.
      const checkout = await checkoutJs()
      // The same order is reopened for a retry within the code's 30-minute hold (a second order would be refused).
      const same = checkout && pending().find((x) => x.id.startsWith('order_') && x.key && x.template === template && x.kind === need && x.value === value && x.code === off?.code && Date.now() - (x.at ?? 0) < 30 * 60000)
      const early = !same && !off && ahead.current?.k === `${credit}${bundle}` ? await ahead.current.p : null
      ahead.current = null
      const r = same ? { order: same.id, key: same.key!, id: same.id, url: '' } : early ?? await api<{ order?: string; key: string; id: string; url: string }>('cards/pay', { method: 'POST', body: { template, kind: need, credit, bundle, ...(checkout && { flow: 'checkout' }), ...(off && { code: off.code }) } })
      const left = () => (setBusy(false), setAgain(true))
      if (!r.order) {
        track('checkout_fallback', { kind: need, template, script: checkout })
        savePending([...pending(), { id: r.id, template, kind: need, at: Date.now(), names, value, ...(off && (friend ? { ref: true } : { creator: off.code })) }])
        return void (location.href = r.url)
      }
      // The order is kept like a link: if the page is closed while a UPI app is open, coming back asks Razorpay.
      if (!same) savePending([...pending(), { id: r.order, template, kind: need, at: Date.now(), names, value, key: r.key, ...(off && { ...(friend ? { ref: true } : { creator: off.code }), code: off.code }) }])
      // Phones: intent opens GPay, PhonePe or Paytm directly (Razorpay supports it on Android and iPhone mobile web);
      // iPhones keep the UPI ID too, for in-app browsers where the app can't open. Computers: QR and UPI ID first.
      const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent)
      const phone = ios || /Android/i.test(navigator.userAgent)
      const rz = new window.Razorpay!({
        key: r.key,
        order_id: r.order,
        name: 'ShaadiTemplate',
        description: mark ? 'Remove the mark' : `${need === 'video' ? 'Video' : 'Card'} download`,
        prefill: known(),
        theme: { color: '#5b1a2b' },
        config: { display: { blocks: { upi: { name: 'Pay by UPI', instruments: [{ method: 'upi', flows: ios ? ['intent', 'collect'] : phone ? ['intent'] : ['qr', 'collect'] }] } }, sequence: ['block.upi'], preferences: { show_default_blocks: true } } },
        handler: async (res: { razorpay_payment_id: string; razorpay_signature: string }) => {
          setBusy(true)
          setConfirming(true)
          try {
            // Asked up to six times over about 20 seconds (Razorpay can take a few to settle a UPI payment) before the family sees a problem.
            let v: { paid: boolean; credit?: boolean; bundle?: string } | undefined
            for (let i = 0; i < 6 && !v?.paid; i++) {
              if (i) await new Promise((d) => setTimeout(d, 1500 * i))
              v = await api<{ paid: boolean; credit?: boolean; bundle?: string }>('cards/paid', { method: 'POST', body: { id: res.razorpay_payment_id, sig: res.razorpay_signature, template, kind: need } }).catch(() => undefined)
            }
            if (!v?.paid) throw new Error('not paid')
            const pay = res.razorpay_payment_id
            unlock(template, need, names ? `${pay}|${names}` : pay)
            setCredit(template, !!v.credit)
            keepPremiumCode(v.bundle)
            if (friend) forgetFriendCode()
            if (gaPaid(pay, template, need, value, 'INR', { template, flow: 'checkout', method: phone ? 'upi_intent' : 'checkout', ...(friend && { referral: true }), ...(off && !friend && { creator: off.code }) }) && friend) track('referral_used', { template, kind: need })
            offerSoon(template)
            savePending(pending().filter((x) => x.id !== r.order))
            onPaid(pay)
          } catch {
            // Paid but not confirmed just now: the kept order is asked again when the card is next opened.
            setBusy(false)
            setConfirming(false)
            setError('Your payment was received but could not be confirmed just now. Open this card again in a minute and it unlocks.')
          }
        },
        modal: { ondismiss: () => (track('checkout_dismiss', { kind: need, template, ios, phone }), left()) },
      })
      // Why a payment failed, as Razorpay says it (e.g. step payment_authentication, reason payment_cancelled), to see
      // where families drop off between Pay and paid. Checkout stays open after a failure, so they can try again there.
      rz.on('payment.failed', (f: { error?: { code?: string; reason?: string; step?: string; source?: string; metadata?: { payment_id?: string } } }) => {
        const e = f?.error ?? {}
        track('pay_failed', { kind: need, template, ios, phone, code: String(e.code ?? '').slice(0, 40), reason: String(e.reason ?? '').slice(0, 60), step: String(e.step ?? '').slice(0, 40), source: String(e.source ?? '').slice(0, 40) })
        left()
      })
      rz.open()
      track('checkout_open', { kind: need, template, ios, phone })
    } catch (e) {
      // Not set up yet (503): the WhatsApp way still works.
      if ((e as { status?: number }).status === 503) return void (location.href = whatsApp)
      setBusy(false)
      setError((e as Error).message)
    }
  }
  return (
    <Modal id="pay-title" onClose={onClose}>
        {preview?.(credit)}
        <h2 id="pay-title" className={modalTitle}>{mark ? 'Remove the mark' : need === 'video' ? 'Your video' : 'Your card'}: {off || credit || bundle ? `₹${value}` : costMark}</h2>
        {!mark && <p className="mt-1 font-medium text-ink">{need === 'video' ? 'Ready in a minute or two. Send it on WhatsApp.' : 'Print-ready PDF and pictures. Send it on WhatsApp.'}</p>}
        <p className="mt-1 text-[14px] text-ink/70">
          {mark ? 'Takes the small “shaaditemplate.com” line off the foot of this card, in every image, PDF and video you make from it. ' : need === 'video' ? 'HD 9:16 video with the animation and music. ' : ''}Pay once, then edit and download as often as you like{mark ? ' on this browser' : ', on any device with your edit link'}.
        </p>
        {couple && !WORDS.has(template) && names !== '*' ? (
          <p className="mt-2 rounded-md bg-zari/15 px-3 py-2 text-[14px] text-ink">
            Names on it: <span className="font-medium">{couple[0]} &amp; {couple[1]}</span>. Check the spelling: they lock once you pay.
          </p>
        ) : names && <p className="mt-2 rounded-md bg-zari/15 px-3 py-2 text-[14px] text-ink">{WORDS.has(template) ? (names === '*' ? 'After you pay, type the new words. They are fixed again at your next download.' : "Check the card's words first. Once you pay, they can't be changed on this card without paying again.") : names === '*' ? 'After you pay, type the new names. They are fixed again at your next download.' : "Check the couple's names first. Once you pay, they can't be changed on this card without paying again."}</p>}
        {RUPEES ? <p className="mt-2 text-[13px] text-ink/60">Pay by UPI, card or netbanking, right here. {off ? <span className="font-medium text-wine">{off.by ? `${off.by}'s code` : 'Code'} applied: ₹{off.off} off, you pay ₹{off.pay}.{need === 'video' && " Not with the ₹9 mark discount."}</span> : null}</p> : <p className="mt-2 text-[13px] text-ink/60">Message us on WhatsApp. Once you have paid, we send you a code that unlocks it here.</p>}
        {again && RUPEES && (
          <p role="status" className="mt-2 rounded-md bg-rose/40 p-2.5 text-[14px] text-ink/80">
            Your payment has not come through yet. If UPI did not open or kept loading, press Pay again and choose a card or netbanking, or{' '}
            <a href={whatsApp} className="text-wine underline underline-offset-2">
              message us on WhatsApp
            </a>
            . If money left your account, it unlocks here in a few minutes or comes back to you.
          </p>
        )}
        {RUPEES && !mark && !off && (
          <details className="mt-3 text-[14px] text-ink/80">
            <summary className="cursor-pointer py-1 text-ink/60 pointer-coarse:min-h-11 pointer-coarse:py-3 hover:text-wine">More options</summary>
        {need === 'video' && !bundle && (
          <label className="mt-3 flex items-start gap-2 text-[14px] text-ink/80 pointer-coarse:min-h-11">
            <input type="checkbox" checked={credit} onChange={(e) => setOn(e.target.checked)} className="mt-1 size-4 accent-wine" />
            Keep the small 'shaaditemplate.com' mark on the whole video and pay ₹{CREDIT_OFF} less
          </label>
        )}
        {!credit && (
          <label className="mt-3 flex items-start gap-2 text-[14px] text-ink/80 pointer-coarse:min-h-11">
            <input type="checkbox" checked={bundle} onChange={(e) => setBundle(e.target.checked)} className="mt-1 size-4 accent-wine" />
            Add Premium for your wedding website, ₹{BUNDLE_PRICE} (instead of the full Premium price)
          </label>
        )}
          </details>
        )}
        {error && <p role="alert" className="mt-2 text-[14px] text-wine">{error}</p>}
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <button type="button" autoFocus onClick={go} disabled={busy} className={modalPrimary}>
            {busy && <Loader2 className="size-4 animate-spin" />} {confirming ? 'Confirming payment...' : RUPEES ? <>Pay {off || credit || bundle ? <span className="text-zari">₹{value}</span> : costOnWine}{again ? ' again' : ''}</> : <>Ask on WhatsApp ({costMark})</>}
          </button>
          <button type="button" onClick={onClose} className={modalLink}>
            Not now
          </button>
          {code === null && !bundle && !mark && (
            <button type="button" onClick={() => setCode('')} className="ml-auto py-2 text-sm text-ink/60 underline underline-offset-2 pointer-coarse:min-h-11 hover:text-wine">
              Have a code?
            </button>
          )}
        </div>
        {code !== null && (
          <form onSubmit={redeem} className="mt-3 flex gap-2">
            <input autoFocus value={code} onChange={(e) => setCode(e.target.value)} placeholder="Your code" aria-label="Your code" autoCapitalize="characters" className={`${inputCls} flex-1 uppercase`} />
            <button type="submit" disabled={busy || !code.trim()} className="rounded-full px-4 py-2 text-sm text-wine ring-1 ring-wine/40 disabled:opacity-60 pointer-coarse:min-h-11 hover:bg-wine/5">
              Use code
            </button>
          </form>
        )}
    </Modal>
  )
}

// What this browser already knows of the payer (the email and WhatsApp number given for the edit link), for Checkout to fill in.
function known() {
  try {
    const v = JSON.parse(localStorage.getItem('cardreach') ?? 'null')
    const contact = String(v?.phone ?? '')
    return { ...(v?.email && { email: String(v.email) }), ...(/^\+?\d{8,15}$/.test(contact) && { contact }) }
  } catch {
    return {}
  }
}

// After a payment: the one "Send a friend 10% off" code that payment earns (worker referral), to share on WhatsApp or copy.
function PreviewAsk({ file, text, url, template, onClose }: { file: File; text: string; url: string; template: string; onClose: () => void }) {
  // Some desktop browsers say they can share files and then refuse (or have no share menu): fall back to save and WhatsApp.
  const [failed, setFailed] = useState(false)
  const files = !failed && !!navigator.canShare?.({ files: [file] })
  const done = (method: string) => track('preview_share', { template, method })
  const share = () =>
    navigator.share({ files: [file], text }).then(
      () => (done('share'), onClose()),
      (e) => {
        console.error(e)
        if (e?.name !== 'AbortError') (setFailed(true), track('preview_share_failed', { template, error: String(e?.name ?? e).slice(0, 60) }))
      },
    )
  return (
    <Modal id="preview-title" onClose={onClose}>
      <h2 id="preview-title" className={modalTitle}>Share preview with family</h2>
      <p className="mt-1 text-ink/70">A free picture of the cover, marked PREVIEW, with a link to this design.</p>
      <img src={url} alt="Card preview" className="mx-auto mt-3 max-h-[45vh] w-auto rounded-md shadow" />
      <div className="mt-5 flex flex-wrap items-center gap-4">
        {files ? (
          <button type="button" autoFocus onClick={share} className={modalPrimary}>
            <Share2 className="size-4" /> Share
          </button>
        ) : (
          <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" onClick={() => (save(file), done('download'))} className={modalPrimary}>
            Save and open WhatsApp
          </a>
        )}
        <button type="button" onClick={() => (save(file), done('save'))} className={modalLink}>
          Save picture
        </button>
        <button type="button" onClick={onClose} className="ml-auto py-2 text-sm text-ink/60 underline underline-offset-2">
          Close
        </button>
      </div>
      {!files && <p className="mt-3 text-sm text-ink/60">{failed ? 'This browser could not open its share menu. ' : ''}On a computer, attach the saved picture in the WhatsApp chat.</p>}
    </Modal>
  )
}

function ReferAsk({ id, template, kind, onClose }: { id: string; template: string; kind: PaidKind; onClose: () => void }) {
  const [code, setCode] = useState('')
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    api<{ code: string }>('cards/referral', { method: 'POST', body: { id, template, kind } }).then(
      (r) => (setCode(r.code), track('referral_shown', { template, kind })),
      () => onClose(),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  if (!code) return null
  const link = `https://shaaditemplate.com/?code=${code}`
  const text = `I made our card on ShaadiTemplate. Here is 10% off yours: ${link}`
  return (
    <Modal id="refer-title" onClose={onClose}>
      <h2 id="refer-title" className={modalTitle}>Send a friend 10% off</h2>
      <p className="mt-1 text-ink/70">Thank you for paying. Share this code with a friend getting married: it takes 10% off one paid download, once.</p>
      <p className="mt-3 rounded-md bg-zari/15 px-3 py-2 text-center font-mono text-[17px] tracking-wider text-ink">{code}</p>
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" onClick={() => track('referral_share', { template, kind, via: 'whatsapp' })} className={modalPrimary}>
          Share on WhatsApp
        </a>
        <button type="button" onClick={() => navigator.clipboard?.writeText(text).then(() => (setCopied(true), track('referral_share', { template, kind, via: 'copy' })), () => {})} className={modalLink}>
          {copied ? 'Copied' : 'Copy'}
        </button>
        <button type="button" onClick={onClose} className="ml-auto py-2 text-sm text-ink/60 underline underline-offset-2">
          Done
        </button>
      </div>
    </Modal>
  )
}

function ReachAsk({ onAnswer }: { onAnswer: (form?: { email: string; phone: string; marketing: boolean }) => void }) {
  const [form, setForm] = useState(() => {
    const empty = { email: '', phone: '', marketing: US }
    try {
      const v = JSON.parse(localStorage.getItem('cardreach') ?? 'null')
      return v && typeof v === 'object' ? { email: String(v.email ?? ''), phone: String(v.phone ?? ''), marketing: typeof v.marketing === 'boolean' ? v.marketing : US } : empty
    } catch {
      return empty
    }
  })
  const [error, setError] = useState('')
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const email = form.email.trim()
    const phone = form.phone.replace(/[\s()-]/g, '')
    if (!email) return setError('Add your email to get the link, or choose Just download.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return setError('Check your email address.')
    if (phone && !/^\+?\d{8,15}$/.test(phone)) return setError('Check your WhatsApp number.')
    onAnswer({ email, phone, marketing: form.marketing })
  }
  return (
    <Modal id="reach-title" onClose={() => onAnswer()}>
      <form onSubmit={submit}>
        <h2 id="reach-title" className={modalTitle}>Keep editing later?</h2>
        <p className="mt-1 text-ink/70">We'll send you a link to this card, so you can change it on any phone or computer. Your download starts either way.</p>
        <label className="mt-4 block text-[13px] text-ink/65">
          Email
          {/* Not focused on phones: the keyboard would open over the ask and hide "Just download". */}
          <input autoFocus={!matchMedia('(pointer: coarse)').matches} required type="email" autoComplete="email" maxLength={120} value={form.email} onChange={(e) => (setForm({ ...form, email: e.target.value }), setError(''))} className={inputCls} />
        </label>
        <label className="mt-3 block text-[13px] text-ink/65">
          WhatsApp number (optional)
          <input type="tel" autoComplete="tel" maxLength={30} placeholder="+91" value={form.phone} onChange={(e) => (setForm({ ...form, phone: e.target.value }), setError(''))} className={inputCls} />
        </label>
        <label className="mt-3 flex items-start gap-2 text-[14px] text-ink/75 pointer-coarse:min-h-11">
          <input type="checkbox" checked={form.marketing} onChange={(e) => setForm({ ...form, marketing: e.target.checked })} className="mt-1 size-4 accent-wine" />
          Also send me new designs and offers now and then.
        </label>
        {error && <p role="alert" className="mt-2 text-[14px] text-wine">{error}</p>}
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <button type="submit" className={modalPrimary}>
            Send my link and download
          </button>
          <button type="button" onClick={() => onAnswer()} className={modalLink}>
            Just download
          </button>
        </div>
        <p className="mt-3 text-[12px] text-ink/55">
          Used only to send your link and, {US ? 'unless you untick it' : 'if ticked'}, news. <a href="/privacy.html#cards" className="underline">Privacy</a>
        </p>
      </form>
    </Modal>
  )
}

// Music for an animated card's video, as on a website: the design's own soundtrack (put inside the video file), none,
// a ready-picked film song or any song from YouTube. YouTube doesn't let its songs be copied into a file, so with one
// the video saves silent and Send adds the song's link to the message. Each choice can be heard here first.
function CardMusic({ value, own, onChange }: { value?: string; own?: string; onChange: (v: string | undefined) => void }) {
  const [yt, setYt] = useState(!!value && value !== 'off' && !SONGS.some((s) => s.link === value))
  const [hearing, setHearing] = useState('')
  const audio = useRef<HTMLAudioElement>(null)
  const choice = yt ? 'youtube' : (value ?? (own ? 'own' : 'off'))
  const clip = yt && value ? youTubeClip(value) : undefined
  const pick = (v: string) => {
    setYt(v === 'youtube')
    onChange(v === 'own' ? undefined : v === 'youtube' ? 'off' : v)
    setHearing('')
    audio.current?.pause()
  }
  const hear = (id: string) => {
    audio.current?.pause()
    if (hearing === id) return setHearing('')
    setHearing(id)
    if (id === 'own') audio.current?.play().catch(() => setHearing(''))
  }
  const row = 'flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 py-2 ring-1 transition'
  const ring = (on: boolean) => (on ? 'bg-paper ring-wine/40' : 'ring-wine/10 hover:ring-wine/25')
  const toggle = (id: string, label: string) => (
    <button type="button" onClick={() => hear(id)} aria-label={`${hearing === id ? 'Pause' : 'Play'} ${label}`} className="grid size-9 shrink-0 place-items-center rounded-full text-wine ring-1 ring-wine/20 hover:bg-wine/5 pointer-coarse:size-11">
      <svg viewBox="0 0 16 16" className="size-3.5" fill="currentColor" aria-hidden>
        {hearing === id ? <path d="M4 2.5h2.6v11H4zM9.4 2.5H12v11H9.4z" /> : <path d="M4.5 2.2v11.6L13.5 8z" />}
      </svg>
    </button>
  )
  const radio = (v: string, label: string, hearAs?: string) => (
    <div key={v} className={`${row} ${ring(choice === v)}`}>
      <label className="flex flex-1 cursor-pointer items-center gap-3 text-[15px] text-ink/85">
        <input type="radio" name="card-music" checked={choice === v} onChange={() => pick(v)} className="size-4 accent-wine" />
        {label}
      </label>
      {hearAs && toggle(hearAs, label)}
    </div>
  )
  const heardSong = hearing && hearing !== 'own' ? youTubeClip(hearing) : undefined
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 text-[13px] text-ink/65">Music in the video</legend>
      {own && <audio ref={audio} src={own} onEnded={() => setHearing('')} />}
      {own && radio('own', 'The design’s own music', 'own')}
      {radio('off', 'No music')}
      {SONGS.map((s) => radio(s.link, s.name, s.link))}
      {radio('youtube', 'A song of your choice from YouTube')}
      {yt && (
        <label className="block pl-6">
          <span className="text-[13px] text-ink/65">YouTube link</span>
          <input type="url" inputMode="url" value={value === 'off' ? '' : (value ?? '')} onChange={(e) => onChange(e.target.value.trim() || 'off')} placeholder="https://youtu.be/…" maxLength={200} className={inputCls} />
          {value && value !== 'off' && !clip && <span className="mt-1 block text-[13px] text-wine">That doesn’t look like a YouTube video link. Copy it from Share on the video.</span>}
          {clip && <span className="mt-2 inline-block">{toggle(value!, 'this song')}</span>}
        </label>
      )}
      {heardSong && <Heard key={hearing} {...heardSong} />}
      <p className="text-[13px] text-ink/55">
        {choice === 'own'
          ? 'Goes inside the video you download, in time with the card.'
          : choice === 'off'
            ? 'The video downloads silent.'
            : 'YouTube doesn’t allow its songs inside a downloaded video, so the video saves silent and Send adds the song’s link to your message. To play it over the card, add the song when you post it to WhatsApp Status or Instagram.'}
      </p>
    </fieldset>
  )
}

// A YouTube song heard before choosing it, in an out-of-sight player, as in the website editor.
function Heard({ id, start, end }: { id: string; start: number; end?: number }) {
  const box = useRef<HTMLDivElement>(null)
  useClipPlayer(box, id, start, end, { autoplay: true })
  return <div ref={box} aria-hidden className="pointer-events-none fixed bottom-0 left-0 -z-10 size-[200px] opacity-0" />
}
