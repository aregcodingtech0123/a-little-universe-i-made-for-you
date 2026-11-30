# Photo wall images

Put the photographs for the wall here, then point to them from `src/lib/photoWall.ts` with a
path that starts with `/photos/`:

```ts
{ id: "p1", image: "/photos/first.jpg", caption: "…", backNote: "…", … }
```

- **Any aspect ratio works.** Each picture is cropped to the Polaroid's square image area, never
  stretched. To choose what stays in view, set `focal: [x, y]` (0 to 1 across and down; the
  default `[0.5, 0.5]` is the centre), e.g. `focal: [0.5, 0.3]` keeps the upper middle.
- **Orientation is respected**, so photos straight from a phone come out upright.
- **Size:** about 1600 px on the long side is plenty (the pictures are downsized to 768 px, or
  512 px on phones and tablets, so a huge file only slows loading).
- Leave `image` out and the wall shows a clearly numbered painted placeholder instead. A file that
  is missing or cannot be read falls back to the placeholder too.
- To add a photograph, add one entry to `PHOTOS` (give it a unique `id`, a place on the wall, its
  caption and its own `backNote`). To remove one, delete its entry. Nothing else needs to change.
