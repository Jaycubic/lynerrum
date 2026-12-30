// SPDX-License-Identifier: AGPL-3.0-only
//! A shop's look, from a small typed record. The tenant picks an accent colour;
//! every shade that is shown comes from here, moved until people can read it.

use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};
use utoipa::ToSchema;

use crate::{StorefrontError, invalid};

const MAX_RADIUS: u8 = 24;
/// Least contrast of text. Borders and focus outlines need only 3, but they use
/// the same accent, so they pass too.
const TEXT: f64 = 4.5;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "lowercase")]
pub enum Font {
    Anek,
    System,
    Serif,
}

impl Font {
    fn stack(self) -> &'static str {
        match self {
            Self::Anek => "\"Anek Latin\", \"Anek Devanagari\", system-ui, sans-serif",
            Self::System => "system-ui, sans-serif",
            Self::Serif => "Georgia, \"Noto Serif Devanagari\", serif",
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "lowercase")]
pub enum Mode {
    Auto,
    Light,
    Dark,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "lowercase")]
pub enum Density {
    Comfortable,
    Compact,
}

/// The only things a tenant may change about the look.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct Theme {
    /// Such as `#0b4a7a`.
    #[schema(pattern = "^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$")]
    pub accent: String,
    /// A second colour, such as the one beside the main colour in a logo. Desk and Trade
    /// use it for the place a person is in. Without it, a tint of the accent takes its part.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schema(pattern = "^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$")]
    pub highlight: Option<String>,
    pub font: Font,
    /// Corner radius in pixels.
    #[schema(maximum = 24)]
    pub radius: u8,
    pub mode: Mode,
    pub density: Density,
}

/// Ready CSS variables for each mode.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, ToSchema)]
pub struct ThemeCss {
    pub light: BTreeMap<&'static str, String>,
    pub dark: BTreeMap<&'static str, String>,
}

impl Default for Theme {
    fn default() -> Self {
        Self {
            accent: "#0b4a7a".to_owned(),
            highlight: None,
            font: Font::Anek,
            radius: 6,
            mode: Mode::Auto,
            density: Density::Comfortable,
        }
    }
}

impl Theme {
    /// Checks the record and writes its colours as six lower-case digits.
    pub fn normalised(mut self) -> Result<Self, StorefrontError> {
        let accent = Rgb::parse(&self.accent)
            .ok_or_else(|| invalid("`accent` must be a colour such as #0b4a7a"))?;
        if self.radius > MAX_RADIUS {
            return Err(invalid(format!("`radius` must be from 0 to {MAX_RADIUS}")));
        }
        self.accent = accent.hex();
        if let Some(asked) = &mut self.highlight {
            *asked = Rgb::parse(asked)
                .ok_or_else(|| invalid("`highlight` must be a colour such as #f4b33d"))?
                .hex();
        }
        Ok(self)
    }

    #[must_use]
    pub fn css(&self) -> ThemeCss {
        // Only a checked record is stored, so the default is never needed.
        let accent = Rgb::parse(&self.accent).unwrap_or(Rgb([0x0b, 0x4a, 0x7a]));
        let highlight = self.highlight.as_deref().and_then(Rgb::parse);
        let shared = |shades: Shades, menu: Menu| {
            BTreeMap::from([
                ("--ly-accent", shades.accent.hex()),
                ("--ly-accent-strong", shades.strong.hex()),
                ("--ly-accent-soft", shades.soft.hex()),
                ("--ly-on-accent", shades.on_accent.hex()),
                ("--ly-focus", shades.accent.hex()),
                ("--ly-brand", menu.brand.hex()),
                ("--ly-brand-deep", menu.deep.hex()),
                ("--ly-brand-raised", menu.raised.hex()),
                ("--ly-brand-line", menu.line.hex()),
                ("--ly-brand-active", menu.active.hex()),
                ("--ly-on-brand", WHITE.hex()),
                ("--ly-on-brand-soft", menu.soft.hex()),
                ("--ly-signal", menu.signal.hex()),
                ("--ly-signal-strong", menu.signal.mix(WHITE, 25).hex()),
                ("--ly-on-signal", LIGHT.ink.hex()),
                ("--ly-font", self.font.stack().to_owned()),
                ("--ly-radius", format!("{}px", self.radius)),
            ])
        };
        ThemeCss {
            light: shared(derive(accent, &LIGHT), menu(accent, highlight, false)),
            dark: shared(derive(accent, &DARK), menu(accent, highlight, true)),
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct Rgb([u8; 3]);

const WHITE: Rgb = Rgb([255; 3]);
const BLACK: Rgb = Rgb([0; 3]);

impl Rgb {
    fn parse(text: &str) -> Option<Self> {
        let digits: Vec<u8> = text
            .strip_prefix('#')?
            .chars()
            .map(|c| c.to_digit(16).and_then(|d| u8::try_from(d).ok()))
            .collect::<Option<_>>()?;
        match digits[..] {
            [r, g, b] => Some(Self([r * 17, g * 17, b * 17])),
            [a, b, c, d, e, f] => Some(Self([a * 16 + b, c * 16 + d, e * 16 + f])),
            _ => None,
        }
    }

    fn hex(self) -> String {
        let Self([r, g, b]) = self;
        format!("#{r:02x}{g:02x}{b:02x}")
    }

    /// `share` hundredths of `other`, the rest of this colour. Rounds half up.
    fn mix(self, other: Self, share: u16) -> Self {
        let mut mixed = self.0;
        for (own, other) in mixed.iter_mut().zip(other.0) {
            let sum = u16::from(*own) * (100 - share) + u16::from(other) * share;
            *own = u8::try_from((sum + 50) / 100).unwrap_or(u8::MAX);
        }
        Self(mixed)
    }

    /// Relative luminance, as WCAG 2.2 defines it.
    fn luminance(self) -> f64 {
        let [r, g, b] = self.0.map(|c| {
            let c = f64::from(c) / 255.0;
            if c <= 0.04045 {
                c / 12.92
            } else {
                ((c + 0.055) / 1.055).powf(2.4)
            }
        });
        0.2126 * r + 0.7152 * g + 0.0722 * b
    }

    fn contrast(self, other: Self) -> f64 {
        let (a, b) = (self.luminance(), other.luminance());
        (a.max(b) + 0.05) / (a.min(b) + 0.05)
    }
}

/// The contrast of two colours, from 1 to 21. `None` if one is not a colour.
#[must_use]
pub fn contrast(a: &str, b: &str) -> Option<f64> {
    Some(Rgb::parse(a)?.contrast(Rgb::parse(b)?))
}

/// The fixed colours of one mode in `design/tokens.css` that an accent meets.
struct Ground {
    /// Page, surface and sunken surface.
    behind: [Rgb; 3],
    ink: Rgb,
    on_accent: Rgb,
    /// Where to move an accent that cannot be read.
    towards: Rgb,
    /// What the soft accent is mixed into: the ground easiest to read on.
    base: Rgb,
}

const LIGHT: Ground = Ground {
    behind: [Rgb([0xf3, 0xf5, 0xf7]), WHITE, Rgb([0xe9, 0xed, 0xf1])],
    ink: Rgb([0x16, 0x20, 0x2b]),
    on_accent: WHITE,
    towards: BLACK,
    base: WHITE,
};

const DARK: Ground = Ground {
    behind: [
        Rgb([0x0f, 0x16, 0x1d]),
        Rgb([0x18, 0x22, 0x2c]),
        Rgb([0x12, 0x1b, 0x23]),
    ],
    ink: Rgb([0xe8, 0xed, 0xf2]),
    on_accent: Rgb([0x0f, 0x16, 0x1d]),
    towards: WHITE,
    base: Rgb([0x0f, 0x16, 0x1d]),
};

struct Shades {
    accent: Rgb,
    strong: Rgb,
    soft: Rgb,
    on_accent: Rgb,
}

/// Moves the asked colour towards black or white in small steps until it can be
/// read on every ground. Black and white themselves always can.
fn derive(asked: Rgb, ground: &Ground) -> Shades {
    let read = |a: Rgb, b: Rgb| a.contrast(b) >= TEXT;
    let accent = (0..=100)
        .step_by(2)
        .map(|share| asked.mix(ground.towards, share))
        .find(|c| ground.behind.iter().all(|b| read(*c, *b)) && read(ground.on_accent, *c))
        .unwrap_or(ground.towards);
    let away = accent.mix(ground.towards, 35);
    // Hovering over a colour that is already at its end must still change it.
    let back = accent.mix(ground.on_accent, 20);
    let strong = if away == accent && read(ground.on_accent, back) {
        back
    } else {
        away
    };
    let soft = (0..=16)
        .rev()
        .map(|share| ground.base.mix(accent, share))
        .find(|soft| read(accent, *soft) && read(strong, *soft) && read(ground.ink, *soft))
        .unwrap_or(ground.base);
    Shades {
        accent,
        strong,
        soft,
        on_accent: ground.on_accent,
    }
}

/// The ground of the side menu and of one half of the sign-in page. It is dark in both
/// modes, so its text is always light. It runs from `raised` through `brand` to `deep`.
struct Menu {
    raised: Rgb,
    brand: Rgb,
    deep: Rgb,
    /// Under the pointer, and thin lines.
    line: Rgb,
    soft: Rgb,
    signal: Rgb,
    /// The far end of the place a person is in, which starts white.
    active: Rgb,
}

fn menu(accent: Rgb, highlight: Option<Rgb>, dark: bool) -> Menu {
    let steps = || (0..=100).step_by(2);
    let soft = |ground: Rgb| WHITE.mix(ground, 18);
    let line = |ground: Rgb| ground.mix(WHITE, 14);
    let asked = if dark { accent.mix(BLACK, 20) } else { accent };
    // Black would leave no room for a darker end.
    let seen = steps()
        .map(|share| asked.mix(WHITE, share))
        .find(|c| c.contrast(BLACK) >= 2.0)
        .unwrap_or(WHITE);
    let raised = steps()
        .map(|share| seen.mix(BLACK, share))
        .find(|c| soft(*c).contrast(*c) >= TEXT && WHITE.contrast(line(*c)) >= TEXT)
        .unwrap_or(BLACK);
    let wanted = highlight.unwrap_or_else(|| accent.mix(WHITE, 60));
    let signal = steps()
        .map(|share| wanted.mix(WHITE, share))
        // Lighter by that much, not darker: the other end of the menu is darker still.
        .find(|c| c.contrast(BLACK) >= 3.5 * raised.contrast(BLACK))
        .unwrap_or(WHITE);
    Menu {
        raised,
        brand: raised.mix(BLACK, 22),
        deep: raised.mix(BLACK, 50),
        line: line(raised),
        soft: soft(raised),
        signal,
        active: signal.mix(WHITE, if dark { 40 } else { 70 }),
    }
}

#[cfg(test)]
mod tests {
    use proptest::prelude::*;

    use super::*;

    fn css(accent: &str) -> ThemeCss {
        two(accent, None)
    }

    fn two(accent: &str, highlight: Option<&str>) -> ThemeCss {
        let theme = Theme {
            accent: accent.to_owned(),
            highlight: highlight.map(str::to_owned),
            ..Theme::default()
        };
        theme.normalised().unwrap().css()
    }

    /// Every pair that `design/check-contrast.mjs` checks and an accent is part of.
    fn check(accent: &str) {
        let css = css(accent);
        for (mode, vars, ground) in [("light", &css.light, &LIGHT), ("dark", &css.dark, &DARK)] {
            let get = |name: &str| vars[format!("--ly-{name}").as_str()].clone();
            let mut pairs = Vec::new();
            for behind in ground.behind.map(Rgb::hex) {
                pairs.push((get("accent"), behind.clone(), 4.5));
                pairs.push((get("accent-strong"), behind.clone(), 4.5));
                pairs.push((get("focus"), behind, 3.0));
            }
            pairs.push((get("accent"), get("accent-soft"), 4.5));
            pairs.push((get("accent-strong"), get("accent-soft"), 4.5));
            pairs.push((ground.ink.hex(), get("accent-soft"), 4.5));
            pairs.push((get("on-accent"), get("accent"), 4.5));
            pairs.push((get("on-accent"), get("accent-strong"), 4.5));
            for (a, b, least) in pairs {
                let ratio = contrast(&a, &b).unwrap();
                assert!(ratio >= least, "{accent} {mode}: {a} on {b} is {ratio}");
            }
            assert_ne!(get("accent"), get("accent-strong"), "{accent} {mode}");
        }
    }

    /// Every pair of the side menu.
    fn check_menu(accent: &str, highlight: Option<&str>) {
        let css = two(accent, highlight);
        for (mode, vars) in [("light", &css.light), ("dark", &css.dark)] {
            let get = |name: &str| vars[format!("--ly-{name}").as_str()].clone();
            let mut pairs = vec![
                ("on-brand", "brand-line", 4.5),
                ("on-signal", "signal", 4.5),
                ("on-signal", "signal-strong", 4.5),
                ("brand-deep", "on-brand", 4.5),
                ("brand-deep", "brand-active", 4.5),
            ];
            for ground in ["brand", "brand-deep", "brand-raised"] {
                pairs.push(("on-brand", ground, 4.5));
                pairs.push(("on-brand-soft", ground, 4.5));
                pairs.push(("signal", ground, 3.0));
            }
            for (a, b, least) in pairs {
                let ratio = contrast(&get(a), &get(b)).unwrap();
                assert!(
                    ratio >= least,
                    "{accent} {highlight:?} {mode}: {a} on {b} is {ratio}"
                );
            }
            assert_ne!(get("brand-raised"), get("brand-deep"), "{accent} {mode}");
        }
    }

    proptest! {
        #![proptest_config(ProptestConfig::with_cases(4_000))]
        #[test]
        fn every_side_menu_can_be_read(a: [u8; 3], b: Option<[u8; 3]>) {
            check_menu(&Rgb(a).hex(), b.map(|b| Rgb(b).hex()).as_deref());
        }

        #[test]
        fn every_accent_can_be_read_in_both_modes(r: u8, g: u8, b: u8) {
            check(&Rgb([r, g, b]).hex());
        }
    }

    #[test]
    fn extreme_accents_can_be_read() {
        for accent in [
            "#000", "#fff", "#ff0", "#f00", "#0f0", "#00f", "#0ff", "#777777",
        ] {
            check(accent);
            check_menu(accent, None);
            check_menu(accent, Some(accent));
        }
    }

    /// `web/test/theme.test.ts` holds the same values: the theme editor shows them early.
    #[test]
    fn the_side_menu_takes_the_colours_of_the_shop() {
        let css = two("#7a3414", Some("#e0a030"));
        let get = |name: &str| css.light[name].as_str();
        assert_eq!(get("--ly-brand-raised"), "#7a3414");
        assert_eq!(get("--ly-brand"), "#5f2910");
        assert_eq!(get("--ly-brand-deep"), "#3d1a0a");
        assert_eq!(get("--ly-signal"), "#e0a030");
        assert_eq!(get("--ly-brand-active"), "#f6e3c1");
    }

    #[test]
    fn contrast_matches_known_values() {
        assert!((contrast("#000", "#ffffff").unwrap() - 21.0).abs() < 1e-9);
        assert!((contrast("#fff", "#ffffff").unwrap() - 1.0).abs() < 1e-9);
        // The two greys on either side of the limit.
        assert!(contrast("#767676", "#fff").unwrap() > 4.5);
        assert!(contrast("#777777", "#fff").unwrap() < 4.5);
    }

    #[test]
    fn a_good_accent_is_kept() {
        assert_eq!(css("#0B4A7A").light["--ly-accent"], "#0b4a7a");
        assert_eq!(css("#82bce4").dark["--ly-accent"], "#82bce4");
    }

    #[test]
    fn only_colours_are_accents() {
        for bad in [
            "",
            "#",
            "red",
            "#12",
            "#12345",
            "#1234567",
            "0b4a7a",
            "#gggggg",
            "#0b4a7a;}",
            "url(x)",
            "#é1",
            "var(--x)",
        ] {
            let theme = Theme {
                accent: bad.to_owned(),
                ..Theme::default()
            };
            assert!(theme.normalised().is_err(), "{bad}");
            let theme = Theme {
                highlight: Some(bad.to_owned()),
                ..Theme::default()
            };
            assert!(theme.normalised().is_err(), "highlight {bad}");
        }
        let round = Theme {
            radius: 25,
            ..Theme::default()
        };
        assert!(round.normalised().is_err());
    }

    #[test]
    fn grounds_are_those_of_the_design_tokens() {
        let css = include_str!("../../../design/tokens.css");
        let (light, rest) = css.split_once("[data-mode=\"dark\"]").unwrap();
        for (part, ground) in [(light, &LIGHT), (rest, &DARK)] {
            let [bg, surface, sunken] = ground.behind.map(Rgb::hex);
            for (name, value) in [
                ("bg", bg),
                ("surface", surface),
                ("sunken", sunken),
                ("ink", ground.ink.hex()),
                ("on-accent", ground.on_accent.hex()),
            ] {
                let line = format!("--ly-{name}: ");
                let (_, after) = part.split_once(&line).unwrap();
                assert!(after.starts_with(&value), "{name}");
            }
        }
    }
}
