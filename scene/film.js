import { gsap } from 'gsap'
import { createDirector } from './director.js'
import { FILM_DURATION } from './shots.js'

/*
   FILM — real drone footage behind the page, scrubbed by scroll.

   Scrolling down plays the film forward, scrolling up plays it back, and it holds still
   when you stop. A light 540p film streams first so the scenes move within a second or two;
   on desktop the sharp 1080p film loads in the background and takes over at the same frame.
   Files live in public/film/ and are encoded with a keyframe every few frames, which is
   what makes seeking smooth in both directions.
*/

const SOURCES = {
  hd: '/film/journey-1080.mp4',
  sd: '/film/journey-540.mp4',
}

export function initFilm(video) {
  const root = document.documentElement
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const saveData = navigator.connection?.saveData || /(^|-)2g$/.test(navigator.connection?.effectiveType || '')
  const small = window.innerWidth < 900 || !window.matchMedia('(pointer: fine)').matches
  const still = reduced || saveData

  const director = createDirector({ reduced: still })
  let lastLb = -1
  let lastDim = -1
  let ready = false
  let lastSeek = -1

  // Letterbox + dimming follow the same scroll timeline as the footage
  const intro = { v: still ? 1 : 0 }
  if (!still) gsap.to(intro, { v: 1, duration: 2.2, ease: 'expo.out', delay: 0.2 })

  // Gentle drift toward the cursor, so the frame feels like a window, not a flat image
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 }
  const drift = !still && !small
  if (drift) {
    window.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1
    }, { passive: true })
  }

  function apply(dt) {
    director.update(dt)
    const r = director.rig

    if (ready) {
      const t = Math.min(Math.max(r.t, 0), FILM_DURATION - 0.05)
      // Only seek when the frame would actually change (~half a frame at 30 fps)
      if (Math.abs(t - lastSeek) > 0.016 && !video.seeking) {
        video.currentTime = t
        lastSeek = t
      }
    }

    if (drift) {
      const nx = pointer.sx + (pointer.x - pointer.sx) * 0.05
      const ny = pointer.sy + (pointer.y - pointer.sy) * 0.05
      if (Math.abs(nx - pointer.sx) + Math.abs(ny - pointer.sy) > 0.0005) {
        pointer.sx = nx
        pointer.sy = ny
        video.style.transform = `translate3d(${(-nx * 0.9).toFixed(3)}%, ${(-ny * 0.9).toFixed(3)}%, 0) scale(1.045)`
      }
    }

    const lb = Math.round(r.lb * intro.v * 1000) / 1000
    if (lb !== lastLb) { root.style.setProperty('--lb', lb); lastLb = lb }
    const dim = Math.round(r.dim * 100) / 100
    if (dim !== lastDim) { root.style.setProperty('--scrim', dim); lastDim = dim }
  }

  const tick = (time, deltaMs) => { if (!document.hidden) apply(deltaMs / 1000) }

  // Point a <video> at a source and wait until it can show a frame
  async function attach(el, src) {
    el.muted = true
    el.preload = 'auto'
    el.src = src
    el.load()
    await new Promise((resolve, reject) => {
      if (el.readyState >= 2) return resolve()
      const timer = setTimeout(() => reject(new Error('timed out loading the film')), 25000)
      el.addEventListener('loadeddata', () => { clearTimeout(timer); resolve() }, { once: true })
      el.addEventListener('error', () => { clearTimeout(timer); reject(el.error) }, { once: true })
    })
    // iOS only paints seeked frames after the video has played once. Muted autoplay is normally
    // allowed; if it's blocked (e.g. Low Power Mode) the poster stays and we retry on the first touch.
    const prime = () => el.play().then(() => el.pause())
    try {
      await prime()
    } catch {
      window.addEventListener('pointerdown', () => prime().catch(() => {}), { once: true, passive: true })
    }
  }

  async function load() {
    // 1) Start moving at once: stream the light 540p film (4.9 MB). It begins playing from the
    //    first few hundred KB and buffers the rest while the visitor reads the hero.
    await attach(video, SOURCES.sd)
    ready = true
    lastSeek = -1
    apply(1)
    video.classList.add('is-live')

    // 2) Desktop on a decent connection: fetch the sharp 1080p film in the background, then swap
    //    it in at exactly the same frame. Held fully in memory so every seek is instant.
    const downlink = navigator.connection?.downlink ?? 10
    const forceHd = import.meta.env.DEV && location.search.includes('forcehd') // dev testing only
    if (!forceHd && (small || downlink < 3)) return
    const res = await fetch(SOURCES.hd)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const url = URL.createObjectURL(await res.blob())
    const next = video.cloneNode(false)
    next.removeAttribute('src')
    await attach(next, url)
    next.currentTime = video.currentTime
    await new Promise(resolve => next.addEventListener('seeked', resolve, { once: true }))
    next.style.transform = video.style.transform
    next.classList.add('is-live')
    const old = video
    video.replaceWith(next)
    video = next
    lastSeek = -1
    old.removeAttribute('src')
    old.load() // release the 540p stream
  }

  window.addEventListener('pagehide', e => {
    // (not when the page is only cached for Back/Forward — it would come back without its film)
    if (!e.persisted && video.src.startsWith('blob:')) URL.revokeObjectURL(video.src)
  })

  if (still) {
    // A still frame: the poster stays, nothing plays or scrubs
    video.classList.add('is-live', 'is-still')
    if (reduced) root.classList.add('reduced-motion')
    apply(1)
    return { director }
  }

  gsap.ticker.add(tick)
  load().catch(err => {
    // If the 1080p upgrade fails the 540p film simply keeps playing; if nothing loaded, the poster stays
    console.warn('Background film:', err)
  })

  if (import.meta.env.DEV) window.__film = { video, director }
  return { director }
}
