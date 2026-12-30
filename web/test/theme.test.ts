// SPDX-License-Identifier: AGPL-3.0-only
import { expect, test } from "vitest";
import { contrast, derive, themeCss } from "../src/lib/theme";

const theme = { accent: "#0b4a7a", font: "anek", radius: 6, mode: "auto", density: "comfortable" } as const;
test("contrast matches the WCAG definition", () => {
  expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
  expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
});
test("any colour an owner picks can be read, in light and dark", () => {
  for (const accent of ["#0b4a7a", "#ffff00", "#ff69b4", "#ffffff", "#000000", "#7f7f7f", "#00ff88", "#9b2d1f"]) {
    const d = derive(accent); if (!d) throw new Error(accent);
    for (const [mode, grounds] of [[d.light, ["#f3f5f7", "#ffffff", "#e9edf1"]], [d.dark, ["#0f161d", "#18222c", "#121b23"]]] as const) {
      const main = mode["--ly-accent"] ?? "";
      for (const ground of [...grounds, mode["--ly-accent-soft"] ?? "", mode["--ly-on-accent"] ?? ""]) expect(contrast(main, ground), `${accent} on ${ground}`).toBeGreaterThanOrEqual(4.5);
    }
  }
});
test("the side menu of a shop can be read, whatever its two colours are", () => {
  const all = ["#0b4a7a", "#ffff00", "#ff69b4", "#ffffff", "#000000", "#7f7f7f", "#00ff88", "#9b2d1f"];
  for (const accent of all) for (const second of [undefined, ...all]) {
    const d = derive(accent, second); if (!d) throw new Error(accent);
    for (const mode of [d.light, d.dark]) {
      const get = (name: string) => mode[`--ly-${name}`] ?? "", least = (a: string, b: string, n: number) => expect(contrast(get(a), get(b)), `${accent} ${second}: ${a} on ${b}`).toBeGreaterThanOrEqual(n);
      for (const ground of ["brand", "brand-deep", "brand-raised"]) { least("on-brand", ground, 4.5); least("on-brand-soft", ground, 4.5); least("signal", ground, 3); }
      least("on-brand", "brand-line", 4.5); least("on-signal", "signal", 4.5); least("brand-deep", "brand-active", 4.5);
    }
  }
});
test("the side menu takes the colours of the shop, as the server does", () => {
  // The same values stand in crates/lynerrum-storefront/src/theme.rs.
  expect(derive("#7a3414", "#e0a030")?.light).toMatchObject({ "--ly-brand-raised": "#7a3414", "--ly-brand": "#5f2910", "--ly-brand-deep": "#3d1a0a", "--ly-signal": "#e0a030", "--ly-brand-active": "#f6e3c1" });
  expect(derive("#7a3414", "red")).toBeNull();
});
test("a good colour is kept and a weak one is reported", () => {
  expect(derive("#0b4a7a")).toMatchObject({ adjusted: false, light: { "--ly-accent": "#0b4a7a" } });
  expect(derive("#ffcc00")?.adjusted).toBe(true);
  for (const bad of ["red", "#fff", "#12345g", ""]) expect(derive(bad)).toBeNull();
});
test("a theme can carry colours and nothing else", () => {
  const css = themeCss(theme, { light: { "--ly-accent": "#0b4a7a", "--ly-x": "red;} body{display:none", "color": "red", "--ly-y": "url(//evil.test)" }, dark: {} });
  expect(css).toContain("--ly-accent:#0b4a7a");
  expect(css).not.toMatch(/display|evil|[{;]color:/);
});
