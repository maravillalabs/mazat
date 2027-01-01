// Sample the frontmost skin triangle under a brow vertex in head space.
// Skip the back of the skull and return -1 over an open eye socket.
export function foreheadDepth(p, skin, low, high, near = 0) {
  const facets = [];
  for (let i = 0; i < skin.length; i += 3) {
    const a = 3 * skin[i],
      b = 3 * skin[i + 1],
      c = 3 * skin[i + 2];
    const x = p[a],
      y = p[a + 1],
      z = p[a + 2];
    if (y < low || y > high || z < near) continue;
    const u = p[b] - x,
      v = p[b + 1] - y,
      w = p[c] - x,
      h = p[c + 1] - y;
    const det = u * h - v * w;
    if (Math.abs(det) > 1e-12)
      facets.push({ x, y, z, u, v, w, h, det, dz: p[b + 2] - z, ez: p[c + 2] - z });
  }
  return (x, y) => {
    let z = -1;
    for (const f of facets) {
      const a = ((x - f.x) * f.h - (y - f.y) * f.w) / f.det;
      if (a < -1e-5 || a > 1.00001) continue;
      const b = (f.u * (y - f.y) - f.v * (x - f.x)) / f.det;
      if (b >= -1e-5 && a + b <= 1.00001) z = Math.max(z, f.z + a * f.dz + b * f.ez);
    }
    return z;
  };
}
