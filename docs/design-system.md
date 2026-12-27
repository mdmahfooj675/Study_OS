# STUDY OS — Design System

Inspired by Linear, Notion, Todoist, and Apple HIG.

## Typography
- **UI Sans**: `Inter` (loaded via Google Fonts with system fallback)
- **Monospace / Timers / Tabular KPIs**: `JetBrains Mono` (`tabular-nums`)

## Color Palette
| Token | Light Mode | Dark Mode |
| --- | --- | --- |
| Background Canvas | `#F8FAFC` | `#09090B` |
| Surface Card | `#FFFFFF` | `#111114` |
| Surface Elevated | `#F1F5F9` | `#18181B` |
| Border Hairline | `#E2E8F0` | `#27272A` |
| Text Primary | `#0F172A` | `#FAFAFA` |
| Text Secondary | `#475569` | `#A1A1AA` |
| Accent Primary | `#4F46E5` | `#6366F1` |
| Success | `#10B981` | `#34D399` |
| Warning | `#F59E0B` | `#FBBF24` |
| Danger | `#EF4444` | `#F87171` |

## Layout Rules
- Collapsible sidebar: `248px` expanded, `68px` collapsed (desktop); slide-over drawer (`< 1024px`).
- Card border radius: `12px` (`rounded-xl`), hairline `1px` border, minimal elevation.
- Respect `prefers-reduced-motion` and save user theme preference in both `localStorage` and `user_preferences.theme`.
