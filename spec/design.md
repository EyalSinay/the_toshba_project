<!-- Part of the system spec (see "Spec Consistency Rule" in CLAUDE.md). Read when touching colors, fonts, shared components, icons or print. -->

## Design

The look is quiet and made for long reading: warm neutrals, one blue accent, a serif font for the articles. Colors, fonts and shared classes are defined in `app/globals.css`. A new screen uses them and does not add its own.

### Colors

The palette is light only. There is no dark mode in the current phase.

| Use | Color |
|---|---|
| page background, text | `gray-50`, `gray-900` |
| secondary text | `gray-600`; `gray-500` only for placeholders |
| main action, links, focus ring | `blue-600` |
| selected, or information | `blue-50` / `blue-100` with `blue-800` |
| success, agreement | green |
| waiting, warning | amber |
| error, deletion | red |

Color never carries the meaning alone. It always comes with text.

### Logo

A page of Talmud: a text with its commentaries around it. The drawing is in `ui/components/logo.tsx` for the header and in `app/icon.svg` for the browser tab. `app/favicon.ico` and `app/apple-icon.png` are made from it, so a change to the drawing is made in all four.

### Fonts

- Heebo (`font-sans`) for the interface, Frank Ruhl Libre (`font-serif`) for article text and the site name
- both are served by the app itself, not by an outside service

### Shared classes and components

- buttons: `btn` with `btn-primary`, `btn-secondary`, `btn-success`, `btn-danger`, `btn-danger-soft` or `btn-warning`, and `btn-sm` for a small one
- `link`, `field`, `field-label`, `card`, `alert-*`, `data-table`, and `prose` for article text
- `Page` for the frame and the title, `EmptyState`, `StatusBadge`, `ConfirmDialog`, `ErrorText`, `RemoveButton`

### Icons

- only from `lucide-react`. Characters such as × or ▲ are not used as icons
- `size-4` beside text, `size-3.5` in small places. The color is the color of the text
- an icon stands alone only where it is widely known: text formatting, closing, removing, moving, sorting. A button without text has a name for screen readers, in `aria-label` or `title`
- elsewhere the icon comes with text. The main menu and most buttons are text only
- an icon that shows the direction of text is mirrored, unless it holds digits

### Right to left

- logical classes (`ms-`, `pe-`, `text-start`), not `ml-`, `pr-` or `text-left`
- every screen works at the width of a phone

### Accessibility

- everything works with the keyboard, and the focus ring is never hidden
- a user who asked for less motion gets no animations

### Print

`no-print` hides what doesn't belong on paper: the header, buttons and forms.
