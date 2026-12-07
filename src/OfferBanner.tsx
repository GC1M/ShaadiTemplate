import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { afterPrice, cardPrice, offerLive, OFFER_ENDS, RUPEES, type PaidKind } from './price'

const HIDE = `offer-hide:${OFFER_ENDS}`

const hidden = () => {
  try {
    return localStorage.getItem(HIDE) === '1'
  } catch {
    return false
  }
}

const left = (at = Date.now()) => Math.max(0, Date.parse(OFFER_ENDS) - at)

const clock = (ms: number) => {
  const s = Math.floor(ms / 1000)
  const hh = String(Math.floor(s / 3600)).padStart(2, '0')
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return `${hh}:${mm}:${ss}`
}

// Same shipped code: words change themselves as OFFER_ENDS nears (no redeploy at 12h / 1h).
const endLabel = (ms: number) => {
  if (ms < 3_600_000) return `Last hour · ${clock(ms)}`
  if (ms < 12 * 3_600_000) return `Ends tonight · ${clock(ms)}`
  return `Ends in ${clock(ms)}`
}

const seeDesigns = () => {
  // Gallery uses #templates as a scroll target; from the editor / a website, that hash also leaves the other view.
  if (location.hash === '#edit' || location.hash.startsWith('#/')) {
    location.hash = 'templates'
    return
  }
  document.getElementById('templates')?.scrollIntoView({ behavior: 'smooth' })
  if (location.hash !== '#templates') history.replaceState(null, '', `${location.pathname}${location.search}#templates`)
}

const clearBannerChrome = () => {
  delete document.documentElement.dataset.offerBanner
  document.documentElement.style.removeProperty('--offer-banner-h')
}

// Slim sticky bar for INR intro prices only. Dismissed until OFFER_ENDS (localStorage), then gone.
export function OfferBanner() {
  const [show, setShow] = useState(() => RUPEES && offerLive() && !hidden())
  const [ms, setMs] = useState(left)
  const bar = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (show) document.documentElement.dataset.offerBanner = '1'
    else clearBannerChrome()
    return clearBannerChrome
  }, [show])

  useEffect(() => {
    if (!show || !bar.current) return
    const el = bar.current
    const sync = () => document.documentElement.style.setProperty('--offer-banner-h', `${el.offsetHeight}px`)
    sync()
    const ro = new ResizeObserver(sync)
    ro.observe(el)
    return () => ro.disconnect()
  }, [show])

  useEffect(() => {
    if (!show) return
    const tick = () => {
      const n = left()
      setMs(n)
      if (n <= 0) setShow(false)
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [show])

  if (!show) return null

  const close = () => {
    try {
      localStorage.setItem(HIDE, '1')
    } catch {
      /* storage off: stays closed for this visit only */
    }
    setShow(false)
  }

  return (
    <div ref={bar} className="sticky top-0 z-40 border-b border-zari/35 bg-wine text-rose shadow-[0_6px_18px_-12px_rgba(10,0,4,0.55)]">
      <div className="mx-auto flex max-w-6xl items-start gap-2 px-3 py-2 sm:items-center sm:gap-3 sm:px-6 sm:py-2.5">
        <p className="min-w-0 flex-1 text-[12.5px] leading-snug sm:text-[14px]">
          <span role="status">Shaadi season special: lock in your download. Videos ₹19 · Cards ₹9.</span>{' '}
          <span aria-hidden className="mt-0.5 inline-block whitespace-nowrap font-medium tabular-nums tracking-wide text-zari sm:mt-0 sm:ml-1">
            {endLabel(ms)}
          </span>
          <button
            type="button"
            onClick={seeDesigns}
            className="mt-0.5 ml-2 inline-block whitespace-nowrap font-medium text-zari underline decoration-zari/50 underline-offset-4 hover:text-rose hover:decoration-rose sm:mt-0"
          >
            See designs
          </button>
        </p>
        <button type="button" onClick={close} aria-label="Dismiss offer" className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-rose/70 hover:bg-white/10 hover:text-rose pointer-coarse:min-h-11 pointer-coarse:min-w-11">
          <X className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  )
}

// While the offer runs: ~~₹49~~ ₹19 Hurry (and ~~₹29~~ ₹9). After OFFER_ENDS, plain new price only.
// `dark` = on wine/velvet (Pay button, editor header): rose + zari so it stays readable.
export function CardPriceMark({ kind, dark }: { kind: PaidKind; dark?: boolean }) {
  const live = cardPrice(kind)
  if (!RUPEES || !offerLive()) return <span className={dark ? 'text-rose' : undefined}>{live}</span>
  return (
    <span className="inline-flex items-baseline gap-1.5">
      <s className={`font-normal ${dark ? 'text-rose/55' : 'text-ink/40'}`}>{afterPrice(kind)}</s>
      <span className={`font-semibold ${dark ? 'text-zari' : 'text-wine'}`}>{live}</span>
      <span className={`rounded-sm px-1 py-px text-[10px] font-semibold uppercase tracking-wide ${dark ? 'bg-zari text-wine-deep' : 'bg-zari/25 text-wine-deep'}`}>Hurry</span>
    </span>
  )
}
