import folders from "../tools/library-lock.json" with { type: "json" };

// Project IDs and filenames survive asset revisions. Version the HTTP
// request by the reviewed folder contents so a new bake invalidates the
// corresponding cached assets, even without a package version change.
export function libraryUrl(file, base = "./library/") {
  const slash = file.indexOf("/");
  const folder = slash < 0 ? "." : file.slice(0, slash);
  const revision = folders[folder]?.sha256.slice(0, 16);
  return base + file + (revision ? "?rev=" + revision : "");
}

// A burst of wardrobe requests can briefly exhaust the browser's socket
// buffers, even on localhost. Retry a dropped read once. Missing assets and
// malformed files still fail immediately instead of silently changing a cut.
export async function libraryBytes(file, base, refresh = false) {
  const url = libraryUrl(file, base);
  const cache = refresh ? "reload" : file.endsWith(".json") ? "no-cache" : "default";
  const read = async () => {
    const r = await fetch(url, { cache });
    if (!r.ok) throw Error("Missing local asset: " + file);
    return new Uint8Array(await r.arrayBuffer());
  };
  try {
    return await read();
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    await new Promise(resolve => setTimeout(resolve, 150));
    return read();
  }
}

export function libraryImage(image, file, onFailure) {
  const url = libraryUrl(file);
  image.addEventListener("error", () => {
    setTimeout(() => {
      if (!image.isConnected || image.getAttribute("src") !== url) return;
      if (onFailure) image.addEventListener("error", onFailure, { once: true });
      image.src = url;
    }, 150);
  }, { once: true });
  image.src = url;
}
