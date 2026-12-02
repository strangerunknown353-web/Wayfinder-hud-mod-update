// utilities/chunk.js
// ---------------------------------------------------------------------------
// 2.0 Step 1: chunk coordinates. Pure math on the player's position - no
// world queries - so it is safe to run on the fast tier.
//
//   Chunk: 12, -4 · in 3, 7
//
// "in x, z" is the block's position inside its 16x16 chunk (0-15), which is
// what farm/spawner builders actually need when lining builds up with chunk
// borders.
// ---------------------------------------------------------------------------

import { isSlimeChunk } from "./slimeChunk.js";

export function getChunkInfo(location) {
  const bx = Math.floor(location.x);
  const bz = Math.floor(location.z);
  return {
    chunkX: Math.floor(bx / 16),
    chunkZ: Math.floor(bz / 16),
    localX: ((bx % 16) + 16) % 16,
    localZ: ((bz % 16) + 16) % 16
  };
}

/** 2.0 Step 4: optional slime-chunk tag (Overworld only - slimes don't spawn this way elsewhere). */
export function getChunkLine(location, dimensionId, showSlime = false) {
  const info = getChunkInfo(location);
  const slime = showSlime && dimensionId === "minecraft:overworld" && isSlimeChunk(info.chunkX, info.chunkZ) ? " §a§l[Slime]" : "";
  return `§3Chunk: ${info.chunkX}, ${info.chunkZ} §8· §7in ${info.localX}, ${info.localZ}${slime}`;
}
