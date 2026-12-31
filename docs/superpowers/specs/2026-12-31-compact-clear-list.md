# Compact Clear button

In the icon-only sidebar, center the divider's Clear button on the tab icon axis, with equal line segments on either side. Show a short list with an × as in the mockup, using the sidebar's foreground color. Keep the existing 24 × 24 CSS px button. With the divider line disabled, show the same centered button without either line.

Keep “Clear ungrouped tabs” as the tooltip and accessible name. Reuse the existing button and clear action, including its current-tab handling and the placement fallback when there is no divider. Leave ordinary separators, the top Clear control, and the expanded sidebar as they are.

Centering the existing button and drawing the second line in CSS reproduces the mockup without adding controls. A glyph-only replacement would leave the action visually off to one side.

Ship the change as patch version 1.8.7, with the already-merged split alignment noted in the same changelog entry. An independent GREEN review is required before release.
