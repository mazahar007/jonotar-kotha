/**
 * জেলার মানচিত্র থেকে ৩ডি ব্লক: বহুভুজকে ত্রিভুজে ভাগ করা (ear clipping), পাশের দেয়াল, আর কোন জেলায় চাপ পড়ল।
 * বাইরের কোনো লাইব্রেরি লাগে না, তাই ৩ডি খুললেও মাত্র কয়েক কিলোবাইট নামে।
 */
export type P2 = [number, number];

/** মানচিত্রের একক (০–৭১০ × ০–১০০৫) → দৃশ্যের একক, মাঝখান (০,০) */
export const CX = 365;
export const CZ = 512;
export const K = 500;
export const toScene = (x: number, y: number): P2 => [(x - CX) / K, (y - CZ) / K];

const cross = (a: P2, b: P2, c: P2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
export const area = (r: P2[]) => r.reduce((s, p, i) => s + p[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * p[1], 0) / 2;

/** ফেরত: প্রতি তিনটি সংখ্যা একটি ত্রিভুজ (ring-এর সূচক) */
export function triangulate(ring: P2[]): number[] {
  const idx = ring.map((_, i) => i);
  if (area(ring) < 0) idx.reverse();
  const out: number[] = [];
  let guard = idx.length * idx.length;
  let i = 0;
  while (idx.length > 3 && guard-- > 0) {
    const n = idx.length;
    const [a, b, c] = [idx[(i + n - 1) % n], idx[i % n], idx[(i + 1) % n]];
    const [A, B, C] = [ring[a], ring[b], ring[c]];
    const turn = cross(A, B, C);
    // শূন্য ক্ষেত্রফলের কোণা: ত্রিভুজ না বানিয়ে বাদ
    const flat = Math.abs(turn) < 1e-12;
    const ear =
      flat ||
      (turn > 0 &&
        !idx.some((k) => {
          if (k === a || k === b || k === c) return false;
          const p = ring[k];
          if ((p[0] === A[0] && p[1] === A[1]) || (p[0] === B[0] && p[1] === B[1]) || (p[0] === C[0] && p[1] === C[1])) return false;
          return cross(A, B, p) >= 0 && cross(B, C, p) >= 0 && cross(C, A, p) >= 0;
        }));
    if (ear) {
      if (!flat) out.push(a, b, c);
      idx.splice(i % n, 1);
      i = Math.max(0, (i % n) - 1);
    } else i = (i + 1) % n;
  }
  if (idx.length === 3) out.push(idx[0], idx[1], idx[2]);
  return out;
}

export function inside(p: P2, r: P2[]): boolean {
  let hit = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > p[1] !== r[j][1] > p[1] && p[0] < ((r[j][0] - r[i][0]) * (p[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) hit = !hit;
  return hit;
}

export interface Block3 {
  id: string;
  rings: P2[][];
  /** নাম আর মেঘ বসানোর জায়গা: সবচেয়ে বড় টুকরোর মাঝখান */
  mid: P2;
  /** মেঘ-বৃষ্টি ছড়ানোর ব্যাসার্ধ */
  size: number;
}

export function blocks(ds: { id: string; rings: number[][] }[]): Block3[] {
  return ds.map((d) => {
    const rings = d.rings.map((r) => {
      const o: P2[] = [];
      for (let i = 0; i < r.length; i += 2) o.push(toScene(r[i], r[i + 1]));
      const [f, l] = [o[0], o[o.length - 1]];
      if (o.length > 3 && f[0] === l[0] && f[1] === l[1]) o.pop();
      return o;
    });
    const big = rings.reduce((a, b) => (Math.abs(area(b)) > Math.abs(area(a)) ? b : a));
    const A = area(big) * 6;
    let x = 0;
    let z = 0;
    big.forEach((p, i) => {
      const q = big[(i + 1) % big.length];
      const w = p[0] * q[1] - q[0] * p[1];
      x += (p[0] + q[0]) * w;
      z += (p[1] + q[1]) * w;
    });
    let mid: P2 = [x / A, z / A];
    // বাঁকা জেলায় মাঝখান বাইরে পড়তে পারে: তখন ভেতরের সবচেয়ে বড় ত্রিভুজের মাঝখান
    if (!inside(mid, big)) {
      const t = triangulate(big);
      let best = 0;
      for (let i = 0; i < t.length; i += 3) {
        const [a, b, c] = [big[t[i]], big[t[i + 1]], big[t[i + 2]]];
        const s = Math.abs(cross(a, b, c));
        if (s > best) {
          best = s;
          mid = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3];
        }
      }
    }
    return { id: d.id, rings, mid, size: Math.sqrt(Math.abs(area(big)) / Math.PI) };
  });
}

/** ক্যামেরা থেকে আসা রশ্মি প্রথমে কোন জেলার ওপরের তলে লাগে */
export function hit(bs: Block3[], heights: ArrayLike<number>, from: number[], dir: number[]): number {
  let best = -1;
  let near = Infinity;
  bs.forEach((b, i) => {
    const t = (heights[i] - from[1]) / dir[1];
    if (!(t > 0) || t >= near) return;
    const p: P2 = [from[0] + dir[0] * t, from[2] + dir[2] * t];
    if (b.rings.some((r) => inside(p, r))) {
      near = t;
      best = i;
    }
  });
  return best;
}
