# UI layout and spacing

Adapted from the implemented layout in `C:/Users/izyan/CTF/mbg-web`:
`src/shared/components/app-shell.tsx`, `page-header.tsx`, `ui/card.tsx`,
and `src/feature/teams/container/teams-container.tsx`.
These are extracted implementation conventions, not a verbatim rules file.

- Use a 4px spacing scale: 4, 8, 12, 16, 24, 32, 48px.
- Application pages: 16px horizontal gutters on mobile; 32px from 768px.
  Use 24px top padding. Keep LombaKuy's centered 1200px content maximum.
- Page headers: 24px separation from content, 12px between title and action.
  Stack on small screens; align title and action horizontally from 640px.
- Separate content groups by 16px. Use 12px gaps within panels and forms,
  4px between a label and its field, and 8px between related actions.
- Compact panels use 12px padding and 12px corners with subtle borders.
- Use `min-width: 0` on flexible content and `minmax(0, 1fr)` grid tracks.
  Let long titles wrap. Controls must not push a page outside the viewport.
- Use one column on narrow screens; add columns only when content fits.
- Retain visible focus, keyboard operation, 44px touch targets, and space
  below content for the fixed mobile navigation.
- Apply these density rules to application content. Marketing sections may
  use 48px or larger spacing to support artwork and display headings.
- Preserve LombaKuy's palette, Wallpoet section headings, Roboto Mono body
  text, Lucide icons, and the user's request for no arrow icons.

For future UI changes, follow these conventions rather than adding arbitrary
spacing overrides. Product behavior and architecture follow the master spec.

## Landing reference: ChainGPT Labs

The landing page follows https://labs.chaingpt.org/ as the primary composition
reference, superseding mbg-web density rules for marketing sections. Its public
HTML/CSS was inspected: 44px container gutters, a 1:2:1 hero grid, ruled section
headers, large geometric display typography and compact monospace descriptions.
LombaKuy adapts these patterns in `frontend/src/labs-reference.css`, with 24px
tablet and 16px mobile gutters, stacked mobile content and original 3D artwork.
Keep the existing off-white/navy/indigo/ice/silver colors. No reference logos,
partner claims, testimonials, graphics or proprietary font files are copied.
Live browser visual verification was unavailable during this pass because local
browser use was disabled in Work settings; do not describe this as pixel matched.

## Current art direction — sketchbook (2 November 2026)
The supplied Doodle Crew footer is the user's current visual reference. Use off-white paper, navy ink, icy-blue accents, rounded raised actions, gently irregular borders, and original line illustrations sharing its characters. Keep Wallpoet section headings and Roboto Mono reading text. Preserve clean source posters and small factual text; decorative texture is reserved for the masthead. Shared implementation: `frontend/src/sketch-theme.css`. This supersedes the earlier architectural/metallic art direction while preserving useful responsive spacing rules.

### Typography and separation update
Use Patrick Hand for display lettering and Nunito for body text and controls, locally bundled through Fontsource. These replace Wallpoet and Roboto Mono. Separate sections with whitespace; do not reintroduce header/footer rules, section dividers, or outlined content panels. Retain borders where they identify interactive controls, inputs, or source artwork.

### Monochrome palette (2 November 2026)
The user's latest direction replaces the cream/navy/blue palette with black and white. Use white paper and black ink in light mode, reversed in dark mode; secondary text and surfaces use neutral grays. Keep source competition posters in their original colors. Preserve sketch typography, spacing and animation.

### Homepage composition — Mosa reference (2 November 2026)
The homepage now adapts https://mosa-ai-v1.21st.app/ using its public HTML as layout evidence: a centered 1380px canvas, 24/32px gutters, tall visual hero with bottom-left copy, 42–64px hero type, 64/80/96px section spacing, three feature columns, and split artwork/content sections. Implementation is scoped to `.mosa-home` in `frontend/src/mosa-home.css`. This replaces the earlier ChainGPT homepage composition. Retain the existing navigation, monochrome theme, sketch fonts/artwork, live poster carousel and animated footer. Mobile stacks sections with no fixed hero height. No reference media, branding, endorsements or claims are copied. Browser access was disabled during implementation; visual matching remains unverified.
