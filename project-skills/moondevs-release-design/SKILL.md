---
name: moondevs-release-design
description: Design and refine the Moondevs After Hours release page, including one-page storytelling, editorial art direction, responsive layout, typography, copy, and lightweight cinematic motion.
---

# Design the Moondevs release page

1. Open the current implementation and identify which release, artwork, and sections are in scope. Read the official Option 1 brief if available. Extend the current stack and visual system for ordinary edits.
2. Keep the experience on one continuous page. Establish the release identity and make Play easy to find in the hero. Use in-page navigation for music, the release story, the trailer, and credits. Include real share actions and verified streaming destinations when available.
3. Build hierarchy with artwork, expressive display typography, readable interface text, and restrained metadata. Use asymmetry and editorial spacing where the content benefits. Write short copy specific to the release. Use simple controls and an artwork-led palette. Skip template-style cards, gratuitous glow, decorative numbers, and filler badges.
4. Use motion for reveals, feedback, and transitions between sections. Start with CSS and use one animation library only when orchestration warrants it. Prefer transforms and opacity, keep the optional intro within roughly 1–1.5 seconds, and make content usable during the reveal. Preserve native scrolling, focus cues, and touch controls. Make content and actions available with reduced motion enabled.
5. Check the composition at 360, 390, 768, 1024, and 1440 CSS pixels. Confirm the artwork crop, text wrapping, navigation, and controls still work at each size. Keep the site static unless the official brief or user calls for infrastructure.
