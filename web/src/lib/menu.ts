// SPDX-License-Identifier: AGPL-3.0-only
// The two menus of a workspace: departments at the side, and the pages of the open one across the top.
import type { IconName } from "../ui/icons";

export interface Place { to: string; label: string; icon: IconName; count?: number | undefined; group?: string | undefined; /** Pages without a line of their own that belong here. */ also?: string[] | undefined }
export interface Department { key: string; label: string; icon: IconName; places: Place[]; count: number }

/** In the order of the places. A place without a group, or alone in one, stands under its own name. */
export function departments(places: readonly Place[], icons: Readonly<Record<string, IconName>> = {}): Department[] {
  const found = new Map<string, Place[]>();
  for (const p of places) { const key = p.group ?? p.to, had = found.get(key); if (had) had.push(p); else found.set(key, [p]); }
  return [...found].flatMap(([key, all]) => {
    const first = all[0]; if (!first) return [];
    const alone = all.length === 1;
    return [{ key, label: alone ? first.label : key, icon: alone ? first.icon : icons[key] ?? first.icon, places: all, count: all.reduce((sum, p) => sum + (p.count ?? 0), 0) }];
  });
}
const covers = (to: string, path: string) => path === to || (to !== "/" && path.startsWith(`${to}/`));
/** The place that a path belongs to. The longest address wins, so `/reports/gst` is not `/reports`. */
export function placeOf(places: readonly Place[], path: string): Place | undefined {
  let best: Place | undefined, length = 0;
  for (const p of places) for (const to of [p.to, ...(p.also ?? [])]) if (covers(to, path) && to.length > length) { best = p; length = to.length; }
  return best;
}

const KEY = "lynerrum-menu";
export function menuIsNarrow(): boolean { try { return localStorage.getItem(KEY) === "narrow"; } catch { return false; } }
export function keepMenu(narrow: boolean): void { try { localStorage.setItem(KEY, narrow ? "narrow" : "wide"); } catch { /* private window: the choice lasts for this visit */ } }
