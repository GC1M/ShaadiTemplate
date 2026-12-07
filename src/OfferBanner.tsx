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

// Same shipped code: words change themselves as OFFER_ENDS nears (no redeploy at 1h).
const endLabel = (ms: number) => (ms < 3_600_000 ? `Last hour · ${clock(ms)}` : `Ends in ${clock(ms)}`)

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
    <div
      ref={bar}
      className="offer-banner sticky top-0 z-40 border-b border-zari/50 bg-wine-deep text-rose shadow-[0_10px_28px_-10px_rgba(10,0,4,0.7)]"
    >
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-3 py-3.5 sm:gap-4 sm:px-6 sm:py-4">
        <div className="min-w-0 flex-1 text-center sm:text-left">
          <p role="status" className="font-display text-[22px] leading-tight tracking-[-0.01em] sm:text-[28px]">
            Shaadi season special
          </p>
          <p className="mt-1 text-[14px] leading-snug text-rose/90 sm:text-[16px]">
            Lock in your download: videos <span className="font-semibold text-zari">{cardPrice('video')}</span>
            <span className="text-rose/50"> · </span>
            cards <span className="font-semibold text-zari">{cardPrice('static')}</span>
          </p>
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
            <span
              aria-hidden
              className="inline-flex items-center rounded-full border border-zari/50 bg-black/25 px-3 py-1 text-[13px] font-semibold tabular-nums tracking-wide text-zari sm:text-[14px]"
            >
              {endLabel(ms)}
            </span>
            <button
              type="button"
              onClick={seeDesigns}
              className="zari-button inline-flex min-h-9 items-center rounded-full px-4 text-[13px] font-semibold text-wine-deep sm:min-h-10 sm:px-5 sm:text-[14px]"
            >
              See designs
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={close}
          aria-label="Dismiss offer"
          className="inline-flex size-10 shrink-0 items-center justify-center self-start rounded-full text-rose/70 hover:bg-white/10 hover:text-rose pointer-coarse:min-h-11 pointer-coarse:min-w-11 sm:self-center"
        >
          <X className="size-5" aria-hidden />
        </button>
      </div>
    </div>
  )
}

// While the offer runs: ~~₹49~~ ₹19 Hurry (and ~~₹29~~ ₹9). After OFFER_ENDS, plain new price only.
// `dark` = on wine/velvet (Pay button, editor header): rose + zari so it stays readable.
// One timeout at OFFER_ENDS so a tab left open past the cutoff drops the strikethrough (Pay still uses cardPrice() at click).
export function CardPriceMark({ kind, dark }: { kind: PaidKind; dark?: boolean }) {
  const [, tick] = useState(0)
  useEffect(() => {
    const ms = Date.parse(OFFER_ENDS) - Date.now()
    if (!RUPEES || ms <= 0) return
    const id = setTimeout(() => tick((n) => n + 1), ms + 1)
    return () => clearTimeout(id)
  }, [])
  const live = cardPrice(kind)
  if (!RUPEES || !offerLive()) return <span className={dark ? 'text-rose' : undefined}>{live}</span>
  return (
    <span className="inline-flex items-baseline gap-1.5">
      <s className={`font-normal decoration-2 ${dark ? 'text-rose/70 decoration-rose' : 'text-ink/60 decoration-wine'}`}>{afterPrice(kind)}</s>
      <span className={`font-semibold ${dark ? 'text-zari' : 'text-wine'}`}>{live}</span>
      <span className={`rounded-sm px-1 py-px text-[10px] font-semibold uppercase tracking-wide ${dark ? 'bg-zari text-wine-deep' : 'bg-zari/25 text-wine-deep'}`}>Hurry</span>
    </span>
  )
}
