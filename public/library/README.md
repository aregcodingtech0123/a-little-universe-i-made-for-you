# Little Library images

Put photographs and illustrations for the library's books here, then point to them from
the content files in `src/lib/library/books/`, using a path that starts with `/library/`:

```ts
// a Polaroid in littleMoments.ts
{ image: "/library/moments/first.jpg", caption: "…", back: "…" }

// a place in placesWeCouldVisit.ts
{ kind: "place", image: "/library/places/seaside.jpg", title: "…", … }
```

Leave `image` out and the page shows a clearly labelled placeholder frame instead.
