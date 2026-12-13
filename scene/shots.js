/*
   SHOT LIST — which moment of the background film each part of the page shows.

   The film (public/film/) is real drone footage cut into one journey, 51 s long:
     0.0 –  8.0  misty forest at dawn          (hero)
     7.2 – 15.2  forest and river               (about)
    14.4 – 22.4  mountain lake at sunrise       (certifications)
    21.6 – 33.6  peaks sweeping through cloud   (builds, pinned for 6 screens)
    32.8 – 42.8  sunset over the ridges         (all projects)
    42.0 – 51.0  northern lights                (experience, contact)
   Neighbouring clips overlap by 0.8 s where they cross-fade.

   Each key is anchored to a section's scroll position ("top top") plus an offset in
   viewport heights; `sec: 'end'` is the bottom of the page. Between keys the film plays
   at a steady rate as you scroll (ease 'none'), so footage never speeds up and slows down.

   t    : film time in seconds
   dim  : how much the film is dimmed behind the content (0 = full brightness)
   lb   : letterbox bars (0..1)
*/

export const FILM_DURATION = 51

export const KEYS = [
  { sec: 'hero', vh: 0, t: 0.2, dim: 0.05, lb: 1 },
  { sec: 'about', vh: -0.35, t: 6.6, dim: 0.25, lb: 0.6 },
  { sec: 'about', vh: 0.1, t: 8.4, dim: 0.6, lb: 0 },
  { sec: 'about', vh: 0.9, t: 14.0, dim: 0.6, lb: 0 },
  { sec: 'certs', vh: 0, t: 15.4, dim: 0.5, lb: 0 },
  { sec: 'certs', vh: 0.7, t: 21.2, dim: 0.5, lb: 0 },
  { sec: 'builds', vh: 0, t: 22.6, dim: 0.35, lb: 0 },
  { sec: 'builds', vh: 6, t: 32.6, dim: 0.35, lb: 0 },
  { sec: 'gallery', vh: 0, t: 33.8, dim: 0.6, lb: 0 },
  { sec: 'gallery', vh: 1, t: 41.6, dim: 0.6, lb: 0 },
  { sec: 'experience', vh: 0, t: 43.0, dim: 0.55, lb: 0 },
  { sec: 'contact', vh: -0.4, t: 47.5, dim: 0.35, lb: 0.4 },
  { sec: 'end', vh: 0, t: 50.9, dim: 0.2, lb: 1 },
].map(k => ({ ...k, ease: 'none' }))

export const SECTIONS = ['hero', 'about', 'certs', 'builds', 'gallery', 'experience', 'contact']

/* Flattens a key into the rig's scalar fields (GSAP tweens plain numbers). */
export function pose(k) {
  return { t: k.t, dim: k.dim, lb: k.lb }
}
