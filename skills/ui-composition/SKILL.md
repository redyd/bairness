---
name: ui-composition
description: Build React / Next.js UI only by composing the primitives in components/ui (shadcn/ui or the project's design system); never hand-write new primitive components. Use when creating or modifying pages, screens, forms, dialogs, tables or any React component in a project that has a components/ui folder. Also applies to any UI or landing page work, to avoid generic AI design slop.
---

# UI composition

## The rule

Primitives (Button, Input, Dialog, Card, Select, Table, Badge...) live in `components/ui/` and are the only source of base UI. Feature code **composes** them. Never write a new primitive: no hand-rolled button, modal, dropdown or input built from raw HTML and classes.

## Workflow

1. **List `components/ui/`** before writing any UI, so you know what exists.
2. **The primitive exists**: compose it.
3. **The primitive is missing**:
   - shadcn project (`components.json` present): add it with the shadcn CLI through the project's package manager (`npx shadcn@latest add <component>`, or `pnpm dlx` / `bunx` / `yarn dlx`). Never hand-write it.
   - otherwise: stop and ask the user, and propose the closest composition of existing primitives.
4. **A variant is missing** (new size, new style): if it is generic, add it to the primitive's existing variant system (`cva`) in `components/ui/`, after asking. If it is specific to one feature, use `className` on the composed component.

## Where things go

- `components/ui/`: primitives. Feature work does not edit these files by hand (CLI additions and approved variants only).
- `components/<feature>/` (or `features/<feature>/components/`): composed components for one feature.
- `app/` pages and layouts: data fetching and assembly of feature components.

## Rules

- **Styling** with Tailwind classes through `className` and `cn()`. Use theme tokens (`bg-primary`, `text-muted-foreground`, `border-border`), never hardcoded colors, never inline `style` for theming.
- **Raw HTML is for layout only** (`div`, `section`, `main`, `ul`, `header`). Interactive controls (`button`, `input`, `select`, `dialog`) always come from `components/ui/`.
- **Do not wrap a primitive just to rename it** or to fix one prop; compose it where it is used.
- **Accessibility comes from the primitives** (Radix behaviour, focus management, ARIA). Do not override it or reimplement it.
- **Forms** use the project's form primitives and its validation setup (for example react-hook-form + zod) if present.
- **No business logic in components**: call server actions, route handlers or use cases (see `clean-architecture`). Components handle display and user interaction.
- **Reuse composed components** that already exist in the project before creating a new one.

## No AI design slop

These patterns mark a UI as AI-generated. Do not use them unless the user or the project's design system asks for them explicitly:

1. Arrows on every button
2. Little dots (`·`) between words
3. Overused eyebrows (small uppercase label above each title)
4. Cream / beige backgrounds
5. One italic word in the headline
6. Sparkle icons (✨)
7. Everything wrapped in a card
8. The word "quiet"
9. Numbered sections (01, 02, 03)
10. Pulsing green "live" dots
11. Blurry glows behind the hero
12. Instrument Serif (or any trendy serif) for headlines
13. Colored left borders on cards or callouts
14. Three icon cards in a row
15. Pills / badges above the headline
16. The word "real" ("real results", "real teams")
17. Made-up stats ("10x faster", "99.9%", "10k+ users") without a source
18. Two-word sentences used as punchlines
19. Sections fading in on scroll
20. Dithering effects

Prefer the project's own visual language, real content and plain copy over decoration.

## Checklist before finishing

- [ ] No file in `components/ui/` written by hand
- [ ] No raw `<button>`, `<input>`, `<select>`, `<textarea>` outside `components/ui/`
- [ ] No hardcoded color values or inline theme styles
- [ ] New composed components sit in the right feature folder
- [ ] No business rule inside a component
- [ ] None of the AI design slop patterns above
