export function dateLabel(date) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? date.split("-").reverse().join(".")
    : date;
}
export function makeHouse(id, label) {
  return { id, label, photos: [], gate: null, message: "Happy New Year" };
}
export function normalizeAlbum(raw) {
  if (Array.isArray(raw.houses) && raw.houses.length) return raw;
  const date = raw.date || "2027-01-01",
    next = new Date(date + "T12:00:00Z");
  next.setUTCDate(next.getUTCDate() + 1);
  return {
    revision: raw.revision,
    music: raw.music || null,
    houses: [
      {
        ...makeHouse("first", dateLabel(date)),
        photos: raw.photos || [],
        gate: raw.gate || null,
        message: raw.message || "Happy New Year",
        date,
      },
      makeHouse("second", dateLabel(next.toISOString().slice(0, 10))),
    ],
  };
}
// Keep already-open clients compatible with the first gate.
export function publicAlbum(album) {
  const first = album.houses[0];
  return {
    ...album,
    date: first.date || "2027-01-01",
    gate: first.gate,
    message: first.message,
    photos: first.photos,
  };
}
