import { BufferAttribute } from "three";

// The VRM shares the full set of 57 expression targets across facial
// materials. Three builds a separate floating-point texture per primitive.
// Give each draw just its indexed range, without changing the VRM buffers.
export function trimFaceBuffers(g) {
  const index = g.index;
  if (!index?.count || !g.morphAttributes.position?.length) return;
  const count = g.attributes.position.count;
  let start = count, end = 0;
  for (let i = 0; i < index.count; i++) {
    const vertex = index.getX(i);
    start = Math.min(start, vertex);
    end = Math.max(end, vertex + 1);
  }
  if (start < 0 || end > count || end - start >= count) return;
  const attributes = [...Object.values(g.attributes), ...Object.values(g.morphAttributes).flat()];
  if (attributes.some(a => a.isInterleavedBufferAttribute || a.isFloat16BufferAttribute || a.count !== count)) return;
  const view = a => new BufferAttribute(
    a.array.subarray(start * a.itemSize, end * a.itemSize), a.itemSize, a.normalized,
  );
  for (const [key, a] of Object.entries(g.attributes)) g.setAttribute(key, view(a));
  for (const [key, values] of Object.entries(g.morphAttributes)) g.morphAttributes[key] = values.map(view);
  if (start) g.setIndex(new BufferAttribute(index.array.map(v => v - start), 1));
  g.boundingBox = g.boundingSphere = null;
}

// Large outfits can upload over 150 MB in the frame that also compiles the
// shaders. Show a half-size mip immediately, then upload the original maps
// between frames. This only touches the renderer's decoded images.
export function stageTextures(scene, reduced) {
  const images = new Map();
  scene.traverse(o => {
    if (!o.material) return;
    for (const m of [o.material].flat()) for (const t of Object.values(m)) {
      if (!t?.isTexture || t.isDataTexture || t.isCompressedTexture) continue;
      const image = t.image;
      if (!image || image.width * image.height <= 1024 * 1024) continue;
      if (!images.has(image)) images.set(image, new Set());
      images.get(image).add(t);
    }
  });
  const pending = [];
  if (!reduced && images.size < 4) return pending;
  for (const [image, textures] of images) {
    const scale = 1024 / Math.max(image.width, image.height);
    const small = document.createElement("canvas");
    small.width = Math.max(1, Math.round(image.width * scale));
    small.height = Math.max(1, Math.round(image.height * scale));
    const ctx = small.getContext("2d", { willReadFrequently: true });
    if (!ctx) continue;
    ctx.drawImage(image, 0, 0, small.width, small.height);
    for (const t of textures) {
      t.image = small;
      t.needsUpdate = true;
    }
    if (reduced) image.close?.();
    else pending.push(() => {
      // Release all GPU views before changing the dimensions of a source
      // shared between e.g. a material's albedo, shade and outline maps.
      for (const t of textures) t.dispose();
      for (const t of textures) {
        t.image = image;
        t.needsUpdate = true;
      }
    });
  }
  return pending;
}
