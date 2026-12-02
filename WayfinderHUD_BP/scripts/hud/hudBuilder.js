// hud/hudBuilder.js
// ---------------------------------------------------------------------------
// Pure composition: given a player's cache and settings, returns the array
// of text lines their HUD should show right now. Never computes anything
// itself and never touches the screen - it only assembles whatever
// hud/hudCache.js has already computed at each tier's own cadence. This
// separation (compute vs. compose vs. render) is what lets the update
// engine refresh cheap and expensive data at different rates while the
// composed HUD still refreshes smoothly every fast tick.
//
// Step 4 adds `density` filtering: each line below is tagged with the
// densities it's allowed to appear in. This is layered on TOP of each
// section's individual on/off toggle (settings.biome, settings.radar, etc.)
// - a toggle controls "do I want this information at all", density controls
// "how much do I want crammed onto the HUD right now" as one single,
// quick-to-change setting rather than re-toggling several things at once.
// Core navigation info (position, facing, active target) always shows
// regardless of density - only the secondary/extra sections are filtered.
// ---------------------------------------------------------------------------

const CORE = new Set(["compact", "normal", "detailed"]);
const SECONDARY = new Set(["normal", "detailed"]); // home/death/biome/time/radar
const EXTRA = new Set(["detailed"]); // status/movement/weather/moonPhase

export function composeHudLines(cache, settings) {
  const density = settings?.density ?? "normal";
  const lines = [];

  // Core - always present regardless of density.
  if (CORE.has(density)) {
    if (cache.fast.posLine) lines.push(cache.fast.posLine);
    if (cache.fast.compassLine) lines.push(cache.fast.compassLine);
    if (cache.medium.targetLine) lines.push(cache.medium.targetLine);
  }

  // Secondary - hidden in "compact" density even if individually toggled on.
  // Navigation info (Home/Death) is ordered ahead of pure environmental info
  // (biome/time) here, matching this project's stated priority order
  // ("reliable navigation" ranks above general information display) - a
  // Step 5 polish pass, not a functional change.
  if (SECONDARY.has(density)) {
    if (cache.medium.homeLine) lines.push(cache.medium.homeLine);
    if (cache.medium.deathLine) lines.push(cache.medium.deathLine);
    if (cache.slow.biomeLine) lines.push(cache.slow.biomeLine);
    if (cache.slow.timeLine) lines.push(cache.slow.timeLine);
    lines.push(...cache.medium.radarLines);
  }

  // Extra - only in "detailed" density, even if individually toggled on.
  if (EXTRA.has(density)) {
    lines.push(...cache.slow.statusLines);
    if (cache.medium.movementLine) lines.push(cache.medium.movementLine);
    if (cache.slow.weatherLine) lines.push(cache.slow.weatherLine);
    if (cache.slow.moonPhaseLine) lines.push(cache.slow.moonPhaseLine);
  }

  return lines;
}
