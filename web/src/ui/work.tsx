// SPDX-License-Identifier: AGPL-3.0-only
// The frame of every workspace: departments at the side, the pages of the open one across the top, and one page
// below them. The frame is as high as the screen, so the page scrolls and the menus stay where they are.
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router";
import type { Leaving } from "../lib/session";
import { departments, keepMenu, menuIsNarrow, placeOf, type Place } from "../lib/menu";
import { cx } from "./cx";
import { Icon, type IconName } from "./icons";
import { Button, Failure, IconButton, useTitle } from "./kit";
import { Mark } from "./mark";
import { ModeButton } from "./mode";
import { Powered } from "./powered";
import { initials, ShopFaceOf, type ShopFace } from "./shop";
import w from "./work.module.css";

export { w as work };
export type { Place };
export interface Person { name: string; email?: string | undefined; note?: string | undefined; security?: string | undefined }

const Count = ({ of }: { of: number | undefined }) => of ? <b className={w.count}><span className="sr">, </span>{of}<span className="sr"> waiting</span></b> : null;

/** `shop` is whose workspace it is. Without one it is Lynerrum's own, the Console. */
export function Workspace({ shop, kind, places, icons, who, out, find, help, children }: { shop?: ShopFace | undefined; kind: string; places: Place[]; /** One for each group with more than one place. */ icons?: Record<string, IconName>; who: Person; out: Leaving; find?: { open: () => void; label: string }; help?: ReactNode; children: ReactNode }) {
  const drawer = useRef<HTMLDialogElement>(null), frame = useRef<HTMLDivElement>(null), { pathname } = useLocation(), [narrow, setNarrow] = useState(menuIsNarrow);
  const all = departments(places, icons), place = placeOf(places, pathname), open = all.find((d) => place && d.places.includes(place)), name = shop?.name ?? "Lynerrum";
  useEffect(() => { drawer.current?.close(); for (const at of frame.current?.querySelectorAll("nav [aria-current]") ?? []) at.scrollIntoView({ block: "nearest", inline: "nearest" }); }, [pathname]);
  const brand = <div className={w.shop} data-logo={shop?.logo ? "" : undefined}>{shop ? <ShopFaceOf shop={shop} className={w.logo} /> : <Mark size={30} />}{!shop?.logo && <div className={w.names}><b title={name}>{name}</b><span>{kind}</span></div>}</div>;
  const fold = narrow ? "Make the menu wide" : "Make the menu narrow";
  return (
    <div ref={frame} className={cx(w.work, narrow && w.narrow)}>
      <div className={w.side} data-noprint>
        {brand}
        <nav className={w.nav} aria-label={kind}><ul>{all.map((d) => <li key={d.key}><Link to={d.places[0]?.to ?? "/"} title={narrow ? d.label : undefined} aria-current={d === open ? (d.places.length > 1 ? "true" : "page") : undefined}><Icon name={d.icon} size={20} /><span className={w.label}>{d.label}</span><Count of={d.count} /></Link></li>)}</ul></nav>
        <Account who={who} out={out} at="side" />
        {shop && <div className={w.powered}><Powered /></div>}
        <button type="button" className={w.fold} aria-label={fold} title={fold} onClick={() => { keepMenu(!narrow); setNarrow(!narrow); }}><Icon name={narrow ? "right" : "left"} size={14} /></button>
      </div>
      <div className={w.page}>
        <header className={w.top} data-noprint>
          <IconButton className={w.menu} icon="menu" label="Menu" onClick={() => drawer.current?.showModal()} /><b className={w.topname}>{name}</b>
          {open && open.places.length > 1 && <nav className={w.tabs} aria-label={`${open.label} pages`}><ul>{open.places.map((p) => <li key={p.to}><Link to={p.to} aria-current={p === place ? "page" : undefined}><Icon name={p.icon} size={18} />{p.label}<Count of={p.count} /></Link></li>)}</ul></nav>}
          <div className={w.tools}>{find && <IconButton icon="search" label={find.label} title={`${find.label} (Ctrl K)`} aria-keyshortcuts="Control+K" onClick={find.open} />}{help && <Pop label="Help" face={<Icon name="help" />} className={w.helpbtn}><div className={w.help}>{help}</div></Pop>}<ModeButton /><Account who={who} out={out} at="top" /></div>
        </header>
        <main className={w.main} tabIndex={0}>{children}</main>
      </div>
      <dialog ref={drawer} className={w.drawer} aria-label="Menu" onClick={(e) => { if (e.target === drawer.current || (e.target as HTMLElement).closest("a")) drawer.current?.close(); }}>
        <div className={w.drawerhead}>{brand}<IconButton icon="close" label="Close menu" onClick={() => drawer.current?.close()} /></div>
        <nav className={w.nav} aria-label="Menu">{all.map((d) => <div key={d.key}>{d.places.length > 1 && <h2>{d.label}</h2>}<ul>{d.places.map((p) => <li key={p.to}><NavLink to={p.to} end={p.to === "/"}><Icon name={p.icon} size={18} /><span className={w.label}>{p.label}</span><Count of={p.count} /></NavLink></li>)}</ul></div>)}</nav>
        {shop && <div className={w.powered}><Powered /></div>}
      </dialog>
    </div>
  );
}
/** A button and what it opens. The browser closes it with Escape, or with a press somewhere else. */
function Pop({ label, named = false, face, className, at, children }: { /** The account: at the foot of the side menu, or on a phone at the top. */ at?: "side" | "top" | undefined; label: string; /** The face says the name in words itself. */ named?: boolean; face: ReactNode; className?: string | undefined; children: ReactNode }) {
  const id = useId(), box = useRef<HTMLDivElement>(null), { pathname } = useLocation();
  useEffect(() => { box.current?.hidePopover(); }, [pathname]);
  return <div className={cx(w.pop, at === "top" && w.phone)}><button type="button" className={className} {...(named ? {} : { "aria-label": label, title: label })} popoverTarget={id}>{face}</button><div ref={box} id={id} popover="auto" role="group" aria-label={label} className={cx(w.sheet, at === "side" && w.beside)}>{children}</div></div>;
}
/** At the foot of the side menu, and on a phone at the top. */
function Account({ who, out, at }: { who: Person; out: Leaving; at: "side" | "top" }) {
  return (
    <Pop named at={at} label={`Your account: ${who.name}`} className={cx(w.person, at === "side" ? w.foot : w.mini)} face={<><span className="sr">Your account: </span><span className={w.face} aria-hidden="true">{initials(who.name)}</span><span className={w.personname}>{who.name}</span><Icon name="up" size={14} /></>}>
      <div className={w.me}><span className={w.face} aria-hidden="true">{initials(who.name)}</span><div><b>{who.name}</b>{who.email && who.email !== who.name && <span>{who.email}</span>}{who.note && <span>{who.note}</span>}</div></div>
      {who.security && <Link className={w.item} to={who.security}><Icon name="lock" size={18} />Password and two-step sign-in</Link>}
      <Failure error={out.error} />
      <Button wide busy={out.busy} onClick={out.run}>{!out.busy && <Icon name="out" size={18} />}Sign out</Button>
    </Pop>
  );
}
export function Page({ title, lead, actions, back, children }: { title: string; lead?: ReactNode; actions?: ReactNode; back?: [to: string, label: string]; children: ReactNode }) {
  useTitle(title);
  return <><div className={w.head}><div>{back && <nav className={w.crumbs} aria-label="Where you are"><Link to={back[0]}>{back[1]}</Link><Icon name="right" size={12} /><span aria-current="page">{title}</span></nav>}<h1>{title}</h1>{lead && <div className="soft">{lead}</div>}</div>{actions && <div className={w.actions}>{actions}</div>}</div>{children}</>;
}
export function Card({ title, actions, children }: { title?: string; actions?: ReactNode; children: ReactNode }) {
  return <section className={w.card}>{title && (actions ? <div className={w.cardhead}><h2>{title}</h2>{actions}</div> : <h2>{title}</h2>)}{children}</section>;
}

export interface Hit { key: string; label: string; note?: string; icon: IconName; go: () => void }
/** Ctrl+K: every screen, and what `search` finds. */
export function Palette({ open, onClose, search }: { open: boolean; onClose: () => void; search: (text: string) => { hits: Hit[]; busy: boolean } }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (open && d && !d.open) d.showModal(); }, [open]);
  if (!open) return null;
  return <dialog ref={ref} className={w.palette} aria-label="Find" onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}><PaletteBody onClose={onClose} search={search} /></dialog>;
}
function PaletteBody({ onClose, search }: { onClose: () => void; search: (text: string) => { hits: Hit[]; busy: boolean } }) {
  const [text, setText] = useState(""), [at, setAt] = useState(0), { hits, busy } = search(text.trim()), now = Math.min(at, hits.length - 1);
  const run = (hit: Hit | undefined) => { if (hit) { onClose(); hit.go(); } };
  return (
    <>
      <input autoFocus role="combobox" aria-expanded="true" aria-controls="palette-list" aria-activedescendant={hits.length ? `palette-${now}` : undefined} aria-label="Find a screen, an order or a product" placeholder="Find a screen, an order or a product" value={text}
        onChange={(e) => { setText(e.target.value); setAt(0); }}
        onKeyDown={(e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); const next = (now + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % Math.max(1, hits.length); setAt(next); document.getElementById(`palette-${next}`)?.scrollIntoView({ block: "nearest" }); } if (e.key === "Enter") { e.preventDefault(); run(hits[now]); } }} />
      <ul id="palette-list" role="listbox" aria-label="Results">{hits.map((h, i) => <li key={h.key} id={`palette-${i}`} role="option" aria-selected={i === now} onClick={() => run(h)} onPointerMove={() => setAt(i)}><Icon name={h.icon} size={18} /><span>{h.label}</span><span className="small soft">{h.note}</span></li>)}</ul>
      {!hits.length && <p className="soft" role="status">{busy ? "Looking" : "Nothing found. Try an order number, a name or a product code."}</p>}
    </>
  );
}
