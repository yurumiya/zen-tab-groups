# Exact group colors for 1.8.4

Add a swatch and editable hex field beside **Any color** in the per-group picker, above the existing hue slider. This gives users exact colors without editing a backup. An inline field matches the requested layout and keeps the palette and slider available; a separate native color dialog would add a step.

- Accept six hexadecimal digits with an optional `#`, ignoring surrounding whitespace and letter case. Apply on Enter or focus loss and store the exact RGB value as lowercase `#rrggbb`.
- If the entry is incomplete or invalid, restore the current display without changing the group color. The field and swatch reflect the current custom color, or the automatic color when available. Opening the picker or leaving the field unchanged does not turn an automatic color into a custom one.
- Keep the swatch, hue slider, and settings preview in sync. **Match site icon** still clears the custom color. Use the existing section color field and backup format.
