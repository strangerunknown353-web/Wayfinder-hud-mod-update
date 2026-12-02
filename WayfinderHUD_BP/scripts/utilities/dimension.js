// utilities/dimension.js
// ---------------------------------------------------------------------------
// Formats a dimension id (Dimension#id, e.g. "minecraft:overworld") into a
// short display label. Does not hardcode a closed set of three dimensions -
// any unrecognized/custom dimension id is formatted generically instead of
// being dropped or shown as a raw identifier.
// ---------------------------------------------------------------------------

const KNOWN_LABELS = {
  "minecraft:overworld": "Overworld",
  "minecraft:nether": "Nether",
  "minecraft:the_end": "The End"
};

export function getDimensionLabel(dimensionId) {
  if (typeof dimensionId !== "string" || dimensionId.length === 0) return "Unknown";
  const known = KNOWN_LABELS[dimensionId];
  if (known) return known;

  // Generic fallback for custom dimensions: "mypack:sky_realm" -> "Sky Realm"
  const withoutNamespace = dimensionId.includes(":") ? dimensionId.split(":").pop() : dimensionId;
  return withoutNamespace
    .split("_")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
