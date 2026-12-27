/** Portable MT19937 (OpenLiero uses std::mt19937). */

export interface RngState {
  mt: Int32Array;
  index: number;
}

const N = 624;
const M = 397;
const MATRIX_A = 0x9908b0df;
const UPPER_MASK = 0x80000000;
const LOWER_MASK = 0x7fffffff;

export function createRng(seed: number): RngState {
  const mt = new Int32Array(N);
  mt[0] = seed >>> 0;
  for (let i = 1; i < N; i++) {
    const s = mt[i - 1] ^ (mt[i - 1] >>> 30);
    mt[i] = (Math.imul(s, 1812433253) + i) | 0;
  }
  return { mt, index: N };
}

function twist(rng: RngState): void {
  const mt = rng.mt;
  for (let i = 0; i < N; i++) {
    const y = (mt[i] & UPPER_MASK) | (mt[(i + 1) % N] & LOWER_MASK);
    const mag = (y & 1) !== 0 ? MATRIX_A : 0;
    mt[i] = (mt[(i + M) % N] ^ (y >>> 1) ^ mag) | 0;
  }
  rng.index = 0;
}

export function rand32(rng: RngState): number {
  if (rng.index >= N) {
    twist(rng);
  }
  let y = rng.mt[rng.index] | 0;
  rng.index++;
  y ^= y >>> 11;
  y ^= (y << 7) & 0x9d2c5680;
  y ^= (y << 15) & 0xefc60000;
  y ^= y >>> 18;
  return y >>> 0;
}

/** Uniform in [0, max) when max > 0; `rand(rng, 0)` is a coin flip like OpenLiero. */
export function rand(rng: RngState, max = 0): number {
  const r = rand32(rng);
  if (max <= 0) {
    return r & 1;
  }
  return (r % max) >>> 0;
}

export function cloneRng(rng: RngState): RngState {
  return { mt: new Int32Array(rng.mt), index: rng.index };
}

export function serializeRng(rng: RngState): Int32Array {
  const out = new Int32Array(N + 1);
  out.set(rng.mt);
  out[N] = rng.index;
  return out;
}

export function deserializeRng(data: Int32Array): RngState {
  const mt = new Int32Array(N);
  mt.set(data.subarray(0, N));
  return { mt, index: data[N] | 0 };
}