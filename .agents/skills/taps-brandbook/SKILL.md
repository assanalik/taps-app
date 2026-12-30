---
name: taps-brandbook
description: Strict visual identity, typography, luminous glassmorphism palette, logo geometry, and copywriting rules for taps (Kazakhstan digital standards, marketplace, CRM & 1C documents SaaS).
---

# TAPS Brandbook & Visual Identity Rules

## 1. Typography
- **Primary & Headings:** `Manrope` (weights `500`, `600`, `700`, `800`), tight editorial tracking (`-0.025em` to `-0.03em`).
- **Numbers, Sums, BIN/IIN, Tags, Badges:** `JetBrains Mono` (weights `500`, `600`, `700`) with `font-variant-numeric: tabular-nums`.

## 2. Luminous Light Glassmorphism Palette (STRICTLY NO `#000000` UI!)
- **Canvas Background:** `#F4F8FF` / `#F8FAFC` with animated soft Aurora Mesh orbs:
  - `rgba(56, 189, 248, 0.20)`
  - `rgba(24, 119, 242, 0.14)`
  - `rgba(16, 185, 129, 0.10)`
- **Signature Brand Blue Gradient:** `#2B8BFF -> #1877F2` (primary CTA buttons, active tabs, logo mark, PRO highlight border).
- **Frosted Glass Cards:** `background: rgba(255, 255, 255, 0.78); backdrop-filter: blur(20px) saturate(180%); border: 1px solid rgba(255, 255, 255, 0.92);` with soft blue glow shadow `0 20px 50px -15px rgba(24, 119, 242, 0.15)`.
- **Ink Hierarchy:**
  - Primary Ink: `#0F172A`
  - Secondary Ink: `#475569`
  - Captions / Muted: `#64748B`
- **Trust / Live Status:** Emerald `#10B981` (pulsing live dot, verified badges, paid status).
- **Official A4 Print Documents ONLY (`kz-paper`):** Pure `#000000` on `#FFFFFF` with crisp `0.75px` borders for official Kazakhstan 1C Invoice & AVR Form P-1 printing.

## 3. Official TAPS Logo Mark
- Rounded square (`border-radius: 11px–14px`) filled with `#2B8BFF -> #1877F2` gradient + lowercase `taps` wordmark.
- Exact SVG geometry (`viewBox="0 0 100 100"`):
  - Open ring: `<path d="M 78.7 46.0 A 29 29 0 1 1 56.0 21.6" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round"/>`
  - Core dot: `<circle cx="50" cy="50" r="11" fill="#FFFFFF"/>`
  - Impulse dot: `<circle cx="71.5" cy="28.5" r="5.5" fill="#FFFFFF"/>`

## 4. Copywriting & Layout Rules
- **One thought = one short phrase.** Zero bureaucratic walls of text.
- Full trilingual parity: `RU / KZ / EN` via ONE compact glass pill switcher in the header.
- Alternate clean white glass cards with vibrant blue accent cards for visual rhythm.

## 5. Strict Anti-Patterns (FORBIDDEN)
- NO hand-drawn SVG stick-figures or cartoon smiley faces.
- NO flat black `#000000` buttons, black logo square `t`, or dark floating support buttons.
- NO duplicate language selection banner above the header.
- NO rainbow/traffic-light purple/orange/red card soup.
- NO clipped mobile buttons or horizontal overflow at `375px`.
