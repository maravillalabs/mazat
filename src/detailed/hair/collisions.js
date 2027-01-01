import { Vector3 } from "three";

// Reuse the avatar's collision spheres. Reject an entire group if a guide
// starts inside one of its spheres, avoiding a pop on the first tick.
export function hairCollisionGroups(ext, worldAtRest) {
  const spheres = (ext.colliders || []).map(({ node, shape }) => {
    const matrix = worldAtRest(node);
    if (!matrix || !shape.sphere) return null;
    return {
      center: new Vector3(...(shape.sphere.offset ?? [])).applyMatrix4(matrix),
      radius: (shape.sphere.radius ?? 0) * matrix.getMaxScaleOnAxis(),
    };
  });
  return (points, radius) => {
    const groups = [];
    for (const [i, g] of (ext.colliderGroups || []).entries()) {
      if (!/_(Head|Neck|UpperChest|Spine|UpperArm)$/.test(g.name)) continue;
      let gap = Infinity;
      for (const c of g.colliders) {
        if (!spheres[c]) continue;
        for (const v of points) gap = Math.min(gap, spheres[c].center.distanceTo(v) - spheres[c].radius);
      }
      if (gap > radius + 0.002 && gap < 0.21) groups.push(i);
    }
    return groups;
  };
}
