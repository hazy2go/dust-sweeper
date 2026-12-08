---
name: Just Sweep It
description: Every chain you touched, one deposit. A bank deposit ticket for sweeping crypto fragments.
colors:
  canary: "#f2dc5d"
  canary-deep: "#e9cf3f"
  paper: "#f6f7f2"
  pink: "#f3c6cc"
  form: "#1d5a47"
  form-60: "rgba(29, 90, 71, 0.6)"
  form-30: "rgba(29, 90, 71, 0.3)"
  form-12: "rgba(29, 90, 71, 0.12)"
  form-06: "rgba(29, 90, 71, 0.06)"
  carbon: "#18213f"
  carbon-70: "rgba(24, 33, 63, 0.72)"
  carbon-50: "rgba(24, 33, 63, 0.52)"
  stamp: "#5636a3"
  red: "#b8231a"
typography:
  display:
    fontFamily: "Archivo, 'Arial Narrow', sans-serif"
    fontSize: "clamp(56px, 8.4vw, 124px)"
    fontWeight: 900
    lineHeight: 0.86
    letterSpacing: "-0.01em"
    fontVariation: "'wdth' 62"
  headline:
    fontFamily: "Archivo, 'Arial Narrow', sans-serif"
    fontSize: "clamp(40px, 5.4vw, 76px)"
    fontWeight: 900
    lineHeight: 0.9
    fontVariation: "'wdth' 64"
  title:
    fontFamily: "Archivo, 'Arial Narrow', sans-serif"
    fontSize: "28px"
    fontWeight: 900
    lineHeight: 1
    fontVariation: "'wdth' 70"
  body:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 700
    letterSpacing: "0.11em"
  figure:
    fontFamily: "Martian Mono, ui-monospace, monospace"
    fontSize: "14px"
    fontWeight: 400
    fontFeature: "'tnum' 1, 'zero' 1"
  button:
    fontFamily: "Archivo, 'Arial Narrow', sans-serif"
    fontSize: "17px"
    fontWeight: 800
    letterSpacing: "0.06em"
    fontVariation: "'wdth' 80"
rounded:
  none: "0px"
spacing:
  cell: "10px"
  gutter: "clamp(16px, 4vw, 48px)"
  sheet: "clamp(48px, 7vw, 96px)"
components:
  button-primary:
    backgroundColor: "{colors.carbon}"
    textColor: "{colors.canary}"
    typography: "{typography.button}"
    rounded: "{rounded.none}"
    padding: "0 22px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.stamp}"
    textColor: "{colors.paper}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.carbon}"
    typography: "{typography.button}"
    rounded: "{rounded.none}"
    padding: "0 22px"
    height: "48px"
  button-secondary-hover:
    backgroundColor: "{colors.carbon}"
    textColor: "{colors.canary}"
  button-small:
    padding: "0 14px"
    height: "36px"
  nav-tab:
    textColor: "{colors.form}"
    padding: "9px 14px"
    rounded: "{rounded.none}"
  nav-tab-active:
    backgroundColor: "{colors.form}"
    textColor: "{colors.canary}"
  line-items-table:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.carbon}"
    padding: "10px"
  net-deposit-box:
    backgroundColor: "{colors.form}"
    textColor: "{colors.canary}"
    padding: "8px 12px"
  deposit-bar:
    backgroundColor: "{colors.carbon}"
    textColor: "{colors.canary}"
---

# Design System: Just Sweep It

## Overview

**Creative North Star: "The Deposit Ticket"**

Every surface is a printed carbonless bank form being filled in. The form is printed in one bank-green ink (rules, labels, boxes, nav tabs); everything the customer writes, every figure and every amount, is in carbon blue-black; the teller's violet rubber stamp marks what cleared; returned-item red marks what came back. Type mass carries the value: there is no stock imagery, no gradients, no glow. Many line items from many networks total into one net deposit, and the layout always reads as rows into a total.

The landing (Persuade) is one full-width ticket: hook in heavy condensed caps on the left, written line items and a green NET DEPOSIT box on the right, a signature line holding the actions, and a MICR band of live counts. The back of the ticket switches to the white original sheet. The app (Operate: /sweep, /fees) is the teller window: a sticky account-holder panel, the ticket as a white table on canary, and a carbon deposit bar pinned to the bottom.

**Key Characteristics:**
- Canary ground, white sheets for working tables, pink copy for returned items.
- Square, ruled, boxed: 1.5px green rules divide everything; no radius.
- Heavy condensed Archivo caps for display, Martian Mono tabular for every figure.
- One ink per state: green form, carbon written, violet cleared, red returned.
- One authored motion: figures write in left to right, then the stamp lands.

## Colors

Four inks on three papers; the ink tells you who wrote it and what happened to it.

### Primary
- **Bank-Green Form Ink** (form): the printed form. Rules, borders, column heads, labels, nav tabs, the hook's emphasized phrase, the NET DEPOSIT box fill. Its alpha steps (form-60, form-30, form-12, form-06) are the hairlines, perforations, and field tints.

### Secondary
- **Carbon Blue-Black** (carbon): everything written. Body text, figures, buttons, checkbox fill, the deposit bar. carbon-70 marks estimated figures and secondary copy; carbon-50 marks dust, queued, and zero-count rows.

### Tertiary
- **Teller-Stamp Violet** (stamp): the cleared state. The stamp mark, CLEARED / done row stamps, progress fill, success notes, connected-address dot, and the focus ring and selection.
- **Returned-Item Red** (red): failure only. Failed row stamps, row errors, error notes, the Returned items heading and rules.

### Neutral
- **Canary Carbonless** (canary): the page ground, the masthead, the teller head, ink on dark (button text, deposit-bar text, stamp knock-out).
- **Deep Canary** (canary-deep): the MICR band only.
- **White Original** (paper): working sheets: the back of the landing ticket, item tables, the teller window, statement boxes.
- **Returned Pink** (pink): the returned-items sheet and warning banners.

### Named Rules
**The One Ink Per State Rule.** Form is green, figures are carbon, cleared is violet, returned is red. A new state picks one of these inks; it never introduces a fifth.

**The Known vs Estimated Rule.** Known figures print in solid carbon; estimates print in carbon-70 and carry "est." or "≈". Never present an estimate in full ink.

## Typography

**Display Font:** Archivo, width axis (with Arial Narrow)
**Body Font:** Archivo (with system-ui)
**Label/Mono Font:** Martian Mono (with ui-monospace)

**Character:** A condensed grotesk set like a printed bank form, against a squared mono that reads like a check-writer's figures.

### Hierarchy
- **Display** (900, wdth 62, clamp(56px, 8.4vw, 124px), 0.86): the landing hook only, uppercase, balanced.
- **Headline** (900, wdth 64, clamp(40px, 5.4vw, 76px), 0.9): sheet headings on the back of the ticket, uppercase.
- **Title** (900, wdth 66-72, 26-36px, ~1): app sheet titles, panel heads, step and returned-item heads, teller head, uppercase.
- **Body** (400, 16px, 1.5): lede at 17-20px, max 34ch; sheet intros max 58ch; notes 14px max 70ch.
- **Label** (700, 10-11px, 0.1-0.12em, uppercase, form green): column heads, field labels, totals labels. The form's own printed words.
- **Figure** (Martian Mono, tabular, slashed zero, 12-32px): every amount, count, address, ticker, and the MICR line.

### Named Rules
**The Written Figure Rule.** Any number a user reads as money, count, or address is Martian Mono with tabular nums. Never set figures in Archivo.

**The Width Axis Rule.** Hierarchy is carried by width as much as size: the bigger the role, the narrower the stretch (62% hook, 70% titles, 80% buttons). Do not substitute a separate condensed family.

## Layout

The landing ticket is a 5:7 grid (hook : line items) split by a green rule, collapsing to one column under 960px. Horizontal gutters are clamp(16px, 4vw, 48px) everywhere; back-of-ticket sheets pad clamp(48px, 7vw, 96px) vertically, with a 5:7 head (heading : intro). Sections are separated by full-bleed 1.5px green rules, not whitespace alone. The app is a 280-360px sticky panel plus a fluid work column; under 920px the panel stacks above. The deposit bar is fixed to the bottom and the work column reserves 140px for it. Tables are dense (10px cells); ledgers auto-fill 230px cells in a closed grid of rules.

## Elevation & Depth

Flat. Depth is paper layering (canary, white, pink sheets) and ruled boxes, not shadow. The one exception is the teller window, a modal sheet lifted over a carbon 55% scrim with a single soft drop (`0 24px 60px -20px rgba(24, 33, 63, 0.55)`). The stamp sits on the paper with multiply blending.

### Named Rules
**The Paper Not Glass Rule.** Surfaces are flat sheets. Shadow is reserved for a modal that physically sits over the ticket.

## Shapes

Square corners throughout (0px); the only curves are circular chain logos, the circular stamp, and the connected-dot. Borders are the form: 1.5px green rules for structure, 1px green-30 hairlines between rows, 2px carbon on buttons and checkboxes, 2px dashed green-30 for empty states. Stamped states are boxed and slightly rotated (done -4deg, failed 3deg, landed stamp -14deg, closing stamp -8deg), as if inked by hand.

## Components

### Buttons
Printed boxes the teller would tick.
- **Shape:** square (0px), 2px border, 48px tall (36px small).
- **Primary (solid):** carbon fill, canary text, condensed 800 caps; hover inks it violet with paper text. Inside the deposit bar it inverts to canary fill, carbon text.
- **Secondary (outline):** transparent with carbon border and text; hover fills carbon, canary text.
- **Ghost:** borderless, hover tints form-12. Used for Back/cancel.
- **Active / Focus:** 1px press-down; 2px violet focus outline offset 3px. Disabled at 45% opacity.
- **Link:** form-green bold underline, violet on hover.

### Chips
- **Ticker:** mono 12px, 1px carbon box; hover fills carbon.
- **Pill:** 10px caps in a currentColor box, form green by default, carbon-50 for dust / no price.

### Cards / Containers
- **Totals / kv boxes:** 1.5px green frame, label cell left, mono figure right, 1px green-30 dividers; the net row is a solid green band with canary figures.
- **Banners:** 1.5px green frame on paper; warning banner red frame on pink.
- **Empty state:** 2px dashed green-30 box, title-weight caps heading, one action.

### Inputs / Fields
- **Checkbox:** 20px square, 2px carbon border on paper; checked fills carbon with a canary tick.
- **On dark (deposit bar):** transparent selects and address input, mono, canary text, 1px canary-55% border; invalid border turns pink.

### Navigation
Form tabs: a green-bordered strip of condensed caps cells divided by green rules; hover and current page fill green with canary text. On mobile the centered "Deposit ticket" title and form number hide; tabs tighten to 8px 10px.

### The Stamp
The logo is a teller's circular rubber date stamp: ring text JUST SWEEP IT, a solid bar knocked out with SWEPT (or CLEARED), a mono date line below, inked through a displacement filter so edges break like rubber on paper. Always violet; knock-out takes the canary. The masthead uses the clean (uninked) version at 46px.

### Line Items and Row States
A ruled table: green caps column heads on a form-06 band, carbon rows on paper, group bars in form-06 caps. Row state reads in one ink each: live (carbon, spinning ring), queued (carbon-50), watching (form), done (violet boxed stamp), failed (red boxed stamp with the reason beneath).

### Deposit Bar
Fixed carbon band with a 3px green top rule: destination selects, value / est. fees / net deposit in mono (net at 22px bold), and the canary primary action.

### Motion
One authored sequence: figures write in with a left-to-right clip reveal (520ms, ease-out cubic-bezier(0.16, 1, 0.3, 1), 110ms stagger, 250ms lead), then the stamp lands (420ms thunk from 1.9x scale and 3px blur to rest). Both sit behind prefers-reduced-motion: no-preference. Functional motion only beyond that: 160ms color fades, the progress fill, the live-row spinner.

## Do's and Don'ts

### Do:
- **Do** print structure in form green and write every figure in carbon Martian Mono with tabular nums.
- **Do** end every list of amounts in a total, and the total in a solid green NET DEPOSIT box.
- **Do** mark estimates with carbon-70 and "est." or "≈".
- **Do** use the violet stamp for cleared outcomes and red, boxed and rotated, for returned ones.
- **Do** keep corners square and divide space with 1.5px green rules.

### Don't:
- **Don't** use a dark neon hero, glowing CTA, or chain-logo marquee; this world refuses the category default.
- **Don't** add gradients, glass, blur panels, or rounded cards.
- **Don't** introduce a new state color or use red for anything but failure.
- **Don't** add a second authored animation; the write-in and the stamp are the only choreography.
- **Don't** put stock imagery on the ticket; type mass carries the value.
