// presets.mjs - portable style presets for open-in-builder deep links.
// Each preset is a valid portable object (parseSettings accepts it). Built from
// the known-good savedStyle shape; only the relevant fields differ.

const base = () => ({
  version: 1,
  style: {
    values: { "theme": "fintech", "finder-outer-color": "#0b3a82", "finder-center-color": "#532ba8" },
    checked: { "finder-outer-custom": false, "finder-center-custom": false, "linear-mode": false, "solid-mode": true },
    selected: { "shape": "", "patterns": "", "zone": "", "finder-outer": "", "finder-center": "", "ecc": "H", "surface": "lavender", "output": "" },
    modules: { "scale": null, "radius": null, "custom": 4 },
    colors: { "fg": null, "bg": null, "opacity": null },
    gradient: { "coords": [0, 0, 100, 100], "colors": ["#15329d", "#a01476"] },
    logo: { "shape": "rounded-square", "backgroundHex": null, "size": "16", "padding": "2", "radius": "18", "opacity": "100" },
  },
});

function preset(mutate) {
  const p = base();
  mutate(p.style);
  return p;
}

export const PRESETS = {
  "preserve-all": preset(s => {
    s.values.theme = "fintech";
    s.selected.shape = "circle";
    s.selected.patterns = "preserve-all";
  }),
  "quiet-zone-0": preset(s => {
    s.values.theme = "fintech";
    s.selected.zone = "0";
  }),
  "low-contrast": preset(s => {
    s.values.theme = "minimal";
    s.checked["solid-mode"] = true;
    s.colors.fg = "#9a9aa3";
  }),
  "logo-safe": Object.assign(preset(s => {
    s.values.theme = "fintech";
    s.selected.ecc = "H";
    s.logo.size = "16";
  }), { builtinLogo: "dalma" }),
};