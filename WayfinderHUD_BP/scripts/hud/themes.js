// hud/themes.js
// ---------------------------------------------------------------------------
// 2.0 Step 3: colour themes.
//
// Every HUD module keeps writing its own "classic" colour codes; a theme is
// just a remap table applied once to the finished HUD text (one regex pass
// per render, and only when the text actually changed). That keeps themes
// out of every module and means new modules are themed automatically.
// Red (§c/§4) is never remapped: it always means danger.
// ---------------------------------------------------------------------------

const MAPS = {
  classic: {},
  ocean: { a: "b", e: "f", 6: "3", d: "3", 9: "3", 5: "9", 2: "3" },
  nether: { a: "6", b: "e", e: "6", d: "e", 9: "6", 3: "6", 5: "6", 2: "6" },
  ender: { a: "d", b: "d", e: "f", 6: "d", 9: "5", 3: "5", 2: "5" },
  contrast: { a: "f", b: "f", d: "f", 6: "e", 9: "f", 3: "f", 5: "f", 2: "f", 7: "f", 8: "7" },
  mono: { a: "f", b: "f", e: "f", d: "f", 6: "f", 9: "7", 3: "7", 5: "7", 2: "7" }
};

export function applyTheme(text, theme) {
  const map = MAPS[theme];
  if (!map || Object.keys(map).length === 0) return text;
  return text.replace(/§([0-9a-f])/g, (match, code) => (map[code] ? `§${map[code]}` : match));
}

export const THEME_LABELS = {
  classic: "Classic",
  ocean: "Ocean",
  nether: "Nether",
  ender: "Ender",
  contrast: "High Contrast",
  mono: "Monochrome"
};
