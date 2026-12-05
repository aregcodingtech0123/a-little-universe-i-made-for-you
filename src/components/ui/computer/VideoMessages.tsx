"use client";

import { useEffect, useRef, useState } from "react";
import { PixelSprite } from "./PixelSprite";
import { ENVELOPE_SPRITE } from "@/lib/computer/pixelCorverde";
import { aspectRatio, findVideo, formatDuration, isPortraitAspect, VIDEOS, type VideoMessage } from "@/lib/computer/videos";
import styles from "./Computer.module.css";

interface VideoMessagesProps {
  /** The video open in the player, if any (navigation owns this). */
  videoId: string | null;
  /** The computer is lit and on screen; the player lets go of its file when it is not. */
  active: boolean;
  pixel: number;
  onOpen: (id: string) => void;
  /** For tests and previews; defaults to the owner's list. */
  videos?: readonly VideoMessage[];
}

/** The owner's video messages: a list to choose from, and a player. The visitor only watches. */
export function VideoMessages({ videoId, active, pixel, onOpen, videos = VIDEOS }: VideoMessagesProps) {
  const video = videoId ? findVideo(videoId, videos) : undefined;
  if (video) return <VideoPlayer video={video} active={active} />;

  if (videos.length === 0) {
    return (
      <div className={styles.videoEmpty} data-autofocus tabIndex={-1}>
        <PixelSprite rows={ENVELOPE_SPRITE} scale={Math.max(3, pixel + 1)} className={styles.emptyArt} />
        <h2 className={styles.emptyTitle}>A little video message is waiting to be added.</h2>
        <p className={styles.emptyText}>Nothing here yet, but something is on its way.</p>
      </div>
    );
  }

  return (
    <div className={styles.videoList}>
      <p className={styles.listHeading}>Choose a message to watch</p>
      <ul className={styles.videos}>
        {videos.map((v, i) => (
          <li key={v.id}>
            <button type="button" className={styles.videoItem} data-autofocus={i === 0 ? "" : undefined} onClick={() => onOpen(v.id)}>
              <Thumb video={v} />
              <span className={styles.videoText}>
                <span className={styles.videoTitle}>{v.title}</span>
                {v.subtitle && <span className={styles.videoSub}>{v.subtitle}</span>}
                <span className={styles.videoMeta}>{[v.date, formatDuration(v.durationSec)].filter(Boolean).join(" · ")}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Thumb({ video }: { video: VideoMessage }) {
  const [failed, setFailed] = useState(false);
  const ratio = aspectRatio(video.aspect);
  return (
    <span className={styles.thumb} style={{ aspectRatio: String(isPortraitAspect(video.aspect) ? 16 / 9 : ratio) }}>
      {video.poster && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={video.poster} alt="" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <PixelSprite rows={ENVELOPE_SPRITE} scale={3} className={styles.thumbArt} />
      )}
      <span className={styles.thumbPlay} aria-hidden>
        ▶
      </span>
    </span>
  );
}

function VideoPlayer({ video, active }: { video: VideoMessage; active: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);

  // let go of the file when the player closes (Back, Esc, or leaving the computer)
  useEffect(() => {
    const el = ref.current;
    return () => {
      if (!el) return;
      el.pause();
      el.removeAttribute("src");
      el.load();
    };
  }, [video.id]);

  useEffect(() => {
    if (!active) ref.current?.pause();
  }, [active]);

  if (!active) return null;

  return (
    <div className={styles.player} data-portrait={isPortraitAspect(video.aspect)}>
      {failed ? (
        <div className={styles.playerError} role="alert" data-autofocus tabIndex={-1}>
          <p className={styles.emptyTitle}>This message can&apos;t be played right now.</p>
          <p className={styles.emptyText}>The video file may be missing, or this browser can&apos;t open it.</p>
        </div>
      ) : (
        <video
          ref={ref}
          className={styles.video}
          src={video.src}
          poster={video.poster}
          controls
          playsInline
          preload="metadata"
          aria-label={video.title}
          data-autofocus
          onError={() => setFailed(true)}
        >
          {video.captions && (
            <track kind="captions" src={video.captions.src} srcLang={video.captions.lang} label={video.captions.label} />
          )}
        </video>
      )}
      <div className={styles.playerCaption}>
        <span className={styles.videoTitle}>{video.title}</span>
        {video.subtitle && <span className={styles.videoSub}>{video.subtitle}</span>}
      </div>
    </div>
  );
}
