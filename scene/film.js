import { gsap } from 'gsap'
import { createDirector } from './director.js'
import { FILM_DURATION } from './shots.js'

/*
   FILM — real drone footage behind the page, scrubbed by scroll.

   Scrolling down plays the film forward, scrolling up plays it back, and it holds still
   when you stop. The whole file is fetched into memory first so every seek is instant
   (no waiting on the network mid-scroll); until then the poster frame shows.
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

  async function load() {
    const src = small ? SOURCES.sd : SOURCES.hd
    try {
      // Whole file into memory → instant seeks in both directions
      const res = await fetch(src)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const blob = await res.blob()
      video.src = URL.createObjectURL(blob)
    } catch (err) {
      console.warn('Film streaming instead of preloading:', err)
      video.src = src
    }
    video.muted = true
    video.preload = 'auto'
    video.load()
    await new Promise((resolve, reject) => {
      if (video.readyState >= 2) return resolve()
      const timer = setTimeout(() => reject(new Error('timed out loading the film')), 20000)
      video.addEventListener('loadeddata', () => { clearTimeout(timer); resolve() }, { once: true })
      video.addEventListener('error', () => { clearTimeout(timer); reject(video.error) }, { once: true })
    })
    // iOS only paints seeked frames after the video has played once. Muted autoplay is normally
    // allowed; if it's blocked (e.g. Low Power Mode) the poster stays and we retry on the first touch.
    const prime = () => video.play().then(() => video.pause())
    try {
      await prime()
    } catch {
      window.addEventListener('pointerdown', () => prime().catch(() => {}), { once: true, passive: true })
    }
    ready = true
    lastSeek = -1
    apply(1)
    video.classList.add('is-live')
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
    console.warn('Background film unavailable, keeping the poster frame.', err)
    video.classList.add('is-live', 'is-still')
  })

  if (import.meta.env.DEV) window.__film = { video, director }
  return { director }
}
