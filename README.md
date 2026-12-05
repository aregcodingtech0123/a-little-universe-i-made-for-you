# roomopensforyou — 3D room prototype

A proof of concept for the central experience: a cozy, art-directed 3D bedroom that
visitors explore through authored, cinematic camera moves. No free camera, no physics.

Stack: Next.js 16 (App Router), React 19, TypeScript, three.js r187, React Three Fiber 9, Drei 10.

## Run

```bash
npm install
npm run dev        # http://localhost:3000
# or a production build
npm run build && npm start
npm run typecheck
```

## Architecture

```
src/
  app/                      Next.js shell (layout, fonts, global tokens)
  lib/
    hotspots.ts             ← the data model: hotspot ids, copy, and declarative camera views
    navigation.ts           the navigation reducer (room, close-ups and desk items)
    deskItems.ts            desk item ids, labels and placeholder letter copy
    notes.ts                typed note data (`Note`, `NoteCollection`) and the Open When… placeholders
    readerLayout.ts         on-screen rectangle of a readable page, shared by 3D and DOM
    palette.ts              single colour source for the 3D scene
    textures.ts             tiny procedural CanvasTextures (floor, night sky, photos, letter)
    useMediaQuery.ts        SSR-safe reduced-motion / coarse-pointer hooks
  components/
    RoomExperience.tsx      interaction state machine (selected / moving / hovered)
    ui/Overlay.tsx          DOM layer: title, hint + object chips, detail panel, back
    scene/
      RoomCanvas.tsx        <Canvas> + renderer/quality settings (client-only, lazy)
      RoomScene.tsx         composition: rig, lights, shell, hotspots
      cameraPose.ts         resolves a declarative view into a camera pose for the viewport
      CameraRig.tsx         owns the camera; plays transitions between poses
      Interactive.tsx       hotspot wrapper (hover glow, click guard) + HitArea
      Lighting.tsx          light rig + frozen ("static") shadow maps
      room/                 RoomShell (walls, window opening, trim), SetDressing, dimensions
      objects/              Desk, Bookshelf, RainyWindow, PhotoWall, Nightstand
      desk/                 desk items (letter, notebook, pen, crane) + shared motion helpers
    ui/desk/                letter / notebook reading pages (DOM); NotebookPages lists a collection, NoteSlip shows one note
    corverde/useCorverde.ts Corverde's behaviour: place, expression, gestures, dialogue, the close-up session
    scene/corverde/         Corverde's 3D figure (model.ts), animator (animator.ts), R3F glue (Corverde.tsx)
    ui/corverde/            Corverde's DOM side: hit control + speech bubble, settings beside the title
  lib/corverde/             Corverde's data and pure logic: dialogue, safe spots, places, close-up state machine, reactions
```

**Separation of concerns**

- *State* lives only in the reducer in `RoomExperience` (`select`, `back`, `arrive`). Nav
  buttons and 3D objects dispatch the same `select`. Selecting is possible only at rest in
  the home view, and a late arrival from a superseded move is ignored.
- *Camera views* are declarative (`target`, `direction`, `fitWidth`, `fitHeight`, optional
  `portrait` overrides). `cameraPose.ts` resolves them for the viewport, keeps the camera
  inside the room, and shifts the projection off-axis so the subject sits in the area the
  UI leaves free. Its UI sizes mirror `Overlay.module.css`; change them together.
- *Camera motion* is a quintic ease with a small lift. A move always starts from the live
  position and velocity, so Back or a rotation mid-flight bends the path without a stop.
- *Objects* are plain presentational components. Turning one into a hotspot is just
  `<Interactive id="…"><Thing/></Interactive>` plus an entry in `hotspots.ts`.

**Desk.** At the desk close-up, the letter, notebook, pen and paper crane can be picked up,
either in 3D or from the buttons in the panel. Back and Esc go up one level at a time
(note → collection → desk → room). Input waits for an item to settle, so a double press never skips
a level. The letter and notebook fly to the rectangle from `readerRect()`, and the HTML
page fades in exactly on top of them. The 3D side never renders text; the DOM side never
animates the object.

**Open When… notes.** The notebook lists a `NoteCollection` (`lib/notes.ts`) over turning sheets, a
few entries per sheet (fewer on small screens). Choosing an entry lays that note, as a slip, over the
right-hand page; the sheets stay mounted underneath, so the page, and focus, are as they were left. Notes
are pure data (`id`, `title`, `subtitle`, `paragraphs`, optional `symbol`): to add one, add an entry to
`OPEN_WHEN`; to add a second collection, pass it to `NotebookPages` in `Reader.tsx`. Note state is two more
fields in the navigation reducer (`note`, `noteClosing`), with the same guards as the items: Back and Esc
close one level, and input waits until the slip has gone.

**Corverde.** The room's companion: a little emerald heart with firefly wings. It only *observes* the
navigation state (`placeFor(nav)` in `lib/corverde/places.ts`) and never dispatches, so it cannot change
or block navigation. Responsibilities are split:

- *Dialogue* is data (`lib/corverde/dialogue.ts`): lines by topic plus `DIALOGUE_TIMING`. A line is said at
  most once per session (Corverde rather stays quiet than repeats itself). Edit copy there only.
- *Spots* (`lib/corverde/anchors.ts`) are hand-placed per place, with portrait overrides, checked against
  each view's framing on desktop and a 390×844 phone. While a page is open (letter, notebook, book, photo,
  envelope, note), Corverde waits *beside* it: `besidePage()` uses the same layout functions as the pages and
  tries right of the page, then above it (left of its close button), then below its left corner; with no room
  it stays at the place's spot, where the page's own 3D object hides it.
- *Behaviour* (`components/corverde/useCorverde.ts`) applies the priorities: reading > camera move > a poke >
  contextual reactions (arrivals, first discoveries, the window's sky after it has settled) > rare spontaneous
  lines (45–90 s apart). One bubble at a time, 3.6 s, never while reading or moving, dismissible by a tap or
  by pressing Corverde.
- *Animation* (`components/scene/corverde/animator.ts`) runs in `useFrame` with reused vectors and a fixed
  28-particle pool. It writes Corverde's screen position straight into its DOM control and bubble, so nothing
  re-renders React per frame. Corverde has no raycast targets: its DOM control is the hit area, so it never
  swallows a hotspot click.
- *Access*: the control is a real button (Enter / Space), with a visible focus ring, removed from the tab
  order while Corverde is off screen or a page is open. The heart beside the title hides Corverde or its
  speech bubbles (stored in `localStorage`). Under reduced motion there is no flight, trail, spin or idle
  movement; it blinks, glows gently and changes expression.
- *First-visit entrance* (`lib/corverde/introEntrance.ts`, `useCorverde.ts`): on a browser session's first
  visit Corverde waits unseen at its home spot (`intro.hide`). Once the opening camera push-in has finished
  it pauses about 1.3 s, then pops into view (the animator's `popIn` gesture: overshoot, hop, squash and
  stretch, about 1 s) and, only after it has landed, says its existing first-greeting line. The flag lives in
  `sessionStorage` (`corverde.entrance`) and is set when the sequence starts, so it never replays on hotspot
  navigation. Reduced motion: a shorter pause and a plain scale-in, no pop.

**Corverde close-up.** From the room overview only, tapping (or Enter / Space on) Corverde starts a temporary
interaction that is *separate from navigation*: `selected` never changes, so the room's destination is never
touched, and any navigation wins over it.

- *State* is a tiny pure reducer in `lib/corverde/closeUp.ts` (`mode` × `phase`): `travel`
  (`off → entering → active → leaving → off`, the camera flies in and out) or `still` (reduced motion:
  `off → active → off`, the camera never moves). Unlisted (phase, action) pairs return the same state object,
  so stale camera reports and double presses change nothing. `canEngage()` decides what a tap starts; it
  returns `null` anywhere but the overview at rest, and the tap then gets the old small reaction.
- *Camera*: `CameraRig` has one extra flag, `closeUp`, that swaps the target view for `CORVERDE_VIEW` (anchored
  on Corverde's home spot). Ease, live-velocity carry and resize handling are the existing ones. Only the two
  Corverde legs use `closeUpDuration()` (about 1–1.5 s); every other move keeps the original formula.
- *Reactions* (`lib/corverde/reactions.ts`) come from a controlled set: common (bounce, hop, wave, eyes-smile,
  sparkle, heart-light, wing flutter, shy tilt) and occasional specials (a spin, a somersault; never the first
  reaction, never back to back). The behaviour layer owns a busy window and a one-tap buffer, so the animator
  (which replaces a running gesture outright) is never asked to start one over another.
- *Dialogue*: `closeUp.*` topics in `lib/corverde/dialogue.ts`, never on every tap, never while the camera moves
  and never repeated within a session. The goodbye is spoken only on the automatic return.
- *Exit*: the existing Back button, Esc (immediate and silent), or 18 s without a reaction. The automatic exit
  waits for a visible bubble to finish, says goodbye once (speech on, travel mode), waits for that too, then
  flies back. Under reduced motion Esc or 18 s of quiet simply ends the session (silently); nothing moves.
- *Touch target*: the invisible button is at least 44 px on coarse pointers (240 px max in the close-up). On
  phones it sits `hitShift` px (data in `anchors.ts`) to the left of the figure, which keeps it off the photo
  wall's invisible hit box without moving Corverde. At 320 px wide nothing can avoid a ~2 px overlap.

## Tests

```bash
npm test            # Vitest: pure logic only (state machine, reactions, tap policy, dialogue, camera maths)
```

`resolvePose` snapshots for the home view and the five hotspots are a regression guard for the room's camera
behaviour; they were recorded before the close-up existed and must not change with it. The scene, the camera
flight and the DOM are checked in a browser instead (see the notes at the end of this file).

**Adding a hotspot:** add an id + view to `HOTSPOTS`, wrap the object in `<Interactive>` in
`RoomScene.tsx`. Tune framing by editing `target/direction/fit*` only.

## Implemented interactions

1. Cinematic intro push-in to a fixed, composed diorama view of the whole room.
2. Five hotspots: **Desk**, **Bookshelf**, **Window**, **Photo wall**, **Little drawer**.
3. Hover (desktop): warm emissive glow, pointer cursor, and the object's name in the hint line.
4. Click/tap: the camera flies to the object, then the detail panel fades in.
5. The drawer slides open when it is focused and closes on return.
6. Back: the "Back to the room" button or the `Esc` key returns along an eased path.
   It works mid-flight too.
7. Keyboard/screen reader access: object chips at the bottom select hotspots. Focus moves
   to Back when the panel opens and returns to the chip afterwards.
8. Subtle pointer parallax at rest (desktop only, a few cm).

**Guards against accidental input**

- No orbit/zoom/pan controls. The canvas has `touch-action: none`.
- Clicks are ignored while moving, while focused, and when the pointer travelled more than
  8px between press and release (so a drag or swipe is not a click).
- Two inputs in the same frame start one transition: the first wins.
- Walls and furniture swallow pointer events. R3F only raycasts objects that have handlers,
  so without this the window's night backdrop could be clicked *through* the wall.
- The nightstand and photo wall get an invisible enlarged hit volume for touch.

**Reduced motion** (`prefers-reduced-motion: reduce`): camera moves become instant cuts,
rain and the candle and fairy-light flicker stop, the drawer snaps, there is no parallax,
and UI fades are off.

## Performance notes and limitations

- Everything is primitive geometry and procedural CanvasTextures: there are no model,
  HDRI or image downloads.
- **One** shadow-casting light. Shadows are rendered for a few frames and then **frozen**
  (`shadowMap.autoUpdate = false`). Only the drawer re-renders them while it moves.
- All books are one instanced draw call, and so are the raindrops (150, or 80 on touch).
- Touch devices get DPR ≤ 1.5, a 512px shadow map and 80 raindrops. `PerformanceMonitor`
  lowers DPR further if frame rate drops.
- No post-processing (no bloom, no SSAO). The glow is emissive materials plus a CSS vignette.
- Limitations found:
  - About 7 lights (hemisphere, ambient, 2 spot, 4 point) are fine on desktop but are the
    main per-pixel cost on low-end phones. If needed, the next step is baking lighting into
    textures or dropping the ambient fill and fairy-light point lights on `lowPower`.
  - The render loop is continuous because of the rain. A `frameloop="demand"` mode with rain
    paused when it is off-screen would save battery.
  - On portrait phones the home view uses a wider lens to fit the whole room, so objects are
    small. The bookshelf is partly hidden behind the floor lamp and armchair.
  - Nothing can be selected from inside a close-up; visitors return to the room first.
  - three r18x prints a `THREE.Clock` deprecation warning from inside R3F. It is harmless.
  - There is no favicon yet, so the browser logs one 404.
  - Tested in Edge on a desktop GPU with emulated phone and tablet viewports. It has **not**
    been tested on a physical phone or in Safari/Firefox.
