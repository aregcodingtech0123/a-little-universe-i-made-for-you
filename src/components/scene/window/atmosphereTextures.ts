import type { WindowAtmosphereId } from "@/lib/windowAtmospheres";
import { createAtmosphereTextures, type AtmosphereTextureSet } from "./exteriorTextures";

const ORDER: readonly WindowAtmosphereId[] = ["snowy", "rainy", "sunset", "starry"];

/**
 * Owns the exterior textures of the four atmospheres.
 *
 * Memory policy:
 *  - desktop ("all"): every atmosphere stays resident; the ones not on screen are
 *    painted during idle time so switching never stalls.
 *  - low power ("pair"): only the atmospheres currently drawn (the shown one and,
 *    during a crossfade, the incoming one) stay resident; others are painted on demand.
 *
 * Safety:
 *  - generation is synchronous and keyed by id, so an idle callback and an immediate
 *    request can never paint the same atmosphere twice;
 *  - idle work is cancelled on `deactivate()` and re-checks `active` before painting,
 *    so nothing is created after the owner unmounts;
 *  - `retain()` is called after React commits the materials that use the textures,
 *    so a texture is evicted only once no crossfade layer references it.
 */
export class AtmosphereTextureCache {
  private entries = new Map<WindowAtmosphereId, AtmosphereTextureSet>();
  private active = false;
  private idle: { id: number; kind: "idle" | "timeout" } | null = null;
  /** How many texture sets were painted, for diagnostics. */
  generated = 0;
  /** Painting time of the latest set per atmosphere (ms), for diagnostics. */
  private paintMs: Partial<Record<WindowAtmosphereId, number>> = {};

  /**
   * @param upload optional GPU upload (renderer.initTexture) for idle-painted sets, so
   *   their first crossfade frame does not pay the upload either.
   */
  constructor(
    readonly lowPower: boolean,
    private readonly upload?: (set: AtmosphereTextureSet) => void,
  ) {}

  get policy(): "all" | "pair" {
    return this.lowPower ? "pair" : "all";
  }

  get(id: WindowAtmosphereId): AtmosphereTextureSet {
    let set = this.entries.get(id);
    if (!set) {
      const t0 = performance.now();
      set = createAtmosphereTextures(id, this.lowPower);
      this.paintMs[id] = Math.round(performance.now() - t0);
      this.entries.set(id, set);
      this.generated++;
    }
    return set;
  }

  activate() {
    this.active = true;
    this.schedule();
  }

  /**
   * Releases GPU memory and stops idle work. Entries are kept so that a remount of the
   * same owner (React StrictMode) re-uploads them on first use instead of repainting.
   */
  deactivate() {
    this.active = false;
    this.cancelIdle();
    for (const set of this.entries.values()) {
      set.far.dispose();
      set.near.dispose();
    }
  }

  /** Atmospheres currently referenced by the crossfade layers. */
  retain(inUse: readonly WindowAtmosphereId[]) {
    if (this.policy !== "pair") return;
    for (const [id, set] of this.entries) {
      if (inUse.includes(id)) continue;
      set.far.dispose();
      set.near.dispose();
      this.entries.delete(id);
    }
  }

  stats() {
    return { policy: this.policy, resident: [...this.entries.keys()], generated: this.generated, paintMs: this.paintMs };
  }

  private schedule() {
    if (!this.active || this.policy !== "all" || this.idle) return;
    const next = ORDER.find((id) => !this.entries.has(id));
    if (!next) return;
    const run = () => {
      this.idle = null;
      if (!this.active) return;
      if (!this.entries.has(next)) this.upload?.(this.get(next));
      this.schedule();
    };
    if (typeof window.requestIdleCallback === "function") {
      this.idle = { id: window.requestIdleCallback(run, { timeout: 4000 }), kind: "idle" };
    } else {
      this.idle = { id: window.setTimeout(run, 500), kind: "timeout" };
    }
  }

  private cancelIdle() {
    if (!this.idle) return;
    if (this.idle.kind === "idle") window.cancelIdleCallback(this.idle.id);
    else window.clearTimeout(this.idle.id);
    this.idle = null;
  }
}
