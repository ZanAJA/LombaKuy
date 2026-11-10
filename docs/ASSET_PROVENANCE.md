# Original landing artwork

Final project asset: `frontend/public/images/lombalomba-explorer.png`.

Created with the built-in image generation tool, then recolored with the same tool after the user confirmed the original palette. The orange intermediate image is not used by the application. No ChainGPT artwork, logos, or proprietary font files were downloaded or embedded.

Initial generation prompt:

> Use case: stylized-concept. Asset type: website hero background image for LombaLomba, original competition discovery brand. Create a high-end photorealistic 3D editorial render. Wide landscape 16:9 composition. A large warm ivory sculptural futuristic student/explorer bust occupies center-right (center x56%), chest cropped flush at bottom; visible lower human face in three-quarter profile facing slightly left. A unique broad, rounded rectangular futuristic visor covers the eyes and upper head, not a CRT television: sculpted ivory housing, amber illuminated glass face with an abstract four-point star made from light, circular mechanical earpiece, slim cables and soft ivory technical jacket. Large artwork tall from 12% top to bottom edge. Background vivid saturated orange #ff6001 with luminous amber glow behind bust and subtle grain, deeper burnt orange towards outer corners. Keep left 36% mostly empty orange, rightmost 22% mostly empty orange for live HTML text. Dramatic soft cinematic studio lighting, detailed real material shading, premium museum sculpture meets retro futurism, compelling 3D depth. No text, no letters, no logo, no watermark, no UI. Original composition and industrial design, no existing brand assets. Image is background art only, do not render a webpage.

Final edit prompt:

> Recolor this original hero artwork to the user's existing LombaLomba palette. Keep the exact subject, framing, pose, realism, visor star, clothes and landscape composition. Replace ALL orange and amber lighting and backdrop with midnight navy #1D2440, muted indigo #505779, icy blue #9BBEC9 and silver #C6CFD3. The backdrop is smooth dark midnight navy at the edges with a radiant indigo and icy blue glow behind the subject. Visor glowing icy blue/silver, not orange. Ivory clothing remains warm off-white #F7F5EF but lit cool blue. Keep 36% left and 22% right as background space for text. No words or UI. Absolutely no orange. Preserve high quality detailed studio render.

The book/star emblem is the existing LombaLomba SVG. The CSS/SVG keycaps, circuit, and closing podium are retained as lightweight fallbacks. Small feature pedestals remain SVG.

The active main-page hero, keycaps, circuit, and closing book use original procedural Three.js models in `frontend/src/components/three/models.ts`. The active hero is now LombaLomba's open-book/star mark with a matching SVG fallback. The generated explorer PNG is retained in the repository as a historical concept asset but is not rendered on the active landing. See `docs/LANDING_MAIN_REFERENCE.md` for the latest visual checkpoint.
