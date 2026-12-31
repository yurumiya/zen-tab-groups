# Compact split control alignment

In the icon-only sidebar, center the separator on the pane favicons and retain its 20 × 14 CSS px hit area. Align both split close buttons with the inline-end position of an ordinary compact tab's close button. The top button should show its full round shape. Keep the divider and lower close button's hit areas separate.

The legacy split puts the close button 2 CSS px inward in the measured Zenppuccin layout. Its clipped, rounded inner container also cuts into the upper close button. The native split wrapper already aligns the close button. Scope the close-button adjustment and additional overflow allowance to the legacy layout; center the divider in both layouts.

Shifting the divider only halfway leaves it visibly off-center. Narrowing it enough to center it sacrifices clickable area. Matching the ordinary close-button placement instead preserves that area and keeps the controls visually consistent.

Keep both divider glyphs, hover and focus behavior, single-pane close, keyboard unlink, rounded cards, tints, and expanded-sidebar behavior. Check Zenppuccin and stock Zen, both directions, Normal and Compact densities, and 1× and 2× scale. No release bump is part of this change; any release requires an independent GREEN verdict on the exact implementation commit.
