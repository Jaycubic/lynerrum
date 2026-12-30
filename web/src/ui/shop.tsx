// SPDX-License-Identifier: AGPL-3.0-only
// Desk and Trade belong to the shop: its colours, its logo and its icon in the tab of the browser.
import type { ShopInfo } from "@lynerrum/client";
import * as shop from "@lynerrum/client/shop";
import { useEffect } from "react";
import { useGet } from "../lib/api";
import { applyTheme } from "../lib/theme";
import { cx } from "./cx";
import s from "./shop.module.css";

export type ShopFace = Pick<ShopInfo, "name" | "logo">;
export const initials = (name: string) => name.split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0, 2).map((x) => x[0]?.toUpperCase()).join("");

export const useShopInfo = (): ShopInfo | undefined => useGet(shop.info(), { stale: 300_000 }).data;
/** Once, at the top of a workspace. The server already sent the page in these colours. */
export function useShopLook(): ShopInfo | undefined {
  const info = useShopInfo();
  useEffect(() => { if (info) applyTheme(info); }, [info]);
  useEffect(() => {
    if (!info) return;
    let left = false;
    void draw(info).then((url) => { const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]'); if (!left && url && link) { link.type = "image/png"; link.href = url; } });
    return () => { left = true; };
  }, [info]);
  return info;
}
/** The logo on white, or the first letters of the name on the colour of the shop. */
async function draw(info: ShopInfo): Promise<string | null> {
  const size = 64, canvas = document.createElement("canvas"), pen = canvas.getContext("2d"), css = info.theme_css.light;
  if (!pen) return null;
  canvas.width = canvas.height = size;
  pen.beginPath(); pen.roundRect(0, 0, size, size, 14); pen.clip();
  try {
    if (info.logo) {
      const picture = new Image(); picture.src = info.logo.url; await picture.decode();
      const scale = Math.min((size - 8) / picture.naturalWidth, (size - 8) / picture.naturalHeight), w = picture.naturalWidth * scale, h = picture.naturalHeight * scale;
      pen.fillStyle = "white"; pen.fillRect(0, 0, size, size); pen.drawImage(picture, (size - w) / 2, (size - h) / 2, w, h);
    } else {
      pen.fillStyle = css["--ly-brand-raised"] ?? "black"; pen.fillRect(0, 0, size, size);
      pen.fillStyle = css["--ly-on-brand"] ?? "white"; pen.font = "700 30px system-ui, sans-serif"; pen.textAlign = "center"; pen.textBaseline = "middle"; pen.fillText(initials(info.name), size / 2, size / 2 + 2);
    }
    return canvas.toDataURL("image/png");
  } catch { return null; }
}
/** A logo may be dark, or have a white ground of its own, so it always stands on white. */
export function ShopFaceOf({ shop: { name, logo }, className }: { shop: ShopFace; className?: string | undefined }) {
  return logo ? <span className={cx(s.plate, className)}><img src={logo.url} alt={name} width={logo.width} height={logo.height} /></span> : <span className={cx(s.letters, className)} aria-hidden="true">{initials(name)}</span>;
}
