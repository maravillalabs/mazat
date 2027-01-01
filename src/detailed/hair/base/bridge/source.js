const pool = new Map();
// Hair Lab supplies procedural foundations only during offline guide creation.
export function registerCurl(id, foundation) {
  pool.set(id, foundation);
}
export function current(id) {
  const source = pool.get(id);
  if (!source) throw Error("Unprepared style " + id);
  return source;
}
