// SPDX-License-Identifier: AGPL-3.0-only
// Desk and Trade wear the look of the shop. This one line says whose software it is.
import { Mark } from "./mark";
import p from "./shop.module.css";

const HOME = "https://lynerrum.tech";
export const Powered = () => <a className={p.powered} href={HOME} target="_blank" rel="noopener" title="Powered by Lynerrum"><Mark size={16} /><span>Powered by <b>Lynerrum</b><span className="sr"> (opens in a new tab)</span></span></a>;
