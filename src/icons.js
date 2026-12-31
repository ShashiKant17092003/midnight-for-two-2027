const paths = {
  star: '<path d="m12 1 2.3 8.7L22 12l-7.7 2.3L12 23l-2.3-8.7L2 12l7.7-2.3z"/>',
  sound:
    '<path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3zM16 9l5 6m0-6-5 6"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.8 9a2.4 2.4 0 1 1 3.9 1.9c-1.2.8-1.7 1.3-1.7 2.7m0 2.7v.2"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  moon: '<path d="M19.6 15.2A8.6 8.6 0 0 1 8.8 4.4a8.8 8.8 0 1 0 10.8 10.8z"/>',
  walk: '<path d="M7.5 13C4 13 4 6 6 4c3-3 5 2 4 5l-.7 3zm.5 2c2 0 2 3 .5 4-2 1-4-3-2-4zm8-1c3.2.7 5-5 3.5-7.5-1.8-3-5.3.2-5.5 3.5l-.2 3.5zm-2 2c2-.5 3.1 2 1.4 3.7-2 1.7-3.6-1.9-1.4-3.7z"/>',
  replay: '<path d="M4 10a8 8 0 1 1 1 8m-1-14v6h6"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  compass:
    '<circle cx="12" cy="12" r="9"/><polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5"/>',
};
export const icon = (k) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">' +
  paths[k] +
  "</svg>";
export const brand =
  '<span class="brand-mark">' + icon("star") + "</span><span>Afterglow</span>";
