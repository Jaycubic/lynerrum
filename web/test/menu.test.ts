// SPDX-License-Identifier: AGPL-3.0-only
import { expect, test } from "vitest";
import { departments, placeOf, type Place } from "../src/lib/menu";

const places: Place[] = [
  { to: "/", label: "Today", icon: "today" },
  { to: "/orders", label: "Orders", icon: "orders", group: "Orders", count: 3 },
  { to: "/returns", label: "Returns", icon: "returns", group: "Orders", count: 2 },
  { to: "/stock", label: "Stock", icon: "server", group: "Products", also: ["/places"] },
  { to: "/reports/sales", label: "Sales", icon: "chart", group: "Reports" },
  { to: "/reports/gst", label: "GST", icon: "orders", group: "Reports" },
];
test("departments keep their order and add up what waits in them", () => {
  const all = departments(places, { Orders: "cart" });
  expect(all.map((d) => [d.label, d.icon, d.count, d.places.length])).toEqual([["Today", "today", 0, 1], ["Orders", "cart", 5, 2], ["Stock", "server", 0, 1], ["Reports", "chart", 0, 2]]);
});
test("a page opens its own place, and a page nobody lists opens none", () => {
  const at = (path: string) => placeOf(places, path)?.label;
  expect([at("/"), at("/orders/1/invoice"), at("/places"), at("/reports/gst"), at("/orderly"), at("/nothing")]).toEqual(["Today", "Orders", "Stock", "GST", undefined, undefined]);
});
