// utilities/symbols.js
// ---------------------------------------------------------------------------
// Bedrock Edition's built-in font does not support any character above
// U+FFFF - which is where almost all modern pictorial emoji live (a compass
// like 🧭, a pin like 📍, a target like 🎯, a house like 🏠 are all above that
// boundary and render as nothing - not even a "tofu" placeholder box, just
// blank space). Characters at or below U+FFFF are rendered through Bedrock's
// bundled Unifont fallback and are safe to use.
//
// Every icon below is deliberately chosen from that safe range (arrows,
// Miscellaneous Symbols, Dingbats, Geometric Shapes - all well below
// U+FFFF), matching the handful of symbols already shipped and working in
// Step 1 (the compass arrows, ⌂, ☠). Even so, some players may be on a
// resource pack or platform where these still don't display cleanly, so
// every icon has a plain-text fallback and the choice is a per-player
// setting (`symbolStyle`, see storage/settings.js) rather than hardcoded.
// ---------------------------------------------------------------------------

export const ICONS = {
  day: "☀",       // U+2600, Miscellaneous Symbols
  night: "☽",      // U+263D, Miscellaneous Symbols (first-quarter moon)
  home: "⌂",       // U+2302, Miscellaneous Technical - used since Step 1
  death: "☠",      // U+2620, Miscellaneous Symbols - used since Step 1
  target: "◎",     // U+25CE, Geometric Shapes (bullseye)
  waypoint: "◆",    // U+25C6, Geometric Shapes
  nearby: "➤",     // U+27A4, Dingbats - used since Step 1
  dimension: "◈"    // U+25C8, Geometric Shapes
};

export const TEXT_FALLBACK = {
  day: "[Day]",
  night: "[Night]",
  home: "[Home]",
  death: "[Death]",
  target: "[Target]",
  waypoint: "[WP]",
  nearby: "[Near]",
  dimension: "[Dim]"
};

/** Returns the appropriate glyph for `key` given the player's symbolStyle setting. */
export function getIcon(key, symbolStyle) {
  if (symbolStyle === "text") return TEXT_FALLBACK[key] ?? "";
  return ICONS[key] ?? "";
}
