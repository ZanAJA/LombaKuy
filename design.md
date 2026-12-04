# Kompekan design system

The reference for the marketing page is [ChainGPT Labs](https://labs.chaingpt.org/). Use its architectural rhythm as inspiration while retaining Kompekan's original identity, copy, assets, and colors. The reference's observed site markup is Webflow based; the product implementation stays React, Vite, TypeScript, Tailwind, GSAP, Lenis, and Three.js with Go and Gin for application APIs.

## Palette

- Canvas `#F7F5EF`; ink `#1D2440`; secondary ink `#505779`; ice `#9BBEC9`; silver `#C6CFD3`. The master product specification keeps the off-white canvas across marketing and product views.
- Navy is the only large dark field. Ice and indigo mark interactions and 3D highlights.
- Do not introduce the reference's orange or use its brand assets.

## Layout and type

- Marketing: inset ruled grid, large display headline, one central original open-book totem, sparse functional copy, restrained section labels, and a dark capability section.
- Hero: split LOMBA / KUY wordmark fits the two outer columns. The original Three.js mark occupies the center; copy and the single poster-upload action align below a shared horizontal rule. Below 768px the wordmark stays on one line above the model, followed by full-width actions.
- Avoid duplicate marks, decorative dates, taglines, category strips, and controls that repeat primary navigation. Keep labels only when they identify a section, action, or fictional demo data.
- Product pages: clearer content grids and restrained borders; no decorative object over primary data.
- Large headlines are configured for At Amiga when a licensed font is available locally. The current checked-in display font is Wallpoet. Navigation, buttons, descriptions, forms, and other small text use bundled Roboto Mono. Do not copy the reference site's font files.
- Borders are hairlines; avoid stacked cards and heavy shadows.

## Motion and accessibility

- The landing can use GSAP/Lenis already in the app and lazy Three.js scenes. Motion is subtle and stops for reduced motion, low power, or the user's light mode.
- Use one WebGL presentation with no alternate artwork. Reduced motion pauses the same scene. Core controls remain native buttons and links with visible focus.
- Hero material direction: an elevated view into a clear cylindrical display, solid curved book layers, silver beveled star, broad studio reflections, and a soft contact shadow. Preserve the book silhouette through the glass. Check actual WebGL screenshots after entrance transitions, including narrow viewports.
- Demo competitions are labeled fictional. No invented partner claims or performance statistics.

## Hallmark review

Pre-emit critique: Philosophy 5, Hierarchy 4, Execution 4, Specificity 5, Restraint 4, Variety 4.

## October 28 reference-directed refinement

The user's explicit ChainGPT Labs reference takes precedence over generic anti-slop prohibitions on hairline rules and technical display type. Use the existing bundled Wallpoet for marketing titles, Segoe UI/Arial for readable copy, a static full-width Kompekan masthead, an original assembly sculpture inside its own ruled stage, and chamfered navy actions. Keep all five master-spec colors. No copied reference assets or fabricated proof. Process steps are accessible tabs; the competition list is a real catalog fragment. Mobile places the scene above the copy/action pair. The initial page must remain available without waiting for any 3D scene, with a static original brand fallback on failure. This supersedes the earlier requirement to hide alternate artwork and the earlier marquee hero layout.
