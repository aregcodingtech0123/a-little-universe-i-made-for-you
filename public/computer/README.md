# Video messages: how to add one

The computer's "Video Messages" program shows a short list of videos. It is one-way and static:
**you** add the files and one line of data; the visitor only watches. There are no uploads, no
accounts and no database.

> **These files are not private.** Everything in `public/` is served as-is to anyone who knows or
> guesses the URL (for example `/computer/videos/<id>/video.mp4`), and the app itself lists them in
> the page. Do not put anything here that must stay secret. If a video must be private, it needs real
> access control (a login, signed URLs), which this app deliberately does not have.

## Steps

1. Pick an id: lowercase letters, digits and dashes (`first-hello`, `march-2026`).
2. Create the folder `public/computer/videos/<id>/` and put in it:
   - `video.mp4` (required, see "Format" below)
   - `poster.jpg` (optional still shown before playing; JPEG or WebP)
   - `captions.vtt` (optional WebVTT captions)
3. Add an entry to `VIDEOS` in [`src/lib/computer/videos.ts`](../../src/lib/computer/videos.ts):

   ```ts
   export const VIDEOS: readonly VideoMessage[] = [
     {
       id: "first-hello",
       title: "A first hello",
       subtitle: "Just a few words",       // optional
       date: "12 March",                   // optional, shown as written
       src: "/computer/videos/first-hello/video.mp4",
       poster: "/computer/videos/first-hello/poster.jpg",              // optional
       captions: { src: "/computer/videos/first-hello/captions.vtt", lang: "en", label: "English" }, // optional
       aspect: "16:9",                     // "16:9" | "9:16" | "4:3" | "1:1" (phone footage is usually "9:16")
       durationSec: 42,                    // optional
     },
   ];
   ```

4. Run `npm test`. A test checks every entry (id, paths, extensions) and that each listed file exists.

With no entries the section shows a gentle empty state, so shipping with none is fine.

## Format

Use **H.264 video + AAC audio in an MP4, pixel format yuv420p, with the index at the front**. That plays
in every current browser, including iPhone Safari.

```sh
ffmpeg -i input.mov -c:v libx264 -preset slow -crf 23 -pix_fmt yuv420p \
       -c:a aac -b:a 128k -movflags +faststart video.mp4
```

- `+faststart` moves the index to the start so playback begins before the whole file has downloaded.
- To shrink a big file, raise `-crf` (26 to 28) or scale down: `-vf "scale=-2:720"`.

### iPhone footage

iPhones often record **HEVC (H.265)** in a `.mov`. Most desktop browsers and many Android browsers
cannot play that. Convert it with the command above before adding it; `-pix_fmt yuv420p` also
fixes 10-bit/HDR clips that otherwise look washed out or fail to play.

Phone footage is usually portrait: set `aspect: "9:16"` and the player reserves a tall box.

### Poster and captions

```sh
ffmpeg -ss 1 -i video.mp4 -frames:v 1 -q:v 3 poster.jpg
```

Captions are a plain text WebVTT file that starts with the line `WEBVTT`.

## Size, Git and hosting

Video is heavy. Committing many large files makes the repository slow to clone for good. Keep each
clip short (under about 30 MB), or keep large files out of Git: use Git LFS, or host the files
elsewhere and use a full `https://` URL in `src`. (Entries are checked for local `/computer/videos/`
paths; if you move to external hosting, relax `validateVideos` in the same commit.)
Files in `public/` are served with `Cache-Control: public, max-age=0`, so
a replaced file shows up on the next load.
