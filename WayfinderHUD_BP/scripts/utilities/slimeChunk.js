// utilities/slimeChunk.js
// ---------------------------------------------------------------------------
// 2.0 Step 4: Bedrock slime-chunk check.
//
// On Bedrock Edition slime chunks do NOT depend on the world seed: a chunk
// is a slime chunk when the first output of a Mersenne Twister (MT19937)
// seeded with (chunkX * 0x1f1f1f1f) ^ chunkZ, taken modulo 10, is 0.
// Only the first output is needed, so only the first 398 state words are
// initialised. Pure integer math, no world queries. Results are memoised.
// ---------------------------------------------------------------------------

const memo = new Map();
const MEMO_LIMIT = 4096;

function mtFirstOutput(seed) {
  const mt = new Uint32Array(398);
  mt[0] = seed >>> 0;
  for (let i = 1; i < 398; i++) {
    const prev = mt[i - 1] ^ (mt[i - 1] >>> 30);
    mt[i] = (Math.imul(1812433253, prev) + i) >>> 0;
  }
  // First twist step (index 0), then tempering.
  const y0 = (mt[0] & 0x80000000) | (mt[1] & 0x7fffffff);
  let y = (mt[397] ^ (y0 >>> 1) ^ (y0 & 1 ? 0x9908b0df : 0)) >>> 0;
  y ^= y >>> 11;
  y ^= (y << 7) & 0x9d2c5680;
  y ^= (y << 15) & 0xefc60000;
  y ^= y >>> 18;
  return y >>> 0;
}

export function isSlimeChunk(chunkX, chunkZ) {
  const key = `${chunkX},${chunkZ}`;
  const cached = memo.get(key);
  if (cached !== undefined) return cached;
  const seed = (Math.imul(chunkX, 0x1f1f1f1f) ^ chunkZ) >>> 0;
  const result = mtFirstOutput(seed) % 10 === 0;
  if (memo.size >= MEMO_LIMIT) memo.clear();
  memo.set(key, result);
  return result;
}
