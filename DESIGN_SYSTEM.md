# AshtarLions — Design System (`DESIGN_SYSTEM.md`)

All UI elements in **AshtarLions** are built from a single shared component library in [`src/design-system/`](./src/design-system/index.ts) backed by CSS tokens in [`src/index.css`](./src/index.css) and [`src/design-system/tokens.ts`](./src/design-system/tokens.ts).

## 1. Color Palette (Strict)

- **Primary:** `#0f172a` (`--color-primary`), hover `#1e293b` (`--color-primary-hover`), foreground `#ffffff`
- **Surface & Canvas:** White `#ffffff` (`--color-surface`), `#f8fafc` (`--color-canvas`), `#f1f5f9` (`--color-canvas-outer` / `--color-secondary`)
- **Borders & Ink:** `#e2e8f0` (`--color-border`), `#cbd5e1` (`--color-border-strong`), `#0f172a` (`--color-ink`), `#64748b` (`--color-ink-muted`), `#94a3b8` (`--color-ink-subtle`)
- **Semantic Financial Status:**
  - Positive (contributions / credit): `#059669` (`--color-positive`), soft `#ecfdf5`
  - Negative (expenses / destructive): `#e11d48` (`--color-negative`), soft `#fff1f2`
- **Prohibited:** No orange/amber, no purple/violet/indigo, no pill tags (`rounded-full` badges), and no sparkle/glow blur effects.

## 2. Shared Components (`src/design-system`)

Every screen and modal **must** import from `src/design-system` instead of creating one-off elements:

| Component | Purpose |
| :--- | :--- |
| `Button`, `ButtonLink`, `IconButton` | Primary, secondary, outline, positive, danger, ghost actions and link buttons |
| `Card` | Default, primary dark summary, subtle, dashed, and interactive pressable cards |
| `InputField`, `SelectField`, `CheckboxField` | Consistent form controls with labels, hints, and adornments |
| `IconBox` | Standardized icon badge containers (`sm`, `md`, `lg`) |
| `Badge` | Rectangular (`rounded-md`) status, role, and category tags |
| `SegmentedTabs` | 2-way or 3-way tab switchers |
| `Alert` | Inline error, info, and neutral notices |
| `EmptyState` | Standardized empty-list card with icon, title, description, and optional action |
| `BottomSheet` | Mobile bottom-sheet / desktop modal container |
| `BottomNav` | Sticky mobile bottom navigation bar |
| `StatBox`, `ProgressBar`, `ConfirmInline` | Summary metric tile, utilization bar, and inline delete confirmation |

## 3. Usage Rule

When adding any new screen or feature to **AshtarLions**, always compose from [`src/design-system`](./src/design-system/index.ts). Do **not** introduce standalone `<button>`, `<input>`, `<select>`, card, alert, or modal wrappers outside `src/design-system`.
