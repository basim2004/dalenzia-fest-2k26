# Prompt: add the "Nueva Era" animated art as the homepage hero

Copy everything below into the chat that has your website's HTML/CSS.

---

I have a finished animated artwork ("Nueva Era – A new era begins") that must become the **first-fold hero section of my homepage**. First read the existing homepage HTML/CSS I provide (header/nav, sections, fonts, colours, breakpoints, framework). Then integrate the hero so it matches the site. Do not redesign the artwork.

## Assets I will give you
1. `nueva_era_hero.html` – self-contained animated version (WebGL canvas, 9:16, 1080x1920, all images embedded, no external requests). Contains: `canvas#c`, a sound button `button#sb`, a hint `div#h`.
2. `nueva_era_hero.mp4` – 9.5 s, 1080x1920, 30 fps, loopable, with audio (use as fallback only).
3. `nueva_era_poster.jpg` – first frame, used as poster/fallback image.

## What the artwork does (must stay exactly like this)
- The artwork itself is **completely stable**: no camera movement, no parallax, no zoom, no rotation of the whole image. Only individual elements animate.
- Animated elements: gramophone (sound waves + vibration), old radio (dial glow + needle), book page turning (page lifts, flips and lands every ~9.5 s), cloth/scroll shimmer, desk lamp (glow, flicker, tap to switch on/off), clock (shows real local time with second hand), hourglass (falling sand), paper plane and leaf (gentle float/sway), floating square dots, gold border shimmer, logo/text shimmer.
- Sound: vintage gramophone tune, vinyl crackle, clock tick, lamp click. **Sound is OFF until the visitor taps the sound button** (browser autoplay rules). Keep that behaviour and keep a visible mute/unmute button.

## Requirements
1. **Placement:** hero = first thing visible on the homepage, `min-height: 100svh` (use `svh`/`dvh` so mobile browser bars do not cut it). Keep the existing header/nav on top of it (adjust padding so the header does not cover the logo inside the art).
2. **Layout:** the art is 9:16 and must never be cropped, stretched or distorted. Mobile: fit full width/height (contain). Desktop/tablet: centre it with `object-fit: contain` behaviour and fill the side areas with the same deep red/orange background (`#4a0f18` to match the art edges, or a soft blurred/gradient extension). No visible seams.
3. **Embedding:** prefer an `<iframe src="nueva_era_hero.html" loading="eager" title="Nueva Era animated hero" allow="autoplay">` with `border:0; width:100%; height:100%` inside the hero wrapper (simple and isolated). If the site is a framework project, inline it as a component instead, keeping the same canvas size and shader code unchanged.
4. **Performance:** pause or remove the animation when the hero is scrolled out of view (IntersectionObserver; for the iframe, post a message or toggle `visibility`), pause when the tab is hidden, respect `prefers-reduced-motion` (show the poster, no animation).
5. **Fallbacks:** if WebGL is unavailable or fails, show `nueva_era_poster.jpg`; as an optional second fallback use the mp4 as `<video autoplay muted loop playsinline poster="nueva_era_poster.jpg">`.
6. **Sound button:** keep it top-right, style it to match the site's header (same font, radius, colours), respect the iOS safe area, and make it reachable by keyboard (focus ring, aria-label "Toggle sound").
7. **Do not** put new text or buttons on top of the artwork itself; if a headline/CTA is needed, place it directly below the art or in the scroll area after the hero, using the site's own fonts.
8. Keep Core Web Vitals sane: reserve the hero height in CSS (no layout shift), give the poster `fetchpriority="high"`, do not block the page's other scripts.
9. Accessibility: meaningful `title`/`alt`, no flashing, motion is gentle.

## Deliver
- The updated homepage HTML/CSS (only the changed parts, clearly marked), plus where to put the three asset files.
- A short checklist of what you tested at 360 px, 768 px and 1440 px widths.
- Tell me if anything in my existing CSS conflicts (z-index, sticky header, overflow hidden, etc.) and how you resolved it.
