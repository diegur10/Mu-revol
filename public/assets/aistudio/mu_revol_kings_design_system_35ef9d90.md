---
name: "MU Revol Kings"
description: "Retro 16-bit medieval dark fantasy RPG design system inspired by the legendary continent of MU."
---

## Overview

MU Revol Kings channels the nostalgic authority of classic 8-bit and 16-bit MMORPGs into a disciplined dark-fantasy interface. Deep obsidian stone surfaces, burnished royal gold trim, and crisp pixel-stepped borders frame the ancient sanctuary without competing with the pixel-art characters on stage.

## Colors

The palette pairs weathered sanctuary stone neutrals with burnished royal gold (`#F2BF50`) for primary actions and selection highlights. Class-specific aura colors—crimson flame, nature emerald, and arcane sapphire—are reserved strictly for character energy, status indicators, and unlock seals.

```yaml
colors:
  accent: "#F2BF50"
  class-dk: "#FF5449"
  class-elf: "#4ADE80"
  class-dw: "#80ACF5"
  class-mg: "#F97316"
  class-dl: "#C084FC"
  light:
    primary: "#7A5900"
    on-primary: "#FFFFFF"
    primary-container: "#C99A2E"
    on-primary-container: "#4A3400"
    secondary: "#705B31"
    on-secondary: "#FFFFFF"
    secondary-container: "#FCDFA9"
    on-secondary-container: "#776136"
    tertiary: "#2E5EA2"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#76A2EA"
    on-tertiary-container: "#003770"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FFF8F2"
    on-background: "#1F1B13"
    surface: "#FFF8F2"
    surface-container-low: "#FCF2E5"
    surface-container: "#F6ECE0"
    surface-container-high: "#F1E7DA"
    on-surface: "#1F1B13"
    on-surface-variant: "#4F4636"
    outline: "#817664"
    outline-variant: "#D2C5B0"
  dark:
    primary: "#F2BF50"
    on-primary: "#402D00"
    primary-container: "#C99A2E"
    on-primary-container: "#4A3400"
    secondary: "#DFC38F"
    on-secondary: "#3F2E07"
    secondary-container: "#59461E"
    on-secondary-container: "#D0B582"
    tertiary: "#A9C7FF"
    on-tertiary: "#003063"
    tertiary-container: "#76A2EA"
    on-tertiary-container: "#003770"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#17130C"
    on-background: "#EBE1D5"
    surface: "#17130C"
    surface-container-low: "#1F1B13"
    surface-container: "#231F17"
    surface-container-high: "#2E2921"
    on-surface: "#EBE1D5"
    on-surface-variant: "#D2C5B0"
    outline: "#9B8F7C"
    outline-variant: "#4F4636"
```

## Typography

A three-role retro pixel typography system: **Press Start 2P** delivers commanding 8-bit/16-bit display titles, **Silkscreen** handles crisp UI labels and class descriptions at compact sizes, and **VT323** renders tabular stats, level requirements, and numeric readouts.

```yaml
typography:
  display-lg:
    fontFamily: "Press Start 2P"
    fontSize: 36px
    fontWeight: 400
    lineHeight: 44px
    letterSpacing: 2px
  display-lg-mobile:
    fontFamily: "Press Start 2P"
    fontSize: 24px
    fontWeight: 400
    lineHeight: 32px
    letterSpacing: 1px
  headline-lg:
    fontFamily: "Press Start 2P"
    fontSize: 20px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 1px
  headline-md:
    fontFamily: "Silkscreen"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 24px
    letterSpacing: 1px
  title-md:
    fontFamily: "Silkscreen"
    fontSize: 14px
    fontWeight: 700
    lineHeight: 20px
    letterSpacing: 0.5px
  body-md:
    fontFamily: "Silkscreen"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Press Start 2P"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 1px
  label-sm:
    fontFamily: "Silkscreen"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 14px
    letterSpacing: 0.5px
  mono-md:
    fontFamily: "VT323"
    fontSize: 20px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0.5px
```

## Layout & Spacing

The character selection screen uses a fixed 16:9 widescreen stage (`1280x720` baseline) with three clear horizontal bands: top title crest, central sanctuary stage with five semicircular pedestals, and bottom character dossier + primary action bar. All HUD spacing follows a strict 4px/8px pixel grid.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

No soft modern drop shadows or glassmorphism blur. Depth is achieved through stepped 2px pixel borders, dark obsidian tonal layering (`surface-container-low` to `surface-container-high`), inner gold highlight bevels, and crisp pixel-art ambient glow around the active pedestal.

## Shapes

Sharp, pixel-faithful corners keep the retro MMORPG aesthetic intact. Panels and buttons use zero or minimal 2px–4px stepped corners.

```yaml
rounded:
  none: 0px
  sm: 2px
  DEFAULT: 2px
  md: 4px
  lg: 4px
  full: 9999px
```

## Motion & Micro-interaction

Interactions feel tactile and immediate. Pedestal selection shifts camera focus smoothly with a 300ms ease-out pan/zoom, while button presses and badge transitions snap within 100ms. Idle character sprites and magical particles animate at a crisp retro cadence.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 250ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

Epic, legendary medieval dark fantasy tone. Titles, class names, and primary actions use uppercase (`MU REVOL KINGS`, `CHOOSE YOUR DESTINY`, `CREATE CHARACTER`, `LEVEL 120`, `LEVEL 150`). Class descriptions are concise, evocative two-sentence summaries of lore and combat role.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
