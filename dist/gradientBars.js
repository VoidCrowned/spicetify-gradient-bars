// NAME: Gradient Bars
// VERSION: 1.2.0
// AUTHOR: VoidCrowned
// REPO: https://github.com/VoidCrowned/spicetify-gradient-bars
// DESCRIPTION: Gradient Progress Bar and Gradient Connect Bar in one extension.
// LICENSE: WTFPL v2, see LICENSE
//
// Contains Gradient Progress Bar 1.10.0 and Gradient Connect Bar 1.2.0, each as built
// for its own file, then window.__gb. Built from src/ with esbuild: edit that, then run npm run build.

// ── Gradient Progress Bar ───────────────────────────────────────────────────────────────────────────
(() => {
  // src/gpb/config.js
  var P = "gpb";
  var NAME = "Gradient Progress Bar";
  var VERSION = "1.10.0";
  var FILE = "gradientProgressBar.js";
  var SOURCE = document.currentScript?.src || null;
  var STORAGE_KEY = "gpb:settings";
  var PRESETS_KEY = "gpb:presets";
  var SCHEMA_VERSION = 1;
  var EXTRA_KEY = "mode";
  var HOVER_MODES = ["none", "brighten"];
  var HOVER_ISSUE = "gradient-bars#3";
  var KEEP_NEWER_SETTINGS = false;
  var OPAQUE_ONLY = false;
  var ENTRY_LABEL = NAME;
  var OWNER_BUTTON_ENTRY = "top bar button";
  var HELP_LINES = [
    // one line each, joined with <br> (GPB #47, #49, #52)
    "Click a colour to edit it, drag to reorder, right-click to duplicate.",
    "+ adds a colour, − removes the selected one.",
    "Reset goes back to a single colour that follows your theme."
  ];
  var IMPORT_TITLE = "Paste a share code";
  var CODE_PLACEHOLDER = "gpb1:… or gcb1:…";
  var IMPORTED = { gpb: "Imported code", gcb: "Imported code from Gradient Connect Bar" };

  // src/shared/claim.js
  var COPY = "gb";
  var COPY_NAMES = { gpb: "Gradient Progress Bar", gcb: "Gradient Connect Bar", gb: "Gradient Bars" };
  var COPY_FILES = { gpb: "gradientProgressBar.js", gcb: "gradientConnectBar.js", gb: "gradientBars.js" };
  var fileOf = (copy) => COPY_FILES[copy.copy] ?? copy.copy;
  var VIA = document.currentScript?.dataset?.gradientBarsVia ?? null;
  function originOf(source, via = null) {
    if (via === "forwarder") return "old-repo forwarder";
    if (!source) return "unknown";
    if (source.startsWith("https://cdn.jsdelivr.net/")) return "jsDelivr";
    if (new URL(source, location.href).pathname.startsWith("/extensions/")) return "local file";
    return "other";
  }
  var describe = (copy) => `${fileOf(copy)}${copy.from && copy.from !== "unknown" ? ` (${copy.from})` : ""}`;
  function claimBar({ id = P, copy = COPY, version = VERSION, source = SOURCE, via = VIA, registry = null, globals = window, warn = console.warn } = {}) {
    const copies = registry ?? (globals.__gradientBarsCopies ??= {});
    const entry = copies[id] ??= { active: null, skipped: [] };
    const me = { copy, version, source, via, from: originOf(source, via), warnings: 0 };
    const running = globals[`__${id}`];
    if (!entry.active && running) entry.active = { copy: running.copy ?? id, version: running.version ?? null, source: null, via: null, from: null, older: !running.copy };
    if (entry.active) {
      entry.skipped.push(me);
      me.warnings++;
      warn(`[${id}] ${COPY_NAMES[id]} already runs from ${describe(entry.active)}, so this copy (${describe(me)}) skips it. Keep only one of them installed.`);
      return false;
    }
    entry.active = me;
    return true;
  }
  function copyStatus(id = P) {
    const entry = window.__gradientBarsCopies?.[id];
    return {
      this: COPY,
      from: originOf(SOURCE, VIA),
      active: entry?.active?.copy ?? null,
      activeFrom: entry?.active?.from ?? null,
      activeSource: entry?.active?.source ?? null,
      skipped: entry?.skipped.map((c) => `${c.copy}${c.version ? ` ${c.version}` : ""}${c.from ? ` (${c.from})` : ""}`) ?? []
    };
  }

  // src/shared/colour.js
  var colourCtx = null;
  function toHex(value) {
    if (!value || !CSS.supports("color", value)) return null;
    colourCtx ??= document.createElement("canvas").getContext("2d");
    colourCtx.fillStyle = "#000000";
    colourCtx.fillStyle = value;
    const out = colourCtx.fillStyle;
    if (out.startsWith("#")) return out;
    if (OPAQUE_ONLY) return null;
    const [r, g, b] = out.match(/[\d.]+/g);
    return "#" + [r, g, b].map((n) => Math.round(+n).toString(16).padStart(2, "0")).join("");
  }
  var rootColour = (name) => toHex(getComputedStyle(document.documentElement).getPropertyValue(name).trim());
  var themeHex = () => rootColour("--spice-button") || rootColour("--spice-text") || "#1db954";
  function resolveStop(stop) {
    return stop.kind === "theme" ? themeHex() : stop.color;
  }
  var hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  var rgbToHex = (rgb) => "#" + rgb.map((n) => n.toString(16).padStart(2, "0")).join("");
  function hexToHsv(hex, hue = 0) {
    const [r, g, b] = hexToRgb(hex).map((n) => n / 255);
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    let h = hue;
    if (d) h = 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4);
    return { h, s: max ? d / max : 0, v: max };
  }
  function hsvToHex({ h, s, v }) {
    const channel = (n) => {
      const k = (n + h / 60) % 6;
      return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))));
    };
    return rgbToHex([channel(5), channel(3), channel(1)]);
  }
  function parseHex(value) {
    let hex = value.trim().replace(/^#/, "");
    if (/^[0-9a-f]{3}$/i.test(hex)) hex = [...hex].map((c) => c + c).join("");
    return /^[0-9a-f]{6}$/i.test(hex) ? `#${hex.toLowerCase()}` : null;
  }
  function labelOnLight(el) {
    const fill = computedRgb(el, "var(--spice-button)");
    const text = computedRgb(el, "var(--spice-text)");
    const main2 = computedRgb(el, "var(--spice-main)");
    return !!(fill && text && main2) && contrast(main2, fill) > contrast(text, fill);
  }
  function computedRgb(el, colour) {
    const mix = OPAQUE_ONLY ? `color-mix(in srgb, ${colour}, ${colour})` : `color-mix(in srgb, ${colour} 100%, transparent)`;
    el.style.setProperty("caret-color", mix);
    const rgb = parseRgb(getComputedStyle(el).caretColor);
    el.style.removeProperty("caret-color");
    return rgb;
  }
  function parseRgb(colour) {
    const srgb = /^color\(srgb\s/.test(colour);
    if (!srgb && !/^rgba?\(/.test(colour)) return null;
    const n = colour.match(/-?[\d.]+(?:e-?\d+)?/g)?.map(Number) ?? [];
    if (n.length < 3 || n.some(Number.isNaN)) return null;
    const rgb = n.slice(0, 3).map((v) => Math.min(255, Math.max(0, srgb ? v * 255 : v)));
    const alpha = n[3] ?? 1;
    if (OPAQUE_ONLY) return alpha < 1 ? null : rgb;
    return [...rgb, alpha];
  }
  function luminance([r, g, b]) {
    const lin = (v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  }
  function contrast(a, b) {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  }

  // src/shared/clipboard.js
  var CLIPBOARD_TIMEOUT_MS = 1500;
  var copyContainer = () => document.body;
  function setCopyContainer(container) {
    copyContainer = container;
  }
  var clipboardSources = {
    // where the tiers come from; the self-test swaps these for stubs
    api: () => window.Spicetify?.Platform?.ClipboardAPI,
    clipboard: () => navigator.clipboard,
    execCommand: (command) => document.execCommand(command)
  };
  async function writeClipboard(text) {
    const settle = (promise) => Promise.race([
      promise,
      new Promise((_, reject) => setTimeout(() => reject(new Error("clipboard timeout")), CLIPBOARD_TIMEOUT_MS))
    ]);
    const asyncTiers = [
      ["ClipboardAPI", () => {
        const clipboardApi = clipboardSources.api();
        if (typeof clipboardApi?.copy !== "function") throw new Error("no ClipboardAPI");
        return clipboardApi.copy(text);
      }],
      ["writeText", () => {
        const clipboard = clipboardSources.clipboard();
        if (typeof clipboard?.writeText !== "function") throw new Error("no clipboard");
        return clipboard.writeText(text);
      }]
    ];
    for (const [name, write] of asyncTiers) {
      try {
        await settle(Promise.resolve().then(write));
        return name;
      } catch {
      }
    }
    return execCommandCopy(text) ? "execCommand" : null;
  }
  function execCommandCopy(text) {
    const buffer = document.createElement("textarea");
    buffer.className = `${P}-copy-buffer`;
    buffer.value = text;
    buffer.readOnly = true;
    buffer.tabIndex = -1;
    buffer.setAttribute("aria-hidden", "true");
    Object.assign(buffer.style, { position: "fixed", top: "0", left: "0", width: "1px", height: "1px", padding: "0", border: "0", opacity: "0", pointerEvents: "none" });
    const focused = document.activeElement;
    copyContainer().append(buffer);
    buffer.focus({ preventScroll: true });
    buffer.select();
    let copied = false;
    try {
      copied = clipboardSources.execCommand("copy") === true;
    } catch {
    }
    buffer.remove();
    if (focused?.isConnected && focused !== document.body) focused.focus({ preventScroll: true });
    return copied;
  }

  // src/shared/constants.js
  var MAX_STOPS = 8;
  var SAVE_DELAY = 250;
  var HEX_RE = /^#[0-9a-f]{6}$/i;
  var THEME_COLOUR = "var(--spice-button, var(--spice-text, #1db954))";
  var PRESETS_VERSION = 1;
  var MAX_PRESETS = 12;
  var PRESET_NAME_MAX = 24;

  // src/shared/keys.js
  var TEST_KEYS = { settings: `${P}:selftest:settings`, presets: `${P}:selftest:presets` };
  var testKeys = false;
  var settingsKey = () => testKeys ? TEST_KEYS.settings : STORAGE_KEY;
  var presetsKey = () => testKeys ? TEST_KEYS.presets : PRESETS_KEY;
  function removeTestKeys() {
    Spicetify.LocalStorage.remove(TEST_KEYS.settings);
    Spicetify.LocalStorage.remove(TEST_KEYS.presets);
  }
  function useTestKeys(on) {
    if (on) {
      for (const [real, test] of [[STORAGE_KEY, TEST_KEYS.settings], [PRESETS_KEY, TEST_KEYS.presets]]) {
        const value = Spicetify.LocalStorage.get(real);
        if (value == null) Spicetify.LocalStorage.remove(test);
        else Spicetify.LocalStorage.set(test, value);
      }
    }
    testKeys = on;
    if (!on) removeTestKeys();
  }

  // src/shared/codes.js
  var CODE_FORMATS = {
    gpb: { prefix: "gpb1:", field: "m", key: "mode", codes: { compress: "c", anchored: "a", slide: "s" } },
    gcb: { prefix: "gcb1:", field: "x", key: "textColour", codes: { auto: "a", black: "b", white: "w", default: "d" } }
  };
  var OWN_FORMAT = CODE_FORMATS[P];
  var CODE_PREFIX = OWN_FORMAT.prefix;
  var toBase64Url = (data) => btoa(JSON.stringify(data)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  function encodeCode(s) {
    return CODE_PREFIX + toBase64Url({
      g: s.gradient ? 1 : 0,
      [OWN_FORMAT.field]: OWN_FORMAT.codes[s[EXTRA_KEY]],
      s: s.stops.map((stop) => stop.kind === "theme" ? "t" : stop.color.slice(1))
    });
  }
  function decodeShareCode(text, current = settings) {
    const code = String(text ?? "").trim();
    const from = Object.keys(CODE_FORMATS).find((id) => code.startsWith(CODE_FORMATS[id].prefix));
    const format = CODE_FORMATS[from];
    const body = format ? code.slice(format.prefix.length) : "";
    if (!format || !/^[A-Za-z0-9_-]+$/.test(body)) return null;
    let data = null;
    try {
      data = JSON.parse(atob(body.replace(/-/g, "+").replace(/_/g, "/")));
    } catch {
      return null;
    }
    if (!data || typeof data !== "object" || !Array.isArray(data.s)) return null;
    const foreign = format !== OWN_FORMAT;
    if (foreign && !Object.values(format.codes).includes(data[format.field])) return null;
    const extra = foreign ? current[EXTRA_KEY] : Object.keys(format.codes).find((key) => format.codes[key] === data[format.field]) ?? null;
    const valid = validateSettings({
      version: SCHEMA_VERSION,
      gradient: data.g === 1 ? true : data.g === 0 ? false : null,
      [EXTRA_KEY]: extra,
      hover: current.hover,
      // not in codes (#3, #8): an import keeps the current hover effect
      stops: data.s.map(
        (value, i) => value === "t" ? { id: `s${i + 1}`, kind: "theme" } : { id: `s${i + 1}`, kind: "custom", color: typeof value === "string" ? `#${value}` : null }
      )
    });
    return valid && { settings: valid, from };
  }

  // src/shared/presets.js
  var BUILT_IN_PRESETS = [
    { id: "b:void", name: "Void", colours: ["#8372fd", "#5a82ff", "#8372fd"] },
    { id: "b:sunset", name: "Sunset", colours: ["#6e33ff", "#ff5f6d", "#ffc371"] },
    { id: "b:aurora", name: "Aurora", colours: ["#00f5a0", "#00d9f5", "#7f5af0"] },
    { id: "b:neon", name: "Neon", colours: ["#ff00cc", "#3333ff", "#33f7ff"] },
    { id: "b:fairy", name: "Fairy", colours: ["#ff59d1", "#ffb800", "#77bc00"] }
  ].map((preset) => ({ ...preset, builtIn: true }));
  var presets = [];
  function setPresets(next) {
    presets = next;
  }
  function snapshot(s) {
    return { gradient: s.gradient, [EXTRA_KEY]: s[EXTRA_KEY], stops: s.stops.map((stop) => ({ ...stop })) };
  }
  function presetSettings(preset, current = settings) {
    if (!preset.builtIn) return { version: SCHEMA_VERSION, ...structuredClone(preset.settings), hover: current.hover };
    const stops = preset.colours.map((color, i) => ({ id: `s${i + 1}`, kind: "custom", color }));
    return { version: SCHEMA_VERSION, gradient: true, [EXTRA_KEY]: current[EXTRA_KEY], hover: current.hover, stops };
  }
  function sameSettings(a, b) {
    return a.gradient === b.gradient && a[EXTRA_KEY] === b[EXTRA_KEY] && a.stops.length === b.stops.length && a.stops.every((stop, i) => stop.kind === b.stops[i].kind && stop.color === b.stops[i].color);
  }
  var matchesPreset = (preset, s = settings) => sameSettings(s, presetSettings(preset, s));
  var presetById = (id) => BUILT_IN_PRESETS.find((p) => p.id === id) ?? presets.find((p) => p.id === id) ?? null;
  function validatePreset(entry) {
    if (!entry || typeof entry !== "object" || typeof entry.id !== "string" || !entry.id || typeof entry.name !== "string")
      return null;
    const name = entry.name.trim();
    if (!name || name.length > PRESET_NAME_MAX) return null;
    const valid = validateSettings({ ...entry.settings, version: SCHEMA_VERSION });
    return valid && { id: entry.id, name, settings: snapshot(valid) };
  }
  function loadPresets(raw = Spicetify.LocalStorage.get(presetsKey())) {
    if (raw == null) return [];
    let data = null;
    try {
      data = JSON.parse(raw);
    } catch {
    }
    if (!data || data.version !== PRESETS_VERSION || !Array.isArray(data.presets)) {
      console.warn(`[${P}] Saved presets were unreadable and have been ignored.`);
      return [];
    }
    const list = [];
    for (const entry of data.presets) {
      const preset = validatePreset(entry);
      if (!preset || list.length >= MAX_PRESETS || list.some((p) => p.id === preset.id)) continue;
      preset.name = uniqueName(preset.name, list);
      list.push(preset);
    }
    const dropped = data.presets.length - list.length;
    if (dropped) console.warn(`[${P}] ${dropped} saved preset${dropped === 1 ? " was" : "s were"} invalid and dropped.`);
    return list;
  }
  function savePresets() {
    Spicetify.LocalStorage.set(presetsKey(), JSON.stringify({ version: PRESETS_VERSION, presets }));
  }
  function uniqueName(name, list = presets, exceptId = null) {
    const base = name.trim().slice(0, PRESET_NAME_MAX);
    const taken = new Set([...BUILT_IN_PRESETS, ...list].filter((p) => p.id !== exceptId).map((p) => p.name.toLowerCase()));
    if (!taken.has(base.toLowerCase())) return base;
    for (let n = 2; ; n++) {
      const suffix = ` (${n})`;
      const candidate = base.slice(0, PRESET_NAME_MAX - suffix.length).trimEnd() + suffix;
      if (!taken.has(candidate.toLowerCase())) return candidate;
    }
  }
  var defaultPresetName = () => uniqueName(`Preset ${presets.length + 1}`);
  function nextPresetId() {
    const ids = new Set(presets.map((p) => p.id));
    let n = 1;
    while (ids.has(`p${n}`)) n++;
    return `p${n}`;
  }
  function addPreset(name) {
    if (presets.length >= MAX_PRESETS) return null;
    const preset = { id: nextPresetId(), name: uniqueName(name.trim() || defaultPresetName()), settings: snapshot(settings) };
    presets.push(preset);
    savePresets();
    return preset;
  }
  function renamePreset(id, name) {
    const preset = presets.find((p) => p.id === id);
    if (!preset || !name.trim()) return false;
    preset.name = uniqueName(name, presets, id);
    savePresets();
    return true;
  }
  function updatePreset(id) {
    const preset = presets.find((p) => p.id === id);
    if (!preset) return false;
    preset.settings = snapshot(settings);
    savePresets();
    return true;
  }
  function deletePreset(id) {
    const index = presets.findIndex((p) => p.id === id);
    if (index === -1) return null;
    const [preset] = presets.splice(index, 1);
    savePresets();
    return { preset, index };
  }
  function restorePreset({ preset, index }) {
    presets.splice(Math.min(index, presets.length), 0, preset);
    savePresets();
  }

  // src/shared/stops.js
  var selectedId = null;
  function setSelectedId(id) {
    selectedId = id;
  }
  function findStop(id) {
    return settings.stops.find((s) => s.id === id);
  }
  function nextStopId() {
    const ids = new Set(settings.stops.map((s) => s.id));
    let n = 1;
    while (ids.has(`s${n}`)) n++;
    return `s${n}`;
  }
  function addStop() {
    duplicateStop(settings.stops[settings.stops.length - 1].id);
  }
  function duplicateStop(id) {
    const index = settings.stops.findIndex((s) => s.id === id);
    if (index === -1 || settings.stops.length >= MAX_STOPS) return id;
    const copy = { ...settings.stops[index], id: nextStopId() };
    settings.stops.splice(index + 1, 0, copy);
    if (settings.stops.length === 2) settings.gradient = true;
    selectedId = copy.id;
    update();
    return copy.id;
  }
  function removeStop(id) {
    const index = settings.stops.findIndex((s) => s.id === id);
    if (index === -1 || settings.stops.length <= 1) return id;
    settings.stops.splice(index, 1);
    if (settings.stops.length === 1) settings.gradient = false;
    const neighbour = settings.stops[Math.min(index, settings.stops.length - 1)].id;
    if (selectedId === id) selectedId = neighbour;
    update();
    return neighbour;
  }
  function resetSettings() {
    setSettings(defaultSettings());
    selectedId = settings.stops[0].id;
    update();
  }
  function toggleGradient() {
    if (settings.stops.length < 2) return addStop();
    settings.gradient = !settings.gradient;
    update();
  }
  function setStopColour(id, colour) {
    const stop = findStop(id);
    stop.kind = "custom";
    stop.color = colour;
    update({ rerender: false });
  }
  function moveStop(id, index) {
    const from = settings.stops.findIndex((s) => s.id === id);
    if (from === -1 || index === from || index === from + 1) return;
    const [stop] = settings.stops.splice(from, 1);
    settings.stops.splice(index > from ? index - 1 : index, 0, stop);
    update();
  }
  function linkStopToTheme(id) {
    const stop = findStop(id);
    stop.kind = "theme";
    delete stop.color;
    update({ rerender: false });
  }

  // src/shared/reset.js
  var RESET_CONFIRM_MS = 3e3;
  var RESET_CONFIRM_LABEL = "Confirm reset?";
  function enableReset(m) {
    const button = m.resetButton;
    let timer = 0;
    const armed = () => button.classList.contains(`${P}-armed`);
    const disarm = () => {
      clearTimeout(timer);
      timer = 0;
      button.classList.remove(`${P}-armed`, "gradient-bars-armed", "gradient-bars-danger");
      m.resetLabel.textContent = "Reset";
    };
    button.addEventListener("click", () => {
      if (armed()) {
        disarm();
        resetSettings();
        return;
      }
      button.classList.add(`${P}-armed`, "gradient-bars-armed", "gradient-bars-danger");
      m.resetLabel.textContent = RESET_CONFIRM_LABEL;
      timer = setTimeout(disarm, RESET_CONFIRM_MS);
    });
    button.addEventListener("blur", () => armed() && disarm());
    disarmOnOutsideInput(m, () => armed() ? button : null, disarm);
    m.cleanups.push(disarm);
  }
  function disarmOnOutsideInput(m, armedEl, disarm) {
    const listen = (type, handler) => {
      document.addEventListener(type, handler, true);
      m.cleanups.push(() => document.removeEventListener(type, handler, true));
    };
    const elsewhere = (e) => {
      const el = armedEl();
      if (el && !el.contains(e.target)) disarm();
    };
    listen("pointerdown", elsewhere);
    listen("click", elsewhere);
    listen("keydown", (e) => {
      const el = armedEl();
      if (!el) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        disarm();
      } else if (!el.contains(e.target)) disarm();
    });
  }

  // src/shared/presets-ui.js
  var UNDO_MS = 1e4;
  var APPLY_LABEL = "Apply?";
  var SAVE_LABEL = "Save the current settings as a preset";
  var SAVE_FULL_LABEL = `Up to ${MAX_PRESETS} presets`;
  var OWN_PRESET_HINT = "Right-click to rename, update or delete";
  var chipEl = (id) => modal?.chips.querySelector(`.${P}-preset-chip[data-preset="${CSS.escape(id)}"]`) ?? null;
  var isOwnPreset = (id) => presets.some((p) => p.id === id);
  function enablePresets(m) {
    m.chips.addEventListener("click", (e) => {
      const chip = e.target.closest(`.${P}-chip`);
      if (!chip || chip.disabled) return;
      if (chip === m.saveChip) startNaming(m, "save");
      else clickChip(m, chip);
    });
    m.chips.addEventListener("contextmenu", (e) => {
      const chip = e.target.closest(`.${P}-preset-chip`);
      if (!chip || !isOwnPreset(chip.dataset.preset)) return;
      e.preventDefault();
      e.stopPropagation();
      const id = chip.dataset.preset;
      if (popover?.id === id && performance.now() - popover.openedAt < 500) return;
      const r = chip.getBoundingClientRect();
      const onChip = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      openChipMenu(id, onChip ? { at: { x: e.clientX, y: e.clientY } } : { keyboard: true });
    });
    m.chips.addEventListener("keydown", (e) => {
      const chip = e.target.closest(`.${P}-preset-chip`);
      if (!chip || !isOwnPreset(chip.dataset.preset) || !(e.key === "ContextMenu" || e.shiftKey && e.key === "F10")) return;
      e.preventDefault();
      openChipMenu(chip.dataset.preset, { keyboard: true });
    });
    m.chips.addEventListener("focusout", (e) => m.armed?.chip === e.target && disarmChip(m));
    disarmOnOutsideInput(m, () => m.armed?.chip ?? null, () => disarmChip(m));
    m.nameField.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        stopNaming(m, { commit: true });
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        stopNaming(m, { refocus: true });
      }
    });
    m.nameField.addEventListener("blur", () => stopNaming(m));
    m.renameItem.addEventListener("click", () => runChipAction((id) => startNaming(m, "rename", id)));
    m.updatePresetItem.addEventListener(
      "click",
      () => runChipAction((id) => {
        if (pendingUndo?.kind === "preset") clearUndo();
        if (updatePreset(id)) renderChipsLater(m, id);
      })
    );
    m.deletePresetItem.addEventListener("click", () => runChipAction((id) => deleteWithUndo(m, id)));
    m.undoButton.addEventListener("click", runUndo);
    enableSharing(m);
    m.cleanups.push(() => {
      disarmChip(m);
      clearUndo();
    });
  }
  var EXPORT_TITLE = "Copy a share code to the clipboard";
  var EXPORT_LABEL = "Export";
  var COPIED_LABEL = "Copied";
  var COPIED_MS = 2e3;
  var COPY_HINT = /Mac/i.test(navigator.platform) ? "Press ⌘C to copy" : "Press Ctrl+C to copy";
  var IMPORT_ERROR = "Not a valid code";
  var PREVIEW_CODE_MESSAGE = "Previewing code — Apply to use it";
  function enableSharing(m) {
    m.exportButton.addEventListener("click", () => copyCode(m));
    m.codeOutput.addEventListener("blur", () => m.codeFallback.hidden = true);
    m.importButton.addEventListener("click", () => toggleImport(m));
    m.importApply.addEventListener("click", () => importCode(m));
    m.codeInput.addEventListener("input", () => {
      setImportError(m, false);
      renderPreview();
      renderStatus();
    });
    m.codeInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        importCode(m);
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        toggleImport(m, false);
        m.importButton.focus({ preventScroll: true });
      }
    });
    m.cleanups.push(() => clearTimeout(m.copiedTimer));
  }
  async function copyCode(m) {
    const code = encodeCode(settings);
    const tier = await writeClipboard(code);
    if (modal !== m) return tier;
    showExportCopied(m, !!tier);
    if (!tier) {
      m.codeOutput.value = code;
      m.codeFallback.hidden = false;
      m.codeOutput.focus({ preventScroll: true });
      m.codeOutput.select();
      return null;
    }
    m.codeFallback.hidden = true;
    m.announce.textContent = "Share code copied";
    return tier;
  }
  function showExportCopied(m, copied) {
    clearTimeout(m.copiedTimer);
    m.exportLabel.textContent = copied ? COPIED_LABEL : EXPORT_LABEL;
    m.exportIcon.toggleAttribute("hidden", copied);
    m.exportCheck.toggleAttribute("hidden", !copied);
    if (copied) m.copiedTimer = setTimeout(() => showExportCopied(m, false), COPIED_MS);
  }
  function toggleImport(m, open = m.importPanel.hidden) {
    m.importPanel.hidden = !open;
    m.importButton.setAttribute("aria-expanded", String(open));
    if (open) {
      m.codeInput.value = "";
      setImportError(m, false);
      m.codeInput.focus({ preventScroll: true });
    }
    if (modal !== m) return;
    renderPreview();
    renderStatus();
  }
  function setImportError(m, invalid) {
    if (invalid) m.codeInput.setAttribute("aria-invalid", "true");
    else m.codeInput.removeAttribute("aria-invalid");
    m.importError.textContent = invalid ? IMPORT_ERROR : "";
  }
  function importCode(m) {
    const decoded = decodeShareCode(m.codeInput.value);
    if (!decoded) {
      setImportError(m, true);
      return false;
    }
    toggleImport(m, false);
    m.importButton.focus({ preventScroll: true });
    applySettings(decoded.settings, IMPORTED[decoded.from], m.importButton);
    return true;
  }
  function clickChip(m, chip) {
    const preset = presetById(chip.dataset.preset);
    if (!preset || matchesPreset(preset)) return;
    if (m.armed?.chip !== chip) return armChip(m, chip, preset);
    disarmChip(m);
    applySettings(presetSettings(preset), `Applied "${preset.name}"`, chip);
  }
  function armChip(m, chip, preset) {
    disarmChip(m);
    chip.classList.add(`${P}-armed`, "gradient-bars-armed");
    chip.querySelector(`.${P}-chip-label`).textContent = APPLY_LABEL;
    chip.setAttribute("aria-label", `Apply "${preset.name}"?`);
    m.armed = { chip, name: preset.name, settings: presetSettings(preset) };
    renderPreview();
    renderStatus();
  }
  function disarmChip(m) {
    if (!m.armed) return;
    const { chip } = m.armed;
    m.armed = null;
    const name = presetById(chip.dataset.preset)?.name ?? "";
    chip.classList.remove(`${P}-armed`, "gradient-bars-armed");
    chip.querySelector(`.${P}-chip-label`).textContent = name;
    chip.setAttribute("aria-label", name);
    if (modal !== m) return;
    renderPreview();
    renderStatus();
  }
  function previewing(m) {
    if (m.armed) return { settings: m.armed.settings, message: `Previewing "${m.armed.name}" — click it again to apply, Esc to cancel` };
    const code = m.importPanel.hidden ? null : decodeShareCode(m.codeInput.value);
    return code && { settings: code.settings, message: PREVIEW_CODE_MESSAGE };
  }
  function applySettings(next, message, focusAfterUndo = null) {
    const previous = structuredClone(settings);
    setSettings(next);
    setSelectedId(settings.stops[0].id);
    settingsReplaced();
    update();
    offerUndo(message, (hadFocus) => {
      setSettings(previous);
      setSelectedId(previous.stops[0].id);
      settingsReplaced();
      update();
      if (hadFocus && focusAfterUndo?.isConnected) focusAfterUndo.focus({ preventScroll: true });
    }, { trackSettings: true });
  }
  function deleteWithUndo(m, id) {
    const removed = deletePreset(id);
    if (!removed) return;
    renderChipsLater(m, (presets[removed.index] ?? presets[removed.index - 1])?.id ?? "save");
    offerUndo(`Deleted "${removed.preset.name}"`, (hadFocus) => {
      restorePreset(removed);
      renderChipsLater(m, hadFocus ? removed.preset.id : null);
    }, { kind: "preset" });
  }
  var pendingUndo = null;
  function offerUndo(message, restore, { trackSettings = false, kind = "settings" } = {}) {
    clearUndo();
    const after = trackSettings ? JSON.stringify(settings) : null;
    pendingUndo = { message, kind, restore, after, timer: setTimeout(clearUndo, UNDO_MS) };
    renderStatus();
  }
  function clearUndo() {
    if (!pendingUndo) return;
    clearTimeout(pendingUndo.timer);
    pendingUndo = null;
    renderStatus();
  }
  function runUndo() {
    const undo = pendingUndo;
    if (!undo) return;
    const hadFocus = !!modal && document.activeElement === modal.undoButton;
    clearUndo();
    undo.restore(hadFocus);
  }
  function renderStatus() {
    if (!modal) return;
    const preview = previewing(modal);
    const undo = !preview && pendingUndo;
    modal.undoLine.classList.toggle(`${P}-has-status`, !!(preview || undo));
    modal.undoText.textContent = preview ? preview.message : undo ? `${undo.message} · ` : "";
    modal.undoButton.hidden = !undo;
  }
  function renderChips(m) {
    disarmChip(m);
    if (!m.naming) m.saveChip.after(m.nameField);
    for (const chip of m.chips.querySelectorAll(`.${P}-preset-chip`)) chip.remove();
    m.builtInRow.append(...BUILT_IN_PRESETS.map(presetChip));
    for (const preset of presets) m.saveChip.before(presetChip(preset));
    const full = presets.length >= MAX_PRESETS;
    m.saveChip.disabled = full;
    m.saveChip.title = full ? SAVE_FULL_LABEL : SAVE_LABEL;
    renderPresetStates();
  }
  function renderChipsLater(m, focusId = null) {
    closePopover();
    disarmChip(m);
    setTimeout(() => {
      if (modal !== m) return;
      renderChips(m);
      const target = focusId === "save" ? m.saveChip : focusId ? chipEl(focusId) : null;
      target?.focus({ preventScroll: true });
    }, 0);
  }
  function presetChip(preset) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = `${P}-chip ${P}-preset-chip gradient-bars-chip`;
    chip.dataset.preset = preset.id;
    chip.setAttribute("aria-pressed", "false");
    chip.setAttribute("aria-label", preset.name);
    chip.title = preset.builtIn ? preset.name : `${preset.name}
${OWN_PRESET_HINT}`;
    chip.innerHTML = `<span class="${P}-chip-swatch" aria-hidden="true"></span><span class="${P}-chip-text"><span class="${P}-chip-label" aria-live="polite"></span><span class="${P}-sizer" aria-hidden="true"></span><span class="${P}-sizer" aria-hidden="true">${APPLY_LABEL}</span></span>`;
    chip.querySelector(`.${P}-chip-swatch`).style.backgroundImage = previewImage(presetSettings(preset));
    chip.querySelector(`.${P}-chip-label`).textContent = preset.name;
    chip.querySelector(`.${P}-sizer`).textContent = preset.name;
    return chip;
  }
  function renderPresetStates() {
    if (!modal) return;
    for (const chip of modal.chips.querySelectorAll(`.${P}-preset-chip`)) {
      const preset = presetById(chip.dataset.preset);
      chip.setAttribute("aria-pressed", String(!!preset && matchesPreset(preset)));
    }
  }
  function startNaming(m, mode, id = null) {
    if (m.naming) return;
    const preset = mode === "rename" ? presets.find((p) => p.id === id) : null;
    const chip = mode === "rename" ? chipEl(id) : m.saveChip;
    if (!chip || mode === "rename" && !preset) return;
    disarmChip(m);
    m.naming = { mode, id, chip };
    chip.before(m.nameField);
    chip.hidden = true;
    m.nameField.value = preset ? preset.name : defaultPresetName();
    m.nameField.setAttribute("aria-label", preset ? `New name for "${preset.name}"` : "Preset name");
    m.nameField.hidden = false;
    m.nameField.focus({ preventScroll: true });
    m.nameField.select();
  }
  function stopNaming(m, { commit = false, refocus = false } = {}) {
    const naming = m.naming;
    if (!naming) return;
    m.naming = null;
    m.nameField.hidden = true;
    m.saveChip.after(m.nameField);
    naming.chip.hidden = false;
    if (!commit) {
      if (refocus) naming.chip.focus({ preventScroll: true });
      return;
    }
    if (pendingUndo?.kind === "preset") clearUndo();
    if (naming.mode === "save") renderChipsLater(m, addPreset(m.nameField.value)?.id ?? "save");
    else {
      renamePreset(naming.id, m.nameField.value);
      renderChipsLater(m, naming.id);
    }
  }
  function openChipMenu(id, { at = null, keyboard = false } = {}) {
    const anchor = chipEl(id);
    if (!anchor || !isOwnPreset(id)) return;
    disarmChip(modal);
    setMenuKind("chip");
    if (showPopover(id, modal.menu, at, anchor) && keyboard) menuItems()[0]?.focus({ preventScroll: true });
  }
  function runChipAction(action) {
    if (!popover) return;
    const { id } = popover;
    closePopover();
    action(id);
  }

  // src/shared/settings.js
  var settings;
  function setSettings(next) {
    settings = next;
  }
  function migrate(data) {
    let current = data;
    while (current && typeof current === "object" && Number.isInteger(current.version) && current.version < SCHEMA_VERSION && typeof MIGRATIONS[current.version] === "function") {
      current = MIGRATIONS[current.version](structuredClone(current));
    }
    return current;
  }
  function loadSettings(raw = Spicetify.LocalStorage.get(settingsKey())) {
    if (raw == null) return defaultSettings();
    let data = null;
    try {
      data = migrate(JSON.parse(raw));
    } catch {
    }
    const valid = validateSettings(data);
    if (valid) return valid;
    if (KEEP_NEWER_SETTINGS && Number.isInteger(data?.version) && data.version > SCHEMA_VERSION) {
      console.warn(`[${P}] Saved settings are from a newer version of the extension; using defaults.`);
      return defaultSettings();
    }
    console.warn(`[${P}] Saved settings were invalid and have been reset to defaults.`);
    const defaults = defaultSettings();
    Spicetify.LocalStorage.set(settingsKey(), JSON.stringify(defaults));
    return defaults;
  }
  var saveTimer = 0;
  function saveSettings() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSettings, SAVE_DELAY);
  }
  function flushSettings() {
    if (!saveTimer) return;
    clearTimeout(saveTimer);
    saveTimer = 0;
    Spicetify.LocalStorage.set(settingsKey(), JSON.stringify(settings));
  }
  function cancelSave() {
    clearTimeout(saveTimer);
    saveTimer = 0;
  }
  function stopColour(stop) {
    return stop.kind === "theme" ? THEME_COLOUR : stop.color;
  }
  function isInert(s) {
    return !s.gradient && s.stops[0].kind === "theme";
  }
  function update({ rerender = true } = {}) {
    applyCss();
    if (modal) {
      rerender ? renderModal() : renderPreview();
      renderPresetStates();
    }
    if (pendingUndo?.after && pendingUndo.after !== JSON.stringify(settings)) clearUndo();
    afterSettingsChange();
    saveSettings();
  }

  // src/shared/stop-editor.js
  function dotEl(id) {
    return modal?.stopsRow.querySelector(`.${P}-stop[data-id="${CSS.escape(id)}"]`) ?? null;
  }
  function selectStop(id, { focusHex = false } = {}) {
    const stop = findStop(id);
    if (!stop || !modal) return;
    if (id !== selectedId) {
      dotEl(selectedId)?.classList.remove(`${P}-selected`);
      dotEl(selectedId)?.setAttribute("aria-current", "false");
      setSelectedId(id);
      dotEl(id).classList.add(`${P}-selected`);
      dotEl(id).setAttribute("aria-current", "true");
      showInPicker(stop);
    }
    if (focusHex) modal.hex.focus({ preventScroll: true });
  }
  var popover = null;
  var POPOVER_EDGE = 8;
  var POPOVER_GAP = 8;
  function showPopover(id, el, at = null, anchor = dotEl(id)) {
    closePopover();
    if (!anchor) return false;
    popover = { id, el, anchor, at, openedAt: performance.now() };
    el.hidden = false;
    placePopover();
    return true;
  }
  function closePopover({ focusDot = false } = {}) {
    if (!popover) return;
    const { el, anchor } = popover;
    popover = null;
    el.hidden = true;
    if (focusDot && anchor.isConnected) anchor.focus({ preventScroll: true });
  }
  var clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max));
  function placePopover() {
    const { el, anchor, at } = popover;
    el.style.left = el.style.top = "0px";
    const origin = el.getBoundingClientRect();
    const { width, height } = origin;
    let left, top;
    if (at) {
      left = at.x + width > innerWidth - POPOVER_EDGE ? at.x - width : at.x;
      top = at.y + height > innerHeight - POPOVER_EDGE ? at.y - height : at.y;
    } else {
      const r = anchor.getBoundingClientRect();
      left = r.left + r.width / 2 - width / 2;
      top = r.bottom + POPOVER_GAP;
      if (top + height > innerHeight - POPOVER_EDGE && r.top - POPOVER_GAP - height >= POPOVER_EDGE)
        top = r.top - POPOVER_GAP - height;
    }
    left = clamp(left, POPOVER_EDGE, innerWidth - POPOVER_EDGE - width);
    top = clamp(top, POPOVER_EDGE, innerHeight - POPOVER_EDGE - height);
    el.style.left = `${left - origin.left}px`;
    el.style.top = `${top - origin.top}px`;
  }
  function watchPopovers(m) {
    const listen = (target, type, handler) => {
      target.addEventListener(type, handler, true);
      m.cleanups.push(() => target.removeEventListener(type, handler, true));
    };
    const outside = (target) => popover && !popover.el.contains(target);
    listen(document, "pointerdown", (e) => outside(e.target) && closePopover());
    listen(document, "focusin", (e) => outside(e.target) && closePopover());
    listen(document, "keydown", (e) => {
      if (!popover || e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      closePopover({ focusDot: true });
    });
    listen(window, "resize", () => closePopover());
    listen(document, "scroll", () => closePopover());
  }
  function enableDotMenu(m) {
    m.stopsRow.addEventListener("contextmenu", (e) => {
      const el = e.target.closest(`.${P}-stop`);
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();
      const id = el.dataset.id;
      if (popover?.id === id && performance.now() - popover.openedAt < 500) return;
      const r = el.getBoundingClientRect();
      const onDot = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      openMenu(id, onDot ? { at: { x: e.clientX, y: e.clientY } } : { keyboard: true });
    });
    m.stopsRow.addEventListener("keydown", (e) => {
      const el = e.target.closest(`.${P}-stop`);
      if (!el || !(e.key === "ContextMenu" || e.shiftKey && e.key === "F10")) return;
      e.preventDefault();
      openMenu(el.dataset.id, { keyboard: true });
    });
    m.menu.addEventListener("keydown", (e) => {
      const items = menuItems();
      const i = items.indexOf(document.activeElement);
      const next = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: items.length - 1 }[e.key];
      if (next !== void 0) {
        e.preventDefault();
        items[(next + items.length) % items.length]?.focus();
      } else if (e.key === "Tab") {
        e.preventDefault();
        closePopover({ focusDot: true });
      }
    });
    m.duplicateItem.addEventListener("click", () => runMenuAction(duplicateStop));
    m.removeItem.addEventListener("click", () => runMenuAction(removeStop));
  }
  var menuItems = () => [...modal.menu.querySelectorAll(`.${P}-menu-item:not(:disabled):not([hidden])`)];
  function setMenuKind(kind) {
    for (const item of [modal.duplicateItem, modal.removeItem]) item.hidden = kind !== "dot";
    for (const item of [modal.renameItem, modal.updatePresetItem, modal.deletePresetItem]) item.hidden = kind !== "chip";
    modal.menu.setAttribute("aria-label", kind === "dot" ? "Colour actions" : "Preset actions");
  }
  function openMenu(id, { at = null, keyboard = false } = {}) {
    setMenuKind("dot");
    modal.duplicateItem.disabled = settings.stops.length >= MAX_STOPS;
    modal.removeItem.disabled = settings.stops.length <= 1;
    if (showPopover(id, modal.menu, at) && keyboard) menuItems()[0]?.focus({ preventScroll: true });
  }
  function runMenuAction(action) {
    if (!popover) return;
    const { id } = popover;
    closePopover();
    const focusId = action(id);
    dotEl(focusId)?.focus({ preventScroll: true });
  }
  var lastDragEnd = -Infinity;
  var STOP_GAP = 14;
  function enableDragAndDrop(m) {
    const row = m.stopsRow;
    let dragId = null;
    let dropIndex = -1;
    const endDrag = () => {
      dragId = null;
      lastDragEnd = performance.now();
      row.querySelector(`.${P}-dragging`)?.classList.remove(`${P}-dragging`);
      row.querySelector(`.${P}-marker`).hidden = true;
    };
    row.addEventListener("dragstart", (e) => {
      const el = e.target.closest?.(`.${P}-stop`);
      if (!el || settings.stops.length < 2) return e.preventDefault();
      closePopover();
      dragId = el.dataset.id;
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", dragId);
      e.dataTransfer.setDragImage(el, el.offsetWidth / 2, el.offsetHeight / 2);
      el.classList.add(`${P}-dragging`);
    });
    row.addEventListener("dragover", (e) => {
      if (!dragId) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      dropIndex = dropIndexAt(row, e.clientX, e.clientY);
      showDropMarker(row, dropIndex);
    });
    row.addEventListener("dragleave", (e) => {
      if (!row.contains(e.relatedTarget)) row.querySelector(`.${P}-marker`).hidden = true;
    });
    row.addEventListener("drop", (e) => {
      e.preventDefault();
      const id = dragId;
      endDrag();
      if (id) moveStop(id, dropIndex);
    });
    row.addEventListener("dragend", endDrag);
  }
  function enableKeyboardReorder(m) {
    m.stopsRow.addEventListener("keydown", (e) => {
      const el = e.target.closest(`.${P}-stop`);
      if (!el || !e.altKey || e.ctrlKey || e.shiftKey || e.metaKey) return;
      const id = el.dataset.id;
      const from = settings.stops.findIndex((s) => s.id === id);
      const last = settings.stops.length - 1;
      const to = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: last }[e.key];
      if (to === void 0) return;
      e.preventDefault();
      e.stopPropagation();
      if (from === -1 || to < 0 || to > last || to === from) return;
      moveStop(id, to > from ? to + 1 : to);
      dotEl(id)?.focus();
      m.announce.textContent = `Moved to position ${to + 1} of ${last + 1}`;
    });
  }
  function enableKeyboardRemove(m) {
    m.stopsRow.addEventListener("keydown", (e) => {
      const el = e.target.closest(`.${P}-stop`);
      if (!el || e.key !== "Delete" && e.key !== "Backspace" || e.altKey || e.ctrlKey || e.shiftKey || e.metaKey) return;
      e.preventDefault();
      e.stopPropagation();
      const index = settings.stops.findIndex((s) => s.id === el.dataset.id);
      if (index === -1 || settings.stops.length <= 1) return;
      removeStop(el.dataset.id);
      dotEl(settings.stops[Math.min(index, settings.stops.length - 1)].id)?.focus();
      m.announce.textContent = `Colour removed, ${settings.stops.length} left`;
    });
  }
  function dropIndexAt(row, x, y) {
    const stops = [...row.querySelectorAll(`.${P}-stop`)];
    const i = stops.findIndex((el) => {
      const r = el.getBoundingClientRect();
      return y < r.top || y <= r.bottom && x < r.left + r.width / 2;
    });
    return i === -1 ? stops.length : i;
  }
  function showDropMarker(row, index) {
    const stops = row.querySelectorAll(`.${P}-stop`);
    const marker = row.querySelector(`.${P}-marker`);
    const rowRect = row.getBoundingClientRect();
    const ref = stops[Math.min(index, stops.length - 1)].getBoundingClientRect();
    const x = index < stops.length ? ref.left - STOP_GAP / 2 : ref.right + STOP_GAP / 2;
    marker.style.left = `${x - rowRect.left - 1}px`;
    marker.style.top = `${ref.top - rowRect.top}px`;
    marker.hidden = false;
  }
  function renderStops() {
    const row = modal.stopsRow;
    row.textContent = "";
    settings.stops.forEach((stop, i) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = `${P}-stop`;
      el.draggable = true;
      el.dataset.id = stop.id;
      el.dataset.index = String(i + 1);
      el.classList.toggle(`${P}-selected`, stop.id === selectedId);
      el.setAttribute("aria-current", String(stop.id === selectedId));
      el.classList.toggle(`${P}-unused`, !settings.gradient && i > 0);
      row.appendChild(el);
      renderStop(stop);
    });
    const marker = document.createElement("div");
    marker.className = `${P}-marker`;
    marker.hidden = true;
    row.appendChild(marker);
  }
  function renderStop(stop) {
    const el = modal?.stopsRow.querySelector(`.${P}-stop[data-id="${stop.id}"]`);
    if (!el) return;
    const colour = resolveStop(stop);
    const isTheme = stop.kind === "theme";
    el.style.backgroundColor = colour;
    el.classList.toggle(`${P}-theme`, isTheme);
    const count = settings.stops.length;
    el.title = (isTheme ? "Theme colour" : colour) + (count > 1 ? `
${REORDER_HINT}` : "");
    el.setAttribute("aria-label", `Colour ${el.dataset.index} of ${count}: ${isTheme ? "theme colour" : colour}`);
  }

  // src/shared/picker.js
  var pickerHsv = { h: 0, s: 0, v: 0 };
  var pickerStop = () => modal ? findStop(selectedId) : null;
  var HEX_COPY_LABEL = "Copy hex code";
  var HEX_COPIED_MS = 1500;
  async function copyHex(m) {
    const stop = pickerStop();
    if (!stop) return null;
    const tier = await writeClipboard(resolveStop(stop));
    if (modal !== m) return tier;
    if (!tier) {
      m.hex.focus({ preventScroll: true });
      m.hex.select();
      return null;
    }
    clearTimeout(m.hexCopiedTimer);
    showHexCopied(m, true);
    m.hexCopiedTimer = setTimeout(() => showHexCopied(m, false), HEX_COPIED_MS);
    m.announce.textContent = "Hex code copied";
    return tier;
  }
  function showHexCopied(m, copied) {
    m.hexCopyIcon.toggleAttribute("hidden", copied);
    m.hexCopyCheck.toggleAttribute("hidden", !copied);
  }
  function showInPicker(stop, from = null) {
    pickerHsv = hexToHsv(resolveStop(stop), pickerHsv.h);
    renderPicker(stop, from);
  }
  function renderPicker(stop, from = null) {
    const m = modal;
    const hex = resolveStop(stop);
    const { h, s, v } = pickerHsv;
    m.sv.style.backgroundColor = `hsl(${h}, 100%, 50%)`;
    m.svHandle.style.left = `${s * 100}%`;
    m.svHandle.style.top = `${(1 - v) * 100}%`;
    m.sv.setAttribute("aria-valuetext", `Saturation ${Math.round(s * 100)}%, brightness ${Math.round(v * 100)}%`);
    m.hueHandle.style.left = `${h / 360 * 100}%`;
    m.hue.setAttribute("aria-valuenow", String(Math.round(h)));
    m.swatch.style.backgroundColor = hex;
    if (from !== "rgb")
      hexToRgb(hex).forEach((n, i) => {
        m.rgb[i].value = String(n);
        m.rgb[i].setAttribute("aria-invalid", "false");
      });
    if (from !== "hex") {
      m.hex.value = hex;
      m.hex.setAttribute("aria-invalid", "false");
    }
    const isTheme = stop.kind === "theme";
    m.useThemeButton.disabled = isTheme;
    m.useThemeButton.textContent = isTheme ? "Following theme colour" : "Use theme colour";
  }
  function commitPickerColour(hex, from = null) {
    const stop = pickerStop();
    if (!stop) return;
    if (from !== "hsv") pickerHsv = hexToHsv(hex, pickerHsv.h);
    if (stop.kind !== "custom" || stop.color !== hex) {
      setStopColour(stop.id, hex);
      renderStop(stop);
    }
    renderPicker(stop, from);
  }
  function enablePointerDrag(el, apply) {
    let active = false;
    let pending = null;
    let frame = 0;
    const at = (e) => {
      const r = el.getBoundingClientRect();
      return { x: clamp((e.clientX - r.left) / (r.width || 1), 0, 1), y: clamp((e.clientY - r.top) / (r.height || 1), 0, 1) };
    };
    const flush = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      if (!pending) return;
      const p = pending;
      pending = null;
      apply(p);
    };
    el.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      el.focus({ preventScroll: true });
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
      }
      active = true;
      apply(at(e));
    });
    el.addEventListener("pointermove", (e) => {
      if (!active) return;
      pending = at(e);
      frame ||= requestAnimationFrame(flush);
    });
    const end = (e) => {
      if (!active) return;
      active = false;
      if (e.type === "pointerup") pending = at(e);
      flush();
    };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  }
  function enableColourPicker(m) {
    const setHsv = (change) => {
      pickerHsv = { ...pickerHsv, ...change };
      commitPickerColour(hsvToHex(pickerHsv), "hsv");
    };
    enablePointerDrag(m.sv, ({ x, y }) => setHsv({ s: x, v: 1 - y }));
    enablePointerDrag(m.hue, ({ x }) => setHsv({ h: x * 360 }));
    m.sv.addEventListener("keydown", (e) => {
      const step = e.shiftKey ? 0.1 : 0.01;
      const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowDown: [0, -step], ArrowUp: [0, step] }[e.key];
      if (!delta) return;
      e.preventDefault();
      setHsv({ s: clamp(pickerHsv.s + delta[0], 0, 1), v: clamp(pickerHsv.v + delta[1], 0, 1) });
    });
    m.hue.addEventListener("keydown", (e) => {
      const step = e.shiftKey ? 10 : 1;
      const delta = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step }[e.key];
      if (!delta) return;
      e.preventDefault();
      setHsv({ h: clamp(pickerHsv.h + delta, 0, 360) });
    });
    for (const field of m.rgb)
      field.addEventListener("input", () => {
        const texts = m.rgb.map((f) => f.value.trim());
        const values = texts.map((t) => /^\d{1,3}$/.test(t) && +t <= 255 ? +t : null);
        m.rgb.forEach((f, i) => f.setAttribute("aria-invalid", String(values[i] === null && texts[i] !== "")));
        if (values.every((n) => n !== null)) commitPickerColour(rgbToHex(values), "rgb");
      });
    m.hex.addEventListener("input", () => {
      const hex = parseHex(m.hex.value);
      m.hex.setAttribute("aria-invalid", String(!hex && m.hex.value.trim() !== ""));
      if (hex) commitPickerColour(hex, "hex");
    });
    for (const field of [...m.rgb, m.hex]) {
      field.addEventListener("change", () => pickerStop() && renderPicker(pickerStop()));
      field.addEventListener("keydown", (e) => e.key === "Enter" && field.blur());
    }
    m.hexCopy.addEventListener("mousedown", (e) => e.preventDefault());
    m.hexCopy.addEventListener("click", () => copyHex(m));
    m.cleanups.push(() => clearTimeout(m.hexCopiedTimer));
    m.useThemeButton.addEventListener("click", () => {
      const stop = pickerStop();
      if (!stop || stop.kind === "theme") return;
      const hadFocus = document.activeElement === m.useThemeButton;
      linkStopToTheme(stop.id);
      renderStop(stop);
      showInPicker(stop);
      if (hadFocus) m.hex.focus({ preventScroll: true });
    });
    m.eyedropper?.addEventListener("click", async () => {
      const id = selectedId;
      try {
        const hex = toHex((await new window.EyeDropper().open()).sRGBHex);
        if (hex && modal === m && pickerStop()?.id === id) commitPickerColour(hex);
      } catch {
      }
    });
  }

  // src/shared/modal.js
  function modalCss() {
    return `
.${P}-modal { display: flex; flex-direction: column; gap: 20px; padding-top: 20px; }
.${P}-modal [hidden] { display: none; }
.${P}-gradient-row { display: flex; align-items: center; justify-content: space-between; }
.${P}-switch { position: relative; flex: none; }
${OPTION_ROW_CSS.trim()}
.${P}-dots { display: flex; align-items: flex-end; gap: 10px; }
.${P}-stops { position: relative; display: flex; flex-wrap: wrap; gap: 14px; padding: 4px; }
.${P}-stop { position: relative; width: 32px; height: 32px; padding: 0; border: 2px solid rgba(var(--spice-rgb-text), .25); border-radius: 50%; cursor: pointer; }
.${P}-stop.${P}-selected, .${P}-stop:focus-visible { outline: 2px solid var(--spice-text); outline-offset: 3px; }
.${P}-stop.${P}-unused { opacity: .5; }
.${P}-stop.${P}-dragging { opacity: .3; }
.${P}-announce { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; }
.${P}-stepper { flex: none; display: flex; gap: 2px; height: 32px; margin: 4px 0; }
.${P}-step { display: flex; align-items: center; justify-content: center; box-sizing: border-box; width: 36px; height: 100%; margin: 0; padding: 0; }
.${P}-marker { position: absolute; width: 2px; height: 32px; border-radius: 1px; background-color: var(--spice-button); pointer-events: none; }
.${P}-button { align-self: flex-start; }
.${P}-share-button { display: inline-flex; align-items: center; align-self: center; gap: 6px; }
.${P}-share-button > svg { flex: none; }
.${P}-share-text { display: inline-grid; justify-items: center; }
.${P}-share-text > span { grid-area: 1 / 1; }
.${P}-actions { display: flex; justify-content: center; align-items: center; }
.${P}-actions > .${P}-button { align-self: center; }
.${P}-reset { display: inline-grid; justify-items: center; }
.${P}-reset > span { grid-area: 1 / 1; }
.${P}-reset-sizer { visibility: hidden; }
.${P}-popover { position: fixed; z-index: 10; box-sizing: border-box; }
.${P}-popover[hidden] { display: none; }
.${P}-menu { display: flex; flex-direction: column; min-width: 140px; }
.${P}-colour-picker { display: flex; flex-wrap: wrap; gap: 16px; }
.${P}-sv { position: relative; flex: 1 1 202px; min-height: 150px; border-radius: 4px; background-image: linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent); cursor: crosshair; touch-action: none; }
.${P}-sv-handle, .${P}-hue-handle { position: absolute; box-sizing: border-box; border: 2px solid #fff; border-radius: 50%; box-shadow: 0 0 0 1px rgba(0, 0, 0, .6); pointer-events: none; }
.${P}-sv-handle { width: 14px; height: 14px; margin: -7px 0 0 -7px; }
.${P}-controls { flex: 1 1 202px; display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.${P}-tools { display: flex; align-items: center; gap: 10px; }
.${P}-eyedropper { flex: none; display: flex; align-items: center; justify-content: center; width: 28px; height: 28px; padding: 0; }
.${P}-swatch { flex: none; box-sizing: border-box; width: 24px; height: 24px; border: 1px solid rgba(var(--spice-rgb-text), .3); border-radius: 50%; }
.${P}-hue { position: relative; flex: 1; height: 12px; border-radius: 6px; background-image: linear-gradient(90deg, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00); cursor: pointer; touch-action: none; }
.${P}-hue-handle { top: 50%; width: 16px; height: 16px; margin: -8px 0 0 -8px; }
.${P}-sv:focus-visible, .${P}-hue:focus-visible { outline: 2px solid var(--spice-text); outline-offset: 2px; }
.${P}-rgb { display: flex; gap: 8px; }
.${P}-channel { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 4px; }
.${P}-hex-row { display: flex; align-items: center; justify-content: center; gap: 8px; }
.${P}-field { width: 100%; min-width: 0; box-sizing: border-box; }
.${P}-hex-wrap { position: relative; flex: none; display: flex; }
.${P}-hex { flex: none; width: calc(10ch + 24px); padding-right: 28px; }
.${P}-hex-copy { position: absolute; top: 50%; right: 2px; display: flex; align-items: center; justify-content: center; box-sizing: border-box; width: 24px; height: 24px; margin: -12px 0 0; padding: 0; }
.${P}-colour-picker .${P}-button { align-self: stretch; }
.${P}-presets > * { margin: 0; }
.${P}-presets > * + * { margin-top: 8px; }
.${P}-presets > .${P}-undo:not(.${P}-has-status) { margin-top: 0; }
.${P}-presets-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.${P}-text-button { display: inline-grid; }
.${P}-text-button > span { grid-area: 1 / 1; }
.${P}-sizer { visibility: hidden; }
.${P}-chips { display: flex; flex-direction: column; gap: 8px; }
.${P}-chip-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.${P}-chip { display: inline-flex; align-items: center; gap: 6px; box-sizing: border-box; }
.${P}-chip-swatch { flex: none; width: 12px; height: 12px; border-radius: 50%; }
.${P}-chip-text { display: inline-grid; justify-items: center; }
.${P}-chip-text > span { grid-area: 1 / 1; white-space: nowrap; }
.${P}-name-field { flex: none; width: 18ch; }
.${P}-presets-tools { display: flex; align-items: center; gap: 8px; }
.${P}-import-row { display: flex; align-items: center; gap: 8px; }
.${P}-import-row > .${P}-code-input { flex: 1; }
.${P}-import-row > .${P}-button { flex: none; align-self: center; }
.${P}-import-error:not(:empty) { margin-top: 6px; }
${FALLBACK_CSS}
`;
  }
  var FALLBACK_CSS = `
div:where(.${P}-modal) { color: var(--spice-text); }
span:where(.${P}-modal .${P}-label) { font-weight: 700; }
button:where(.${P}-modal .gradient-bars-switch) { width: 40px; height: 22px; padding: 0; border: 0; border-radius: 11px; background-color: rgba(var(--spice-rgb-text), .3); cursor: pointer; transition: background-color .15s; }
button:where(.${P}-modal .gradient-bars-switch)::after { content: ""; position: absolute; top: 3px; left: 3px; width: 16px; height: 16px; border-radius: 50%; background-color: var(--spice-text); transition: transform .15s; }
button:where(.${P}-modal .gradient-bars-switch[aria-checked="true"]) { background-color: var(--spice-button); }
button:where(.${P}-modal .gradient-bars-switch[aria-checked="true"])::after { transform: translateX(18px); }
div:where(.${P}-modal .gradient-bars-segments) { display: flex; gap: 2px; padding: 2px; border-radius: 6px; background-color: rgba(var(--spice-rgb-text), .1); }
button:where(.${P}-modal .gradient-bars-segment) { padding: 4px 12px; border: 0; border-radius: 4px; background: none; color: var(--spice-text); font: inherit; font-size: .875rem; font-weight: 700; white-space: nowrap; cursor: pointer; transition: background-color .15s; }
button:where(.${P}-modal .gradient-bars-segment[aria-checked="true"]) { background-color: var(--spice-button); }
button:where(.${P}-modal .gradient-bars-segment[aria-checked="true"].${P}-on-light) { color: var(--spice-main); }
button:where(.${P}-modal .gradient-bars-segment:hover:not(:disabled):not([aria-checked="true"])) { background-color: rgba(var(--spice-rgb-text), .1); }
button:where(.${P}-modal .gradient-bars-button, .${P}-modal .gradient-bars-chip) { border: 0; border-radius: 4px; background-color: rgba(var(--spice-rgb-text), .1); color: var(--spice-text); font: inherit; cursor: pointer; transition: background-color .15s; }
button:where(.${P}-modal .gradient-bars-button) { padding: 8px 16px; font-weight: 700; }
button:where(.${P}-modal .${P}-step) { padding: 0; color: var(--spice-subtext); }
button:where(.${P}-modal .${P}-share-button) { padding: 4px 12px 4px 10px; font-size: .8125rem; }
button:where(.${P}-modal .${P}-colour-picker .gradient-bars-button) { padding: 6px 12px; font-size: .875rem; }
button:where(.${P}-modal .${P}-import-row > .gradient-bars-button) { padding: 4px 14px; font-size: .875rem; }
button:where(.${P}-modal .gradient-bars-chip) { height: 28px; padding: 0 12px 0 7px; font-size: .8125rem; }
button:where(.${P}-modal .${P}-save-chip) { padding: 0 12px; color: var(--spice-subtext); }
button:where(.${P}-modal .gradient-bars-button:hover:not(:disabled), .${P}-modal .gradient-bars-chip:hover:not(:disabled)) { background-color: rgba(var(--spice-rgb-text), .2); color: var(--spice-text); }
button:where(.${P}-modal .gradient-bars-chip[aria-pressed="true"]) { background-color: color-mix(in srgb, var(--spice-button) 30%, transparent); }
button:where(.${P}-modal .gradient-bars-chip.gradient-bars-armed) { background-color: color-mix(in srgb, var(--spice-button) 15%, transparent); }
button:where(.${P}-modal .gradient-bars-button[aria-expanded="true"]) { background-color: rgba(var(--spice-rgb-text), .2); }
button:where(.${P}-modal .gradient-bars-danger, .${P}-modal .gradient-bars-danger:hover:not(:disabled)) { background-color: color-mix(in srgb, var(--spice-notification-error, #e91429) 15%, transparent); color: var(--spice-notification-error, #e91429); }
button:where(.${P}-modal .gradient-bars-button:disabled, .${P}-modal .gradient-bars-chip:disabled, .${P}-modal .gradient-bars-segment:disabled) { opacity: .5; cursor: not-allowed; }
button:where(.${P}-modal .${P}-step:disabled) { opacity: 1; }
:where(.${P}-modal .${P}-step:disabled > svg) { opacity: .5; }
button:where(.${P}-modal .gradient-bars-text-button) { padding: 2px 8px; border: 0; border-radius: 4px; background: none; color: var(--spice-subtext); font: inherit; font-size: .8125rem; font-weight: 700; cursor: pointer; }
button:where(.${P}-modal .gradient-bars-text-button:hover:not(:disabled)) { background-color: rgba(var(--spice-rgb-text), .1); color: var(--spice-text); }
button:where(.${P}-modal .${P}-undo-button) { padding: 2px 4px; color: var(--spice-text); text-decoration: underline; }
button:where(.${P}-modal .gradient-bars-icon-button) { border: 0; border-radius: 4px; background: none; color: var(--spice-subtext); cursor: pointer; }
button:where(.${P}-modal .${P}-eyedropper) { border-radius: 50%; color: var(--spice-text); }
button:where(.${P}-modal .gradient-bars-icon-button:hover) { background-color: rgba(var(--spice-rgb-text), .1); color: var(--spice-text); }
button:where(.${P}-modal .${P}-hex-copy:hover) { background: none; }
input:where(.${P}-modal .gradient-bars-field) { height: 28px; padding: 0 6px; border: 0; border-radius: 4px; background-color: rgba(var(--spice-rgb-text), .1); color: var(--spice-text); font: inherit; font-size: .875rem; text-align: center; }
input:where(.${P}-modal .gradient-bars-field:focus) { outline: none; box-shadow: inset 0 0 0 1px var(--spice-text); }
input:where(.${P}-modal .gradient-bars-field[aria-invalid="true"]) { box-shadow: inset 0 0 0 1px var(--spice-notification-error, #e91429); }
input:where(.${P}-modal .${P}-hex, .${P}-modal .${P}-code-output, .${P}-modal .${P}-code-input) { font-family: ui-monospace, Consolas, monospace; text-align: left; }
input:where(.${P}-modal .${P}-code-output, .${P}-modal .${P}-code-input) { font-size: .8125rem; }
input:where(.${P}-modal .${P}-name-field) { padding: 0 12px; text-align: left; }
button:where(.${P}-modal :is(.gradient-bars-switch, .gradient-bars-segment, .gradient-bars-button, .gradient-bars-chip, .gradient-bars-text-button, .gradient-bars-icon-button):focus-visible) { outline: 2px solid var(--spice-text); outline-offset: 2px; }
button:where(.${P}-modal :is(.${P}-step, .${P}-hex-copy):focus-visible) { outline-offset: -3px; }
div:where(.${P}-modal .gradient-bars-popover) { border-radius: 8px; background-color: var(--spice-card); box-shadow: 0 8px 24px rgba(0, 0, 0, .5); color: var(--spice-text); }
div:where(.${P}-modal .${P}-menu) { padding: 4px; }
button:where(.${P}-modal .gradient-bars-menu-item) { padding: 8px 12px; border: 0; border-radius: 4px; background: none; color: var(--spice-text); font: inherit; font-size: .875rem; text-align: left; cursor: pointer; }
button:where(.${P}-modal .gradient-bars-menu-item:hover:not(:disabled), .${P}-modal .gradient-bars-menu-item:focus-visible) { outline: none; background-color: rgba(var(--spice-rgb-text), .1); }
button:where(.${P}-modal .gradient-bars-menu-item:disabled) { opacity: .5; cursor: default; }
:where(.${P}-modal .${P}-channel, .${P}-modal .${P}-hex-row) { font-size: .75rem; color: var(--spice-subtext); }
p:where(.${P}-modal .${P}-help) { margin: 8px 0 0; font-size: .875rem; line-height: 1.5; color: var(--spice-subtext); }
p:where(.${P}-modal .${P}-undo) { font-size: .8125rem; color: var(--spice-subtext); }
p:where(.${P}-modal .${P}-code-hint) { margin: 6px 0 0; font-size: .75rem; color: var(--spice-subtext); }
p:where(.${P}-modal .${P}-import-error) { margin: 0; font-size: .75rem; color: var(--spice-notification-error, #e91429); }
`;
  var THEME_CLASSES = ["switch", "segments", "segment", "button", "chip", "text-button", "icon-button", "field", "popover", "menu-item"].map((name) => `gradient-bars-${name}`);
  var THEME_STATES = ["gradient-bars-armed", "gradient-bars-danger"];
  var PICKER_COLUMNS_MIN = 420;
  var REORDER_HINT = "Drag or Alt+←/→ to reorder";
  var ADD_LABEL = "Add colour";
  var ADD_FULL_LABEL = `Up to ${MAX_STOPS} colours`;
  var REMOVE_LABEL = "Remove selected colour";
  var REMOVE_LAST_LABEL = "At least one colour";
  var THEME_LABELS = { off: "Use theme colour", on: "Following theme colour" };
  var MINUS_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M2 7.25h12v1.5H2z"/></svg>';
  var PLUS_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M7.25 2h1.5v5.25H14v1.5H8.75V14h-1.5V8.75H2v-1.5h5.25z"/></svg>';
  var EXPORT_ICON = (
    // arrow up out of a tray (GPB #52)
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M8 1.5 4.5 5h2.75v5.5h1.5V5h2.75z"/><path d="M1 9.5h1.5v4h11v-4H15V15H1z"/></svg>'
  );
  var IMPORT_ICON = (
    // arrow down into a tray (GPB #52)
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M7.25 1.5h1.5V7h2.75L8 10.5 4.5 7h2.75z"/><path d="M1 9.5h1.5v4h11v-4H15V15H1z"/></svg>'
  );
  var COPY_ICON = (
    // two overlapping rounded squares: the hex field's copy button (GPB #56)
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M5 1.75A1.75 1.75 0 0 1 6.75 0h6.5A1.75 1.75 0 0 1 15 1.75v6.5A1.75 1.75 0 0 1 13.25 10H11V8.5h2.25a.25.25 0 0 0 .25-.25v-6.5a.25.25 0 0 0-.25-.25h-6.5a.25.25 0 0 0-.25.25V4H5z"/><path d="M1 6.75C1 5.784 1.784 5 2.75 5h6.5c.966 0 1.75.784 1.75 1.75v6.5A1.75 1.75 0 0 1 9.25 15h-6.5A1.75 1.75 0 0 1 1 13.25zm1.75-.25a.25.25 0 0 0-.25.25v6.5c0 .138.112.25.25.25h6.5a.25.25 0 0 0 .25-.25v-6.5a.25.25 0 0 0-.25-.25z"/></svg>'
  );
  var CHECK_ICON = (
    // shown in place of a copy button's icon after copying (GPB #54, GPB #56)
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M13.53 3.47a.75.75 0 0 1 0 1.06l-7 7a.75.75 0 0 1-1.06 0l-3-3a.75.75 0 1 1 1.06-1.06L6 9.94l6.47-6.47a.75.75 0 0 1 1.06 0z"/></svg>'
  );
  var withClass = (svg, className, hidden = false) => svg.replace("<svg ", `<svg class="${className}"${hidden ? " hidden" : ""} `);
  var EYEDROPPER_ICON = '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M13.35 2.65a2 2 0 0 0-2.83 0L8.9 4.27l-.7-.71-1.06 1.06.7.71-5.3 5.3a1.5 1.5 0 0 0-.44 1.07L2 14l2.3-.1a1.5 1.5 0 0 0 1.07-.44l5.3-5.3.71.7 1.06-1.06-.7-.71 1.61-1.61a2 2 0 0 0 0-2.83zM4.3 12.4l-.8.04.04-.8 5.37-5.37.76.76z"/></svg>';
  var modal = null;
  setCopyContainer(() => modal?.root ?? document.body);
  function openModal() {
    const root = document.createElement("div");
    root.className = `${P}-modal`;
    root.innerHTML = `
    <style>${modalCss()}</style>
    <div class="${P}-popover ${P}-menu gradient-bars-popover" role="menu" aria-label="Colour actions" hidden>
      <button type="button" role="menuitem" class="${P}-menu-item gradient-bars-menu-item ${P}-duplicate">Duplicate</button>
      <button type="button" role="menuitem" class="${P}-menu-item gradient-bars-menu-item ${P}-remove">Remove</button>
      <button type="button" role="menuitem" class="${P}-menu-item gradient-bars-menu-item ${P}-rename" hidden>Rename</button>
      <button type="button" role="menuitem" class="${P}-menu-item gradient-bars-menu-item ${P}-update-preset" hidden>Update to current colours</button>
      <button type="button" role="menuitem" class="${P}-menu-item gradient-bars-menu-item ${P}-delete-preset" hidden>Delete</button>
    </div>
    <span class="${P}-announce" aria-live="polite"></span>
    <div class="${P}-gradient-row">
      <span class="${P}-label" id="${P}-gradient-label">Gradient</span>
      <button type="button" class="${P}-switch gradient-bars-switch" role="switch" aria-labelledby="${P}-gradient-label"></button>
    </div>
    ${optionRowMarkup()}
    <div class="${P}-presets">
      <div class="${P}-presets-row">
        <span class="${P}-label" id="${P}-presets-label">Presets</span>
        <div class="${P}-presets-tools">
          <button type="button" class="${P}-button gradient-bars-button ${P}-share-button ${P}-export" title="${EXPORT_TITLE}">${withClass(EXPORT_ICON, `${P}-export-icon`)}${withClass(CHECK_ICON, `${P}-export-check`, true)}<span class="${P}-share-text"><span class="${P}-share-label ${P}-export-label">${EXPORT_LABEL}</span><span class="${P}-sizer" aria-hidden="true">${EXPORT_LABEL}</span><span class="${P}-sizer" aria-hidden="true">${COPIED_LABEL}</span></span></button>
          <button type="button" class="${P}-button gradient-bars-button ${P}-share-button ${P}-import" title="${IMPORT_TITLE}" aria-expanded="false" aria-controls="${P}-import-panel">${IMPORT_ICON}<span class="${P}-share-label">Import</span></button>
        </div>
      </div>
      <div class="${P}-chips" role="group" aria-labelledby="${P}-presets-label">
        <div class="${P}-chip-row ${P}-built-in-row"></div>
        <div class="${P}-chip-row ${P}-own-row">
          <button type="button" class="${P}-chip ${P}-save-chip gradient-bars-chip">+ Save</button>
          <input type="text" class="${P}-field gradient-bars-field ${P}-name-field" maxlength="${PRESET_NAME_MAX}" spellcheck="false" autocomplete="off" aria-label="Preset name" hidden>
        </div>
      </div>
      <div class="${P}-code-fallback" hidden>
        <input type="text" class="${P}-field gradient-bars-field ${P}-code-output" readonly spellcheck="false" aria-label="Share code (copy it from here)" aria-describedby="${P}-code-hint">
        <p class="${P}-code-hint" id="${P}-code-hint">${COPY_HINT}</p>
      </div>
      <div class="${P}-import-panel" id="${P}-import-panel" hidden>
        <div class="${P}-import-row">
          <input type="text" class="${P}-field gradient-bars-field ${P}-code-input" spellcheck="false" autocomplete="off" placeholder="${CODE_PLACEHOLDER}" aria-label="Paste a share code" aria-describedby="${P}-import-error">
          <button type="button" class="${P}-button gradient-bars-button ${P}-import-apply">Apply</button>
        </div>
        <p class="${P}-import-error" id="${P}-import-error" aria-live="polite"></p>
      </div>
      <p class="${P}-undo" aria-live="polite"><span class="${P}-undo-text"></span><button type="button" class="${P}-text-button gradient-bars-text-button ${P}-undo-button" hidden>Undo</button></p>
    </div>
    ${previewMarkup()}
    <div class="${P}-dots">
      <div class="${P}-stops"></div>
      <div class="${P}-stepper" role="group" aria-label="Colours">
        <button type="button" class="${P}-step gradient-bars-button ${P}-minus" aria-label="${REMOVE_LABEL}" title="${REMOVE_LABEL}">${MINUS_ICON}</button>
        <button type="button" class="${P}-step gradient-bars-button ${P}-plus" aria-label="${ADD_LABEL}" title="${ADD_LABEL}">${PLUS_ICON}</button>
      </div>
    </div>
    <div class="${P}-colour-picker" role="group" aria-label="Selected colour">
      <div class="${P}-sv" role="slider" tabindex="0" aria-label="Saturation and brightness"><div class="${P}-sv-handle"></div></div>
      <div class="${P}-controls">
        <div class="${P}-tools">
          ${window.EyeDropper ? `<button type="button" class="${P}-eyedropper gradient-bars-icon-button" aria-label="Pick a colour from the screen" title="Pick a colour from the screen">${EYEDROPPER_ICON}</button>` : ""}
          <div class="${P}-swatch"></div>
          <div class="${P}-hue" role="slider" tabindex="0" aria-label="Hue" aria-valuemin="0" aria-valuemax="360"><div class="${P}-hue-handle"></div></div>
        </div>
        <div class="${P}-rgb">
          ${["Red", "Green", "Blue"].map(
      (name) => `<label class="${P}-channel"><input type="text" class="${P}-field gradient-bars-field ${P}-channel-input" inputmode="numeric" maxlength="3" spellcheck="false" autocomplete="off" aria-label="${name}"><span>${name[0]}</span></label>`
    ).join("")}
        </div>
        <div class="${P}-hex-row">
          <label for="${P}-hex-input">HEX:</label>
          <span class="${P}-hex-wrap">
            <input type="text" class="${P}-field gradient-bars-field ${P}-hex" id="${P}-hex-input" spellcheck="false" autocomplete="off" maxlength="7" aria-label="Hex code">
            <button type="button" class="${P}-hex-copy gradient-bars-icon-button" aria-label="${HEX_COPY_LABEL}" title="${HEX_COPY_LABEL}">${withClass(COPY_ICON, `${P}-hex-copy-icon`)}${withClass(CHECK_ICON, `${P}-hex-copy-check`, true)}</button>
          </span>
        </div>
        <button type="button" class="${P}-button gradient-bars-button ${P}-use-theme">${THEME_LABELS.off}</button>
      </div>
    </div>
    <div class="${P}-actions">
      <button type="button" class="${P}-button gradient-bars-button ${P}-reset"><span class="${P}-reset-label" aria-live="polite">Reset</span><span class="${P}-reset-sizer" aria-hidden="true">${RESET_CONFIRM_LABEL}</span></button>
    </div>
    <p class="${P}-help">${HELP_LINES.join("<br>")}</p>`;
    const m = {
      root,
      gradientRow: root.querySelector(`.${P}-gradient-row`),
      switchButton: root.querySelector(`.${P}-switch`),
      ...extraRefs(root),
      // the extension's option row and preview strip
      presets: root.querySelector(`.${P}-presets`),
      presetsRow: root.querySelector(`.${P}-presets-row`),
      chips: root.querySelector(`.${P}-chips`),
      builtInRow: root.querySelector(`.${P}-built-in-row`),
      ownRow: root.querySelector(`.${P}-own-row`),
      saveChip: root.querySelector(`.${P}-save-chip`),
      nameField: root.querySelector(`.${P}-name-field`),
      exportButton: root.querySelector(`.${P}-export`),
      exportLabel: root.querySelector(`.${P}-export-label`),
      exportIcon: root.querySelector(`.${P}-export-icon`),
      exportCheck: root.querySelector(`.${P}-export-check`),
      codeFallback: root.querySelector(`.${P}-code-fallback`),
      importButton: root.querySelector(`.${P}-import`),
      codeOutput: root.querySelector(`.${P}-code-output`),
      importPanel: root.querySelector(`.${P}-import-panel`),
      codeInput: root.querySelector(`.${P}-code-input`),
      importApply: root.querySelector(`.${P}-import-apply`),
      importError: root.querySelector(`.${P}-import-error`),
      undoLine: root.querySelector(`.${P}-undo`),
      undoText: root.querySelector(`.${P}-undo-text`),
      undoButton: root.querySelector(`.${P}-undo-button`),
      preview: root.querySelector(`.${P}-preview`),
      dotsLine: root.querySelector(`.${P}-dots`),
      stopsRow: root.querySelector(`.${P}-stops`),
      stepper: root.querySelector(`.${P}-stepper`),
      minusButton: root.querySelector(`.${P}-minus`),
      plusButton: root.querySelector(`.${P}-plus`),
      actions: root.querySelector(`.${P}-actions`),
      resetButton: root.querySelector(`.${P}-reset`),
      resetLabel: root.querySelector(`.${P}-reset-label`),
      help: root.querySelector(`.${P}-help`),
      menu: root.querySelector(`.${P}-menu`),
      announce: root.querySelector(`.${P}-announce`),
      duplicateItem: root.querySelector(`.${P}-duplicate`),
      removeItem: root.querySelector(`.${P}-remove`),
      renameItem: root.querySelector(`.${P}-rename`),
      updatePresetItem: root.querySelector(`.${P}-update-preset`),
      deletePresetItem: root.querySelector(`.${P}-delete-preset`),
      picker: root.querySelector(`.${P}-colour-picker`),
      sv: root.querySelector(`.${P}-sv`),
      svHandle: root.querySelector(`.${P}-sv-handle`),
      hue: root.querySelector(`.${P}-hue`),
      hueHandle: root.querySelector(`.${P}-hue-handle`),
      swatch: root.querySelector(`.${P}-swatch`),
      eyedropper: root.querySelector(`.${P}-eyedropper`),
      rgb: [...root.querySelectorAll(`.${P}-channel-input`)],
      hex: root.querySelector(`.${P}-hex`),
      hexWrap: root.querySelector(`.${P}-hex-wrap`),
      hexCopy: root.querySelector(`.${P}-hex-copy`),
      hexCopyIcon: root.querySelector(`.${P}-hex-copy-icon`),
      hexCopyCheck: root.querySelector(`.${P}-hex-copy-check`),
      useThemeButton: root.querySelector(`.${P}-use-theme`),
      cleanups: []
    };
    m.switchButton.addEventListener("click", toggleGradient);
    enableOptionRow(m);
    const stepper = (button, action) => button.addEventListener("click", () => {
      const hadFocus = document.activeElement === button;
      action();
      if (hadFocus && button.disabled) dotEl(selectedId)?.focus({ preventScroll: true });
    });
    stepper(m.minusButton, () => removeStop(selectedId));
    stepper(m.plusButton, addStop);
    m.stopsRow.addEventListener("click", (e) => {
      const el = e.target.closest(`.${P}-stop`);
      if (!el || performance.now() - lastDragEnd < 300) return;
      selectStop(el.dataset.id, { focusHex: e.detail === 0 });
    });
    enableDotMenu(m);
    enableColourPicker(m);
    enableReset(m);
    enablePresets(m);
    Spicetify.PopupModal.display({ title: NAME, content: root });
    evenPopupBottom(root);
    modal = m;
    setSelectedId(settings.stops[0].id);
    renderModal();
    renderChips(m);
    watchModalClose(m);
    watchThemeColour(m);
    watchPopovers(m);
    enableDragAndDrop(m);
    enableKeyboardReorder(m);
    enableKeyboardRemove(m);
  }
  function evenPopupBottom(root) {
    const content = root.closest(".spicetify-popup-content");
    const container = root.closest(".spicetify-popup-container");
    if (!content || !container) return;
    container.style.paddingBottom = "0px";
    content.style.paddingBottom = getComputedStyle(content).paddingLeft;
  }
  function watchThemeColour(m) {
    const sync = () => {
      if (modal !== m) return;
      onThemeColour();
      for (const stop2 of settings.stops) if (stop2.kind === "theme") renderStop(stop2);
      const stop = pickerStop();
      if (stop?.kind === "theme") showInPicker(stop, document.activeElement === m.hex ? "hex" : null);
    };
    modalObserver(m, sync).observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
    Spicetify.Player.addEventListener("songchange", sync);
    m.cleanups.push(() => Spicetify.Player.removeEventListener("songchange", sync));
  }
  function watchModalClose(m) {
    const observer = modalObserver(m, () => {
      if (!m.root.isConnected) closeModal(m);
    });
    observer.observe(document.body, { childList: true });
    observer.observe(Spicetify.PopupModal, { childList: true });
  }
  var liveObservers = 0;
  function modalObserver(m, callback) {
    const observer = new MutationObserver(callback);
    liveObservers++;
    m.cleanups.push(() => {
      observer.disconnect();
      liveObservers--;
    });
    return observer;
  }
  function closeModal(m) {
    if (m.closed) return;
    m.closed = true;
    for (const cleanup of m.cleanups) cleanup();
    if (modal === m) modal = null;
    flushSettings();
  }
  function renderModal() {
    closePopover();
    if (!findStop(selectedId)) setSelectedId(settings.stops[0].id);
    renderSwitch();
    renderOptionRow();
    renderPreview();
    renderStops();
    showInPicker(findStop(selectedId));
    const count = settings.stops.length;
    modal.plusButton.disabled = count >= MAX_STOPS;
    modal.plusButton.title = count >= MAX_STOPS ? ADD_FULL_LABEL : ADD_LABEL;
    modal.minusButton.disabled = count <= 1;
    modal.minusButton.title = count <= 1 ? REMOVE_LAST_LABEL : REMOVE_LABEL;
  }
  function renderSwitch() {
    modal.switchButton.setAttribute("aria-checked", String(settings.gradient));
  }

  // src/shared/hover.js
  var DEFAULT_HOVER = "none";
  var HOVER_LABELS = { none: "None", brighten: "Brighten", glow: "Glow" };
  var BRIGHTEN = "brightness(1.2)";
  var HOVER_TRANSITION = "filter .2s ease-out";
  function validHover(value) {
    const hover = value === void 0 ? DEFAULT_HOVER : value;
    return HOVER_MODES.includes(hover) ? hover : null;
  }
  var MOTION_QUERY = "(prefers-reduced-motion: reduce)";
  var reducedMotion = () => !!window.matchMedia?.(MOTION_QUERY).matches;
  function watchReducedMotion(apply) {
    window.matchMedia?.(MOTION_QUERY).addEventListener?.("change", () => apply());
  }
  var HOVER_ROW_CSS = `
.${P}-hover { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; }
`;
  function hoverRowMarkup() {
    return `
    <div class="${P}-hover">
      <span class="${P}-label" id="${P}-hover-label">Hover</span>
      <div class="${P}-hover-options gradient-bars-segments" role="radiogroup" aria-labelledby="${P}-hover-label">
        ${HOVER_MODES.map((mode) => `<button type="button" class="${P}-hover-option gradient-bars-segment" role="radio" data-hover="${mode}">${HOVER_LABELS[mode]}</button>`).join("")}
      </div>
    </div>`;
  }
  function hoverRefs(root) {
    return {
      hover: root.querySelector(`.${P}-hover`),
      hoverOptions: root.querySelector(`.${P}-hover-options`),
      hoverButtons: [...root.querySelectorAll(`.${P}-hover-option`)]
    };
  }
  function setHover(mode) {
    if (!HOVER_MODES.includes(mode) || mode === settings.hover) return;
    settings.hover = mode;
    update({ rerender: false });
    if (modal) renderHoverRow();
  }
  function enableHoverRow(m) {
    m.hoverOptions.addEventListener("click", (e) => {
      const button = e.target.closest(`.${P}-hover-option`);
      if (button) setHover(button.dataset.hover);
    });
    m.hoverOptions.addEventListener("keydown", (e) => {
      const button = e.target.closest(`.${P}-hover-option`);
      if (!button || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const i = m.hoverButtons.indexOf(button);
      const last = m.hoverButtons.length - 1;
      const next = { ArrowLeft: i ? i - 1 : last, ArrowRight: i === last ? 0 : i + 1, Home: 0, End: last }[e.key];
      if (next === void 0) return;
      e.preventDefault();
      setHover(m.hoverButtons[next].dataset.hover);
      m.hoverButtons[next].focus();
    });
  }
  function renderHoverRow() {
    const onLight = labelOnLight(modal.hoverOptions);
    for (const button of modal.hoverButtons) {
      const checked = button.dataset.hover === settings.hover;
      button.setAttribute("aria-checked", String(checked));
      button.tabIndex = checked ? 0 : -1;
      button.classList.toggle(`${P}-on-light`, checked && onLight);
    }
  }

  // src/gpb/render.js
  var SCOPE = ':is([data-testid="playback-progressbar"], .main-nowPlayingBar-center .playback-bar)';
  var FILL = ".x-progressBar-fillColor";
  var HANDLE = ':is([data-testid="progress-bar-handle"], .progress-bar__slider, .x-progressBar-handle)';
  function activeColours(s) {
    return s.gradient ? s.stops.map(stopColour) : [stopColour(s.stops[0])];
  }
  function fillImage(s) {
    const colours = activeColours(s);
    if (colours.length === 1) return `linear-gradient(${colours[0]}, ${colours[0]})`;
    return `linear-gradient(90deg, ${colours.join(", ")})`;
  }
  var MODE_CSS = {
    compress: [
      "background-size: var(--progress-bar-transform) 100%;",
      "background-position: right center;",
      "background-repeat: no-repeat;"
    ],
    anchored: [
      "background-size: 100% 100%;",
      "transform: none;",
      "clip-path: inset(0 calc(100% - var(--progress-bar-transform)) 0 0 round var(--progress-bar-radius));"
    ],
    slide: []
  };
  function buildCss(s, reduced = reducedMotion()) {
    const hover = hoverCss(s, reduced);
    if (isInert(s)) return hover.length ? [...hover, ``].join("\n") : "";
    const colours = activeColours(s);
    const handle = colours[colours.length - 1];
    const spread = s.gradient ? MODE_CSS[s.mode].map((line) => `  ${line}`) : [];
    return [
      `${SCOPE} ${FILL} {`,
      `  background-image: ${fillImage(s)};`,
      ...spread,
      `}`,
      `${SCOPE} ${HANDLE} {`,
      `  background-color: ${handle};`,
      `}`,
      ...hover,
      ``
    ].join("\n");
  }
  function hoverCss(s, reduced = reducedMotion()) {
    if (s.hover !== "brighten") return [];
    return [
      ...reduced ? [] : [`${SCOPE} ${FILL} {`, `  transition: ${HOVER_TRANSITION};`, `}`],
      `${SCOPE}:hover ${FILL} {`,
      `  filter: ${BRIGHTEN};`,
      `}`
    ];
  }
  function applyCss() {
    let style = document.getElementById("gpb-style");
    if (!style) {
      style = document.createElement("style");
      style.id = "gpb-style";
      document.head.appendChild(style);
    }
    const css = buildCss(settings);
    if (style.textContent !== css) style.textContent = css;
  }

  // src/gpb/settings.js
  var MODES = ["compress", "anchored", "slide"];
  var DEFAULT_MODE = "compress";
  function defaultSettings() {
    return { version: SCHEMA_VERSION, gradient: false, mode: DEFAULT_MODE, hover: DEFAULT_HOVER, stops: [{ id: "s1", kind: "theme" }] };
  }
  function validateSettings(data) {
    if (!data || typeof data !== "object" || data.version !== SCHEMA_VERSION) return null;
    if (typeof data.gradient !== "boolean" || !Array.isArray(data.stops)) return null;
    if (data.stops.length < 1 || data.stops.length > MAX_STOPS) return null;
    const mode = data.mode === void 0 ? DEFAULT_MODE : data.mode;
    if (!MODES.includes(mode)) return null;
    const hover = validHover(data.hover);
    if (!hover) return null;
    const ids = /* @__PURE__ */ new Set();
    const stops = [];
    for (const stop of data.stops) {
      if (!stop || typeof stop.id !== "string" || !stop.id || ids.has(stop.id)) return null;
      ids.add(stop.id);
      if (stop.kind === "theme") stops.push({ id: stop.id, kind: "theme" });
      else if (stop.kind === "custom" && HEX_RE.test(stop.color))
        stops.push({ id: stop.id, kind: "custom", color: stop.color.toLowerCase() });
      else return null;
    }
    return { version: SCHEMA_VERSION, gradient: data.gradient && stops.length > 1, mode, hover, stops };
  }
  var MIGRATIONS = {};
  var GCB_CODE_PREFIX = CODE_FORMATS.gcb.prefix;
  var MODE_CODES = CODE_FORMATS.gpb.codes;
  function decodeCode(text, current = settings) {
    return decodeShareCode(text, current)?.settings ?? null;
  }

  // src/gpb/ui.js
  var OPTION_ROW_CSS = HOVER_ROW_CSS + `
.gpb-spread { display: flex; flex-direction: column; gap: 8px; }
.gpb-spread-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.gpb-spread-hint { margin: 0; }
p:where(.gpb-modal .gpb-spread-hint) { font-size: .75rem; line-height: 1.4; color: var(--spice-subtext); }
.gpb-preview { height: 8px; border-radius: 4px; }
`;
  function optionRowMarkup() {
    return `
    <div class="gpb-spread">
      <div class="gpb-spread-row">
        <span class="gpb-label" id="gpb-spread-label">Spread</span>
        <div class="gpb-modes gradient-bars-segments" role="radiogroup" aria-labelledby="gpb-spread-label" aria-describedby="gpb-spread-hint">
          ${MODES.map((mode) => `<button type="button" class="gpb-mode gradient-bars-segment" role="radio" data-mode="${mode}">${MODE_LABELS[mode]}</button>`).join("")}
        </div>
      </div>
      <p class="gpb-spread-hint" id="gpb-spread-hint"></p>
    </div>` + hoverRowMarkup();
  }
  function previewMarkup() {
    return `<div class="gpb-preview"></div>`;
  }
  function extraRefs(root) {
    return {
      ...hoverRefs(root),
      // #3, #8
      spread: root.querySelector(".gpb-spread"),
      modes: root.querySelector(".gpb-modes"),
      modeButtons: [...root.querySelectorAll(".gpb-mode")],
      spreadHint: root.querySelector(".gpb-spread-hint")
    };
  }
  function enableOptionRow(m) {
    enableSpread(m);
    enableHoverRow(m);
  }
  function renderOptionRow() {
    renderSpread();
    renderHoverRow();
  }
  function onThemeColour() {
    renderSpread();
    renderHoverRow();
  }
  function settingsReplaced() {
  }
  function afterSettingsChange() {
  }
  function previewImage(s) {
    return fillImage(s);
  }
  function openFromEntry() {
    return openModal();
  }
  function setMode(mode) {
    if (!MODES.includes(mode) || mode === settings.mode) return;
    settings.mode = mode;
    update({ rerender: false });
    if (modal) renderSpread();
  }
  var MODE_LABELS = { compress: "Compress", anchored: "Anchored", slide: "Slide" };
  var SPREAD_HINTS = {
    compress: "The whole gradient always fits between the start and the playhead.",
    anchored: "Colours stay fixed to the bar and are revealed as the song plays.",
    slide: "The gradient spans the whole bar and slides in with the playhead."
  };
  var SPREAD_OFF_HINT = "Applies when the gradient is on.";
  function enableSpread(m) {
    m.modes.addEventListener("click", (e) => {
      const button = e.target.closest(".gpb-mode");
      if (button && !button.disabled) setMode(button.dataset.mode);
    });
    m.modes.addEventListener("keydown", (e) => {
      const button = e.target.closest(".gpb-mode");
      if (!button || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const i = m.modeButtons.indexOf(button);
      const last = m.modeButtons.length - 1;
      const next = { ArrowLeft: i ? i - 1 : last, ArrowRight: i === last ? 0 : i + 1, Home: 0, End: last }[e.key];
      if (next === void 0) return;
      e.preventDefault();
      setMode(m.modeButtons[next].dataset.mode);
      m.modeButtons[next].focus();
    });
  }
  function renderSpread() {
    const on = settings.gradient;
    const onLight = labelOnLight(modal.modes);
    for (const button of modal.modeButtons) {
      const checked = button.dataset.mode === settings.mode;
      button.setAttribute("aria-checked", String(checked));
      button.tabIndex = checked ? 0 : -1;
      button.disabled = !on;
      button.classList.toggle("gpb-on-light", checked && onLight);
    }
    modal.spreadHint.textContent = on ? SPREAD_HINTS[settings.mode] : SPREAD_OFF_HINT;
  }
  function renderPreview() {
    modal.preview.style.backgroundImage = fillImage(previewing(modal)?.settings ?? settings);
  }
  function enableBarContextMenu() {
    document.addEventListener(
      "contextmenu",
      (e) => {
        if (!e.target.closest?.(SCOPE)) return;
        e.preventDefault();
        e.stopPropagation();
        if (!modal) openModal();
      },
      true
    );
    return "right-click on the progress bar";
  }

  // src/shared/startup.js
  var startup = { phase: "waiting for Spicetify", waitingFor: [], entry: null, entryErrors: [], error: null, since: Date.now() };
  var sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  var api = (name) => window.Spicetify?.[name];
  var REQUIRED = ["LocalStorage", "PopupModal", "Player"];
  function waitForSpicetify() {
    const missing = () => REQUIRED.some((name) => !api(name));
    const started = () => {
      startup.waitingFor = [];
      startup.phase = "starting";
    };
    if (!missing()) {
      started();
      return null;
    }
    return (async () => {
      let warned = false;
      while (missing()) {
        startup.waitingFor = REQUIRED.filter((name) => !api(name));
        if (!warned && Date.now() - startup.since > 1e4) {
          warned = true;
          console.warn(`[${P}] Still waiting for Spicetify APIs: ${startup.waitingFor.join(", ")}`);
        }
        await sleep(300);
      }
      started();
    })();
  }

  // src/shared/entry.js
  var menuRegistered = false;
  var shared = null;
  function setShared(handle) {
    shared = handle;
  }
  var menuItemVerdicts = /* @__PURE__ */ new WeakMap();
  var ENTRY_ICON = '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M14.6 1.4a1.3 1.3 0 0 0-1.85 0L7.6 6.55l1.85 1.85 5.15-5.15a1.3 1.3 0 0 0 0-1.85zM6.7 7.5c-1.3 0-2.2 1-2.2 2.3 0 .5-.3.9-.9 1.1 1.5.9 4.3.7 4.9-1.3.1-.4.1-.7 0-1z"/><rect x="0.5" y="12.5" width="15" height="2.5" rx="1.25" opacity=".35"/><rect x="0.5" y="12.5" width="9" height="2.5" rx="1.25"/></svg>';
  var SELF = { id: P, name: NAME, open: openFromEntry };
  var SHARED_ENTRY_SHA256 = "60558fb65d9ba9b8e833d162c62d852df7f218b9369cb4a2d0361471308aaaec";
  async function sha256(text) {
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  function joinGradientBars({ self = SELF, key = "__gradientBars", prefix = "gradient-bars", createButton = null } = {}) {
    const PROTOCOL = 1;
    const MULTI_LABEL = "Gradient bars";
    const GAP = 8;
    const makeButton = createButton ?? ((label, icon, onClick) => new window.Spicetify.Topbar.Button(label, icon, onClick));
    let button = null;
    let hideMenu = () => {
    };
    const errors = [];
    function ownerRegistry() {
      let menu = null;
      let anchor = null;
      let detach = null;
      const items = () => [...menu.querySelectorAll(`.${prefix}-item`)];
      const reg = {
        protocol: PROTOCOL,
        owner: self.id,
        entries: [],
        // Adds, or replaces by id; sorted by name.
        register(entry) {
          const i = reg.entries.findIndex((e) => e.id === entry.id);
          if (i === -1) reg.entries.push(entry);
          else reg.entries[i] = entry;
          reg.entries.sort((a, b) => a.name.localeCompare(b.name));
          reg.refresh();
        },
        refresh() {
          if (button) button.label = reg.entries.length === 1 ? reg.entries[0].name : MULTI_LABEL;
        },
        // One entry: open it. Two or more: toggle the menu. Entries are read at click time.
        click(at) {
          if (reg.entries.length === 1) return reg.entries[0].open();
          if (menu && !menu.hidden) return hide();
          const e = window.event;
          show(at, e ? e.type !== "click" || e.detail === 0 : !!at?.matches?.(":focus-visible"));
        }
      };
      function build() {
        menu = document.getElementById(`${prefix}-menu`);
        if (menu) return;
        menu = document.createElement("div");
        menu.id = `${prefix}-menu`;
        menu.setAttribute("role", "menu");
        menu.setAttribute("aria-label", MULTI_LABEL);
        menu.hidden = true;
        menu.innerHTML = `<style>
#${prefix}-menu { position: fixed; z-index: 9999; display: flex; flex-direction: column; box-sizing: border-box; min-width: 180px; padding: 4px; border-radius: 8px; background-color: var(--spice-card, var(--spice-main)); color: var(--spice-text); box-shadow: 0 8px 24px rgba(0, 0, 0, .5); }
#${prefix}-menu[hidden] { display: none; }
.${prefix}-item { padding: 8px 12px; border: 0; border-radius: 4px; background: none; color: inherit; font: inherit; font-size: .875rem; text-align: left; white-space: nowrap; cursor: pointer; }
.${prefix}-item:hover, .${prefix}-item:focus-visible { outline: none; background-color: color-mix(in srgb, var(--spice-button) 20%, transparent); }
</style>`;
        menu.addEventListener("keydown", (e) => {
          const list = items();
          const i = list.indexOf(document.activeElement);
          const next = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: list.length - 1 }[e.key];
          if (next !== void 0) {
            e.preventDefault();
            list[(next + list.length) % list.length]?.focus();
          } else if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (i !== -1) activate(i);
          } else if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            hide({ refocus: true });
          } else if (e.key === "Tab") hide();
        });
        menu.addEventListener("click", (e) => {
          const item = e.target.closest(`.${prefix}-item`);
          if (item) activate(items().indexOf(item));
        });
        document.body.append(menu);
      }
      function show(at, keyboard) {
        build();
        for (const item of items()) item.remove();
        for (const entry of reg.entries) {
          const item = document.createElement("button");
          item.type = "button";
          item.className = `${prefix}-item`;
          item.setAttribute("role", "menuitem");
          item.dataset.entry = entry.id;
          item.textContent = entry.name;
          menu.append(item);
        }
        anchor = at ?? null;
        menu.hidden = false;
        place();
        const outside = (e) => !menu.contains(e.target) && !anchor?.contains(e.target) && hide();
        const close = () => hide();
        document.addEventListener("pointerdown", outside, true);
        document.addEventListener("scroll", close, true);
        window.addEventListener("blur", close);
        window.addEventListener("resize", close);
        detach = () => {
          document.removeEventListener("pointerdown", outside, true);
          document.removeEventListener("scroll", close, true);
          window.removeEventListener("blur", close);
          window.removeEventListener("resize", close);
        };
        if (keyboard) items()[0]?.focus({ preventScroll: true });
      }
      function place() {
        const r = anchor?.getBoundingClientRect() ?? { right: innerWidth - GAP, bottom: GAP };
        const { width, height } = menu.getBoundingClientRect();
        const left = Math.min(Math.max(r.right - width, GAP), Math.max(GAP, innerWidth - GAP - width));
        const top = Math.min(Math.max(r.bottom + GAP, GAP), Math.max(GAP, innerHeight - GAP - height));
        menu.style.left = `${left}px`;
        menu.style.top = `${top}px`;
      }
      function hide({ refocus = false } = {}) {
        if (!menu || menu.hidden) return;
        menu.hidden = true;
        detach?.();
        detach = null;
        if (refocus && anchor?.isConnected) anchor.focus({ preventScroll: true });
      }
      hideMenu = hide;
      function activate(i) {
        const entry = reg.entries[i];
        hide();
        if (entry) setTimeout(() => entry.open(), 0);
      }
      return reg;
    }
    const found = window[key];
    let registry = null;
    let role;
    if (found?.protocol === PROTOCOL) {
      registry = found;
      role = "member";
    } else if (found) role = `own button (protocol ${found.protocol})`;
    else {
      registry = window[key] = ownerRegistry();
      role = "owner";
    }
    registry?.register(self);
    function ensureButton() {
      if (button || role === "member") return button;
      if (!createButton && !window.Spicetify?.Topbar?.Button) return null;
      try {
        if (registry) {
          button = makeButton(self.name, ENTRY_ICON, () => registry.click(button?.element));
          registry.refresh();
        } else button = makeButton(self.name, ENTRY_ICON, () => self.open());
      } catch (e) {
        errors.push(`Topbar: ${e?.message || e}`);
      }
      return button;
    }
    return {
      role,
      registry,
      errors,
      ensureButton,
      get button() {
        return button;
      },
      status: () => ({
        protocol: registry?.protocol ?? found?.protocol ?? PROTOCOL,
        role,
        owner: registry?.owner ?? null,
        entries: registry ? registry.entries.map((e) => e.id) : [self.id]
      }),
      // Test instances only: the live menu and registry stay for the page's lifetime.
      dispose() {
        hideMenu();
        document.getElementById(`${prefix}-menu`)?.remove();
        button?.element?.remove();
        if (role === "owner" && window[key] === registry) delete window[key];
      }
    };
  }
  function menuItemUsable() {
    const component = api("ReactComponent")?.MenuItem;
    if (!component || !["function", "object"].includes(typeof component)) return true;
    if (!menuItemVerdicts.has(component)) {
      const fn = typeof component === "function" ? component : component.render ?? component.type?.render ?? component.type;
      let source = "";
      try {
        source = Function.prototype.toString.call(fn);
      } catch {
      }
      menuItemVerdicts.set(component, !(source.includes("forceV2LeadingIcon") && !source.includes("aria-describedby")));
    }
    return menuItemVerdicts.get(component);
  }
  var MENU_ENTRY = "profile menu";
  var entryText = (text = startup.entry, usable = menuItemUsable()) => text && (usable ? text : text.replace(MENU_ENTRY, `${MENU_ENTRY} (hidden while Spicetify's MenuItem is broken)`));
  async function registerSpicetifyEntries() {
    const entries = await Promise.all([registerMenuEntry(), registerTopbarEntry()]);
    return entries.filter(Boolean).join(" + ") || null;
  }
  async function registerMenuEntry() {
    if (!api("Menu")?.Item) return null;
    for (let waited = 0; !window.Spicetify?.ReactJSX?.jsx && waited < 15e3; waited += 250) await sleep(250);
    if (!window.Spicetify?.ReactJSX?.jsx) {
      startup.entryErrors.push("Menu: Spicetify.ReactJSX not ready after 15 s");
      return null;
    }
    try {
      const item = new Spicetify.Menu.Item(ENTRY_LABEL, false, openFromEntry, ENTRY_ICON);
      const base = item.shouldAdd;
      item.shouldAdd = (...a) => menuItemUsable() && base(...a);
      item.register();
      window[`__${P}`].menuItem = item;
      menuRegistered = true;
      return MENU_ENTRY;
    } catch (e) {
      startup.entryErrors.push(`Menu: ${e?.message || e}`);
      return null;
    }
  }
  async function registerTopbarEntry() {
    if (shared.role === "member") return `shared top-bar button (owner: ${shared.registry.owner})`;
    for (let waited = 0; !api("Topbar")?.Button && waited < 15e3; waited += 250) await sleep(250);
    if (!api("Topbar")?.Button) return null;
    if (!shared.ensureButton()) {
      startup.entryErrors.push(...shared.errors);
      return null;
    }
    window[`__${P}`].topbarButton = shared.button;
    for (let waited = 0; waited < 4e3; waited += 250) {
      if (shared.button.element?.isConnected) return shared.role === "owner" ? OWNER_BUTTON_ENTRY : "top bar button";
      await sleep(250);
    }
    startup.entryErrors.push("Topbar: button created, not on screen yet (Spicetify hasn't found its top bar)");
    return null;
  }

  // src/shared/report.js
  var tagIssue = (issue) => String(issue).includes("#") ? String(issue) : `#${issue}`;
  function createResults() {
    const results = [];
    const check = (issue, name, pass, detail = "") => results.push({ id: results.length + 1, issue: tagIssue(issue), check: name, pass: !!pass, detail: String(detail) });
    const skip = (issue, name, reason) => results.push({ id: results.length + 1, issue: tagIssue(issue), check: name, pass: null, skipped: reason, detail: "" });
    return { results, check, skip };
  }
  function summarise(results) {
    const failed = results.filter((r) => r.pass === false).length;
    const skipped = results.filter((r) => r.pass === null).length;
    const passed = results.length - failed - skipped;
    return `${passed}/${results.length - skipped} passed${skipped ? `, ${skipped} skipped` : ""}${failed ? `, ${failed} FAILED` : ""}`;
  }
  function reportLines(tag, report) {
    const oneLine = (text) => String(text).replace(/\s*\n\s*/g, " ⏎ ");
    return [
      `[${tag}] self-test: ${report.summary}`,
      ...report.results.filter((r) => r.pass === false).map((r) => `  ✗ ${r.id} ${r.issue} ${r.check} — ${oneLine(r.detail)}`)
    ];
  }
  async function printReport(tag, lines, report, { full = false } = {}) {
    console.log(lines.join("\n"));
    const copied = !!await writeClipboard(full ? JSON.stringify(report, null, 2) : lines.join("\n"));
    if (!copied) console.warn(`[${tag}] Couldn't copy the report: it's the return value.`);
  }

  // src/shared/selftest.js
  var RED = "#ff0000";
  var GREEN = "#00ff00";
  var BLUE = "#0000ff";
  var PROBE = "#123456";
  var tick = () => new Promise((r) => setTimeout(r, 0));
  var custom = (id, color) => ({ id, kind: "custom", color });
  var theme = (id) => ({ id, kind: "theme" });
  var styleText = () => document.getElementById(`${P}-style`)?.textContent ?? null;
  var computedHex = (el, prop) => el ? toHex(getComputedStyle(el)[prop]) : null;
  async function waitFor(cond, timeout = 1e3) {
    const end = performance.now() + timeout;
    while (!cond() && performance.now() < end) await sleep(10);
    return cond();
  }
  async function withoutTransitions(elements, fn) {
    const before = elements.map((el) => [el, el.getAttribute("style")]);
    for (const el of elements) el.style.setProperty("transition", "none", "important");
    try {
      return await fn();
    } finally {
      for (const [el, style] of before) style === null ? el.removeAttribute("style") : el.setAttribute("style", style);
    }
  }
  var BAR_FILES = [FILE, "gradientBars.js"];
  var fileOf2 = (src) => src?.split(/[?#]/)[0].split("/").pop() ?? null;
  var FORWARDER_ATTR = "data-gradient-bars-forwarder";
  var scriptTags = () => document.querySelectorAll("script[src]");
  var loadedCopies = (scripts = scriptTags()) => [...scripts].filter((el) => !el.hasAttribute(FORWARDER_ATTR)).map((el) => el.src).filter((src) => BAR_FILES.includes(fileOf2(src)));
  var forwarders = (scripts = scriptTags()) => [...scripts].filter((el) => el.hasAttribute(FORWARDER_ATTR)).map((el) => el.src);
  var sameFileCopies = (copies = loadedCopies()) => copies.filter((src) => fileOf2(src) === fileOf2(SOURCE ?? FILE));
  var fileName = () => fileOf2(SOURCE ?? FILE);
  function copiesDetail(copies) {
    const own = sameFileCopies(copies);
    const others = copies.filter((src) => !own.includes(src));
    return [own[0], ...others.map((src) => `also ${src}, one of them skipped by the conflict rule`)].join("; ");
  }
  function checkHoverSettings(check) {
    const base = { ...defaultSettings(), gradient: true, stops: [custom("s1", RED), custom("s2", BLUE)] };
    const legacy = { ...base };
    delete legacy.hover;
    const warnings = [];
    const warn = console.warn;
    console.warn = (...args) => warnings.push(args.join(" "));
    let loaded;
    try {
      loaded = loadSettings(JSON.stringify(legacy));
    } finally {
      console.warn = warn;
    }
    check(
      HOVER_ISSUE,
      'Stored settings without "hover" (from before this option) load as "none", no warning',
      loaded.hover === "none" && loaded.stops.length === 2 && !warnings.length,
      `${loaded.hover}, ${warnings.length} warning(s)`
    );
    const trips = HOVER_MODES.map((hover2) => [hover2, validateSettings(JSON.parse(JSON.stringify({ ...base, hover: hover2 })))?.hover]);
    const others = ["sparkle", "", null, 1, "glow"].filter((value) => !HOVER_MODES.includes(value));
    const accepted = others.filter((value) => validateSettings({ ...base, hover: value }) !== null);
    check(
      HOVER_ISSUE,
      `Every hover option (${HOVER_MODES.join(", ")}) round-trips through storage; anything else is invalid settings`,
      trips.every(([hover2, back]) => hover2 === back) && !accepted.length,
      `${trips.map(([hover2, back]) => `${hover2} → ${back}`).join(", ")}; ${accepted.length} of ${others.length} other values accepted`
    );
    const current = { ...base, hover: HOVER_MODES[HOVER_MODES.length - 1] };
    const { version, hover, ...saved } = structuredClone(base);
    const own = presetSettings({ id: "p1", name: "Mine", settings: saved }, current);
    const builtIn = presetSettings(BUILT_IN_PRESETS[0], current);
    const stored = loadPresets(JSON.stringify({ version: 1, presets: [{ id: "p1", name: "Mine", settings: { ...saved, hover: "brighten" } }] }));
    check(
      HOVER_ISSUE,
      "Presets don't store the hover effect; applying a built-in or an own preset keeps the current one",
      builtIn.hover === current.hover && own.hover === current.hover && stored.length === 1 && !("hover" in stored[0].settings),
      `built-in → ${builtIn.hover}, own → ${own.hover}, stored keys ${stored[0] ? Object.keys(stored[0].settings).join(",") : "none"} (current ${current.hover})`
    );
    const code = encodeCode(current);
    const body = atob(code.slice(code.indexOf(":") + 1).replace(/-/g, "+").replace(/_/g, "/"));
    const decoded = decodeShareCode(code, current)?.settings;
    const intoNone = decodeShareCode(code, { ...current, hover: "none" })?.settings;
    check(
      HOVER_ISSUE,
      "Share codes don't carry the hover effect (format unchanged); importing one keeps the current hover effect",
      code === encodeCode({ ...current, hover: "none" }) && !/hover|"h"/.test(body) && decoded?.hover === current.hover && intoNone?.hover === "none",
      `${code}; imported with ${current.hover} → ${decoded?.hover}, with none → ${intoNone?.hover}`
    );
  }
  function themeRules(el) {
    const own = el?.closest(`.${P}-modal`)?.querySelector("style")?.sheet;
    const found = [];
    const walk = (rules) => {
      for (const rule of rules) {
        if (rule.selectorText?.includes("gradient-bars-")) {
          try {
            if (el.matches(rule.selectorText)) found.push(rule.selectorText);
          } catch {
          }
        }
        if (rule.cssRules) walk(rule.cssRules);
      }
    };
    for (const sheet of document.styleSheets) {
      if (sheet === own) continue;
      try {
        walk(sheet.cssRules);
      } catch {
      }
    }
    return found;
  }
  var themed = (el) => !!el && themeRules(el).length > 0;
  function selectorParts(selector) {
    const parts = [];
    let depth = 0;
    let part = "";
    for (const ch of selector) {
      if (ch === "(") depth++;
      if (ch === ")") depth--;
      if (ch === "," && !depth) {
        parts.push(part.trim());
        part = "";
      } else part += ch;
    }
    parts.push(part.trim());
    return parts;
  }
  function fallbackSpecificity(selector) {
    const start = selector.match(/^[a-z]*:where\(/)?.[0];
    if (!start) return false;
    let depth = 0;
    for (let i = start.length - 1; i < selector.length; i++) {
      if (selector[i] === "(") depth++;
      if (selector[i] === ")" && !--depth) return /^(::[a-z-]+)?$/.test(selector.slice(i + 1));
    }
    return false;
  }
  var LOOK_PROPERTY = /^(background|border|color$|box-shadow|font-weight|outline)/;
  var OWN_LOOK = new RegExp(`\\.${P}-(stop|marker|sv|sv-handle|hue|hue-handle|swatch|chip-swatch|preview|announce)(?![\\w-])`);
  async function checkThemeClasses(check, m) {
    const ISSUE = "gradient-bars#33";
    const expected = {
      "gradient-bars-switch": [m.switchButton],
      "gradient-bars-segments": [...m.root.querySelectorAll('[role="radiogroup"]')],
      "gradient-bars-segment": [...m.root.querySelectorAll('[role="radio"]')],
      "gradient-bars-button": [m.exportButton, m.importButton, m.importApply, m.useThemeButton, m.resetButton, m.minusButton, m.plusButton],
      "gradient-bars-chip": [...m.chips.querySelectorAll("button")],
      "gradient-bars-text-button": [m.undoButton],
      "gradient-bars-icon-button": [m.hexCopy, m.eyedropper].filter(Boolean),
      "gradient-bars-field": [...m.root.querySelectorAll("input")],
      "gradient-bars-popover": [m.menu],
      "gradient-bars-menu-item": [...m.menu.querySelectorAll('[role="menuitem"]')]
    };
    const missing = Object.entries(expected).flatMap(([name, els]) => els.length ? els.filter((el) => !el.classList.contains(name)).map((el) => `${name}: .${el.className}`) : [`${name}: no element`]);
    const controls = [...m.root.querySelectorAll("button, input")].filter((el) => !el.classList.contains(`${P}-stop`));
    const bare = controls.filter((el) => ![...el.classList].some((c) => THEME_CLASSES.includes(c)));
    check(
      ISSUE,
      `Every control (dots aside) carries one of the ${THEME_CLASSES.length} theme classes, the same in every extension`,
      !missing.length && !bare.length && Object.keys(expected).join() === THEME_CLASSES.join(),
      [...missing, ...bare.map((el) => `no theme class: ${el.tagName.toLowerCase()}.${el.className}`)].join("; ") || Object.entries(expected).map(([name, els]) => `${name.replace("gradient-bars-", "")} ${els.length}`).join(", ")
    );
    const rules = [...m.root.querySelector("style")?.sheet?.cssRules ?? []].filter((r) => r.selectorText);
    const loud = rules.filter((r) => r.selectorText.includes("gradient-bars-") && !selectorParts(r.selectorText).every(fallbackSpecificity));
    const lookOutside = rules.filter((r) => !selectorParts(r.selectorText).every(fallbackSpecificity) && !OWN_LOOK.test(r.selectorText) && [...r.style].some((prop) => LOOK_PROPERTY.test(prop)));
    check(
      ISSUE,
      "The fallback look is at most an element type plus :where() (0,0,1), so any theme class rule wins; layout rules set no colours, borders or weights",
      !loud.length && !lookOutside.length,
      [...loud.map((r) => `not :where: ${r.selectorText}`), ...lookOutside.map((r) => `look outside :where: ${r.selectorText} { ${[...r.style].filter((p) => LOOK_PROPERTY.test(p)).join(", ")} }`)].join("; ") || `${rules.filter((r) => selectorParts(r.selectorText).every(fallbackSpecificity)).length} fallback rules`
    );
    const samples = [m.switchButton, m.exportButton, m.chips.querySelector("button"), m.hex, m.root.querySelector('[role="radio"]'), m.duplicateItem].filter((el) => el && !themed(el));
    const probe = document.createElement("style");
    probe.textContent = `${THEME_CLASSES.map((c) => `.${c}`).join(", ")} { background-color: rgb(1, 2, 3); }`;
    const lost = await withoutTransitions(samples, async () => {
      document.head.append(probe);
      const wrong = samples.filter((el) => getComputedStyle(el).backgroundColor !== "rgb(1, 2, 3)").map((el) => `.${el.className}: ${getComputedStyle(el).backgroundColor}`);
      probe.remove();
      for (const el of samples) getComputedStyle(el).backgroundColor;
      return wrong;
    });
    check(
      ISSUE,
      "A theme's plain class rule (.gradient-bars-button …) wins over the fallback on the live controls",
      !lost.length,
      lost.join("; ") || (samples.length ? `${samples.length} controls took the probe colour` : "every sample is styled by the theme")
    );
    const plain = [["Export", m.exportButton], ["a chip", m.chips.querySelector("button")], ["the hex field", m.hex], ["a segment", m.root.querySelector('[role="radio"]')]];
    const fallbackProblems = plain.flatMap(([name, el]) => {
      if (themed(el)) return [];
      const cs = getComputedStyle(el);
      return cs.borderTopWidth === "0px" && cs.borderTopLeftRadius === "4px" ? [] : [`${name}: border ${cs.borderTopWidth}, radius ${cs.borderTopLeftRadius}`];
    });
    const byTheme = plain.filter(([, el]) => themed(el)).map(([name]) => name);
    check(
      ISSUE,
      "Fallback look where no theme styles a control: no outlines, 4 px corners (buttons, chips, fields, segments)",
      !fallbackProblems.length,
      fallbackProblems.join("; ") || (byTheme.length ? `styled by the theme: ${byTheme.join(", ")}` : "all four in the fallback look")
    );
  }
  async function checkHoverRow(check, m, { realClick, press, saveDelay }) {
    const nodes = [...m.hoverButtons];
    const shows = (hover) => settings.hover === hover && m.hoverButtons.every((b, i) => b === nodes[i] && b.isConnected && b.getAttribute("aria-checked") === "true" === (b.dataset.hover === hover) && b.tabIndex === (b.dataset.hover === hover ? 0 : -1));
    const state = () => `hover ${settings.hover}, checked ${m.hoverButtons.filter((b) => b.getAttribute("aria-checked") === "true").map((b) => b.dataset.hover).join() || "none"}, tabindex ${m.hoverButtons.map((b) => b.tabIndex).join()}, focus ${document.activeElement?.dataset?.hover ?? document.activeElement?.className}`;
    const style = () => document.getElementById(`${P}-style`)?.textContent ?? "";
    check(
      HOVER_ISSUE,
      `Hover row: a radiogroup of ${HOVER_MODES.map((h) => HOVER_LABELS[h]).join(", ")}, labelled "Hover"; plain buttons, no <select>`,
      m.hoverOptions.getAttribute("role") === "radiogroup" && m.hoverOptions.getAttribute("aria-labelledby") === `${P}-hover-label` && m.root.querySelector(`#${P}-hover-label`)?.textContent === "Hover" && m.hoverButtons.map((b) => b.textContent).join() === HOVER_MODES.map((h) => HOVER_LABELS[h]).join() && m.hoverButtons.every((b) => b.tagName === "BUTTON" && b.getAttribute("role") === "radio") && !m.hover.querySelector("select"),
      state()
    );
    const clicks = [];
    for (const hover of [...HOVER_MODES.slice(1), HOVER_MODES[0]]) {
      realClick(m.hoverButtons[HOVER_MODES.indexOf(hover)]);
      const live = hover === "none" ? !style().includes(":hover") : style().includes(":hover");
      clicks.push(`${hover}${shows(hover) && live ? "" : ` (expected ${hover}, stylesheet ${live ? "ok" : "wrong"})`}`);
    }
    check(
      HOVER_ISSUE,
      "Clicking each hover option applies it at once (:hover rules only when it isn't None), the row updated in place",
      !clicks.some((c) => c.includes("expected")),
      clicks.join(", ")
    );
    m.hoverButtons[0].focus();
    const last = HOVER_MODES.length - 1;
    const keys = [];
    for (const [key, index] of [["ArrowRight", 1], ["End", last], ["Home", 0], ["ArrowLeft", last], ["ArrowRight", 0]]) {
      press(document.activeElement, key);
      const want = HOVER_MODES[index];
      keys.push(`${key} → ${settings.hover}${shows(want) && document.activeElement === m.hoverButtons[index] ? "" : ` (expected ${want} focused)`}`);
    }
    const altKept = press(document.activeElement, "ArrowRight", { altKey: true });
    keys.push(`Alt+→ → ${settings.hover}${settings.hover === HOVER_MODES[0] && altKept ? "" : " (expected no change)"}`);
    check(
      HOVER_ISSUE,
      "Hover keyboard: →, End, Home and ← (wrapping) change the option and move focus; Alt+→ doesn't",
      !keys.some((k) => k.includes("expected")),
      keys.join(", ")
    );
    realClick(m.hoverButtons[last]);
    await sleep(saveDelay + 100);
    const stored = JSON.parse(Spicetify.LocalStorage.get(settingsKey()) ?? "{}").hover;
    realClick(m.hoverButtons[0]);
    check(HOVER_ISSUE, "The chosen hover option is saved", stored === HOVER_MODES[last], `stored ${stored}`);
  }
  function checkEntryText(check) {
    const ISSUE = "gradient-bars#6";
    const sample = "right-click on the bar + profile menu + top bar button";
    const usable = entryText(sample, true);
    const broken = entryText(sample, false);
    check(
      ISSUE,
      'Entry text says "hidden" exactly when MenuItem is broken (both cases)',
      usable === sample && broken.includes("profile menu (hidden") && entryText(null, false) === null,
      `${usable} | ${broken}`
    );
    const live = entryText() ?? "";
    check(
      ISSUE,
      'status().entry says "hidden" only while menuItemUsable() is false',
      live.includes("hidden") === (menuRegistered && !menuItemUsable()),
      `${live || "none"} (usable: ${menuItemUsable()}, registered: ${menuRegistered})`
    );
  }
  function checkDuplicateGuard(check) {
    const ISSUE = "gradient-bars#15";
    const local = { copy: P, source: `https://xpui.app.spotify.com/extensions/${FILE}`, via: null };
    const cdn = { copy: P, source: `https://cdn.jsdelivr.net/gh/VoidCrowned/spicetify-gradient-bars@main/dist/${FILE}?time=1`, via: null };
    const forwarded = { ...cdn, via: "forwarder" };
    const gb = { copy: "gb", source: "https://xpui.app.spotify.com/extensions/gradientBars.js", via: null };
    const older = { older: true };
    const trial = (first, second) => {
      const registry = {};
      const globals = {};
      const warnings = [];
      const warn = (message) => warnings.push(message);
      let firstRuns = true;
      if (first.older) globals[`__${P}`] = { version: "older" };
      else {
        firstRuns = claimBar({ id: P, ...first, version: "1", registry, globals, warn });
        globals[`__${P}`] = { version: "1", copy: first.copy };
      }
      const secondRuns = claimBar({ id: P, ...second, version: "2", registry, globals, warn });
      const entry = registry[P];
      const ok = firstRuns && !secondRuns && warnings.length === 1 && entry.skipped.length === 1 && entry.skipped[0].warnings === 1;
      return { ok, entry, detail: warnings.join(" | ") || "no warning" };
    };
    const twice = [
      ["a local file, then jsDelivr", local, cdn, "local file", "jsDelivr"],
      ["jsDelivr, then a local file", cdn, local, "jsDelivr", "local file"],
      ["the old-repo forwarder, then Gradient Bars", forwarded, gb, "old-repo forwarder", "local file"],
      ["Gradient Bars, then the old-repo forwarder", gb, forwarded, "local file", "old-repo forwarder"]
    ];
    for (const [order, first, second, activeFrom, skippedFrom] of twice) {
      const t = trial(first, second);
      check(
        ISSUE,
        `Duplicate guard, ${order}: the second copy skips with one warning naming both origins`,
        t.ok && t.entry.active.from === activeFrom && t.entry.skipped[0].from === skippedFrom && t.detail.includes(`(${activeFrom})`) && t.detail.includes(`(${skippedFrom})`),
        t.detail
      );
    }
    for (const [what, second] of [["the standalone file", local], ["Gradient Bars", gb]]) {
      const t = trial(older, second);
      check(
        ISSUE,
        `Duplicate guard: with an older copy running (only window.__${P}), ${what} skips with one warning`,
        t.ok && t.entry.active.older === true,
        t.detail
      );
    }
    const tag = (src, forwarder) => {
      const el = document.createElement("script");
      el.src = src;
      if (forwarder) el.setAttribute(FORWARDER_ATTR, "");
      return el;
    };
    const tags = [tag(`https://cdn.jsdelivr.net/gh/VoidCrowned/old-repo@main/${FILE}?time=1`, true), tag(cdn.source, false)];
    check(
      ISSUE,
      "A forwarder's own <script> isn't counted as a copy",
      loadedCopies(tags).length === 1 && loadedCopies(tags)[0] === cdn.source && forwarders(tags).length === 1,
      `copies: ${loadedCopies(tags).join(", ")}; forwarders: ${forwarders(tags).join(", ")}`
    );
    const from = copyStatus().from;
    check(
      ISSUE,
      "This copy knows where it was loaded from (status().copy.from)",
      ["local file", "jsDelivr", "old-repo forwarder"].includes(from),
      `${from}: ${SOURCE ?? "no source"}`
    );
  }
  function spicetifyVersion() {
    return window.Spicetify?.Config?.version ?? "unknown";
  }
  function otherFixes() {
    const fixes = window.__fixes?.fixes;
    return Array.isArray(fixes) ? Object.fromEntries(fixes.map((fix) => [fix?.id, fix?.state])) : null;
  }
  function closeOpenModal() {
    if (modal) {
      Spicetify.PopupModal.hide();
      closeModal(modal);
    }
  }
  function saveTestState() {
    flushSettings();
    const realKeys = () => [STORAGE_KEY, PRESETS_KEY].map((key) => Spicetify.LocalStorage.get(key));
    const realBefore = realKeys();
    useTestKeys(true);
    const savedSettings = structuredClone(settings);
    const savedPresets = structuredClone(presets);
    const style = document.documentElement.style;
    const savedButton = [style.getPropertyValue("--spice-button"), style.getPropertyPriority("--spice-button")];
    let probe = null;
    const guard = new MutationObserver(() => {
      if (probe && style.getPropertyValue("--spice-button").trim() !== probe) style.setProperty("--spice-button", probe, "important");
    });
    const rootStyle = {
      setProperty(name, value, priority) {
        if (name === "--spice-button") {
          probe = value;
          guard.observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
        }
        style.setProperty(name, value, priority);
      }
    };
    const restoreButton = () => {
      probe = null;
      guard.disconnect();
      if (savedButton[0]) style.setProperty("--spice-button", savedButton[0], savedButton[1]);
      else style.removeProperty("--spice-button");
    };
    const restore = () => {
      closeOpenModal();
      restoreButton();
      cancelSave();
      setSettings(savedSettings);
      settingsReplaced();
      applyCss();
      setPresets(savedPresets);
      useTestKeys(false);
    };
    const checkRealKeys = (check) => {
      const after = realKeys();
      const changed = [STORAGE_KEY, PRESETS_KEY].filter((key, i) => after[i] !== realBefore[i]);
      const left = Object.values(TEST_KEYS).filter((key) => Spicetify.LocalStorage.get(key) != null);
      check(
        "gradient-bars#13",
        "The real settings and presets keys are byte-identical before and after the run; the self-test keys are gone",
        !changed.length && !left.length,
        changed.length || left.length ? [changed.length && `changed: ${changed.join(", ")}`, left.length && `left: ${left.join(", ")}`].filter(Boolean).join("; ") : `${STORAGE_KEY} ${realBefore[0]?.length ?? "absent"}, ${PRESETS_KEY} ${realBefore[1]?.length ?? "absent"} characters, unchanged`
      );
    };
    return { rootStyle, restoreButton, restore, checkRealKeys };
  }
  var selfTestRunning = false;
  async function runSelfTest(options = {}, suite) {
    if (selfTestRunning) return console.warn(`[${P}] The self-test is already running.`);
    selfTestRunning = true;
    const { results, check, skip } = createResults();
    let environment2 = null;
    try {
      environment2 = await suite({ check, skip });
    } finally {
      selfTestRunning = false;
    }
    const report = { summary: summarise(results), environment: environment2, results };
    if (!options.quiet) await printReport(P, reportLines(P, report), report, options);
    return report;
  }
  function outline(el, depth = 0, maxDepth = 3, { encore = true } = {}) {
    if (!el || depth > maxDepth) return [];
    const testid = el.dataset?.testid ? `[data-testid="${el.dataset.testid}"]` : "";
    const encoreId = encore && el.dataset?.encoreId ? `[data-encore-id="${el.dataset.encoreId}"]` : "";
    const cls = [...el.classList ?? []].map((c) => `.${c}`).join("");
    const line = `${"  ".repeat(depth)}${el.tagName.toLowerCase()}${testid}${encoreId}${cls}`;
    return [line, ...[...el.children].flatMap((c) => outline(c, depth + 1, maxDepth, { encore }))];
  }
  function lintCss(css, { whole = () => [], rule = () => [], declaration = () => null }) {
    const problems = [];
    if (/!important/i.test(css)) problems.push("!important");
    problems.push(...whole(css));
    for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      const sel = selector.trim();
      problems.push(...rule(sel));
      for (const decl of body.split(";")) {
        const [prop, ...rest] = decl.split(":");
        const problem = declaration(sel, prop.trim(), rest.join(":").trim());
        if (problem) problems.push(problem);
      }
    }
    return problems;
  }

  // src/gpb/diagnostics.js
  function domProbe() {
    const all = (sel) => document.querySelectorAll(sel).length;
    const wrapper = document.querySelector(SCOPE) ?? document.querySelector('[data-testid="progress-bar"]')?.closest('[class*="playback"], [data-testid]')?.parentElement;
    return {
      scope: all(SCOPE),
      fill: all(`${SCOPE} ${FILL}`),
      handle: all(`${SCOPE} ${HANDLE}`),
      progressBars: all(".progress-bar, [data-testid='progress-bar']"),
      fillsAnywhere: all(FILL),
      songBarOutline: outline(wrapper, 0, 7, { encore: false }).join("\n") || "no progress bar found"
    };
  }
  function statusReport() {
    const report = {
      version: VERSION,
      copy: copyStatus(),
      // which copy runs this bar: the standalone file or Gradient Bars
      phase: startup.phase,
      waitingFor: startup.waitingFor,
      entry: entryText(),
      entryErrors: startup.entryErrors,
      error: startup.error,
      spotify: window.Spicetify?.Platform?.version ?? null,
      spicetify: spicetifyVersion(),
      // GPB #55
      apis: Object.fromEntries(["LocalStorage", "PopupModal", "Player", "Menu", "Topbar", "ReactJSX"].map((n) => [n, !!api(n)])),
      menu: { registered: menuRegistered, menuItemUsable: menuItemUsable() },
      topbar: { created: !!shared?.button, connected: !!shared?.button?.element?.isConnected },
      shared: shared?.status() ?? null,
      // GPB #58
      page: location.href,
      dom: domProbe()
    };
    console.log(`[gpb] ${report.phase}${report.entry ? `, entry: ${report.entry}` : ""}`);
    return report;
  }

  // src/gpb/checks.js
  async function checkSharedEntry(check) {
    const st = statusReport();
    const role = shared?.role ?? "none";
    check(
      58,
      "status() reports shared next to topbar",
      !!st.shared && ["protocol", "role", "owner", "entries"].every((k) => k in st.shared) && !!st.topbar && "created" in st.topbar,
      JSON.stringify({ topbar: st.topbar, shared: st.shared })
    );
    let hashOk = false;
    let hashDetail;
    try {
      const block = Function.prototype.toString.call(joinGradientBars);
      const digest = await sha256(block);
      hashOk = digest === SHARED_ENTRY_SHA256;
      hashDetail = hashOk ? `${digest.slice(0, 16)}…, ${block.length} characters` : `${digest} — expected ${SHARED_ENTRY_SHA256}`;
    } catch (e) {
      hashDetail = `not measured: ${e?.message || e}`;
    }
    check(
      58,
      "Shared entry block unchanged: its SHA-256 (without SELF) is the one in SHARED_ENTRY_SHA256, as in GCB",
      hashOk || hashDetail.startsWith("not measured"),
      hashDetail
    );
    const reg = window.__gradientBars;
    if (role.startsWith("own button")) check(58, "Live registry: protocol 1, our entry exactly once, sorted by name", true, `not ours to check: ${role}`);
    else {
      const names = reg?.entries.map((e) => e.name) ?? [];
      check(
        58,
        "Live registry: protocol 1, our entry exactly once, sorted by name",
        reg?.protocol === 1 && reg.entries.filter((e) => e.id === SELF.id).length === 1 && names.join("|") === [...names].sort((a2, b2) => a2.localeCompare(b2)).join("|") && shared.registry === reg,
        `owner ${reg?.owner}, entries ${reg?.entries.map((e) => e.id).join(", ")}`
      );
    }
    const gcb = window.__gcb;
    if (!gcb) check(58, "With Gradient Connect Bar: exactly one top-bar button, the owner's", true, "not applicable: Gradient Connect Bar isn't running");
    else {
      const created = { gpb: !!st.topbar?.created, gcb: !!gcb.status?.().topbar?.created };
      check(
        58,
        "With Gradient Connect Bar: exactly one top-bar button, the owner's",
        Object.values(created).filter(Boolean).length === 1 && !!created[reg?.owner],
        `owner ${reg?.owner}; created ${JSON.stringify(created)}`
      );
    }
    if (role === "owner" && reg?.entries.length === 1 && shared.button?.element?.isConnected) {
      (shared.button.button ?? shared.button.element).dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
      const opened2 = !!modal?.root.isConnected;
      const menuShown = !document.getElementById("gradient-bars-menu")?.hidden && !!document.getElementById("gradient-bars-menu");
      if (modal) {
        Spicetify.PopupModal.hide();
        closeModal(modal);
      }
      check(
        58,
        "Alone: the live top-bar button ('Gradient Progress Bar') opens the settings directly, no menu",
        opened2 && !menuShown && shared.button.label === "Gradient Progress Bar",
        `opened ${opened2}, menu ${menuShown}, label "${shared.button.label}"`
      );
    } else
      check(
        58,
        "Alone: the live top-bar button ('Gradient Progress Bar') opens the settings directly, no menu",
        true,
        `not applicable: ${role}, ${reg?.entries.length ?? 0} entries, button ${shared?.button?.element?.isConnected ? "on screen" : "not on screen"}`
      );
    const KEY = "__gradientBarsSelfTest";
    const OTHER_KEY = "__gradientBarsSelfTestOther";
    const PREFIX = "gradient-bars-selftest";
    const liveBefore = window.__gradientBars;
    const liveEntries = liveBefore?.entries.map((e) => e.id).join();
    const opened = [];
    const buttons = [];
    const fakeButton = (label, icon, onClick) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = `${PREFIX}-anchor`;
      el.textContent = "♪";
      Object.assign(el.style, { position: "fixed", top: "12px", right: "60px", width: "32px", height: "32px", zIndex: "99999" });
      el.addEventListener("click", () => onClick());
      document.body.append(el);
      const fake = { element: el, label, icon };
      buttons.push(fake);
      return fake;
    };
    const entry = (id, name) => ({ id: `${id}-selftest`, name, open: () => opened.push(id) });
    const clickAt = (el, keyboard = false) => el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: keyboard ? 0 : 1 }));
    const key = (el, k) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
    const menuEl = () => document.getElementById(`${PREFIX}-menu`);
    const shown = () => !!menuEl() && !menuEl().hidden;
    const items = () => [...menuEl()?.querySelectorAll(`.${PREFIX}-item`) ?? []];
    let a, b, c;
    try {
      a = joinGradientBars({ self: entry("gpb", "Gradient Progress Bar"), key: KEY, prefix: PREFIX, createButton: fakeButton });
      a.ensureButton();
      const anchor = a.button?.element;
      clickAt(anchor);
      check(
        58,
        "Protocol test instance, one entry: the owner's button opens it directly (no menu), labelled with its name",
        a.role === "owner" && window[KEY]?.protocol === 1 && opened.join() === "gpb" && !shown() && a.button.label === "Gradient Progress Bar",
        `role ${a.role}, opened ${opened.join() || "nothing"}, menu ${shown() ? "shown" : "none"}, label "${a.button?.label}"`
      );
      b = joinGradientBars({ self: entry("gcb", "Gradient Connect Bar"), key: KEY, prefix: PREFIX, createButton: fakeButton });
      const memberButton = b.ensureButton();
      opened.length = 0;
      clickAt(anchor);
      const names = items().map((el) => el.textContent).join(", ");
      const r = anchor.getBoundingClientRect();
      const mr = menuEl()?.getBoundingClientRect();
      const roles = menuEl()?.getAttribute("role") === "menu" && items().every((el) => el.getAttribute("role") === "menuitem");
      check(
        58,
        "Two entries: one button only ('Gradient bars'); a click shows the menu with both, in name order, 8 px below the button, right edges aligned",
        b.role === "member" && !memberButton && buttons.length === 1 && a.button.label === "Gradient bars" && shown() && roles && names === "Gradient Connect Bar, Gradient Progress Bar" && !opened.length && document.activeElement !== items()[0] && Math.abs(mr.top - (r.bottom + 8)) <= 1 && Math.abs(mr.right - r.right) <= 1 && menuEl().parentElement === document.body,
        `member ${b.role}, buttons ${buttons.length}, label "${a.button.label}", items ${names}; menu ${mr ? `${mr.left.toFixed(0)},${mr.top.toFixed(0)}–${mr.right.toFixed(0)}` : "none"}, button bottom ${r.bottom.toFixed(0)}, right ${r.right.toFixed(0)}`
      );
      const steps = [];
      const step = (label, ok) => steps.push(`${label}${ok ? "" : " ✗"}`);
      document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true }));
      step("outside pointerdown closes", !shown());
      anchor.focus();
      clickAt(anchor, true);
      const list = items();
      step("keyboard open focuses the first item", shown() && document.activeElement === list[0]);
      key(document.activeElement, "ArrowDown");
      step("↓", document.activeElement === list[1]);
      key(document.activeElement, "ArrowDown");
      step("↓ wraps", document.activeElement === list[0]);
      key(document.activeElement, "ArrowUp");
      step("↑ wraps", document.activeElement === list[1]);
      key(document.activeElement, "Home");
      step("Home", document.activeElement === list[0]);
      key(document.activeElement, "End");
      step("End", document.activeElement === list[1]);
      key(document.activeElement, "Escape");
      step("Escape closes and refocuses the button", !shown() && document.activeElement === anchor);
      clickAt(anchor, true);
      key(document.activeElement, "Tab");
      step("Tab closes", !shown());
      clickAt(anchor);
      window.dispatchEvent(new Event("blur"));
      step("window blur closes", !shown());
      clickAt(anchor);
      window.dispatchEvent(new Event("resize"));
      step("resize closes", !shown());
      clickAt(anchor);
      clickAt(anchor);
      step("a second click on the button closes", !shown());
      check(
        58,
        "Menu keyboard and closing: first item focused from the keyboard, ↑/↓ wrap, Home/End, Escape, Tab, outside pointerdown, blur, resize",
        !steps.some((x) => x.endsWith("✗")),
        steps.join("; ")
      );
      opened.length = 0;
      clickAt(anchor);
      const second = items()[1];
      second.click();
      const hiddenFirst = !shown() && !opened.length && second.isConnected;
      await tick();
      const thenOpened = opened.join();
      anchor.focus();
      clickAt(anchor, true);
      key(document.activeElement, "Enter");
      const enterHidden = !shown() && opened.length === 1;
      await tick();
      check(
        58,
        "Activating an item hides the menu first, then opens that entry in the next task (click and Enter)",
        hiddenFirst && thenOpened === "gpb" && enterHidden && opened.join() === "gpb,gcb",
        `hidden first ${hiddenFirst}, then opened ${thenOpened}; Enter: hidden first ${enterHidden}, opened ${opened.join()}`
      );
      window[OTHER_KEY] = { protocol: 2, entries: [] };
      c = joinGradientBars({ self: entry("gpb", "Gradient Progress Bar"), key: OTHER_KEY, prefix: `${PREFIX}-other`, createButton: fakeButton });
      c.ensureButton();
      opened.length = 0;
      clickAt(c.button.element);
      check(
        58,
        "Another protocol: own button path, its own label, opens directly, the foreign registry untouched",
        c.role === "own button (protocol 2)" && !c.registry && c.button?.label === "Gradient Progress Bar" && opened.join() === "gpb" && JSON.stringify(window[OTHER_KEY]) === JSON.stringify({ protocol: 2, entries: [] }) && c.status().role === "own button (protocol 2)",
        `role ${c.role}, label "${c.button?.label}", opened ${opened.join()}, registry ${JSON.stringify(window[OTHER_KEY])}`
      );
    } catch (e) {
      check(58, "Protocol test instance ran", false, e?.stack || e);
    } finally {
      a?.dispose();
      b?.dispose();
      c?.dispose();
      delete window[KEY];
      delete window[OTHER_KEY];
      for (const fake of buttons) fake.element.remove();
    }
    check(
      58,
      "The live registry is untouched by the test instance; nothing of the test instance is left",
      window.__gradientBars === liveBefore && window.__gradientBars?.entries.map((e) => e.id).join() === liveEntries && !(KEY in window) && !(OTHER_KEY in window) && !document.querySelector(`[id^="${PREFIX}"], [class^="${PREFIX}"]`),
      `live entries ${window.__gradientBars?.entries.map((e) => e.id).join() ?? "none"}`
    );
  }
  async function checkEntryIcon(check) {
    check(
      44,
      "Entry icon: currentColor, 16 × 16 viewBox, no id= and no <defs>",
      ENTRY_ICON.includes("currentColor") && ENTRY_ICON.includes('viewBox="0 0 16 16"') && !ENTRY_ICON.includes("id=") && !ENTRY_ICON.includes("<defs"),
      `${ENTRY_ICON.length} characters`
    );
    const px = (svg2) => {
      const m = svg2?.getScreenCTM?.();
      return m ? [16 * Math.hypot(m.a, m.b), 16 * Math.hypot(m.c, m.d)] : null;
    };
    const size = (svg2) => px(svg2)?.map((n) => n.toFixed(1)).join(" × ").concat(" px") ?? "not rendered";
    const is16 = (svg2) => !!px(svg2)?.every((n) => Math.abs(n - 16) <= 1);
    const button = shared?.button?.element ?? [...document.querySelectorAll("button[aria-label]")].find((el) => ["Gradient bars", "Gradient Connect Bar"].includes(el.getAttribute("aria-label")));
    const svg = button?.querySelector("svg");
    if (svg) {
      const fill = getComputedStyle(svg).fill;
      const colour = getComputedStyle(button).color;
      const sameColour = fill === colour || String(parseRgb(fill)) === String(parseRgb(colour));
      const box = (el) => {
        const r = el.getBoundingClientRect();
        return [r.width, r.height];
      };
      const own = box(svg);
      const bar = button.closest("header, nav, [class*='topBar'], [class*='globalNav']") ?? button.parentElement?.parentElement;
      const others = [...bar?.querySelectorAll("button svg") ?? []].filter((el) => !button.contains(el) && !el.parentElement?.closest("svg")).map(box).filter(([w, h]) => w > 0 && h > 0 && w <= 32 && h <= 32);
      const near = (a, b) => a.every((n, i) => Math.abs(n - b[i]) <= 1);
      const fits = near(own, [16, 16]) || others.length > 0 && others.filter((o) => near(own, o)).length * 2 >= others.length;
      const sizes = [...new Set(others.map(([w, h]) => `${w.toFixed(0)}×${h.toFixed(0)}`))].join(", ") || "none found";
      check(
        44,
        "Top-bar icon renders at 16 × 16 px and takes the button's colour",
        fits && sameColour,
        `${own.map((n) => n.toFixed(1)).join(" × ")} px (CSS ${getComputedStyle(svg).width} × ${getComputedStyle(svg).height}; other top-bar icons ${sizes}, ${others.length} measured), fill ${fill}, button colour ${colour}`
      );
    } else {
      check(
        44,
        "Top-bar icon renders at 16 × 16 px and takes the button's colour",
        true,
        "top-bar button not connected; expected on Spicetify ≤ 2.45.3 until its class-map fix for Spotify 1.3.4 is released (#38)"
      );
    }
    const Icon = api("ReactComponent")?.IconComponent;
    const React = api("React");
    const ReactDOM = api("ReactDOM");
    if (!Icon || !React || !ReactDOM) {
      check(
        44,
        "Profile-menu icon: nested in Spotify's IconComponent, our <svg> renders at 16 × 16 px",
        true,
        "IconComponent, React or ReactDOM not exposed by Spicetify; not measured"
      );
      return;
    }
    const host = document.createElement("div");
    host.className = "gpb-icon-probe";
    host.style.cssText = "position: fixed; left: 0; top: 0; visibility: hidden; pointer-events: none";
    document.body.append(host);
    let root;
    try {
      root = ReactDOM.createRoot?.(host);
      const icon = React.createElement(Icon, { iconSize: 16, dangerouslySetInnerHTML: { __html: ENTRY_ICON } });
      if (root) root.render(icon);
      else ReactDOM.render(icon, host);
      await sleep(150);
      const outer = host.querySelector("svg");
      const inner = outer?.querySelector("svg");
      check(
        44,
        "Profile-menu icon: nested in Spotify's IconComponent, our <svg> renders at 16 × 16 px",
        is16(inner),
        inner ? `ours ${size(inner)}; IconComponent ${outer.getBoundingClientRect().width.toFixed(1)} px, viewBox ${outer.getAttribute("viewBox")}` : `no nested <svg>: ${host.innerHTML.slice(0, 120)}`
      );
    } catch (e) {
      check(
        44,
        "Profile-menu icon: nested in Spotify's IconComponent, our <svg> renders at 16 × 16 px",
        false,
        `rendering IconComponent failed: ${e?.message || e}`
      );
    } finally {
      try {
        if (root) root.unmount();
        else ReactDOM.unmountComponentAtNode?.(host);
      } catch {
      }
      host.remove();
    }
  }
  async function runChecks(check, rootStyle, restoreButton) {
    setSettings(defaultSettings());
    update();
    check(1, "Default settings → #gpb-style is empty", styleText() === "", JSON.stringify(styleText()));
    const samples = [
      [false, [custom("s1", RED)]],
      [true, [theme("s1"), custom("s2", RED), custom("s3", BLUE)]],
      [false, [custom("s1", RED), theme("s2"), custom("s3", BLUE)]]
    ];
    const css = (mode, gradient, stops) => buildCss({ version: SCHEMA_VERSION, gradient, mode, stops });
    const problems = MODES.flatMap(
      (mode) => samples.flatMap(([gradient, stops]) => cssProblems(css(mode, gradient, stops), mode).map((p) => `${mode}: ${p}`))
    );
    check(
      1,
      "CSS: every rule scoped, no !important, no forbidden properties (all three modes)",
      !problems.length,
      problems.join("; ") || `${samples.length} samples × ${MODES.length} modes clean`
    );
    const anchoredCss = css("anchored", true, [custom("s1", RED), custom("s2", BLUE)]);
    const leaks = {
      "Anchored CSS checked as Compress": cssProblems(anchoredCss, "compress"),
      "Anchored CSS checked as Slide": cssProblems(anchoredCss, "slide"),
      "transform other than none": cssProblems(anchoredCss.replace("transform: none", "transform: translateX(0)"), "anchored"),
      "transform on the handle": cssProblems(anchoredCss.replace(`${HANDLE} {`, `${HANDLE} {
  transform: none;`), "anchored")
    };
    const missed = Object.entries(leaks).filter(([, found]) => !found.length).map(([label]) => label);
    check(
      15,
      "CSS lint allows transform: none + clip-path only in Anchored's fill rule",
      !cssProblems(anchoredCss, "anchored").length && !missed.length,
      missed.length ? `not flagged: ${missed.join(", ")}` : `flagged: ${Object.values(leaks).map((p) => p.join("/")).join("; ")}`
    );
    const solids = MODES.map((mode) => css(mode, false, [custom("s1", RED), custom("s2", GREEN)]));
    const inert = MODES.map((mode) => buildCss({ ...defaultSettings(), mode }));
    check(
      15,
      "Solid output is identical in all three modes; default settings are inert in every mode",
      solids[0] !== "" && solids.every((c) => c === solids[0]) && inert.every((c) => c === ""),
      `solid ${solids.map((c) => c.length).join("/")} chars, defaults ${inert.map((c) => JSON.stringify(c)).join("/")}`
    );
    const perMode = Object.fromEntries(MODES.map((mode) => [mode, css(mode, true, [custom("s1", RED), custom("s2", BLUE)])]));
    check(
      15,
      "Gradient CSS per mode: Compress sizes to the playhead, Anchored clips, Slide has no overrides",
      perMode.compress.includes("background-size: var(--progress-bar-transform) 100%;") && perMode.compress.includes("background-position: right center;") && perMode.anchored.includes("transform: none;") && perMode.anchored.includes("clip-path: inset(0 calc(100% - var(--progress-bar-transform)) 0 0 round var(--progress-bar-radius));") && !/background-(size|position)|transform:|clip-path/.test(perMode.slide),
      MODES.map((mode) => `${mode}: ${perMode[mode].replace(/\s+/g, " ")}`).join(" | ")
    );
    const themeCssPerMode = MODES.map((mode) => css(mode, true, [theme("s1"), theme("s2")]));
    check(
      7,
      "Theme stop emits var(--spice-button …) in every mode, never a resolved hex",
      themeCssPerMode.every((c) => c.includes(THEME_COLOUR) && !/#[0-9a-f]{3,8}\b/i.test(c.replaceAll(THEME_COLOUR, ""))),
      `${MODES.length} modes`
    );
    const fill = songFill();
    check(1, "Song progress bar found", fill && songHandle(), fill ? "" : "nothing matches SCOPE FILL — Spotify's DOM may have changed");
    if (fill) {
      const varsBefore = barVars(fill);
      const geometryBefore = barGeometry(fill);
      const waveform = waveformActive();
      const volumeFills = () => [...document.querySelectorAll(FILL)].filter((f) => !f.matches(`${SCOPE} ${FILL}`));
      const volumeState = () => volumeFills().map((f) => `${getComputedStyle(f).backgroundImage} | ${getComputedStyle(f).transform}`).join("; ") || "no other fills";
      const volumeBefore = volumeState();
      setTestSettings(false, [custom("s1", RED)]);
      const solid = getComputedStyle(fill).backgroundImage;
      check(1, "Solid → song fill has a linear-gradient background-image", solid.startsWith("linear-gradient"), solid);
      const others = [...document.querySelectorAll(FILL)].filter((f) => !f.matches(`${SCOPE} ${FILL}`));
      const touched = others.filter((f) => getComputedStyle(f).backgroundImage !== "none");
      check(
        1,
        "Solid → every other fill (volume) has no background-image",
        !touched.length,
        `${others.length} other fill(s), ${touched.length} styled`
      );
      const solidHandle = computedHex(songHandle(), "backgroundColor");
      check(6, "Solid → handle is the solid colour", solidHandle === RED, solidHandle);
      for (const mode of MODES) {
        const Mode = MODE_LABELS[mode];
        setTestSettings(true, [custom("s1", RED), custom("s2", GREEN), custom("s3", BLUE)], mode);
        const cs = getComputedStyle(fill);
        const progress = parseFloat(cs.getPropertyValue("--progress-bar-transform"));
        const area = fill.closest(".x-progressBar-sliderArea") ?? fill.parentElement;
        const leftGap2 = fill.getBoundingClientRect().left - area.getBoundingClientRect().left;
        const t = fillTransforms(fill);
        const where = `at ${progress}%: size ${cs.backgroundSize}, position ${cs.backgroundPosition}, repeat ${cs.backgroundRepeat}, transform ${t.ours} (Spotify's ${t.spotify}), clip-path ${cs.clipPath}, fill left ${leftGap2.toFixed(1)} px from its slider area`;
        if (mode === "compress") {
          const sizeX = cs.backgroundSize.split(" ")[0];
          check(
            6,
            "Compress → background-size follows --progress-bar-transform",
            sizeX.endsWith("%") && Math.abs(parseFloat(sizeX) - progress) < 0.01,
            where
          );
          check(6, "Compress → anchored right, no-repeat", cs.backgroundPositionX === "100%" && cs.backgroundRepeat === "no-repeat", where);
          check(
            15,
            "Compress → Spotify's transform intact, no clip-path; below 100 % the fill starts left of its slider area",
            t.ours === t.spotify && cs.clipPath === "none" && (progress >= 99 || leftGap2 < -1),
            where
          );
        } else if (mode === "anchored") {
          check(
            15,
            "Anchored → transform none, clip-path inset(…), gradient sized to the whole track",
            t.ours === "none" && cs.clipPath.startsWith("inset(") && cs.backgroundSize === "100% 100%",
            where
          );
          check(15, "Anchored → the fill's left edge = its slider area's left edge (±1 px)", Math.abs(leftGap2) <= 1, where);
        } else {
          check(
            15,
            "Slide → no background-size/position override, Spotify's transform intact, no clip-path",
            /^auto( auto)?$/.test(cs.backgroundSize) && cs.backgroundPositionX === "0%" && t.ours === t.spotify && cs.clipPath === "none",
            where
          );
        }
        const img = cs.backgroundImage;
        const order2 = ["rgb(255, 0, 0)", "rgb(0, 255, 0)", "rgb(0, 0, 255)"].map((c) => img.indexOf(c));
        const lastHandle = computedHex(songHandle(), "backgroundColor");
        check(
          6,
          `${Mode} → all stops in order, handle is the last stop`,
          order2.every((i, n) => i >= 0 && (n === 0 || i > order2[n - 1])) && lastHandle === BLUE,
          `${img}; handle ${lastHandle}`
        );
        check(11, `${Mode} → bar's --fg-color, --bg-color, --is-active-fg-color untouched`, barVars(fill) === varsBefore, barVars(fill));
        check(
          12,
          `${Mode} → bar height, radius and masks identical with our rules applied`,
          barGeometry(fill) === geometryBefore,
          barGeometry(fill)
        );
        check(
          1,
          `${Mode} → volume fill untouched (no background-image, transform unchanged)`,
          volumeState() === volumeBefore && volumeFills().every((f) => getComputedStyle(f).backgroundImage === "none"),
          volumeState()
        );
        if (waveform) {
          const areas = [...(fill.closest(".progress-bar") ?? fill).querySelectorAll(".x-progressBar-sliderArea")];
          check(
            12,
            `${Mode} → waveform: both slider areas still masked`,
            areas.every(hasMaskAnimation),
            areas.map((a) => getComputedStyle(a).maskImage || getComputedStyle(a).webkitMaskImage).join(" | ")
          );
        }
      }
    }
    setTestSettings(false, [custom("s1", RED), custom("s2", GREEN), custom("s3", BLUE)]);
    const firstOnly = styleText();
    check(
      4,
      "Gradient off with 3 stops → CSS uses the first stop only",
      firstOnly.includes(RED) && !firstOnly.includes(GREEN) && !firstOnly.includes(BLUE),
      firstOnly.replace(/\s+/g, " ")
    );
    setTestSettings(true, [theme("s1"), theme("s2")]);
    const themeCss = styleText();
    check(
      7,
      "Theme stop emits var(--spice-button …), never a resolved hex",
      themeCss.includes(THEME_COLOUR) && !/#[0-9a-f]{3,8}\b/i.test(themeCss.replaceAll(THEME_COLOUR, "")),
      themeCss.replace(/\s+/g, " ")
    );
    const rootCs = getComputedStyle(document.documentElement);
    const expected = toHex(rootCs.getPropertyValue("--spice-button").trim()) || toHex(rootCs.getPropertyValue("--spice-text").trim()) || "#1db954";
    const resolved = resolveStop(theme("x"));
    check(
      7,
      "Theme stop resolves to the current computed --spice-button",
      resolved === expected,
      `${resolved} vs ${expected}${rootCs.getPropertyValue("--spice-button").trim() ? "" : " (--spice-button unset, fallback)"}`
    );
    if (fill) {
      const themeHandle = computedHex(songHandle(), "backgroundColor");
      check(7, "Theme stop on the live bar = current --spice-button", themeHandle === expected, themeHandle);
      rootStyle.setProperty("--spice-button", PROBE, "important");
      const followedHandle = computedHex(songHandle(), "backgroundColor");
      const followedFill = getComputedStyle(fill).backgroundImage;
      restoreButton();
      check(
        11,
        "Runtime --spice-button change (as Hazy does per song) → bar follows, no JS",
        followedHandle === PROBE && followedFill.includes("rgb(18, 52, 86)"),
        `handle ${followedHandle}`
      );
    }
    setSettings(defaultSettings());
    update();
    if (fill) {
      const others = [...document.querySelectorAll(FILL)].filter((f) => !f.matches(`${SCOPE} ${FILL}`));
      for (const other of others) other.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
      const volumeOpened = !!modal;
      if (modal) {
        Spicetify.PopupModal.hide();
        closeModal(modal);
      }
      fill.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
      const opened = !!modal?.root.isConnected;
      check(
        28,
        "Right-click on the song bar opens the settings (volume bar doesn't)",
        opened && !volumeOpened,
        `song ${opened}, volume ${volumeOpened}`
      );
      if (modal) {
        Spicetify.PopupModal.hide();
        closeModal(modal);
      }
    }
    openModal();
    let m = modal;
    check(3, "Modal opens", m?.root.isConnected, "");
    if (!m) return;
    {
      const name = "Gradient Progress Bar";
      const title = m.root.closest('[role="dialog"]')?.querySelector("h1")?.textContent.trim();
      check(
        58,
        "The menu entry's label and the settings window's title are the manifest name, 'Gradient Progress Bar'",
        ENTRY_LABEL === name && title === name,
        `entry "${ENTRY_LABEL}", title "${title}"`
      );
    }
    const stillOpen = (after) => {
      const open = m.root.isConnected && modal === m;
      check(26, `Modal still open after ${after}`, open, open ? "" : "modal closed itself");
      if (!open) {
        if (modal) closeModal(modal);
        openModal();
        m = modal;
      }
    };
    const dots = () => [...m.stopsRow.querySelectorAll(".gpb-stop")];
    const ringed = () => dots().filter((el) => el.classList.contains("gpb-selected"));
    const selectionIs = (id) => {
      const stop = findStop(id);
      const hex = stop && resolveStop(stop);
      return !!stop && selectedId === id && ringed().length === 1 && ringed()[0].dataset.id === id && m.hex.value === hex && m.rgb.map((f) => f.value).join() === hexToRgb(hex).join();
    };
    const selection = () => `selected ${selectedId}, ring on ${ringed().map((el) => el.dataset.id).join() || "none"}, hex "${m.hex.value}", stops ${settings.stops.map((s) => s.id).join()}`;
    const click = (el) => el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
    check(
      35,
      "On open the first dot is selected and the picker shows its colour",
      selectionIs(settings.stops[0].id) && m.hex.value !== "",
      selection()
    );
    const switchNode = m.switchButton;
    const switchState = () => `${settings.stops.map((s) => `${s.id}:${s.kind}${s.color ? ` ${s.color}` : ""}`).join(", ")}; gradient ${settings.gradient}, aria-checked ${switchNode.getAttribute("aria-checked")}, disabled ${switchNode.disabled}, focus .${document.activeElement?.className}`;
    check(
      46,
      "One stop → switch enabled and off, no row tooltip",
      settings.stops.length === 1 && !switchNode.disabled && switchNode.getAttribute("aria-checked") === "false" && !settings.gradient && !m.gradientRow.title && !switchNode.title,
      `${switchState()}, row title "${m.gradientRow.title}"`
    );
    const onlyStop = { ...settings.stops[0] };
    switchNode.focus();
    click(switchNode);
    await sleep(20);
    const openAfterSwitch = m.root.isConnected && modal === m;
    check(
      46,
      "Switch on with one colour → a copy of it after it (theme stays theme), gradient on, the new dot selected",
      settings.stops.length === 2 && settings.gradient && settings.stops[0].id === onlyStop.id && settings.stops[1].kind === onlyStop.kind && settings.stops[1].color === onlyStop.color && selectionIs(settings.stops[1].id),
      `${switchState()}; ${selection()}`
    );
    check(
      46,
      "…focus stays on the switch, updated in place; Spread row enabled; modal still open",
      openAfterSwitch && document.activeElement === switchNode && m.switchButton === switchNode && switchNode.isConnected && switchNode.getAttribute("aria-checked") === "true" && m.modeButtons.every((b) => !b.disabled),
      `${switchState()}, Spread disabled ${m.modeButtons.map((b) => b.disabled).join()}, open ${openAfterSwitch}`
    );
    stillOpen("switching the gradient on with one colour");
    click(m.switchButton);
    check(
      46,
      "Switch off → both stops kept, colour 2 dimmed",
      settings.stops.length === 2 && !settings.gradient && dots()[1]?.classList.contains("gpb-unused"),
      switchState()
    );
    click(m.switchButton);
    check(
      46,
      "Switch on again with two colours → no third colour added",
      settings.stops.length === 2 && settings.gradient && !dots()[1]?.classList.contains("gpb-unused"),
      switchState()
    );
    const ownOrTheme = (c) => c.startsWith("gpb-") || THEME_CLASSES.includes(c) || THEME_STATES.includes(c);
    const foreign = [m.root, ...m.root.querySelectorAll("*")].filter(
      (el) => el.id && !el.id.startsWith("gpb-") || [...el.classList].some((c) => !ownOrTheme(c))
    );
    check(
      3,
      "Every id and class in the modal starts with gpb-",
      !foreign.length,
      foreign.map((el) => `${el.tagName.toLowerCase()}#${el.id}.${[...el.classList].join(".")}`).join(", ") || "all prefixed"
    );
    const hazyHooks = m.root.querySelectorAll("#color-input, .slider, .toggle, .toggleWrapper, select");
    check(
      11,
      "Modal uses none of Hazy's global hooks (#color-input, .slider, .toggle, .toggleWrapper, select)",
      !hazyHooks.length,
      `${hazyHooks.length} found`
    );
    const colorInput = document.getElementById("color-input");
    check(
      3,
      "No id=color-input of ours (Hazy looks it up)",
      !colorInput || !m.root.contains(colorInput),
      colorInput ? "exists, but it's not ours" : "none in the document"
    );
    const help = m.help;
    const helpLines = help.innerHTML.split(/<br\s*\/?>/).map((line) => line.trim());
    check(
      52,
      "Help text is the last element of the modal content, after the action row, in three lines in order",
      helpLines.length === HELP_LINES.length && helpLines.every((line, i) => line === HELP_LINES[i]) && help.querySelectorAll("br").length === 2 && m.root.lastElementChild === help && m.actions.compareDocumentPosition(help) & Node.DOCUMENT_POSITION_FOLLOWING && !m.root.querySelector(".gpb-footer"),
      `last child .${m.root.lastElementChild?.className}, text "${help.innerText ?? help.textContent}"`
    );
    check(
      47,
      "No + Add colour button left; Reset alone in the action row",
      !m.root.querySelector(".gpb-add") && m.actions.children.length === 1 && m.actions.firstElementChild === m.resetButton,
      `.gpb-add ${!!m.root.querySelector(".gpb-add")}, action row [${[...m.actions.children].map((el) => `.${el.className}`).join(", ")}]`
    );
    const tabOrder = [...m.dotsLine.querySelectorAll("button")].filter((el) => el.tabIndex >= 0);
    const tabNames = tabOrder.map((el) => el.classList.contains("gpb-stop") ? "dot" : el === m.minusButton ? "−" : el === m.plusButton ? "+" : el.className);
    check(
      49,
      "−|+ stepper: a group 'Colours' outside .gpb-stops, right after it; − then +, labelled; not draggable; tab order dots, −, +",
      m.stepper?.getAttribute("role") === "group" && m.stepper.getAttribute("aria-label") === "Colours" && !m.stopsRow.contains(m.stepper) && m.stopsRow.nextElementSibling === m.stepper && !m.root.querySelector(".gpb-stepper ~ .gpb-plus, .gpb-dots > .gpb-plus") && [...m.stepper.querySelectorAll("button")].every((b, i) => b === [m.minusButton, m.plusButton][i] && !b.draggable) && m.minusButton.getAttribute("aria-label") === REMOVE_LABEL && m.minusButton.title === REMOVE_LABEL && !m.minusButton.disabled && m.plusButton.getAttribute("aria-label") === ADD_LABEL && m.plusButton.title === ADD_LABEL && !m.plusButton.disabled && tabNames.join() === [...dots().map(() => "dot"), "−", "+"].join(),
      `after .${m.stepper?.previousElementSibling?.className}, role ${m.stepper?.getAttribute("role")}, − "${m.minusButton.title}" disabled ${m.minusButton.disabled}, + "${m.plusButton.title}" disabled ${m.plusButton.disabled}, tab order ${tabNames.join(", ")}`
    );
    const icons = m.stopsRow.querySelectorAll("svg, .gpb-action, .gpb-badge, .gpb-grip");
    check(31, "No icons on the colour dots", !icons.length, `${icons.length} found`);
    const editorRow = m.root.querySelectorAll('.gpb-editor, input[type="color"]');
    check(32, "No editor row and no native colour input", !editorRow.length, `${editorRow.length} found`);
    check(
      35,
      "Picker is an inline panel between the dots and the Reset row, not a popover",
      m.picker.parentElement === m.root && m.picker.previousElementSibling === m.dotsLine && m.picker.nextElementSibling === m.actions && !m.picker.hidden && getComputedStyle(m.picker).position === "static",
      `after .${m.picker.previousElementSibling?.className}, before .${m.picker.nextElementSibling?.className}, position ${getComputedStyle(m.picker).position}`
    );
    check(
      15,
      "Spread row sits between the Gradient row and the Presets row (#21): a radiogroup of three radio buttons",
      m.spread.previousElementSibling === m.gradientRow && m.spread.nextElementSibling === m.hover && m.hover.nextElementSibling === m.presets && // the Hover row (#3) in between
      m.modes.getAttribute("role") === "radiogroup" && m.modes.getAttribute("aria-labelledby") === "gpb-spread-label" && m.modeButtons.length === 3 && m.modeButtons.every((b) => b.tagName === "BUTTON" && b.getAttribute("role") === "radio") && m.modeButtons.map((b) => b.textContent).join() === "Compress,Anchored,Slide",
      `after .${m.spread.previousElementSibling?.className}, before .${m.spread.nextElementSibling?.className}, buttons ${m.modeButtons.map((b) => `${b.textContent}[${b.getAttribute("role")}]`).join(", ")}`
    );
    const menuShown = () => !m.menu.hidden && popover?.el === m.menu && m.root.contains(m.menu);
    const rightClick = (el) => {
      const r = el.getBoundingClientRect();
      const at2 = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: at2.x, clientY: at2.y }));
      return at2;
    };
    const press = (el, key, init = {}) => el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }));
    const reachable = (el, scroll = true) => {
      if (scroll) el.scrollIntoView({ block: "nearest", behavior: "instant" });
      const r = el.getBoundingClientRect();
      return r.width > 0 && el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    };
    await sleep(350);
    const titleBar = [...(m.root.closest(".GenericModal") ?? document.body).querySelectorAll("*")].find(
      (el) => !el.contains(m.root) && !m.root.contains(el) && el.textContent.trim() === "Gradient Progress Bar"
    );
    const titleGap = titleBar ? m.gradientRow.getBoundingClientRect().top - titleBar.getBoundingClientRect().bottom : NaN;
    const helpGap = help.getBoundingClientRect().top - m.actions.getBoundingClientRect().bottom;
    check(
      34,
      "Spacing: title bar → Gradient row and action row → help text are both ≥ 16 px",
      titleGap >= 16 && helpGap >= 16,
      `title gap ${titleBar ? `${Math.round(titleGap)} px` : "title bar not found"}, help gap ${Math.round(helpGap)} px`
    );
    const rowRect = m.actions.getBoundingClientRect();
    const resetRect = m.resetButton.getBoundingClientRect();
    const centreX = (r) => r.left + r.width / 2;
    const centreY = (r) => r.top + r.height / 2;
    const resetOff = centreX(resetRect) - centreX(rowRect);
    check(
      47,
      "Reset alone in the action row, centred (±1 px)",
      m.actions.children.length === 1 && Math.abs(resetOff) <= 1,
      `Reset's centre ${resetOff.toFixed(1)} px from the row's, row ${Math.round(rowRect.width)} px`
    );
    const lastDot = dots()[dots().length - 1];
    const dotRect = lastDot.getBoundingClientRect();
    const stepperRect = m.stepper.getBoundingClientRect();
    const stepperGap = stepperRect.left - dotRect.right;
    const stepperCentreDiff = Math.abs(centreY(stepperRect) - centreY(dotRect));
    check(
      49,
      `Stepper sits right after the last dot on the same line (centres within 2 px, ${STOP_GAP} px apart like the dots), a dot's height (±1 px)`,
      stepperCentreDiff <= 2 && Math.abs(stepperGap - STOP_GAP) <= 1 && Math.abs(stepperRect.height - dotRect.height) <= 1,
      `centres differ ${stepperCentreDiff.toFixed(1)} px, gap ${stepperGap.toFixed(1)} px, stepper ${stepperRect.width.toFixed(1)}×${stepperRect.height.toFixed(1)}, dot ${dotRect.width.toFixed(1)}×${dotRect.height.toFixed(1)}`
    );
    const halves = { "−": m.minusButton, "+": m.plusButton };
    const halfSizes = Object.entries(halves).map(([name, el]) => {
      const r = el.getBoundingClientRect();
      return `${name} ${r.width.toFixed(1)}×${r.height.toFixed(1)}`;
    });
    const missedHalves = Object.entries(halves).filter(([, el]) => !reachable(el, false)).map(([name]) => name);
    const halfWidths = Object.values(halves).map((el) => el.getBoundingClientRect().width);
    const halfGap = m.plusButton.getBoundingClientRect().left - m.minusButton.getBoundingClientRect().right;
    check(
      49,
      "Both stepper halves are 36 px wide, 2 px apart (74 × 32 px), and hit-test to themselves",
      !missedHalves.length && halfWidths.every((w) => Math.abs(w - 36) <= 1) && Math.abs(halfGap - 2) <= 1 && Math.abs(stepperRect.width - 74) <= 1,
      `${halfSizes.join(", ")}, gap ${halfGap.toFixed(1)} px, stepper ${stepperRect.width.toFixed(1)} px${missedHalves.length ? `; not hit: ${missedHalves.join(", ")}` : ""}`
    );
    check(
      50,
      "Stepper halves are plain theme buttons (gradient-bars-button), no outline of their own and no divider",
      Object.values(halves).every((el) => el.classList.contains("gradient-bars-button") && (themed(el) || getComputedStyle(el).borderTopWidth === "0px")) && !m.stepper.querySelector(".gpb-step-divider"),
      Object.entries(halves).map(([name, el]) => `${name} ${themed(el) ? "styled by the theme" : `border ${getComputedStyle(el).borderTopWidth}`}`).join(", ")
    );
    check(37, "Action row → help text gap is ≥ 16 px", helpGap >= 16, `${helpGap.toFixed(1)} px`);
    const dialog = m.root.closest(".GenericModal");
    const scroller = m.root.closest(".spicetify-popup-content");
    const scrollBefore = scroller?.scrollTop ?? 0;
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
    const chain = [help];
    for (let el = help.parentElement; dialog && el && chain[chain.length - 1] !== dialog; el = el.parentElement) chain.push(el);
    const bottom = (el) => el.getBoundingClientRect().bottom;
    const bottomGap = dialog ? bottom(dialog) - bottom(help) : NaN;
    const sideGap = dialog ? m.root.getBoundingClientRect().left - dialog.getBoundingClientRect().left : NaN;
    const nameOf = (el) => el === m.root ? "our root" : el.classList[0] ? `.${el.classList[0]}` : `<${el.tagName.toLowerCase()}>`;
    const shares = chain.slice(1).map((el, i) => {
      const cs = getComputedStyle(el);
      return `${nameOf(el)} ${(bottom(el) - bottom(chain[i])).toFixed(1)} (padding ${cs.paddingBottom}, border ${cs.borderBottomWidth}, ${nameOf(chain[i])} margin ${getComputedStyle(chain[i]).marginBottom})`;
    });
    if (scroller) scroller.scrollTop = scrollBefore;
    check(
      48,
      "Space below the help text matches the sides (≤ 4 px), to the dialog's edges, scrolled to the end",
      Math.abs(bottomGap - sideGap) <= 4,
      dialog ? `bottom ${bottomGap.toFixed(1)} px, side ${sideGap.toFixed(1)} px; help line-height ${getComputedStyle(help).lineHeight}; ${shares.join(" · ")}` : "dialog (.GenericModal) not found"
    );
    const cursor = rightClick(dots()[1]);
    const mr = m.menu.getBoundingClientRect();
    const near = (a, b) => Math.abs(a - b) < 1.5;
    const atCursor = (near(mr.left, cursor.x) || near(mr.right, cursor.x)) && (near(mr.top, cursor.y) || near(mr.bottom, cursor.y));
    check(
      33,
      "Right-click on a dot opens the menu inside the modal root, at the cursor",
      menuShown() && atCursor,
      `shown ${menuShown()}, menu ${Math.round(mr.left)},${Math.round(mr.top)}, cursor ${Math.round(cursor.x)},${Math.round(cursor.y)}`
    );
    const menuHidden = [m.duplicateItem, m.removeItem].filter((el) => !reachable(el, false));
    check(
      33,
      "Menu is visible on top: Duplicate and Remove are reachable (not clipped by the modal)",
      !menuHidden.length,
      menuHidden.map((el) => el.textContent).join(", ") || "both reachable"
    );
    m.removeItem.click();
    await sleep(20);
    stillOpen("Remove in the dot menu");
    check(
      5,
      "Remove down to one stop → gradient off, switch off but enabled (#46), menu closed",
      settings.stops.length === 1 && !settings.gradient && m.switchButton.getAttribute("aria-checked") === "false" && !m.switchButton.disabled && !menuShown(),
      `${settings.stops.length} stop(s), gradient ${settings.gradient}`
    );
    check(35, "Removing the selected (last) dot selects the new last one", selectionIs(settings.stops[0].id), selection());
    rightClick(dots()[0]);
    check(
      33,
      "One stop → Remove disabled, Duplicate enabled",
      m.removeItem.disabled && !m.duplicateItem.disabled,
      `remove disabled ${m.removeItem.disabled}, duplicate disabled ${m.duplicateItem.disabled}`
    );
    const original = { ...settings.stops[0] };
    m.duplicateItem.click();
    await sleep(20);
    stillOpen("Duplicate in the dot menu");
    check(
      33,
      "Duplicate from one stop → identical copy after it, gradient on",
      settings.stops.length === 2 && settings.gradient && settings.stops[1].kind === original.kind && settings.stops[1].color === original.color && settings.stops[0].id === original.id,
      JSON.stringify(settings.stops)
    );
    check(35, "Duplicate selects the copy", selectionIs(settings.stops[1]?.id), selection());
    setTestSettings(true, [theme("s1"), custom("s2", RED)]);
    rightClick(dots()[0]);
    m.duplicateItem.click();
    await sleep(20);
    stillOpen("duplicating a theme stop");
    check(
      33,
      "Duplicating a theme stop inserts a theme stop directly after it",
      settings.stops.map((s) => `${s.id}:${s.kind}`).join() === "s1:theme,s3:theme,s2:custom",
      settings.stops.map((s) => `${s.id}:${s.kind}`).join()
    );
    dots()[0].focus();
    press(dots()[0], "F10", { shiftKey: true });
    const items = [m.duplicateItem, m.removeItem];
    const firstFocused = menuShown() && document.activeElement === items[0];
    press(document.activeElement, "ArrowDown");
    const secondFocused = document.activeElement === items[1];
    press(document.activeElement, "Escape");
    check(
      33,
      "Keyboard: Shift+F10 opens the menu, arrows move, Escape closes and refocuses the dot",
      firstFocused && secondFocused && !menuShown() && document.activeElement === dots()[0],
      `first ${firstFocused}, arrow ${secondFocused}, closed ${!menuShown()}, focus ${document.activeElement?.className}`
    );
    stillOpen("Escape in the dot menu");
    rightClick(dots()[0]);
    m.gradientRow.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true }));
    check(33, "A click elsewhere in the modal closes the menu", !menuShown(), "");
    stillOpen("clicking away from the dot menu");
    const lastBeforeAdd = { ...settings.stops[settings.stops.length - 1] };
    const plusNode = m.plusButton;
    click(plusNode);
    await sleep(20);
    stillOpen("the + button");
    const added = settings.stops[settings.stops.length - 1];
    check(35, "+ selects the new dot", selectionIs(added.id), selection());
    check(
      4,
      "New stop = a copy of the last stop (theme stays theme, #46)",
      added.id !== lastBeforeAdd.id && added.kind === lastBeforeAdd.kind && added.color === lastBeforeAdd.color,
      `${JSON.stringify(added)} after ${JSON.stringify(lastBeforeAdd)}`
    );
    const stepperMenus = [m.minusButton, plusNode].map((el) => (rightClick(el), menuShown()));
    closePopover();
    check(
      49,
      "The stepper isn't a dot: same nodes after adding, no dot menu on right-click",
      m.plusButton === plusNode && plusNode.isConnected && m.minusButton.isConnected && !stepperMenus.some(Boolean) && !dots().includes(plusNode) && !dots().includes(m.minusButton),
      `connected ${plusNode.isConnected}/${m.minusButton.isConnected}, menu ${stepperMenus.join("/")}`
    );
    plusNode.focus();
    for (let i = 0; i < MAX_STOPS + 2 && !m.plusButton.disabled; i++) click(m.plusButton);
    await sleep(20);
    stillOpen("+ up to eight colours");
    check(
      4,
      "Add stops at 8, + disabled with the title 'Up to 8 colours'",
      settings.stops.length === MAX_STOPS && m.plusButton.disabled && m.plusButton.title === ADD_FULL_LABEL,
      `${settings.stops.length} stops, disabled ${m.plusButton.disabled}, title "${m.plusButton.title}"`
    );
    check(
      49,
      "+ disabled while focused → focus moves to the selected dot",
      document.activeElement === dotEl(selectedId),
      `focus ${document.activeElement?.dataset?.id ?? document.activeElement?.className}, selected ${selectedId}`
    );
    rightClick(dots()[0]);
    check(33, "Eight stops → Duplicate disabled", m.duplicateItem.disabled, `disabled ${m.duplicateItem.disabled}`);
    closePopover();
    setTestSettings(true, [custom("s1", RED), custom("s2", GREEN), custom("s3", BLUE)]);
    selectStop("s2");
    const minusNode = m.minusButton;
    const minusState = () => `stops ${settings.stops.map((s) => s.id).join()}, gradient ${settings.gradient}, ${selection()}, − disabled ${minusNode.disabled} "${minusNode.title}", focus ${document.activeElement?.dataset?.id ?? document.activeElement?.className}`;
    minusNode.focus();
    click(minusNode);
    await sleep(20);
    const minusOpen = m.root.isConnected && modal === m;
    check(
      49,
      "− removes the selected dot; the one now in its place is selected; focus stays on −; modal open",
      minusOpen && settings.stops.map((s) => s.id).join() === "s1,s3" && selectionIs("s3") && m.minusButton === minusNode && minusNode.isConnected && document.activeElement === minusNode,
      minusState()
    );
    stillOpen("−");
    click(minusNode);
    await sleep(20);
    const lastOpen = m.root.isConnected && modal === m;
    check(
      49,
      "− down to one colour → gradient off, − disabled ('At least one colour'), focus moves to the selected dot",
      lastOpen && settings.stops.length === 1 && !settings.gradient && minusNode.disabled && minusNode.title === REMOVE_LAST_LABEL && selectionIs(settings.stops[0].id) && document.activeElement === dotEl(selectedId),
      minusState()
    );
    stillOpen("− down to one colour");
    const removeVia = async (el, after) => {
      rightClick(el);
      m.removeItem.click();
      await sleep(20);
      stillOpen(after);
    };
    setTestSettings(true, [custom("s1", RED), custom("s2", GREEN), custom("s3", BLUE)]);
    selectStop("s1");
    const rowNodes = dots();
    click(rowNodes[2]);
    check(
      35,
      "Clicking a dot moves the ring and loads its colour, without re-rendering the dots",
      selectionIs("s3") && m.hex.value === BLUE && dots().every((el, i) => el === rowNodes[i] && el.isConnected),
      selection()
    );
    stillOpen("selecting a dot");
    rowNodes[1].focus();
    rowNodes[1].click();
    check(
      35,
      "Enter/Space on a dot selects it and moves focus to the hex field",
      selectionIs("s2") && document.activeElement === m.hex,
      `${selection()}, focus ${document.activeElement?.className}`
    );
    await removeVia(dots()[1], "removing the selected dot");
    check(35, "Removing the selected dot selects the one now in its place", selectionIs("s3"), selection());
    await removeVia(dots()[0], "removing an unselected dot");
    check(35, "Removing an unselected dot keeps the selection", selectionIs("s3"), selection());
    setTestSettings(false, [custom("s1", RED), custom("s2", GREEN), custom("s3", BLUE)]);
    const opacities = [...m.stopsRow.querySelectorAll(".gpb-stop")].map((el) => getComputedStyle(el).opacity || "1");
    check(4, "Gradient off with 3 stops → stops 2–3 at 50 % opacity", opacities.join() === "1,0.5,0.5", opacities.join(", "));
    setTestSettings(true, [theme("s1"), custom("s2", RED)]);
    if (fill) {
      const preview = getComputedStyle(m.preview).backgroundImage;
      const bar = getComputedStyle(fill).backgroundImage;
      check(9, "Preview shows the same gradient as the bar", preview === bar, preview);
    }
    const frame = () => new Promise((r) => (requestAnimationFrame(() => r()), setTimeout(r, 100)));
    const pointer = (el, type, fx, fy) => {
      const r = el.getBoundingClientRect();
      el.dispatchEvent(new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
        pointerId: 1,
        pointerType: "mouse",
        isPrimary: true,
        button: type === "pointermove" ? -1 : 0,
        buttons: type === "pointerup" ? 0 : 1,
        clientX: r.left + r.width * fx,
        clientY: r.top + r.height * fy
      }));
    };
    const themeDot = dots()[0];
    const rowBefore = dots();
    const inPlace = (hex) => dots().every((el, i) => el === rowBefore[i] && el.isConnected) && computedHex(themeDot, "backgroundColor") === hex && styleText().includes(hex) && selectedId === themeDot.dataset.id;
    const state = () => `${JSON.stringify(settings.stops[0])}, dot ${computedHex(themeDot, "backgroundColor")}, selected ${selectedId}`;
    selectStop("s2");
    click(themeDot);
    check(32, "Clicking the theme dot shows it in the picker", selectionIs("s1"), selection());
    const controls = m.picker.querySelector(".gpb-controls");
    const sr = m.sv.getBoundingClientRect();
    const cr = controls.getBoundingClientRect();
    const contentWidth = m.picker.getBoundingClientRect().width;
    const sideBySide = cr.left >= sr.right && Math.abs(cr.top - sr.top) < 1;
    check(
      35,
      `Picker columns side by side (needs ≥ ${PICKER_COLUMNS_MIN} px of content)`,
      sideBySide,
      `content ${Math.round(contentWidth)} px, ${sideBySide ? "side by side" : cr.top >= sr.bottom ? "stacked" : "overlapping"}`
    );
    const pickerControls = {
      "SV square": m.sv,
      "hue slider": m.hue,
      R: m.rgb[0],
      G: m.rgb[1],
      B: m.rgb[2],
      "hex field": m.hex,
      "hex copy button": m.hexCopy,
      "theme button": m.useThemeButton,
      ...m.eyedropper ? { eyedropper: m.eyedropper } : {}
    };
    const unreachable = Object.entries(pickerControls).filter(([, el]) => !reachable(el)).map(([name]) => name);
    check(
      35,
      "Every picker control is reachable (scrolled into view, its centre hit-tests to it)",
      !unreachable.length,
      unreachable.length ? `not reachable: ${unreachable.join(", ")}` : `${Object.keys(pickerControls).length} controls`
    );
    const hexLabel = m.root.querySelector(".gpb-hex-row > label");
    check(36, "Hex label reads 'HEX:'", hexLabel?.textContent === "HEX:", JSON.stringify(hexLabel?.textContent ?? null));
    const columnRect = controls.getBoundingClientRect();
    const hexRect = m.hexWrap.getBoundingClientRect();
    check(
      36,
      "Hex field (with its copy button) is at most 55 % of the right column's width",
      hexRect.width <= 0.55 * columnRect.width,
      `field ${Math.round(hexRect.width)} px, column ${Math.round(columnRect.width)} px`
    );
    const leftGap = hexLabel.getBoundingClientRect().left - columnRect.left;
    const rightGap = columnRect.right - hexRect.right;
    check(
      36,
      "Hex row is centred in the right column (gaps differ by ≤ 2 px)",
      Math.abs(leftGap - rightGap) <= 2,
      `left gap ${leftGap.toFixed(1)} px, right gap ${rightGap.toFixed(1)} px`
    );
    check(
      32,
      "Theme stop → 'Following theme colour', disabled",
      m.useThemeButton.disabled && m.useThemeButton.textContent === "Following theme colour",
      m.useThemeButton.textContent
    );
    check(
      32,
      "Eyedropper shown exactly when window.EyeDropper exists",
      !!m.eyedropper === !!window.EyeDropper,
      `EyeDropper ${!!window.EyeDropper}, button ${!!m.eyedropper}`
    );
    rootStyle.setProperty("--spice-button", PROBE, "important");
    await tick();
    const swatch = computedHex(themeDot, "backgroundColor");
    const pickerSeen = m.hex.value;
    restoreButton();
    await tick();
    check(
      11,
      "Picker: theme dot and picker follow a runtime --spice-button change",
      swatch === PROBE && pickerSeen === PROBE,
      `dot ${swatch}, picker ${pickerSeen}`
    );
    check(
      34,
      "Theme dots: no dashed ring, 'Theme colour' tooltip",
      getComputedStyle(themeDot).borderTopStyle !== "dashed" && themeDot.title.split("\n")[0] === "Theme colour",
      `border ${getComputedStyle(themeDot).borderTopStyle}, title "${themeDot.title}"`
    );
    pointer(m.sv, "pointerdown", 0.9, 0.1);
    pointer(m.sv, "pointermove", 0.5, 0.5);
    await frame();
    const svExpected = hsvToHex({ h: pickerHsv.h, s: 0.5, v: 0.5 });
    const svLive = settings.stops[0].color;
    pointer(m.sv, "pointerup", 0.5, 0.5);
    check(
      32,
      "Dragging in the square: theme stop → custom, live, dot updated in place, bar follows",
      settings.stops[0].kind === "custom" && svLive === svExpected && settings.stops[0].color === svExpected && !themeDot.classList.contains("gpb-theme") && inPlace(svExpected),
      `expected ${svExpected}, live ${svLive}; ${state()}`
    );
    stillOpen("dragging in the picker's square");
    pointer(m.hue, "pointerdown", 1 / 3, 0.5);
    pointer(m.hue, "pointerup", 1 / 3, 0.5);
    check(32, "Dragging the hue bar to 120° → #408040 everywhere", settings.stops[0].color === "#408040" && inPlace("#408040") && m.hex.value === "#408040" && m.rgb.map((f) => f.value).join() === "64,128,64", state());
    stillOpen("dragging the hue bar");
    [10, 20, 30].forEach((n, i) => m.rgb[i].value = String(n));
    m.rgb[2].dispatchEvent(new Event("input", { bubbles: true }));
    check(32, "R/G/B fields 10/20/30 → #0a141e everywhere", settings.stops[0].color === "#0a141e" && inPlace("#0a141e") && m.hex.value === "#0a141e", state());
    m.rgb[0].value = "300";
    m.rgb[0].dispatchEvent(new Event("input", { bubbles: true }));
    check(32, "R/G/B: 300 is flagged and ignored", m.rgb[0].getAttribute("aria-invalid") === "true" && settings.stops[0].color === "#0a141e", state());
    m.rgb[0].dispatchEvent(new Event("change", { bubbles: true }));
    const typeHex = (value) => {
      m.hex.value = value;
      m.hex.dispatchEvent(new Event("input", { bubbles: true }));
    };
    typeHex("ABCDEF");
    const afterPlain = settings.stops[0].color;
    typeHex("#0f0");
    check(
      32,
      "Hex field accepts rrggbb and #rgb, case-insensitive; dot, bar and R/G/B follow",
      afterPlain === "#abcdef" && settings.stops[0].color === "#00ff00" && inPlace("#00ff00") && m.rgb.map((f) => f.value).join() === "0,255,0",
      `${afterPlain}; ${state()}`
    );
    typeHex("#zz12");
    check(
      32,
      "Invalid hex is flagged and ignored",
      m.hex.getAttribute("aria-invalid") === "true" && settings.stops[0].color === "#00ff00",
      `aria-invalid ${m.hex.getAttribute("aria-invalid")}, colour ${settings.stops[0].color}`
    );
    m.hex.dispatchEvent(new Event("change", { bubbles: true }));
    check(
      32,
      "Leaving the hex field restores the normalised value",
      m.hex.value === "#00ff00" && m.hex.getAttribute("aria-invalid") === "false",
      m.hex.value
    );
    stillOpen("editing R/G/B and hex");
    check(
      32,
      "Custom stop → 'Use theme colour' enabled",
      !m.useThemeButton.disabled && m.useThemeButton.textContent === "Use theme colour",
      m.useThemeButton.textContent
    );
    m.useThemeButton.click();
    await sleep(20);
    stillOpen("'Use theme colour'");
    check(
      32,
      "'Use theme colour' → theme stop, button shows 'Following theme colour', dot updated in place",
      settings.stops[0].kind === "theme" && !("color" in settings.stops[0]) && m.useThemeButton.disabled && m.useThemeButton.textContent === "Following theme colour" && dots()[0] === themeDot && selectionIs("s1") && styleText().includes(THEME_COLOUR),
      `${JSON.stringify(settings.stops[0])}, button "${m.useThemeButton.textContent}"`
    );
    rightClick(dots()[1]);
    check(35, "Right-click opens the menu without changing the selection", menuShown() && selectionIs("s1"), selection());
    closePopover();
    setTestSettings(true, [custom("s1", RED), custom("s2", GREEN), custom("s3", BLUE)]);
    selectStop("s3");
    const draggable = [...m.root.querySelectorAll('[draggable="true"]')];
    const stopEls = m.stopsRow.querySelectorAll(".gpb-stop");
    if (stopEls.length < 3) {
      check(8, "Drag-and-drop test setup", false, `${stopEls.length} stop element(s), expected 3`);
      return;
    }
    const dt = new DataTransfer();
    stopEls[0].dispatchEvent(new DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: dt }));
    const lastRect = stopEls[2].getBoundingClientRect();
    const at = { clientX: lastRect.right + 4, clientY: lastRect.top + lastRect.height / 2 };
    m.stopsRow.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt, ...at }));
    const markerShown = !m.stopsRow.querySelector(".gpb-marker").hidden;
    m.stopsRow.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt, ...at }));
    const order = settings.stops.map((s) => s.id).join();
    check(
      8,
      "Dragging stop 1 past the last stop moves it to the end",
      order === "s2,s3,s1" && markerShown,
      `order ${order}, marker shown ${markerShown}`
    );
    click(dots()[0]);
    check(8, "A click straight after a drag doesn't change the selection", selectionIs("s3"), selection());
    check(
      8,
      "Only the colour dots are draggable, never an input",
      draggable.length === 3 && draggable.every((el) => el.classList.contains("gpb-stop") && el.tagName === "BUTTON"),
      draggable.map((el) => `${el.tagName.toLowerCase()}.${el.className}`).join(", ")
    );
    stillOpen("dragging a stop");
    setTestSettings(true, [custom("s1", RED), custom("s2", GREEN), custom("s3", BLUE)]);
    selectStop("s2");
    const stopOrder = () => settings.stops.map((s) => s.id).join();
    const barOrder = () => {
      const css2 = styleText();
      return settings.stops.map((s) => [s.id, css2.indexOf(s.color)]).sort((a, b) => a[1] - b[1]).map(([id]) => id).join();
    };
    const altKey = (id, key) => press(dotEl(id), key, { altKey: true });
    const focusedOn = (id) => !!dotEl(id) && document.activeElement === dotEl(id);
    const kbState = () => `order ${stopOrder()}, bar ${barOrder()}, focus ${document.activeElement?.dataset?.id ?? document.activeElement?.className ?? "none"}, ${selection()}, announced "${m.announce.textContent}"`;
    const moved = (expected2, position) => stopOrder() === expected2 && barOrder() === expected2 && focusedOn("s1") && selectionIs("s2") && m.announce.textContent === `Moved to position ${position} of 3`;
    const navState = () => `${location.href} ${window.Spicetify?.Platform?.History?.location?.pathname ?? ""}`;
    const navBefore = navState();
    dotEl("s1").focus();
    altKey("s1", "ArrowRight");
    check(
      24,
      "Alt+→ on the first of three moves it to position 2; the bar's gradient order follows",
      stopOrder() === "s2,s1,s3" && barOrder() === "s2,s1,s3",
      kbState()
    );
    check(
      24,
      "After the move, focus is on the moved dot and the selection is unchanged",
      focusedOn("s1") && selectionIs("s2"),
      kbState()
    );
    check(
      24,
      "The new position is announced in a polite live region and the aria-label",
      m.announce.textContent === "Moved to position 2 of 3" && m.announce.getAttribute("aria-live") === "polite" && dotEl("s1").getAttribute("aria-label") === `Colour 2 of 3: ${RED}`,
      `announced "${m.announce.textContent}", aria-label "${dotEl("s1")?.getAttribute("aria-label")}"`
    );
    stillOpen("Alt+→ on a dot");
    altKey("s1", "End");
    check(24, "Alt+End moves it to last (focus kept, selection unchanged, announced)", moved("s2,s3,s1", 3), kbState());
    stillOpen("Alt+End on a dot");
    altKey("s1", "Home");
    check(24, "Alt+Home moves it back to first (focus kept, selection unchanged, announced)", moved("s1,s2,s3", 1), kbState());
    stillOpen("Alt+Home on a dot");
    const unmoved = dots();
    const leftKept = altKey("s1", "ArrowLeft");
    const rightKept = altKey("s3", "ArrowRight");
    check(
      24,
      "Alt+← on the first dot and Alt+→ on the last change nothing (the keys are still consumed)",
      stopOrder() === "s1,s2,s3" && dots().every((el, i) => el === unmoved[i]) && !leftKept && !rightKept,
      `${kbState()}, default prevented ${!leftKept}/${!rightKept}`
    );
    stillOpen("Alt+arrows at the edges");
    dotEl("s1").focus();
    const plainKept = press(dotEl("s1"), "ArrowRight");
    check(
      24,
      "Plain → without Alt doesn't reorder",
      stopOrder() === "s1,s2,s3" && dots().every((el, i) => el === unmoved[i]) && plainKept,
      kbState()
    );
    check(
      24,
      "Every dot's tooltip includes 'Drag or Alt+←/→ to reorder'",
      dots().every((el) => el.title.endsWith(`
${REORDER_HINT}`)),
      dots().map((el) => JSON.stringify(el.title)).join(", ")
    );
    await sleep(50);
    check(
      24,
      "Alt+arrow keys on a dot don't navigate Spotify (Back/Forward)",
      navState() === navBefore,
      `before ${navBefore}, after ${navState()}`
    );
    setTestSettings(true, [custom("s1", RED), custom("s2", GREEN), custom("s3", BLUE)]);
    selectStop("s1");
    dotEl("s2").focus();
    const deleteKept = press(dotEl("s2"), "Delete");
    await sleep(20);
    const deleteOpen = m.root.isConnected && modal === m;
    check(
      49,
      "Delete on a focused, unselected dot removes that dot and keeps the selection; focus on the dot now at its index; announced",
      deleteOpen && !deleteKept && stopOrder() === "s1,s3" && selectionIs("s1") && focusedOn("s3") && m.announce.textContent === "Colour removed, 2 left",
      `${kbState()}, default prevented ${!deleteKept}`
    );
    stillOpen("Delete on a dot");
    selectStop("s3");
    dotEl("s3").focus();
    const backspaceKept = press(dotEl("s3"), "Backspace");
    await sleep(20);
    const backspaceOpen = m.root.isConnected && modal === m;
    check(
      49,
      "Backspace on the selected (last) dot removes it; the selection moves as with Remove; focus on the dot now at that index (clamped)",
      backspaceOpen && !backspaceKept && stopOrder() === "s1" && selectionIs("s1") && focusedOn("s1") && !settings.gradient && m.announce.textContent === "Colour removed, 1 left",
      `${kbState()}, gradient ${settings.gradient}, default prevented ${!backspaceKept}`
    );
    stillOpen("Backspace on a dot");
    const lastKept = press(dotEl("s1"), "Delete");
    check(
      49,
      "Delete with one colour removes nothing, but the key is consumed",
      stopOrder() === "s1" && !lastKept,
      `${kbState()}, default prevented ${!lastKept}`
    );
    setTestSettings(true, [custom("s1", RED), custom("s2", GREEN)]);
    selectStop("s2");
    m.hex.focus();
    const hexKept = press(m.hex, "Backspace");
    check(
      49,
      "Backspace in the hex field removes no dot (and isn't consumed)",
      stopOrder() === "s1,s2" && hexKept,
      `${kbState()}, default prevented ${!hexKept}`
    );
    await sleep(50);
    check(49, "Delete and Backspace on a dot don't navigate Spotify", navState() === navBefore, `before ${navBefore}, after ${navState()}`);
    const realClick = (el) => {
      const r = el.getBoundingClientRect();
      const init = {
        bubbles: true,
        cancelable: true,
        composed: true,
        button: 0,
        detail: 1,
        clientX: r.left + r.width / 2,
        clientY: r.top + r.height / 2
      };
      const ptr = { pointerId: 1, pointerType: "mouse", isPrimary: true };
      el.dispatchEvent(new PointerEvent("pointerdown", { ...init, ...ptr, buttons: 1 }));
      el.dispatchEvent(new MouseEvent("mousedown", { ...init, buttons: 1 }));
      el.dispatchEvent(new PointerEvent("pointerup", { ...init, ...ptr, buttons: 0 }));
      el.dispatchEvent(new MouseEvent("mouseup", init));
      el.dispatchEvent(new MouseEvent("click", init));
    };
    const copyRect = m.hexCopy.getBoundingClientRect();
    const wrapRect = m.hexWrap.getBoundingClientRect();
    const hexStyle = getComputedStyle(m.hex);
    const copySvg = m.hexCopy.querySelector("svg:not([hidden])");
    const focusables = [...m.root.querySelectorAll("button, input, [tabindex]")].filter((el) => el.tabIndex >= 0 && !el.disabled && !el.hidden);
    check(
      56,
      "The copy button sits inside the hex field's wrap at its right edge, about 24 × 24 px, with a 14 px icon; the text box ends before it; Tab order after the field",
      m.hexWrap.contains(m.hexCopy) && m.hexWrap.contains(m.hex) && Math.abs(wrapRect.right - copyRect.right) <= 4 && copyRect.left >= wrapRect.left && Math.abs(copyRect.width - 24) <= 1 && Math.abs(copyRect.height - 24) <= 1 && Math.abs((copyRect.top + copyRect.bottom) / 2 - (wrapRect.top + wrapRect.bottom) / 2) <= 1 && parseFloat(hexStyle.paddingRight) >= copyRect.width && Math.abs(copySvg?.getBoundingClientRect().width - 14) <= 0.5 && m.hexCopy.getAttribute("aria-label") === HEX_COPY_LABEL && m.hexCopy.title === HEX_COPY_LABEL && m.hexCopy.type === "button" && focusables.indexOf(m.hexCopy) === focusables.indexOf(m.hex) + 1,
      `button ${copyRect.width.toFixed(1)}×${copyRect.height.toFixed(1)}, ${(wrapRect.right - copyRect.right).toFixed(1)} px from the right; padding-right ${hexStyle.paddingRight}; wrap ${wrapRect.width.toFixed(1)} px, field ${m.hex.getBoundingClientRect().width.toFixed(1)} px`
    );
    const hexCopyRules = [...m.root.querySelector("style")?.sheet?.cssRules ?? []].filter((r) => r.selectorText);
    const hexCopyHover = hexCopyRules.find((r) => /\.gradient-bars-icon-button:hover/.test(r.selectorText) && r.style.getPropertyValue("color").trim() === "var(--spice-text)");
    const hexCopyFocus = hexCopyRules.find((r) => /gradient-bars-icon-button\):focus-visible/.test(r.selectorText) && /outline: 2px solid/.test(r.cssText));
    const subtextProbe = document.createElement("span");
    subtextProbe.style.color = "var(--spice-subtext)";
    m.hexWrap.append(subtextProbe);
    const subtextColour = getComputedStyle(subtextProbe).color;
    subtextProbe.remove();
    check(
      56,
      "The copy button is --spice-subtext at rest and --spice-text on hover (CSSOM fallback, unless the theme styles it), with a focus ring",
      !!hexCopyHover && !!hexCopyFocus && (themed(m.hexCopy) || getComputedStyle(m.hexCopy).color === subtextColour),
      `rest ${themed(m.hexCopy) ? "styled by the theme" : `${getComputedStyle(m.hexCopy).color} (subtext ${subtextColour})`}; ${hexCopyHover ? `"${hexCopyHover.cssText}"` : "no hover rule"}; ${hexCopyFocus ? "focus ring" : "no focus rule"}`
    );
    {
      const realSources2 = { ...clipboardSources };
      let copied = null;
      let failing = false;
      try {
        clipboardSources.api = () => ({ copy: async (text) => {
          if (failing) throw new Error("stub");
          copied = text;
        } });
        clipboardSources.clipboard = () => ({ writeText: async () => {
          throw new Error("stub");
        } });
        clipboardSources.execCommand = () => !failing && false;
        const iconShows = (name) => name === "check" === !m.hexCopyCheck.hasAttribute("hidden") && name === "check" === m.hexCopyIcon.hasAttribute("hidden");
        const copyNode = m.hexCopy;
        setTestSettings(true, [custom("s1", RED), custom("s2", GREEN), theme("s3")]);
        selectStop("s2");
        const before = JSON.stringify(settings);
        const dotNodes2 = dots();
        realClick(copyNode);
        await sleep(20);
        const unchanged = () => JSON.stringify(settings) === before && selectionIs("s2") && dots().every((el, i) => el === dotNodes2[i]) && dots().length === dotNodes2.length && copyNode.isConnected;
        check(
          56,
          "A click copies the selected stop's #rrggbb, shows the check and announces 'Hex code copied'; settings, selection and dots unchanged",
          copied === GREEN && iconShows("check") && m.announce.textContent === "Hex code copied" && unchanged() && m.hex.value === GREEN,
          `copied ${copied}, icon ${iconShows("check") ? "check" : "copy"}, announced "${m.announce.textContent}"`
        );
        stillOpen("the hex copy button");
        await sleep(HEX_COPIED_MS + 200);
        check(56, `The copy icon is back after ${HEX_COPIED_MS / 1e3} s`, iconShows("copy"), iconShows("copy") ? "copy icon" : "still the check");
        copied = null;
        selectStop("s3");
        realClick(copyNode);
        await sleep(20);
        const themeHex2 = resolveStop(theme("s3"));
        check(
          56,
          "On a theme stop it copies the resolved colour as #rrggbb, and the stop stays a theme stop",
          copied === themeHex2 && /^#[0-9a-f]{6}$/.test(copied ?? "") && findStop("s3")?.kind === "theme",
          `copied ${copied}, resolved ${themeHex2}`
        );
        selectStop("s1");
        m.hex.focus({ preventScroll: true });
        m.hex.value = "#12";
        m.hex.dispatchEvent(new Event("input", { bubbles: true }));
        copied = null;
        const beforeInvalid = JSON.stringify(settings);
        realClick(copyNode);
        await sleep(20);
        check(
          56,
          "While the field holds invalid text, it copies the last valid colour; the field keeps its text and focus",
          copied === RED && m.hex.value === "#12" && document.activeElement === m.hex && JSON.stringify(settings) === beforeInvalid,
          `copied ${copied}, field "${m.hex.value}", focus .${document.activeElement?.className}`
        );
        m.hex.dispatchEvent(new Event("change", { bubbles: true }));
        failing = true;
        copyNode.focus({ preventScroll: true });
        await copyHex(m);
        check(
          56,
          "If every tier fails, the field's text is selected so Ctrl+C works",
          document.activeElement === m.hex && m.hex.selectionStart === 0 && m.hex.selectionEnd === m.hex.value.length && m.hex.value === RED,
          `focus .${document.activeElement?.className}, selected ${m.hex.selectionStart}–${m.hex.selectionEnd}`
        );
        stillOpen("the hex copy button");
      } finally {
        Object.assign(clipboardSources, realSources2);
      }
    }
    const resetBtn = m.resetButton;
    const isArmed = () => resetBtn.classList.contains("gpb-armed") && m.resetLabel.textContent === RESET_CONFIRM_LABEL;
    const isIdle = () => !resetBtn.classList.contains("gpb-armed") && m.resetLabel.textContent === "Reset";
    const resetState = () => `label "${m.resetLabel.textContent}", armed class ${resetBtn.classList.contains("gpb-armed")}, stops ${settings.stops.map((s) => s.id).join()}`;
    const beforeReset = JSON.stringify(settings);
    const idleWidth = resetBtn.getBoundingClientRect().width;
    realClick(resetBtn);
    const armedWidth = resetBtn.getBoundingClientRect().width;
    check(
      37,
      "First click on Reset doesn't reset; label 'Confirm reset?' with the warning class",
      JSON.stringify(settings) === beforeReset && isArmed(),
      resetState()
    );
    check(
      37,
      "Reset button keeps its width when armed (≤ 1 px)",
      Math.abs(armedWidth - idleWidth) <= 1,
      `Reset ${idleWidth.toFixed(1)} px, Confirm reset? ${armedWidth.toFixed(1)} px`
    );
    realClick(resetBtn);
    check(
      10,
      "Second click on Reset → defaults and an empty stylesheet",
      JSON.stringify(settings) === JSON.stringify(defaultSettings()) && styleText() === "",
      JSON.stringify(settings)
    );
    stillOpen("Reset");
    check(35, "Reset selects the first dot", selectionIs(settings.stops[0].id), selection());
    check(
      37,
      "After resetting, the same button reads 'Reset' again",
      m.resetButton === resetBtn && resetBtn.isConnected && isIdle(),
      resetState()
    );
    setTestSettings(true, [custom("s1", RED), custom("s2", GREEN)]);
    selectStop("s1");
    const armedBase = JSON.stringify(settings);
    realClick(resetBtn);
    const armedAtStart = isArmed();
    await sleep(RESET_CONFIRM_MS + 200);
    check(
      37,
      `Armed Reset disarms after ${RESET_CONFIRM_MS / 1e3} s without resetting`,
      armedAtStart && isIdle() && JSON.stringify(settings) === armedBase,
      resetState()
    );
    realClick(resetBtn);
    press(resetBtn, "Escape");
    check(37, "Escape disarms Reset without resetting", isIdle() && JSON.stringify(settings) === armedBase, resetState());
    stillOpen("Escape on an armed Reset");
    realClick(resetBtn);
    realClick(dots()[1]);
    check(
      37,
      "Clicking a dot disarms Reset without resetting; the selection moves",
      isIdle() && JSON.stringify(settings) === armedBase && selectionIs("s2"),
      `${resetState()}; ${selection()}`
    );
    const modeNodes = [...m.modeButtons];
    const modeBtn = (mode) => modeNodes[MODES.indexOf(mode)];
    const spreadState = () => `mode ${settings.mode}, gradient ${settings.gradient}, checked ${modeNodes.filter((b) => b.getAttribute("aria-checked") === "true").map((b) => b.dataset.mode).join() || "none"}, tabindex ${modeNodes.map((b) => b.tabIndex).join()}, disabled ${modeNodes.map((b) => b.disabled).join()}, focus ${document.activeElement?.dataset?.mode ?? document.activeElement?.className}, hint "${m.spreadHint.textContent}"`;
    const spreadShows = (mode, enabled) => settings.mode === mode && m.spread.isConnected && [...m.modes.querySelectorAll(".gpb-mode")].every((b, i) => b === modeNodes[i] && b.isConnected) && modeNodes.every((b) => {
      const on = b.dataset.mode === mode;
      return b.getAttribute("aria-checked") === "true" === on && b.tabIndex === (on ? 0 : -1) && b.disabled === !enabled;
    }) && m.spreadHint.textContent === (enabled ? SPREAD_HINTS[mode] : SPREAD_OFF_HINT);
    setTestSettings(true, [custom("s1", RED), custom("s2", GREEN), custom("s3", BLUE)]);
    const dotsBeforeMode = dots();
    realClick(modeBtn("anchored"));
    check(
      15,
      "Clicking Anchored applies it live (clip-path in the stylesheet), updates the row in place, dots not re-rendered",
      spreadShows("anchored", true) && styleText().includes("clip-path:") && dots().every((el, i) => el === dotsBeforeMode[i]),
      spreadState()
    );
    stillOpen("choosing Anchored");
    check(
      40,
      "No --spice-rgb-button in the modal CSS (Hazy leaves it stale)",
      !modalCss().includes("--spice-rgb-button"),
      modalCss().match(/[^\n]*--spice-rgb-button[^\n]*/)?.[0] ?? "not used"
    );
    const fmt = (rgb) => rgb ? `rgb(${rgb.slice(0, 3).map(Math.round).join(", ")}${rgb[3] < 1 ? ` / ${rgb[3]}` : ""})` : "unparsed";
    await withoutTransitions(modeNodes, async () => {
      for (const probe of ["#123456", "#ffe680"]) {
        rootStyle.setProperty("--spice-button", probe, "important");
        await sleep(250);
        const button = modeBtn("anchored");
        const bg = parseRgb(getComputedStyle(button).backgroundColor);
        const label = parseRgb(getComputedStyle(button).color);
        const options = { "--spice-text": computedRgb(m.modes, "var(--spice-text)"), "--spice-main": computedRgb(m.modes, "var(--spice-main)") };
        const want = hexToRgb(probe);
        const [best, bestRgb] = Object.entries(options).sort(([, a], [, b]) => (b ? contrast(b, want) : 0) - (a ? contrast(a, want) : 0))[0];
        const same = (a, b) => !!(a && b) && a.slice(0, 3).every((v, i) => Math.abs(v - b[i]) <= 1);
        const ratio = label ? contrast(label, want) : 0;
        check(
          43,
          `Checked Spread button is filled with a runtime --spice-button (${probe}, opaque); its label uses the higher-contrast option, ≥ 4.5:1`,
          themed(button) || same(bg, want) && bg[3] === 1 && same(label, bestRgb) && label[3] === 1 && ratio >= 4.5,
          `${themed(button) ? "styled by the theme (#33); " : ""}background ${fmt(bg)}, label ${fmt(label)} (${ratio.toFixed(2)}:1), expected ${best} ${fmt(bestRgb)}; ` + Object.entries(options).map(([k, v]) => `${k} ${v ? contrast(v, want).toFixed(2) : "?"}:1`).join(", ")
        );
      }
    });
    restoreButton();
    await sleep(250);
    realClick(modeBtn("slide"));
    check(
      15,
      "Clicking Slide → Slide, hint updated in place",
      spreadShows("slide", true) && !styleText().includes("clip-path:"),
      spreadState()
    );
    stillOpen("choosing Slide");
    await sleep(SAVE_DELAY + 100);
    const savedMode = JSON.parse(Spicetify.LocalStorage.get(settingsKey()) ?? "{}").mode;
    check(15, "The chosen mode is saved", savedMode === "slide", `stored mode ${savedMode}`);
    realClick(modeBtn("compress"));
    modeBtn("compress").focus();
    const keySteps = [];
    for (const [key, expected2] of [["ArrowRight", "anchored"], ["End", "slide"], ["Home", "compress"], ["ArrowLeft", "slide"]]) {
      press(document.activeElement, key);
      keySteps.push(`${key} → ${settings.mode}${settings.mode === expected2 && document.activeElement === modeBtn(expected2) && spreadShows(expected2, true) ? "" : ` (expected ${expected2} focused)`}`);
    }
    const altKept = press(document.activeElement, "ArrowRight", { altKey: true });
    keySteps.push(`Alt+→ → ${settings.mode}${settings.mode === "slide" && altKept ? "" : " (expected no change)"}`);
    check(
      15,
      "Spread keyboard: →, End, Home and ← (wrapping) change the mode and move focus; Alt+→ doesn't",
      !keySteps.some((step2) => step2.includes("expected")),
      keySteps.join(", ")
    );
    stillOpen("changing Spread with the keyboard");
    await checkHoverRow(check, m, { realClick, press, saveDelay: SAVE_DELAY });
    stillOpen("changing the hover effect");
    setTestSettings(true, [custom("s1", RED), custom("s2", GREEN)], "anchored");
    const gradientSteps = [];
    const step = (label, enabled) => gradientSteps.push(`${label}: ${spreadShows("anchored", enabled) ? "ok" : `wrong (${spreadState()})`}`);
    realClick(m.switchButton);
    step("switch off", false);
    realClick(m.switchButton);
    step("switch on", true);
    rightClick(dots()[1]);
    m.removeItem.click();
    await sleep(20);
    step("remove to one colour", false);
    const disabledWithOne = spreadShows("anchored", false) && settings.stops.length === 1;
    realClick(m.plusButton);
    step("+", true);
    realClick(m.minusButton);
    await sleep(20);
    step("− to one colour", false);
    rightClick(dots()[0]);
    m.duplicateItem.click();
    await sleep(20);
    step("Duplicate", true);
    check(
      15,
      "Row disabled with one colour: buttons disabled, hint 'Applies when the gradient is on.'",
      disabledWithOne,
      gradientSteps[2]
    );
    check(
      15,
      "The Gradient switch, Remove, the stepper's + and − and Duplicate disable/enable the row in place (mode kept)",
      gradientSteps.every((s) => s.endsWith(": ok")),
      gradientSteps.join("; ")
    );
    stillOpen("gradient changes with the Spread row");
    const gpbWarnings = (fn) => {
      const original2 = console.warn;
      let count = 0;
      console.warn = (...args) => String(args[0]).startsWith("[gpb]") ? count++ : original2(...args);
      try {
        return [fn(), count];
      } finally {
        console.warn = original2;
      }
    };
    const presetsJson = (list) => JSON.stringify({ version: PRESETS_VERSION, presets: list });
    const own = (id, name, s) => ({ id, name, settings: s });
    const sampleA = { gradient: true, mode: "anchored", stops: [theme("s1"), custom("s2", RED)] };
    const sampleB = { gradient: false, mode: "slide", stops: [custom("s1", BLUE)] };
    const names = (list) => list.map((p) => p.name).join(", ");
    setPresets([own("p1", "One", sampleA), own("p2", "Two", sampleB)]);
    savePresets();
    const [reloadedPresets, reloadWarnings] = gpbWarnings(() => loadPresets());
    check(
      21,
      "Presets store: save → load round-trip in gpb:presets (theme and custom stops, gradient, mode); gpb:settings untouched",
      JSON.stringify(reloadedPresets) === JSON.stringify(presets) && !reloadWarnings && JSON.parse(Spicetify.LocalStorage.get(presetsKey())).version === PRESETS_VERSION,
      `${names(reloadedPresets)}; ${reloadWarnings} warning(s); ${Spicetify.LocalStorage.get(presetsKey()).length} characters`
    );
    const [kept, dropWarnings] = gpbWarnings(() => loadPresets(presetsJson([
      own("p1", "  Good  ", sampleA),
      own("p2", "Bad hex", { ...sampleA, stops: [custom("s1", "#12345")] }),
      own("p3", "   ", sampleB),
      own("p4", "x".repeat(PRESET_NAME_MAX + 1), sampleB),
      own("p5", "Bad mode", { ...sampleB, mode: "sideways" }),
      { id: "p6", name: "No settings" },
      own("p1", "Same id", sampleB),
      own("p7", "good", sampleB)
    ])));
    check(
      21,
      "Invalid presets are dropped with one [gpb] warning; names trimmed; a name clash gets ' (2)'",
      names(kept) === "Good, good (2)" && dropWarnings === 1,
      `kept ${names(kept)}; ${dropWarnings} warning(s)`
    );
    const corrupt = ["{nope", JSON.stringify({ version: 2, presets: [] }), JSON.stringify([1, 2]), JSON.stringify({ version: 1 })].map((raw) => gpbWarnings(() => loadPresets(raw)));
    check(
      21,
      "A corrupt or unknown gpb:presets gives an empty list and one warning",
      corrupt.every(([list, warnings]) => list.length === 0 && warnings === 1),
      corrupt.map(([list, warnings]) => `${list.length} presets/${warnings} warning(s)`).join(", ")
    );
    const [capped, capWarnings] = gpbWarnings(
      () => loadPresets(presetsJson(Array.from({ length: MAX_PRESETS + 2 }, (_, i) => own(`p${i + 1}`, `Mine ${i + 1}`, sampleB))))
    );
    setPresets([own("p1", "Mine", sampleB)]);
    const clashes = [uniqueName("Mine"), uniqueName("fairy"), uniqueName(" Spaced "), uniqueName("y".repeat(30))];
    setPresets([own("p1", "y".repeat(PRESET_NAME_MAX), sampleB)]);
    const longClash = uniqueName("y".repeat(PRESET_NAME_MAX));
    check(
      21,
      `At most ${MAX_PRESETS} presets load; names are unique (built-ins included, any case), trimmed and ≤ ${PRESET_NAME_MAX} characters`,
      capped.length === MAX_PRESETS && capWarnings === 1 && clashes.join("|") === `Mine (2)|fairy (2)|Spaced|${"y".repeat(PRESET_NAME_MAX)}` && longClash.length === PRESET_NAME_MAX && longClash.endsWith(" (2)"),
      `${capped.length} loaded, ${capWarnings} warning(s); ${clashes.join(" | ")} | ${longClash}`
    );
    setPresets([]);
    savePresets();
    const builtInsBefore = BUILT_IN_PRESETS.map((p) => p.id).join();
    check(
      21,
      "Built-ins can't be deleted, renamed or updated",
      deletePreset("b:fairy") === null && !renamePreset("b:fairy", "Sea") && !updatePreset("b:fairy") && BUILT_IN_PRESETS.map((p) => p.id).join() === builtInsBefore && BUILT_IN_PRESETS[4].name === "Fairy",
      builtInsBefore
    );
    const expectedBuiltIns = [
      ["b:void", "Void", "gpb1:eyJnIjoxLCJtIjoiYyIsInMiOlsiODM3MmZkIiwiNWE4MmZmIiwiODM3MmZkIl19"],
      ["b:sunset", "Sunset", "gpb1:eyJnIjoxLCJtIjoiYyIsInMiOlsiNmUzM2ZmIiwiZmY1ZjZkIiwiZmZjMzcxIl19"],
      ["b:aurora", "Aurora", "gpb1:eyJnIjoxLCJtIjoiYyIsInMiOlsiMDBmNWEwIiwiMDBkOWY1IiwiN2Y1YWYwIl19"],
      ["b:neon", "Neon", "gpb1:eyJnIjoxLCJtIjoiYyIsInMiOlsiZmYwMGNjIiwiMzMzM2ZmIiwiMzNmN2ZmIl19"],
      ["b:fairy", "Fairy", "gpb1:eyJnIjoxLCJtIjoiYyIsInMiOlsiZmY1OWQxIiwiZmZiODAwIiwiNzdiYzAwIl19"]
    ];
    const builtInMismatches = expectedBuiltIns.filter(([id, name, code], i) => {
      const preset = BUILT_IN_PRESETS[i];
      const applied = preset && presetSettings(preset, { mode: "compress" });
      const decoded = decodeCode(code);
      return !preset || preset.id !== id || preset.name !== name || encodeCode(applied) !== code || !decoded || !sameSettings(decoded, applied) || applied.stops.some((stop) => stop.kind !== "custom");
    }).map(([id]) => id);
    check(
      53,
      "The built-ins are exactly Void, Sunset, Aurora, Neon, Fairy (in order, fixed colours); each encodes to and decodes from its code",
      BUILT_IN_PRESETS.length === expectedBuiltIns.length && !builtInMismatches.length,
      builtInMismatches.length ? `mismatch: ${builtInMismatches.join(", ")}` : BUILT_IN_PRESETS.map((p) => `${p.name} ${p.colours.join("→")}`).join("; ")
    );
    const [renamedOnLoad, renameWarnings] = gpbWarnings(
      () => loadPresets(presetsJson([own("p3", "fairy", sampleB), own("p1", "Void", sampleA), own("p2", "Ocean", sampleB)]))
    );
    check(
      53,
      "Stored own presets whose names clash with a built-in are renamed on load (' (2)'), ids unchanged, no warning",
      names(renamedOnLoad) === "fairy (2), Void (2), Ocean" && renamedOnLoad.map((p) => p.id).join() === "p3,p1,p2" && !renameWarnings,
      `${names(renamedOnLoad)}; ids ${renamedOnLoad.map((p) => p.id).join()}; ${renameWarnings} warning(s)`
    );
    const codeCases = MODES.flatMap((mode) => [true, false].map((gradient) => ({ version: SCHEMA_VERSION, gradient, mode, stops: [theme("a"), custom("b", RED), custom("c", "#00ff7f")] })));
    const roundTrips = codeCases.map((s) => {
      const back = decodeCode(encodeCode(s));
      return !!back && sameSettings(back, s) && back.stops.map((stop) => stop.id).join() === "s1,s2,s3";
    });
    const threeColours = encodeCode({ version: SCHEMA_VERSION, gradient: true, mode: "compress", stops: [custom("a", RED), custom("b", GREEN), custom("c", BLUE)] });
    check(
      21,
      "Code round-trip: theme and custom stops, every mode, gradient on and off (ids s1…sN)",
      roundTrips.every(Boolean) && threeColours.startsWith(CODE_PREFIX),
      `${roundTrips.filter(Boolean).length}/${roundTrips.length}; three colours: ${threeColours} (${threeColours.length} characters)`
    );
    const rawCode = (data) => CODE_PREFIX + btoa(JSON.stringify(data)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const validBody = threeColours.slice(CODE_PREFIX.length);
    const invalidCodes = {
      garbage: "garbage",
      empty: "",
      "wrong prefix": `gpb2:${validBody}`,
      "prefix only": CODE_PREFIX,
      "not base64": `${CODE_PREFIX}@@@`,
      "9 stops": rawCode({ g: 1, m: "c", s: Array(9).fill("ff0000") }),
      "bad hex": rawCode({ g: 1, m: "c", s: ["zzzzzz"] }),
      "short hex": rawCode({ g: 1, m: "c", s: ["fff"] }),
      "unknown mode": rawCode({ g: 1, m: "x", s: ["ff0000"] }),
      "no mode": rawCode({ g: 1, s: ["ff0000"] }),
      "g 2": rawCode({ g: 2, m: "c", s: ["ff0000"] })
    };
    const accepted = Object.entries(invalidCodes).filter(([, code]) => decodeCode(code) !== null).map(([name]) => name);
    check(
      21,
      "Invalid codes are rejected: garbage, a wrong prefix, 9 stops, a bad hex and more",
      !accepted.length,
      accepted.length ? `accepted: ${accepted.join(", ")}` : `${Object.keys(invalidCodes).length} rejected`
    );
    check(21, "Whitespace around a code is accepted", !!decodeCode(`  
${threeColours}	 `), "");
    const FIXTURES = {
      gpbVoid: "gpb1:eyJnIjoxLCJtIjoiYyIsInMiOlsiODM3MmZkIiwiNWE4MmZmIiwiODM3MmZkIl19",
      gpbThemeAnchored: "gpb1:eyJnIjoxLCJtIjoiYSIsInMiOlsidCIsImZmNWY2ZCJdfQ",
      gcbVoidAuto: "gcb1:eyJnIjoxLCJ4IjoiYSIsInMiOlsiODM3MmZkIiwiNWE4MmZmIiwiODM3MmZkIl19",
      gcbThemeWhite: "gcb1:eyJnIjoxLCJ4IjoidyIsInMiOlsidCIsImZmNWY2ZCJdfQ",
      gcbSolidThemeDefault: "gcb1:eyJnIjowLCJ4IjoiZCIsInMiOlsidCJdfQ"
    };
    const shapeOf = (decoded) => decoded ? `g ${decoded.gradient ? 1 : 0}, ${decoded.mode}, ${decoded.stops.map((stop) => stop.kind === "theme" ? "t" : stop.color).join("→")}` : "null";
    const fixtureResults = {
      gpbVoid: [shapeOf(decodeCode(FIXTURES.gpbVoid, { mode: "slide" })), "g 1, compress, #8372fd→#5a82ff→#8372fd"],
      gpbThemeAnchored: [shapeOf(decodeCode(FIXTURES.gpbThemeAnchored, { mode: "slide" })), "g 1, anchored, t→#ff5f6d"],
      gcbVoidAuto: [shapeOf(decodeCode(FIXTURES.gcbVoidAuto, { mode: "anchored" })), "g 1, anchored, #8372fd→#5a82ff→#8372fd"],
      gcbVoidAutoSlide: [shapeOf(decodeCode(FIXTURES.gcbVoidAuto, { mode: "slide" })), "g 1, slide, #8372fd→#5a82ff→#8372fd"],
      gcbThemeWhite: [shapeOf(decodeCode(FIXTURES.gcbThemeWhite, { mode: "compress" })), "g 1, compress, t→#ff5f6d"],
      gcbSolidThemeDefault: [shapeOf(decodeCode(FIXTURES.gcbSolidThemeDefault, { mode: "anchored" })), "g 0, anchored, t"]
    };
    const wrongFixtures = Object.entries(fixtureResults).filter(([, [got, want]]) => got !== want);
    check(
      59,
      "Fixtures decode as specified: gpb1: brings its mode; gcb1: brings colours and gradient, keeps the current mode (text colour dropped)",
      !wrongFixtures.length && sameSettings(decodeCode(FIXTURES.gpbVoid), presetSettings(BUILT_IN_PRESETS[0], { mode: "compress" })),
      wrongFixtures.map(([k, [got, want]]) => `${k}: ${got} (expected ${want})`).join("; ") || `${Object.keys(fixtureResults).length} decodes`
    );
    const gcbCode = (data) => GCB_CODE_PREFIX + btoa(JSON.stringify(data)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const invalidGcbCodes = {
      "unknown x": gcbCode({ g: 1, x: "q", s: ["ff0000"] }),
      "no x": gcbCode({ g: 1, s: ["ff0000"] }),
      "m instead of x": gcbCode({ g: 1, m: "c", s: ["ff0000"] }),
      "9 stops": gcbCode({ g: 1, x: "a", s: Array(9).fill("ff0000") }),
      "bad hex": gcbCode({ g: 1, x: "a", s: ["zzzzzz"] }),
      "g 2": gcbCode({ g: 2, x: "a", s: ["ff0000"] }),
      "gcb2:": `gcb2:${FIXTURES.gcbVoidAuto.slice(5)}`,
      "prefix only": GCB_CODE_PREFIX
    };
    const acceptedGcb = Object.entries(invalidGcbCodes).filter(([, code]) => decodeCode(code) !== null).map(([name]) => name);
    check(
      59,
      "Invalid gcb1: codes are rejected, as GCB rejects them: an unknown or missing x, 9 stops, a bad hex, g 2, gcb2:",
      !acceptedGcb.length && !!decodeCode(` ${FIXTURES.gcbThemeWhite} `),
      acceptedGcb.length ? `accepted: ${acceptedGcb.join(", ")}` : `${Object.keys(invalidGcbCodes).length} rejected`
    );
    check(59, "Export stays gpb1:", encodeCode(settings).startsWith(CODE_PREFIX) && !encodeCode(settings).startsWith(GCB_CODE_PREFIX), encodeCode(settings));
    renderChips(m);
    const chipIds = () => [...m.chips.querySelectorAll(".gpb-chip")].filter((el) => !el.hidden).map((el) => el === m.saveChip ? "save" : el.dataset.preset).join();
    const chipOf = (id) => chipEl(id);
    const pressed = () => [...m.chips.querySelectorAll('.gpb-preset-chip[aria-pressed="true"]')].map((el) => el.dataset.preset).join() || "none";
    const undoState = () => `undo "${m.undoText.textContent}"${m.undoButton.hidden ? " (no button)" : " + Undo"}`;
    const undoShows = (message) => m.undoText.textContent === `${message} · ` && !m.undoButton.hidden && m.undoLine.getAttribute("aria-live") === "polite";
    const presetsRect = m.presets.getBoundingClientRect();
    const toolsRect = m.presetsRow.querySelector(".gpb-presets-tools").getBoundingClientRect();
    const labelRect = m.presetsRow.querySelector(".gpb-label").getBoundingClientRect();
    const unreachableChips = [...m.chips.querySelectorAll(".gpb-chip"), m.exportButton, m.importButton].filter((el) => !reachable(el));
    check(
      21,
      "Presets row between Spread and the preview: label left, Export and Import right, every chip reachable",
      m.presets.previousElementSibling === m.hover && m.hover.previousElementSibling === m.spread && m.presets.nextElementSibling === m.preview && // Hover (#3) under Spread
      Math.abs(labelRect.left - presetsRect.left) <= 1 && Math.abs(toolsRect.right - presetsRect.right) <= 1 && !unreachableChips.length,
      `after .${m.presets.previousElementSibling?.className}, before .${m.presets.nextElementSibling?.className}; tools ${(presetsRect.right - toolsRect.right).toFixed(1)} px from the right` + (unreachableChips.length ? `; not reachable: ${unreachableChips.map((el) => el.textContent).join(", ")}` : "")
    );
    const shareButtons = [[m.exportButton, "Export", EXPORT_TITLE], [m.importButton, "Import", IMPORT_TITLE]];
    const shareProblems = shareButtons.flatMap(([el, label, title]) => {
      const cs = getComputedStyle(el);
      const svg = el.querySelector("svg");
      const problems2 = [];
      if (!svg || el.firstElementChild !== svg || Math.abs(svg.getBoundingClientRect().width - 14) > 0.5) problems2.push(`${label}: icon ${svg ? svg.getBoundingClientRect().width.toFixed(1) + " px" : "missing"}`);
      const shown = el.querySelector(".gpb-share-label")?.textContent;
      if (shown !== label || el.title !== title) problems2.push(`${label}: label "${shown}", title "${el.title}"`);
      if (!themed(el) && parseInt(cs.fontWeight, 10) < 700) problems2.push(`${label}: weight ${cs.fontWeight}`);
      return problems2;
    });
    const copyCodeLeft = [...m.root.querySelectorAll("*")].filter((el) => el.childElementCount === 0 && /copy code/i.test(el.textContent));
    check(
      52,
      "Export and Import are buttons with a 14 px icon first, bold labels 'Export' / 'Import' and their titles; no 'Copy code' left",
      !shareProblems.length && !copyCodeLeft.length,
      [...shareProblems, ...copyCodeLeft.map((el) => `"Copy code" in .${el.className}`)].join("; ") || "both fine"
    );
    const shareRules = [...m.root.querySelector("style")?.sheet?.cssRules ?? []].filter((r) => r.selectorText);
    const shareHover = shareRules.find((r) => /\.gradient-bars-button:hover:not\(:disabled\)/.test(r.selectorText) && r.style.getPropertyValue("background-color").trim() === "rgba(var(--spice-rgb-text), .2)");
    const shareOverride = shareRules.find((r) => /\.gpb-share-button/.test(r.selectorText) && /:hover/.test(r.selectorText));
    check(
      52,
      "Hover on Export / Import: the fallback background brightens, as for Reset (read through CSSOM)",
      !!shareHover && !shareOverride && m.exportButton.matches(".gradient-bars-button") && m.importButton.matches(".gradient-bars-button"),
      shareHover ? `"${shareHover.cssText}"` : "no .gradient-bars-button:hover:not(:disabled) fallback rule with background-color rgba(var(--spice-rgb-text), .2)"
    );
    await checkThemeClasses(check, m);
    const chipSwatch = chipOf("b:aurora")?.querySelector(".gpb-chip-swatch");
    const swatchRect = chipSwatch?.getBoundingClientRect();
    const swatchProbe = document.createElement("span");
    swatchProbe.style.backgroundImage = fillImage(presetSettings(BUILT_IN_PRESETS[2]));
    check(
      21,
      "Chips: the built-ins first, then own presets, + Save last; 12 px swatches painted with fillImage()",
      chipIds() === "b:void,b:sunset,b:aurora,b:neon,b:fairy,save" && swatchRect && Math.abs(swatchRect.width - 12) <= 0.5 && Math.abs(swatchRect.height - 12) <= 0.5 && getComputedStyle(chipSwatch).borderRadius === "50%" && chipSwatch.style.backgroundImage === swatchProbe.style.backgroundImage,
      `${chipIds()}; swatch ${swatchRect?.width.toFixed(1)}×${swatchRect?.height.toFixed(1)}, ${chipSwatch?.style.backgroundImage}`
    );
    const rowIds = (row) => [...row.querySelectorAll(".gpb-chip")].filter((el) => !el.hidden).map((el) => el === m.saveChip ? "save" : el.dataset.preset).join();
    const rowsSplit = (own2) => rowIds(m.builtInRow) === BUILT_IN_PRESETS.map((p) => p.id).join() && rowIds(m.ownRow) === [...own2, "save"].join() && m.builtInRow.parentElement === m.chips && m.ownRow.parentElement === m.chips && m.builtInRow.nextElementSibling === m.ownRow;
    const rowGap = m.ownRow.getBoundingClientRect().top - m.builtInRow.getBoundingClientRect().bottom;
    check(
      53,
      "Row 1 holds only the built-ins; row 2 holds just + Save with no own presets; about 8 px between the rows",
      rowsSplit([]) && Math.abs(rowGap - 8) <= 1,
      `row 1 ${rowIds(m.builtInRow)}; row 2 ${rowIds(m.ownRow)}; gap ${rowGap.toFixed(1)} px`
    );
    setTestSettings(true, [custom("s1", RED), custom("s2", GREEN)], "anchored");
    const notAPreset = JSON.stringify(settings);
    const cssBeforePreview = styleText();
    const stripProbe = document.createElement("span");
    const stripShows = (s) => {
      stripProbe.style.backgroundImage = fillImage(s);
      return m.preview.style.backgroundImage === stripProbe.style.backgroundImage;
    };
    const statusText = () => m.undoText.textContent;
    const previewMessage = (name) => `Previewing "${name}" — click it again to apply, Esc to cancel`;
    const untouched = () => JSON.stringify(settings) === notAPreset && styleText() === cssBeforePreview;
    const fairy = chipOf("b:fairy");
    const fairyLabel = () => fairy.querySelector(".gpb-chip-label").textContent;
    const idleChipWidth = fairy.getBoundingClientRect().width;
    const dotNodes = dots();
    const hexBefore = m.hex.value;
    realClick(fairy);
    const armedChipWidth = fairy.getBoundingClientRect().width;
    check(
      51,
      "First click on a chip arms it ('Apply?', width ±1 px) and previews it in the strip; settings, #gpb-style, dots and picker unchanged",
      fairy.classList.contains("gpb-armed") && fairyLabel() === APPLY_LABEL && Math.abs(armedChipWidth - idleChipWidth) <= 1 && stripShows(presetSettings(BUILT_IN_PRESETS[4])) && untouched() && dots().every((el, i) => el === dotNodes[i]) && dots().length === dotNodes.length && m.hex.value === hexBefore,
      `label "${fairyLabel()}", width ${idleChipWidth.toFixed(1)} → ${armedChipWidth.toFixed(1)} px; strip ${m.preview.style.backgroundImage}`
    );
    check(
      51,
      `While previewing, the status line (polite live region) reads 'Previewing "Fairy" — click it again to apply, Esc to cancel'`,
      statusText() === previewMessage("Fairy") && m.undoButton.hidden && m.undoLine.getAttribute("aria-live") === "polite",
      `"${statusText()}"`
    );
    stillOpen("arming a preset chip");
    press(fairy, "Escape");
    check(
      51,
      "Escape disarms the chip: the strip shows the current settings again, the status line is empty, nothing applied",
      !fairy.classList.contains("gpb-armed") && fairyLabel() === "Fairy" && stripShows(settings) && !statusText() && untouched(),
      `label "${fairyLabel()}", status "${statusText()}"`
    );
    stillOpen("Escape on an armed chip");
    realClick(fairy);
    await sleep(RESET_CONFIRM_MS + 500);
    check(
      51,
      `No timeout while previewing: still armed and previewing after ${(RESET_CONFIRM_MS + 500) / 1e3} s`,
      fairy.classList.contains("gpb-armed") && stripShows(presetSettings(BUILT_IN_PRESETS[4])) && statusText() === previewMessage("Fairy") && untouched(),
      `label "${fairyLabel()}", status "${statusText()}"`
    );
    const aurora = chipOf("b:aurora");
    realClick(aurora);
    check(
      51,
      "A click on another chip moves the arm and the preview to it in one click",
      !fairy.classList.contains("gpb-armed") && fairyLabel() === "Fairy" && aurora.classList.contains("gpb-armed") && stripShows(presetSettings(BUILT_IN_PRESETS[2])) && statusText() === previewMessage("Aurora") && untouched(),
      `armed ${m.armed?.chip.dataset.preset}, status "${statusText()}"`
    );
    stillOpen("moving the arm to another chip");
    realClick(dots()[0]);
    check(
      51,
      "A click elsewhere disarms: the strip reverts, the status line clears, nothing applied",
      !aurora.classList.contains("gpb-armed") && !m.armed && stripShows(settings) && !statusText() && untouched(),
      `status "${statusText()}"`
    );
    stillOpen("a click outside an armed chip");
    selectStop("s2");
    realClick(fairy);
    realClick(fairy);
    const appliedOpen = m.root.isConnected && modal === m;
    check(
      21,
      "Second click applies Fairy: its colours, gradient on, the mode kept (Anchored), the first dot selected; same chip node",
      appliedOpen && sameSettings(settings, presetSettings(BUILT_IN_PRESETS[4])) && settings.mode === "anchored" && selectionIs(settings.stops[0].id) && chipOf("b:fairy") === fairy && fairy.isConnected,
      `${settings.mode}, ${settings.stops.map((s) => s.color).join(", ")}; ${selection()}`
    );
    check(
      51,
      "After applying, the strip and #gpb-style show the applied settings",
      stripShows(settings) && styleText() === buildCss(settings) && !fairy.classList.contains("gpb-armed"),
      m.preview.style.backgroundImage
    );
    stillOpen("applying a preset");
    const pressedProbe = document.createElement("span");
    pressedProbe.style.backgroundColor = "color-mix(in srgb, var(--spice-button) 30%, transparent)";
    m.root.append(pressedProbe);
    const pressedTint = getComputedStyle(pressedProbe).backgroundColor;
    pressedProbe.remove();
    const fairyBg = await withoutTransitions([fairy], async () => getComputedStyle(fairy).backgroundColor);
    check(
      21,
      "The active chip is marked: aria-pressed on Fairy only, with the accent at 30 % (the fallback, unless the theme styles it)",
      pressed() === "b:fairy" && (themed(fairy) || fairyBg === pressedTint),
      `pressed ${pressed()}, background ${themed(fairy) ? "styled by the theme" : `${fairyBg} (expected ${pressedTint})`}`
    );
    check(21, `Undo line after applying: 'Applied "Fairy" · Undo' in a polite live region`, undoShows('Applied "Fairy"'), undoState());
    const fairyApplied = JSON.stringify(settings);
    realClick(fairy);
    check(
      51,
      "A click on the active chip does nothing: not armed, nothing applied, the Undo kept",
      !fairy.classList.contains("gpb-armed") && !m.armed && JSON.stringify(settings) === fairyApplied && undoShows('Applied "Fairy"'),
      `armed ${!!m.armed}, ${undoState()}`
    );
    const sunset = chipOf("b:sunset");
    realClick(sunset);
    const sunsetPreview = statusText() === previewMessage("Sunset") && m.undoButton.hidden && JSON.stringify(settings) === fairyApplied;
    press(sunset, "Escape");
    check(
      51,
      "Two clicks even when the current settings are a preset; disarming shows the still-running Undo again",
      sunsetPreview && undoShows('Applied "Fairy"') && JSON.stringify(settings) === fairyApplied,
      `previewed ${sunsetPreview}; ${undoState()}`
    );
    realClick(sunset);
    realClick(sunset);
    const sunsetApplied = sameSettings(settings, presetSettings(BUILT_IN_PRESETS[1])) && pressed() === "b:sunset";
    const fairyState = presetSettings(BUILT_IN_PRESETS[4]);
    realClick(m.undoButton);
    check(
      21,
      "A new action replaces the pending undo: Undo goes back to Fairy, not further",
      sunsetApplied && sameSettings(settings, fairyState) && selectionIs(settings.stops[0].id) && m.undoButton.hidden && !m.undoText.textContent,
      `${settings.stops.map((s) => s.color).join(", ")}; ${undoState()}`
    );
    stillOpen("Undo after applying");
    setTestSettings(true, [theme("s1"), custom("s2", RED), custom("s3", GREEN)], "slide");
    selectStop("s3");
    const exact = JSON.stringify(settings);
    realClick(fairy);
    realClick(fairy);
    realClick(m.undoButton);
    check(
      21,
      "Undo after applying restores exactly the previous settings (ids included), the selection on the first dot",
      JSON.stringify(settings) === exact && selectedId === "s1" && selectionIs("s1"),
      `${JSON.stringify(settings)}; ${selection()}`
    );
    stillOpen("Undo after applying");
    setTestSettings(false, [theme("s1")]);
    realClick(chipOf("b:neon"));
    const neonArmed = chipOf("b:neon").classList.contains("gpb-armed") && sameSettings(settings, defaultSettings());
    realClick(chipOf("b:neon"));
    check(
      51,
      "Two clicks from the defaults too: the first only arms, the second applies Neon",
      neonArmed && sameSettings(settings, presetSettings(BUILT_IN_PRESETS[3])) && pressed() === "b:neon",
      `armed first ${neonArmed}, pressed ${pressed()}`
    );
    setStopColour(settings.stops[0].id, BLUE);
    check(
      21,
      "Editing the colours afterwards drops the pending undo, so it never throws away later edits",
      m.undoButton.hidden && !pendingUndo,
      undoState()
    );
    realClick(chipOf("b:neon"));
    realClick(chipOf("b:neon"));
    await sleep(UNDO_MS + 200);
    check(21, `Undo expires after ${UNDO_MS / 1e3} s`, m.undoButton.hidden && !m.undoText.textContent && !pendingUndo, undoState());
    setTestSettings(true, [theme("s1"), custom("s2", RED)], "slide");
    const saveNode = m.saveChip;
    realClick(saveNode);
    const nameShown = !m.nameField.hidden && m.saveChip.hidden && document.activeElement === m.nameField && m.nameField.value === "Preset 1" && m.nameField.tagName === "INPUT" && !m.nameField.closest(".gpb-popover") && saveNode.isConnected;
    check(
      21,
      "+ Save turns into an inline name field (not a popover), prefilled 'Preset 1' and focused",
      nameShown,
      `field hidden ${m.nameField.hidden}, value "${m.nameField.value}", focus .${document.activeElement?.className}`
    );
    stillOpen("+ Save");
    press(m.nameField, "Escape");
    check(
      21,
      "Escape in the name field cancels: nothing saved, + Save back and focused",
      !presets.length && m.nameField.hidden && !m.saveChip.hidden && document.activeElement === m.saveChip,
      `${presets.length} presets, focus .${document.activeElement?.className}`
    );
    stillOpen("Escape in the name field");
    realClick(m.saveChip);
    m.nameField.value = "  Mine  ";
    press(m.nameField, "Enter");
    await tick();
    await tick();
    const mineId = presets[0]?.id;
    const mineChip = mineId && chipOf(mineId);
    const storedPresets = JSON.parse(Spicetify.LocalStorage.get(presetsKey()) ?? "{}").presets ?? [];
    check(
      21,
      "Enter saves the current settings as 'Mine' (stored), its chip appears after the built-ins, active and focused",
      presets.length === 1 && presets[0].name === "Mine" && sameSettings(presetSettings(presets[0]), settings) && storedPresets[0]?.name === "Mine" && chipIds() === `b:void,b:sunset,b:aurora,b:neon,b:fairy,${mineId},save` && mineChip?.getAttribute("aria-pressed") === "true" && document.activeElement === mineChip && m.saveChip === saveNode,
      `${chipIds()}; pressed ${pressed()}; focus ${document.activeElement?.dataset?.preset ?? document.activeElement?.className}`
    );
    stillOpen("saving a preset");
    check(
      53,
      "With an own preset, row 1 still holds only the built-ins and row 2 holds the own chip, then + Save",
      rowsSplit([mineId]),
      `row 1 ${rowIds(m.builtInRow)}; row 2 ${rowIds(m.ownRow)}`
    );
    setTestSettings(true, [custom("s1", GREEN), custom("s2", BLUE)], "compress");
    realClick(chipOf(mineId));
    realClick(chipOf(mineId));
    check(
      21,
      "An own preset restores everything: gradient, mode (Slide) and stops, theme stops stay theme",
      sameSettings(settings, { gradient: true, mode: "slide", stops: [theme("x"), custom("y", RED)] }),
      JSON.stringify(settings)
    );
    stillOpen("applying an own preset");
    rightClick(chipOf("b:fairy"));
    const builtInMenu = menuShown();
    closePopover();
    rightClick(chipOf(mineId));
    const shownItems = [...m.menu.querySelectorAll(".gpb-menu-item")].filter((el) => !el.hidden).map((el) => el.textContent);
    check(
      21,
      "Right-click on an own chip opens the existing menu inside the modal root: Rename, Update to current colours, Delete; built-ins have none",
      !builtInMenu && menuShown() && m.root.contains(m.menu) && popover?.anchor === chipOf(mineId) && shownItems.join() === "Rename,Update to current colours,Delete" && m.menu.getAttribute("aria-label") === "Preset actions",
      `built-in menu ${builtInMenu}; items ${shownItems.join(", ")}`
    );
    const renameNode = m.renameItem;
    realClick(renameNode);
    const renaming = !m.nameField.hidden && m.nameField.value === "Mine" && chipOf(mineId)?.hidden && m.nameField.nextElementSibling === chipOf(mineId) && renameNode.isConnected && !menuShown();
    m.nameField.value = "Fairy";
    press(m.nameField, "Enter");
    await tick();
    await tick();
    check(
      21,
      "Rename: an inline field in the chip's place; a clash with a built-in gets ' (2)'; the menu item stays connected",
      renaming && presets[0].name === "Fairy (2)" && chipOf(mineId)?.textContent.includes("Fairy (2)") && !chipOf(mineId)?.hidden,
      `field shown in place ${renaming}; name "${presets[0].name}"`
    );
    stillOpen("renaming a preset");
    setTestSettings(true, [custom("s1", RED), custom("s2", GREEN), custom("s3", BLUE)], "compress");
    rightClick(chipOf(mineId));
    realClick(m.updatePresetItem);
    await tick();
    await tick();
    check(
      21,
      "Update to current colours stores the current settings in the preset; its chip turns active",
      sameSettings(presetSettings(presets[0]), settings) && chipOf(mineId)?.getAttribute("aria-pressed") === "true",
      `pressed ${pressed()}`
    );
    stillOpen("updating a preset");
    chipOf(mineId).focus();
    press(chipOf(mineId), "F10", { shiftKey: true });
    const keyboardMenu = menuShown() && document.activeElement === m.renameItem;
    press(document.activeElement, "Escape");
    check(
      21,
      "Keyboard: Shift+F10 on an own chip opens the menu on Rename; Escape closes it and refocuses the chip",
      keyboardMenu && !menuShown() && document.activeElement === chipOf(mineId),
      `menu ${keyboardMenu}, focus ${document.activeElement?.dataset?.preset ?? document.activeElement?.className}`
    );
    stillOpen("Escape in the chip menu");
    addPreset("Second");
    renderChips(m);
    const beforeDelete = JSON.stringify(presets);
    rightClick(chipOf(mineId));
    const deleteNode = m.deletePresetItem;
    realClick(deleteNode);
    await tick();
    await tick();
    check(
      21,
      `Delete removes the preset at once (storage too); 'Deleted "Fairy (2)" · Undo'; the menu item stays connected`,
      presets.length === 1 && !chipOf(mineId) && !Spicetify.LocalStorage.get(presetsKey()).includes('"Fairy (2)"') && undoShows('Deleted "Fairy (2)"') && deleteNode.isConnected,
      `${names(presets)}; ${undoState()}`
    );
    stillOpen("deleting a preset");
    realClick(m.undoButton);
    await tick();
    await tick();
    check(
      21,
      "Undo after Delete restores the preset in its old place, in storage too",
      JSON.stringify(presets) === beforeDelete && Spicetify.LocalStorage.get(presetsKey()) === presetsJson(JSON.parse(beforeDelete)) && chipIds().startsWith(`b:void,b:sunset,b:aurora,b:neon,b:fairy,${mineId},`),
      `${names(presets)}; ${chipIds()}`
    );
    stillOpen("Undo after deleting");
    while (presets.length < MAX_PRESETS) addPreset("Fill");
    renderChips(m);
    check(
      21,
      `+ Save is disabled at ${MAX_PRESETS} presets with the title 'Up to ${MAX_PRESETS} presets'; a ${MAX_PRESETS + 1}th isn't added`,
      m.saveChip.disabled && m.saveChip.title === SAVE_FULL_LABEL && addPreset("One more") === null && presets.length === MAX_PRESETS,
      `${presets.length} presets, disabled ${m.saveChip.disabled}, title "${m.saveChip.title}"`
    );
    setPresets([]);
    savePresets();
    renderChips(m);
    setTestSettings(true, [custom("s1", RED), custom("s2", GREEN)], "anchored");
    const beforeImport = JSON.stringify(settings);
    realClick(m.importButton);
    const importOpen = !m.importPanel.hidden && m.importButton.getAttribute("aria-expanded") === "true" && document.activeElement === m.codeInput;
    m.codeInput.value = "gpb1:not-a-code";
    const applyNode = m.importApply;
    realClick(applyNode);
    check(
      21,
      "Import: an invalid code is flagged (aria-invalid, 'Not a valid code') and changes nothing",
      importOpen && m.codeInput.getAttribute("aria-invalid") === "true" && m.importError.textContent === IMPORT_ERROR && JSON.stringify(settings) === beforeImport,
      `panel open ${importOpen}, aria-invalid ${m.codeInput.getAttribute("aria-invalid")}, error "${m.importError.textContent}"`
    );
    stillOpen("an invalid import");
    const codeSample = { version: SCHEMA_VERSION, gradient: true, mode: "slide", stops: [theme("x"), custom("y", BLUE)] };
    const cssBeforeImport = styleText();
    const typeCode = (value) => {
      m.codeInput.value = value;
      m.codeInput.dispatchEvent(new Event("input", { bubbles: true }));
    };
    typeCode(`  ${encodeCode(codeSample)}  `);
    const errorCleared = !m.codeInput.hasAttribute("aria-invalid") && !m.importError.textContent;
    check(
      51,
      "A valid code in the Import field previews in the strip ('Previewing code — Apply to use it'); settings and #gpb-style unchanged",
      errorCleared && stripShows(codeSample) && statusText() === PREVIEW_CODE_MESSAGE && JSON.stringify(settings) === beforeImport && styleText() === cssBeforeImport,
      `status "${statusText()}"`
    );
    typeCode("");
    const clearedReverts = stripShows(settings) && !statusText();
    typeCode(encodeCode(codeSample));
    press(m.codeInput, "Escape");
    check(
      51,
      "Clearing the field or Escape (field closed) reverts the strip and the status line",
      clearedReverts && m.importPanel.hidden && stripShows(settings) && !statusText() && JSON.stringify(settings) === beforeImport,
      `cleared reverts ${clearedReverts}; panel hidden ${m.importPanel.hidden}, status "${statusText()}"`
    );
    stillOpen("previewing a code");
    realClick(m.importButton);
    typeCode(`  ${encodeCode(codeSample)}  `);
    realClick(applyNode);
    check(
      21,
      "Import: a valid code applies at once (no arming), the field closes, 'Imported code · Undo'; Apply stays connected",
      errorCleared && sameSettings(settings, codeSample) && m.importPanel.hidden && undoShows("Imported code") && applyNode.isConnected,
      `${JSON.stringify(settings)}; ${undoState()}`
    );
    stillOpen("importing a code");
    realClick(m.undoButton);
    check(21, "Undo after Import restores exactly", JSON.stringify(settings) === beforeImport, JSON.stringify(settings));
    stillOpen("Undo after importing");
    realClick(m.importButton);
    typeCode(FIXTURES.gcbThemeWhite);
    const gcbExpected = decodeCode(FIXTURES.gcbThemeWhite);
    const gcbPreviewed = stripShows(gcbExpected) && statusText() === PREVIEW_CODE_MESSAGE && JSON.stringify(settings) === beforeImport;
    press(m.codeInput, "Enter");
    check(
      59,
      "Import of a gcb1: code: previews in the strip, applies its colours with the current Spread mode, 'Imported code from Gradient Connect Bar · Undo'",
      gcbPreviewed && settings.mode === JSON.parse(beforeImport).mode && settings.stops.map((x) => x.kind === "theme" ? "t" : x.color).join() === "t,#ff5f6d" && settings.gradient && undoShows("Imported code from Gradient Connect Bar") && m.importPanel.hidden,
      `previewed ${gcbPreviewed}; ${JSON.stringify(settings)}; ${undoState()}`
    );
    stillOpen("importing a gcb1: code");
    realClick(m.undoButton);
    const realSources = { ...clipboardSources };
    const exportWidth = () => m.exportButton.getBoundingClientRect().width;
    const idleExportWidth = exportWidth();
    const exportState = () => `"${m.exportLabel.textContent}", ${m.exportCheck.hasAttribute("hidden") ? "export" : "check"} icon, ${exportWidth().toFixed(1)} px`;
    const showsCopied = () => m.exportLabel.textContent === COPIED_LABEL && m.exportIcon.hasAttribute("hidden") && !m.exportCheck.hasAttribute("hidden") && Math.abs(exportWidth() - idleExportWidth) <= 1;
    const showsExport = () => m.exportLabel.textContent === EXPORT_LABEL && !m.exportIcon.hasAttribute("hidden") && m.exportCheck.hasAttribute("hidden");
    let captured = null;
    let bufferSeen = "";
    const tierLog = [];
    const stubClipboard = ({ api: api2, write, exec }) => {
      tierLog.length = 0;
      captured = null;
      bufferSeen = "";
      clipboardSources.api = () => api2 && { copy: async (text) => {
        tierLog.push("ClipboardAPI");
        if (api2 !== "ok") throw new Error("stub");
        captured = text;
      } };
      clipboardSources.clipboard = () => write && { writeText: async (text) => {
        tierLog.push("writeText");
        if (write !== "ok") throw new Error("stub");
        captured = text;
      } };
      clipboardSources.execCommand = (command) => {
        tierLog.push("execCommand");
        const buffer = document.activeElement;
        bufferSeen = buffer?.classList.contains("gpb-copy-buffer") && m.root.contains(buffer) && buffer.selectionStart === 0 && buffer.selectionEnd === buffer.value.length ? "in the modal root, selected" : "not found";
        if (exec !== "ok" || command !== "copy") return false;
        captured = buffer?.value ?? null;
        return true;
      };
    };
    try {
      const code = encodeCode(settings);
      stubClipboard({ api: "ok", write: "ok", exec: "ok" });
      const viaApi = await copyCode(m);
      check(
        54,
        "Export uses Spicetify's ClipboardAPI first; the button itself reads 'Copied' with the check icon, width ±1 px; 'Share code copied' announced",
        viaApi === "ClipboardAPI" && tierLog.join() === "ClipboardAPI" && captured === code && showsCopied() && m.announce.textContent === "Share code copied" && m.codeFallback.hidden,
        `tiers ${tierLog.join(" → ")}; ${exportState()} (was ${idleExportWidth.toFixed(1)} px); announced "${m.announce.textContent}"`
      );
      await sleep(COPIED_MS + 200);
      check(54, `The button reads 'Export' with its icon again after ${COPIED_MS / 1e3} s`, showsExport(), exportState());
      stubClipboard({ write: "ok", exec: "ok" });
      const viaWrite = await copyCode(m);
      check(54, "Without ClipboardAPI, navigator.clipboard.writeText is used", viaWrite === "writeText" && tierLog.join() === "writeText" && captured === code && showsCopied(), `tiers ${tierLog.join(" → ")}; ${exportState()}`);
      stubClipboard({ api: "fail", write: "fail", exec: "ok" });
      m.exportButton.focus({ preventScroll: true });
      const viaExec = await copyCode(m);
      check(
        54,
        "When both fail, execCommand('copy') copies from a hidden, selected textarea inside the modal root, which is removed again; focus returns",
        viaExec === "execCommand" && tierLog.join() === "ClipboardAPI,writeText,execCommand" && captured === code && bufferSeen === "in the modal root, selected" && !document.querySelector(".gpb-copy-buffer") && document.activeElement === m.exportButton && showsCopied(),
        `tiers ${tierLog.join(" → ")}; buffer ${bufferSeen}; focus .${document.activeElement?.className}`
      );
      stubClipboard({ api: "fail", write: "fail", exec: "fail" });
      const copyNode = m.exportButton;
      realClick(copyNode);
      await waitFor(() => !m.codeFallback.hidden);
      const out = m.codeOutput;
      check(
        54,
        "When all three fail, the code shows in a read-only field, selected, with the hint; the button reads 'Export'",
        tierLog.join() === "ClipboardAPI,writeText,execCommand" && !m.codeFallback.hidden && out.readOnly && out.value === code && document.activeElement === out && out.selectionStart === 0 && out.selectionEnd === out.value.length && m.codeFallback.querySelector(".gpb-code-hint")?.textContent === COPY_HINT && copyNode.isConnected && showsExport(),
        `tiers ${tierLog.join(" → ")}; shown ${!m.codeFallback.hidden}, selected ${out.selectionStart}–${out.selectionEnd}, hint "${m.codeFallback.querySelector(".gpb-code-hint")?.textContent}"`
      );
      stillOpen("Export");
    } finally {
      Object.assign(clipboardSources, realSources);
    }
    m.codeFallback.hidden = true;
    const realTier = await copyCode(m);
    check(
      54,
      "Export with the real clipboard: the code reaches it through one of the tiers, without the fallback field",
      !!realTier && m.codeFallback.hidden,
      realTier ? `via ${realTier}` : "every tier failed; fallback field shown"
    );
    m.codeFallback.hidden = true;
    stillOpen("the Presets row");
    realClick(resetBtn);
    realClick(resetBtn);
    check(15, "Reset → Compress (row updated in place, disabled with one colour)", spreadShows("compress", false), spreadState());
    stillOpen("Reset from Anchored");
    const base = JSON.parse(armedBase);
    setTestSettings(base.gradient, base.stops, base.mode);
    realClick(resetBtn);
    const oldLabel = m.resetLabel;
    Spicetify.PopupModal.hide();
    await tick();
    const listenersBefore = songchangeListeners();
    openModal();
    m = modal;
    check(
      37,
      "Arm, close and reopen → the button reads 'Reset' (timer cleared)",
      !!m && m.resetLabel.textContent === "Reset" && !m.resetButton.classList.contains("gpb-armed") && oldLabel.textContent === "Reset" && JSON.stringify(settings) === armedBase,
      `new "${m?.resetLabel.textContent}", old "${oldLabel.textContent}"`
    );
    if (!m) return;
    const listenersOpen = songchangeListeners();
    const ours = listenersOpen.filter((fn) => !listenersBefore.includes(fn));
    const observersOpen = liveObservers;
    Spicetify.PopupModal.hide();
    await tick();
    const listenersAfter = songchangeListeners();
    check(
      7,
      "songchange listener: exactly one of ours while open, removed on close",
      ours.length === 1 && !listenersAfter.includes(ours[0]),
      `${listenersBefore.length} → ${listenersOpen.length} → ${listenersAfter.length}, ours added ${ours.length}, removed ${ours.length === 1 && !listenersAfter.includes(ours[0])}`
    );
    check(
      7,
      "Modal observers disconnected on close",
      observersOpen > 0 && liveObservers === 0 && modal === null,
      `${observersOpen} → ${liveObservers}`
    );
    check(
      11,
      "Nothing of ours left in the page after close (Hazy Settings can open cleanly)",
      !document.querySelector(".gpb-modal, .gpb-stop, .gpb-switch"),
      ""
    );
    Spicetify.PopupModal.display({ title: "gpb self-test", content: document.createElement("p") });
    const otherPopup = [".spicetify-popup-container", ".spicetify-popup-content"].map((sel) => Spicetify.PopupModal.querySelector(sel)?.getAttribute("style") ?? null);
    Spicetify.PopupModal.hide();
    check(
      48,
      "The next popup (another extension's) has none of our inline padding",
      otherPopup.every((style) => !style),
      `container style "${otherPopup[0] ?? ""}", content style "${otherPopup[1] ?? ""}"`
    );
    const invalid = {
      "corrupt JSON": "{broken",
      "bad hex": JSON.stringify({ version: 1, gradient: false, stops: [{ id: "s1", kind: "custom", color: "red" }] }),
      "unknown version": JSON.stringify({ version: 99, gradient: false, stops: [theme("s1")] }),
      "9 stops": JSON.stringify({ version: 1, gradient: true, stops: Array.from({ length: 9 }, (_, i) => theme(`s${i}`)) }),
      "unknown mode": JSON.stringify({ version: 1, gradient: true, mode: "zoom", stops: [theme("s1"), theme("s2")] })
    };
    const loadQuietly = (raw) => {
      const warnings = [];
      const warn = console.warn;
      console.warn = (...args) => warnings.push(args.join(" "));
      try {
        return { loaded: loadSettings(raw), ours: warnings.filter((w) => w.startsWith("[gpb]")).length };
      } finally {
        console.warn = warn;
      }
    };
    for (const [label, raw] of Object.entries(invalid)) {
      const { loaded, ours: ours2 } = loadQuietly(raw);
      check(
        label === "unknown mode" ? 15 : 2,
        `Invalid stored settings (${label}) → defaults + exactly one [gpb] warning`,
        JSON.stringify(loaded) === JSON.stringify(defaultSettings()) && ours2 === 1,
        `${ours2} warning(s)`
      );
    }
    const legacy = loadQuietly(JSON.stringify({ version: 1, gradient: true, stops: [theme("s1"), custom("s2", RED)] }));
    check(
      15,
      "Stored settings without mode (before v1.2.0) → Compress, no warning",
      legacy.loaded.mode === "compress" && legacy.loaded.gradient && legacy.loaded.stops.length === 2 && legacy.ours === 0,
      `${JSON.stringify(legacy.loaded)}, ${legacy.ours} warning(s)`
    );
    setTestSettings(true, [theme("s1"), custom("s2", RED), custom("s4", BLUE)], "anchored");
    const writtenAtOnce = Spicetify.LocalStorage.get(settingsKey()) === JSON.stringify(settings);
    await new Promise((r) => setTimeout(r, SAVE_DELAY + 100));
    const reloaded = loadSettings();
    check(
      2,
      "Saves are debounced, then a load returns identical settings (mode included)",
      !writtenAtOnce && JSON.stringify(reloaded) === JSON.stringify(settings) && reloaded.mode === "anchored",
      `written at once ${writtenAtOnce}, reloaded mode ${reloaded.mode}`
    );
  }
  var HOVER = "gradient-bars#3";
  var hoverTargets = (css) => [...css.matchAll(/([^{}]+)\{/g)].map(([, sel]) => sel.trim().replaceAll(":hover", ""));
  function checkHoverCss(check, skip) {
    const stops = [custom("s1", RED), custom("s2", GREEN), custom("s3", BLUE)];
    const samples = [
      ...MODES.map((mode) => [`brighten, ${mode}`, { version: SCHEMA_VERSION, gradient: true, mode, hover: "brighten", stops }]),
      ["brighten, solid", { version: SCHEMA_VERSION, gradient: false, mode: "compress", hover: "brighten", stops: [custom("s1", RED)] }],
      ["brighten, inert theme colour", { ...defaultSettings(), hover: "brighten" }]
    ];
    const lint = samples.flatMap(([label, s]) => [false, true].flatMap((reduced2) => cssProblems(buildCss(s, reduced2), s.gradient ? s.mode : "compress").map((p) => `${label}${reduced2 ? " (reduced motion)" : ""}: ${p}`)));
    check(
      HOVER,
      "Brighten passes the CSS lint in every Spread mode, solid and inert: filter only in the :hover rule, the transition only on the fill",
      !lint.length,
      lint.join("; ") || `${samples.length * 2} stylesheets`
    );
    const bright = buildCss(samples[0][1], false);
    const reduced = buildCss(samples[0][1], true);
    const none = buildCss({ ...samples[0][1], hover: "none" }, false);
    const filterRules = [...bright.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter(([, , body]) => body.includes("filter:")).map(([, sel]) => sel.trim());
    check(
      HOVER,
      "The filter applies only under :hover; reduced motion drops the transition, not the effect; None adds nothing",
      filterRules.length === 1 && filterRules[0] === HOVER_RULE && bright.includes(`transition: ${HOVER_TRANSITION};`) && !reduced.includes("transition") && reduced.includes(`filter: ${BRIGHTEN};`) && !/:hover|filter|transition/.test(none) && buildCss({ ...defaultSettings() }, false) === "" && buildCss({ ...defaultSettings(), hover: "brighten" }, false).includes(HOVER_RULE),
      `filter rules: ${filterRules.join(", ") || "none"}; reduced: ${reduced.includes("transition") ? "transition kept" : "no transition"}`
    );
    const lintFlags = {
      "filter outside :hover": cssProblems(`${SCOPE} ${FILL} {
  filter: ${BRIGHTEN};
}
`, "compress"),
      "another filter": cssProblems(`${HOVER_RULE} {
  filter: blur(4px);
}
`, "compress"),
      "another transition": cssProblems(`${SCOPE} ${FILL} {
  transition: all 1s;
}
`, "compress"),
      "a pseudo-element": cssProblems(`${SCOPE} .x-progressBar-progressBarBg::before {
  background-image: none;
}
`, "compress"),
      ":hover elsewhere": cssProblems(`${SCOPE}:hover ${HANDLE} {
  background-color: red;
}
`, "compress")
    };
    const missed = Object.entries(lintFlags).filter(([, found]) => !found.length).map(([label]) => label);
    check(
      HOVER,
      "The CSS lint flags a filter outside the hover rule, other filters and transitions, pseudo-elements and :hover elsewhere",
      !missed.length,
      missed.length ? `not flagged: ${missed.join(", ")}` : Object.values(lintFlags).map((p) => p.join("/")).join("; ")
    );
    const fill = document.querySelector(`${SCOPE} ${FILL}`);
    const names = [
      "The hover rule targets the live song bar's fill, and at rest the fill isn't filtered",
      "The volume slider never gets the hover effect: no rule of ours applies to it",
      "playback-bar-waveform's hover tooltip (the handle's ::before) is the same with Brighten as without our stylesheet"
    ];
    if (!fill) return names.forEach((name) => skip(HOVER, name, "song progress bar not found"));
    setTestSettings(true, stops, "compress", "brighten");
    const css = styleText();
    const targets = hoverTargets(css);
    const hoverTarget = HOVER_RULE.replaceAll(":hover", "");
    const parsed = [...document.getElementById("gpb-style")?.sheet?.cssRules ?? []].map((r) => r.selectorText);
    const transition = getComputedStyle(fill).transition;
    check(
      HOVER,
      names[0],
      document.querySelector(hoverTarget) === fill && parsed.some((sel) => sel?.includes(":hover")) && (fill.matches(":hover") || getComputedStyle(fill).filter === "none") && (reducedMotion() || transition.includes("filter")),
      `filter at rest ${getComputedStyle(fill).filter}${fill.matches(":hover") ? " (hovered now)" : ""}; transition ${transition}`
    );
    const volumeFill = [...document.querySelectorAll(FILL)].find((el) => !el.closest(SCOPE));
    if (!volumeFill) skip(HOVER, names[1], "volume slider not found");
    else {
      const hit = targets.filter((sel) => volumeFill.matches(sel) || [...volumeFill.parentElement.closest(".progress-bar")?.querySelectorAll("*") ?? []].some((el) => el.matches(sel)));
      const read = () => `${getComputedStyle(volumeFill).filter} ${getComputedStyle(volumeFill).transition} ${getComputedStyle(volumeFill).backgroundImage}`;
      const sheet = document.getElementById("gpb-style").sheet;
      const ours = read();
      sheet.disabled = true;
      const spotify = read();
      sheet.disabled = false;
      check(HOVER, names[1], !hit.length && ours === spotify, hit.length ? `matched by ${hit.join(", ")}` : `filter, transition and image unchanged: ${ours}`);
    }
    const handle = document.querySelector(`${SCOPE} ${HANDLE}`);
    if (!handle) skip(HOVER, names[2], "handle not found");
    else {
      const tooltip = () => {
        const cs = getComputedStyle(handle, "::before");
        return ["content", "display", "visibility", "filter", "position", "z-index", "transform", "color", "background-color"].map((p) => `${p} ${cs.getPropertyValue(p)}`).join("; ");
      };
      const touched = targets.filter((sel) => handle.matches(sel) || handle.querySelector(sel));
      const sheet = document.getElementById("gpb-style").sheet;
      const hit = () => {
        const r = handle.getBoundingClientRect();
        return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      };
      const strip = (state) => state.replace(/background-color [^;]*/, "");
      sheet.disabled = true;
      const without = tooltip();
      const hitWithout = hit();
      sheet.disabled = false;
      const simulated = Object.assign(document.createElement("style"), { id: "gpb-hover-probe", textContent: `${buildCss(settings, true).replaceAll(":hover", "")}${SCOPE} ${FILL} {
  transition: none;
}
` });
      document.head.append(simulated);
      let hovered;
      try {
        hovered = { tooltip: tooltip(), filter: getComputedStyle(fill).filter, onTop: hit() === hitWithout };
      } finally {
        simulated.remove();
      }
      check(
        HOVER,
        names[2],
        !touched.some((sel) => sel !== `${SCOPE} ${HANDLE}`) && !/::?(before|after)/.test(css) && !fill.contains(handle) && hovered.filter === BRIGHTEN && strip(hovered.tooltip) === strip(without) && hovered.onTop,
        `${waveformActive() ? "waveform active" : "no waveform"}; simulated hover: fill ${hovered.filter}, pointer at the handle hits the same element ${hovered.onTop}, tooltip ${strip(hovered.tooltip) === strip(without) ? "unchanged" : `${hovered.tooltip} vs ${without}`}`
      );
    }
  }

  // src/gpb/selftest.js
  var songFill = () => document.querySelector(`${SCOPE} ${FILL}`);
  var songHandle = () => document.querySelector(`${SCOPE} ${HANDLE}`);
  var songchangeListeners = () => [...Spicetify.Player.eventListeners?.songchange ?? []];
  function barVars(fill) {
    const cs = getComputedStyle(fill.closest(".progress-bar") ?? fill);
    return ["--fg-color", "--bg-color", "--is-active-fg-color"].map((v) => `${v}: ${cs.getPropertyValue(v).trim()}`).join("; ");
  }
  function barGeometry(fill) {
    const bar = fill.closest(".progress-bar") ?? fill;
    const cs = getComputedStyle(bar);
    const areas = [...bar.querySelectorAll(".x-progressBar-sliderArea")];
    return JSON.stringify({
      vars: ["--progress-bar-height", "--progress-bar-radius"].map((v) => cs.getPropertyValue(v).trim()),
      heights: [bar, ...areas, fill].map((el) => el.offsetHeight),
      masks: areas.map((a) => {
        const style = getComputedStyle(a);
        return style.maskImage || style.webkitMaskImage || "none";
      })
    });
  }
  function setTestSettings(gradient, stops, mode = DEFAULT_MODE, hover = DEFAULT_HOVER) {
    setSettings({ version: SCHEMA_VERSION, gradient, mode, hover, stops: stops.map((s) => ({ ...s })) });
    update();
  }
  var FORBIDDEN_PROP = /^(-webkit-)?(mask(-.+)?|height|width|transform|clip-path|filter|transition(-.+)?|--progress-bar-.+|--fg-color|--bg-color|--is-active-fg-color)$/;
  var HOVER_RULE = `${SCOPE}:hover ${FILL}`;
  function cssProblems(css, mode) {
    return lintCss(css, {
      rule: (sel) => [
        ...sel.startsWith(SCOPE) ? [] : [`unscoped rule: ${sel}`],
        ...sel.includes("::") || /:(before|after)\b/.test(sel) ? [`pseudo-element: ${sel}`] : [],
        ...sel.includes(":hover") && sel !== HOVER_RULE ? [`:hover outside the hover rule: ${sel}`] : []
      ],
      declaration: (sel, name, value) => {
        const anchoredFill = mode === "anchored" && sel === `${SCOPE} ${FILL}`;
        const allowed = anchoredFill && (name === "transform" && value === "none" || name === "clip-path") || sel === HOVER_RULE && name === "filter" && value === BRIGHTEN || sel === `${SCOPE} ${FILL}` && name === "transition" && value === HOVER_TRANSITION;
        return FORBIDDEN_PROP.test(name) && !allowed ? `sets ${name}` : null;
      }
    });
  }
  function fillTransforms(fill) {
    const sheet = document.getElementById("gpb-style")?.sheet;
    if (sheet) sheet.disabled = true;
    const spotify = getComputedStyle(fill).transform;
    if (sheet) sheet.disabled = false;
    return { ours: getComputedStyle(fill).transform, spotify };
  }
  function hasMaskAnimation(el) {
    return el.getAnimations().some(
      (a) => a.playState !== "idle" && a.effect?.getKeyframes().some((k) => Object.keys(k).some((p) => /^(webkitM|m)ask/.test(p)))
    );
  }
  function waveformActive() {
    if (!document.getElementById("progress_bar_waveform_mask")) return false;
    return [...document.querySelectorAll(`${SCOPE} .x-progressBar-sliderArea`)].some(hasMaskAnimation);
  }
  function environment() {
    return {
      extension: VERSION,
      source: SOURCE,
      copies: loadedCopies(),
      forwarders: forwarders(),
      // #15: the old repos' files, which only load a copy from this repo
      copy: copyStatus(),
      spotify: Spicetify.Platform?.version ?? null,
      spicetify: spicetifyVersion(),
      // GPB #55: which Spicetify release fixed the top bar and MenuItem
      spicetifyFixes: otherFixes(),
      // GPB #55: whether a separate fix extension is what makes them work
      theme: Spicetify.Config?.current_theme ?? null,
      colourScheme: Spicetify.Config?.color_scheme ?? null,
      extensions: Spicetify.Config?.extensions ?? null,
      waveform: waveformActive(),
      eyedropper: !!window.EyeDropper,
      // the picker's eyedropper button exists only with it
      presets: presets.length,
      // own presets (GPB #21)
      spiceButton: getComputedStyle(document.documentElement).getPropertyValue("--spice-button").trim() || null,
      entry: entryText(),
      phase: startup.phase,
      entryErrors: startup.entryErrors,
      menu: { registered: menuRegistered, menuItemUsable: menuItemUsable() },
      // GPB #27; info only, never a check
      topbar: { created: !!shared?.button, connected: !!shared?.button?.element?.isConnected },
      // GPB #45
      shared: shared?.status() ?? null,
      // GPB #58
      startupError: startup.error,
      dom: domProbe()
      // includes the song bar's DOM outline, for selector fixes after Spotify updates
    };
  }
  function selfTest(options) {
    return runSelfTest(options, async ({ check, skip }) => {
      const env = environment();
      check(55, "The environment block reports the Spicetify version", typeof env.spicetify === "string" && !!env.spicetify, env.spicetify);
      const state = saveTestState();
      closeOpenModal();
      try {
        for (let waited = 0; startup.phase === "registering entry point" && waited < 21e3; waited += 300) await sleep(300);
        check(
          3,
          "Settings entry registered (profile menu or top bar)",
          startup.entry,
          [`${entryText() ?? "none"} (${startup.phase})`, ...startup.entryErrors, startup.error?.split("\n")[0]].filter(Boolean).join("; ")
        );
        const menuApplicable = !!(api("Menu")?.Item && api("ReactJSX"));
        check(
          27,
          "Menu entry registered without throwing",
          !menuApplicable || menuRegistered,
          menuApplicable ? startup.entryErrors.filter((e) => e.startsWith("Menu:")).join("; ") || `registered${menuItemUsable() ? "" : ", hidden while Spicetify's MenuItem is broken (spicetify/cli#4012)"}` : `not applicable: Spicetify.Menu.Item ${api("Menu")?.Item ? "exists" : "missing"}, Spicetify.ReactJSX ${api("ReactJSX") ? "exists" : "missing"}`
        );
        const role = shared?.role ?? "none";
        check(
          45,
          "Top-bar button created as well, not only as a fallback: our own (owner, or next to another protocol) or the owner's shared one (#58)",
          !api("Topbar")?.Button || (role === "member" ? !shared.button && !!shared.registry?.entries.some((e) => e.id === SELF.id) : !!shared?.button),
          !api("Topbar")?.Button ? "not applicable: Spicetify.Topbar.Button missing" : role === "member" ? `member: the shared button is ${shared.registry.owner}'s` : !shared?.button ? startup.entryErrors.filter((e) => e.startsWith("Topbar:")).join("; ") || "not created" : shared.button.element?.isConnected ? `${role}, "${shared.button.label}", on screen` : `${role}, created, waiting for Spicetify's top bar (#38)`
        );
        const copies = sameFileCopies(env.copies);
        check(
          39,
          "Exactly one copy of the extension is loaded",
          copies.length === 1,
          copies.length === 1 ? copiesDetail(env.copies) : `${copies.length} copies: ${copies.join(", ") || "none found"} (running: ${SOURCE ?? "unknown"}). Keep either the Marketplace install or the local CLI install (spicetify config extensions ${fileName()}-), not both.`
        );
        checkDuplicateGuard(check);
        checkEntryText(check);
        await checkEntryIcon(check);
        await checkSharedEntry(check);
        await runChecks(check, state.rootStyle, state.restoreButton);
        checkHoverSettings(check);
        checkHoverCss(check, skip);
      } catch (e) {
        check(23, "Self-test ran to completion", false, e?.stack || e);
      } finally {
        state.restore();
        state.checkRealKeys(check);
      }
      return env;
    });
  }

  // src/gpb/index.js
  async function main() {
    if (!claimBar()) return;
    window.__gpb = {
      version: VERSION,
      copy: COPY,
      status: () => statusReport(),
      selfTest: async () => {
        console.warn(`[gpb] Not ready (${startup.phase}) — the self-test needs a started extension.`);
        return statusReport();
      }
    };
    const waiting = waitForSpicetify();
    if (waiting) await waiting;
    try {
      removeTestKeys();
      setSettings(loadSettings());
      setPresets(loadPresets());
      window.addEventListener("beforeunload", flushSettings);
      applyCss();
      watchReducedMotion(applyCss);
      window.__gpb = { version: VERSION, copy: COPY, status: () => statusReport(), selfTest, open: () => modal || openModal() };
      startup.entry = enableBarContextMenu();
      setShared(joinGradientBars());
      startup.phase = "registering entry point";
      const extra = await registerSpicetifyEntries();
      if (extra) startup.entry += ` + ${extra}`;
      startup.phase = "ready";
      console.log(`[gpb] v${VERSION} ready — open the settings with a ${entryText()}.`);
      if (startup.entryErrors.length) console.warn("[gpb] Spicetify entry points unavailable:", startup.entryErrors.join("; "));
    } catch (e) {
      startup.phase = "failed";
      startup.error = e?.stack || String(e);
      console.error("[gpb] Start-up failed:", e);
    }
  }
  main();
})();

// ── Gradient Connect Bar ────────────────────────────────────────────────────────────────────────────
(() => {
  // src/gcb/config.js
  var P = "gcb";
  var NAME = "Gradient Connect Bar";
  var VERSION = "1.2.0";
  var FILE = "gradientConnectBar.js";
  var SOURCE = document.currentScript?.src || null;
  var STORAGE_KEY = "gcb:settings";
  var PRESETS_KEY = "gcb:presets";
  var GPB_STORAGE_KEY = "gpb:settings";
  var SCHEMA_VERSION = 2;
  var EXTRA_KEY = "textColour";
  var HOVER_MODES = ["none", "brighten", "glow"];
  var HOVER_ISSUE = "gradient-bars#8";
  var KEEP_NEWER_SETTINGS = true;
  var OPAQUE_ONLY = true;
  var ENTRY_LABEL = NAME;
  var TITLE = NAME;
  var OWNER_BUTTON_ENTRY = "top bar button (shared)";
  var HELP_LINES = [
    // one line each, joined with <br>
    "Click a colour to edit it, drag to reorder, right-click to duplicate.",
    "+ adds a colour, − removes the selected one.",
    "Reset goes back to the bar's own colour."
  ];
  var IMPORT_TITLE = "Paste a share code (Gradient Connect Bar or Gradient Progress Bar)";
  var CODE_PLACEHOLDER = "gcb1:… or gpb1:…";
  var IMPORTED = { gcb: "Imported code", gpb: "Imported code from Gradient Progress Bar" };

  // src/shared/claim.js
  var COPY = "gb";
  var COPY_NAMES = { gpb: "Gradient Progress Bar", gcb: "Gradient Connect Bar", gb: "Gradient Bars" };
  var COPY_FILES = { gpb: "gradientProgressBar.js", gcb: "gradientConnectBar.js", gb: "gradientBars.js" };
  var fileOf = (copy) => COPY_FILES[copy.copy] ?? copy.copy;
  var VIA = document.currentScript?.dataset?.gradientBarsVia ?? null;
  function originOf(source, via = null) {
    if (via === "forwarder") return "old-repo forwarder";
    if (!source) return "unknown";
    if (source.startsWith("https://cdn.jsdelivr.net/")) return "jsDelivr";
    if (new URL(source, location.href).pathname.startsWith("/extensions/")) return "local file";
    return "other";
  }
  var describe = (copy) => `${fileOf(copy)}${copy.from && copy.from !== "unknown" ? ` (${copy.from})` : ""}`;
  function claimBar({ id = P, copy = COPY, version = VERSION, source = SOURCE, via = VIA, registry = null, globals = window, warn = console.warn } = {}) {
    const copies = registry ?? (globals.__gradientBarsCopies ??= {});
    const entry = copies[id] ??= { active: null, skipped: [] };
    const me = { copy, version, source, via, from: originOf(source, via), warnings: 0 };
    const running = globals[`__${id}`];
    if (!entry.active && running) entry.active = { copy: running.copy ?? id, version: running.version ?? null, source: null, via: null, from: null, older: !running.copy };
    if (entry.active) {
      entry.skipped.push(me);
      me.warnings++;
      warn(`[${id}] ${COPY_NAMES[id]} already runs from ${describe(entry.active)}, so this copy (${describe(me)}) skips it. Keep only one of them installed.`);
      return false;
    }
    entry.active = me;
    return true;
  }
  function copyStatus(id = P) {
    const entry = window.__gradientBarsCopies?.[id];
    return {
      this: COPY,
      from: originOf(SOURCE, VIA),
      active: entry?.active?.copy ?? null,
      activeFrom: entry?.active?.from ?? null,
      activeSource: entry?.active?.source ?? null,
      skipped: entry?.skipped.map((c) => `${c.copy}${c.version ? ` ${c.version}` : ""}${c.from ? ` (${c.from})` : ""}`) ?? []
    };
  }

  // src/shared/colour.js
  var colourCtx = null;
  function toHex(value) {
    if (!value || !CSS.supports("color", value)) return null;
    colourCtx ??= document.createElement("canvas").getContext("2d");
    colourCtx.fillStyle = "#000000";
    colourCtx.fillStyle = value;
    const out = colourCtx.fillStyle;
    if (out.startsWith("#")) return out;
    if (OPAQUE_ONLY) return null;
    const [r, g, b] = out.match(/[\d.]+/g);
    return "#" + [r, g, b].map((n) => Math.round(+n).toString(16).padStart(2, "0")).join("");
  }
  var rootColour = (name) => toHex(getComputedStyle(document.documentElement).getPropertyValue(name).trim());
  var themeHex = () => rootColour("--spice-button") || rootColour("--spice-text") || "#1db954";
  function resolveStop(stop) {
    return stop.kind === "theme" ? themeHex() : stop.color;
  }
  var hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  var rgbToHex = (rgb) => "#" + rgb.map((n) => n.toString(16).padStart(2, "0")).join("");
  function hexToHsv(hex, hue = 0) {
    const [r, g, b] = hexToRgb(hex).map((n) => n / 255);
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    let h = hue;
    if (d) h = 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4);
    return { h, s: max ? d / max : 0, v: max };
  }
  function hsvToHex({ h, s, v }) {
    const channel = (n) => {
      const k = (n + h / 60) % 6;
      return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))));
    };
    return rgbToHex([channel(5), channel(3), channel(1)]);
  }
  function parseHex(value) {
    let hex = value.trim().replace(/^#/, "");
    if (/^[0-9a-f]{3}$/i.test(hex)) hex = [...hex].map((c) => c + c).join("");
    return /^[0-9a-f]{6}$/i.test(hex) ? `#${hex.toLowerCase()}` : null;
  }
  function labelOnLight(el) {
    const fill = computedRgb(el, "var(--spice-button)");
    const text = computedRgb(el, "var(--spice-text)");
    const main2 = computedRgb(el, "var(--spice-main)");
    return !!(fill && text && main2) && contrast(main2, fill) > contrast(text, fill);
  }
  function computedRgb(el, colour) {
    const mix = OPAQUE_ONLY ? `color-mix(in srgb, ${colour}, ${colour})` : `color-mix(in srgb, ${colour} 100%, transparent)`;
    el.style.setProperty("caret-color", mix);
    const rgb = parseRgb(getComputedStyle(el).caretColor);
    el.style.removeProperty("caret-color");
    return rgb;
  }
  function parseRgb(colour) {
    const srgb = /^color\(srgb\s/.test(colour);
    if (!srgb && !/^rgba?\(/.test(colour)) return null;
    const n = colour.match(/-?[\d.]+(?:e-?\d+)?/g)?.map(Number) ?? [];
    if (n.length < 3 || n.some(Number.isNaN)) return null;
    const rgb = n.slice(0, 3).map((v) => Math.min(255, Math.max(0, srgb ? v * 255 : v)));
    const alpha = n[3] ?? 1;
    if (OPAQUE_ONLY) return alpha < 1 ? null : rgb;
    return [...rgb, alpha];
  }
  function luminance([r, g, b]) {
    const lin = (v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  }
  function contrast(a, b) {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  }

  // src/shared/clipboard.js
  var CLIPBOARD_TIMEOUT_MS = 1500;
  var copyContainer = () => document.body;
  function setCopyContainer(container) {
    copyContainer = container;
  }
  var clipboardSources = {
    // where the tiers come from; the self-test swaps these for stubs
    api: () => window.Spicetify?.Platform?.ClipboardAPI,
    clipboard: () => navigator.clipboard,
    execCommand: (command) => document.execCommand(command)
  };
  async function writeClipboard(text) {
    const settle = (promise) => Promise.race([
      promise,
      new Promise((_, reject) => setTimeout(() => reject(new Error("clipboard timeout")), CLIPBOARD_TIMEOUT_MS))
    ]);
    const asyncTiers = [
      ["ClipboardAPI", () => {
        const clipboardApi = clipboardSources.api();
        if (typeof clipboardApi?.copy !== "function") throw new Error("no ClipboardAPI");
        return clipboardApi.copy(text);
      }],
      ["writeText", () => {
        const clipboard = clipboardSources.clipboard();
        if (typeof clipboard?.writeText !== "function") throw new Error("no clipboard");
        return clipboard.writeText(text);
      }]
    ];
    for (const [name, write] of asyncTiers) {
      try {
        await settle(Promise.resolve().then(write));
        return name;
      } catch {
      }
    }
    return execCommandCopy(text) ? "execCommand" : null;
  }
  function execCommandCopy(text) {
    const buffer = document.createElement("textarea");
    buffer.className = `${P}-copy-buffer`;
    buffer.value = text;
    buffer.readOnly = true;
    buffer.tabIndex = -1;
    buffer.setAttribute("aria-hidden", "true");
    Object.assign(buffer.style, { position: "fixed", top: "0", left: "0", width: "1px", height: "1px", padding: "0", border: "0", opacity: "0", pointerEvents: "none" });
    const focused = document.activeElement;
    copyContainer().append(buffer);
    buffer.focus({ preventScroll: true });
    buffer.select();
    let copied = false;
    try {
      copied = clipboardSources.execCommand("copy") === true;
    } catch {
    }
    buffer.remove();
    if (focused?.isConnected && focused !== document.body) focused.focus({ preventScroll: true });
    return copied;
  }

  // src/shared/constants.js
  var MAX_STOPS = 8;
  var SAVE_DELAY = 250;
  var HEX_RE = /^#[0-9a-f]{6}$/i;
  var THEME_COLOUR = "var(--spice-button, var(--spice-text, #1db954))";
  var PRESETS_VERSION = 1;
  var MAX_PRESETS = 12;
  var PRESET_NAME_MAX = 24;

  // src/shared/keys.js
  var TEST_KEYS = { settings: `${P}:selftest:settings`, presets: `${P}:selftest:presets` };
  var testKeys = false;
  var settingsKey = () => testKeys ? TEST_KEYS.settings : STORAGE_KEY;
  var presetsKey = () => testKeys ? TEST_KEYS.presets : PRESETS_KEY;
  function removeTestKeys() {
    Spicetify.LocalStorage.remove(TEST_KEYS.settings);
    Spicetify.LocalStorage.remove(TEST_KEYS.presets);
  }
  function useTestKeys(on) {
    if (on) {
      for (const [real, test] of [[STORAGE_KEY, TEST_KEYS.settings], [PRESETS_KEY, TEST_KEYS.presets]]) {
        const value = Spicetify.LocalStorage.get(real);
        if (value == null) Spicetify.LocalStorage.remove(test);
        else Spicetify.LocalStorage.set(test, value);
      }
    }
    testKeys = on;
    if (!on) removeTestKeys();
  }

  // src/shared/codes.js
  var CODE_FORMATS = {
    gpb: { prefix: "gpb1:", field: "m", key: "mode", codes: { compress: "c", anchored: "a", slide: "s" } },
    gcb: { prefix: "gcb1:", field: "x", key: "textColour", codes: { auto: "a", black: "b", white: "w", default: "d" } }
  };
  var OWN_FORMAT = CODE_FORMATS[P];
  var CODE_PREFIX = OWN_FORMAT.prefix;
  var toBase64Url = (data) => btoa(JSON.stringify(data)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  function encodeCode(s) {
    return CODE_PREFIX + toBase64Url({
      g: s.gradient ? 1 : 0,
      [OWN_FORMAT.field]: OWN_FORMAT.codes[s[EXTRA_KEY]],
      s: s.stops.map((stop) => stop.kind === "theme" ? "t" : stop.color.slice(1))
    });
  }
  function decodeShareCode(text, current = settings) {
    const code = String(text ?? "").trim();
    const from = Object.keys(CODE_FORMATS).find((id) => code.startsWith(CODE_FORMATS[id].prefix));
    const format = CODE_FORMATS[from];
    const body = format ? code.slice(format.prefix.length) : "";
    if (!format || !/^[A-Za-z0-9_-]+$/.test(body)) return null;
    let data = null;
    try {
      data = JSON.parse(atob(body.replace(/-/g, "+").replace(/_/g, "/")));
    } catch {
      return null;
    }
    if (!data || typeof data !== "object" || !Array.isArray(data.s)) return null;
    const foreign = format !== OWN_FORMAT;
    if (foreign && !Object.values(format.codes).includes(data[format.field])) return null;
    const extra = foreign ? current[EXTRA_KEY] : Object.keys(format.codes).find((key) => format.codes[key] === data[format.field]) ?? null;
    const valid = validateSettings({
      version: SCHEMA_VERSION,
      gradient: data.g === 1 ? true : data.g === 0 ? false : null,
      [EXTRA_KEY]: extra,
      hover: current.hover,
      // not in codes (#3, #8): an import keeps the current hover effect
      stops: data.s.map(
        (value, i) => value === "t" ? { id: `s${i + 1}`, kind: "theme" } : { id: `s${i + 1}`, kind: "custom", color: typeof value === "string" ? `#${value}` : null }
      )
    });
    return valid && { settings: valid, from };
  }

  // src/shared/presets.js
  var BUILT_IN_PRESETS = [
    { id: "b:void", name: "Void", colours: ["#8372fd", "#5a82ff", "#8372fd"] },
    { id: "b:sunset", name: "Sunset", colours: ["#6e33ff", "#ff5f6d", "#ffc371"] },
    { id: "b:aurora", name: "Aurora", colours: ["#00f5a0", "#00d9f5", "#7f5af0"] },
    { id: "b:neon", name: "Neon", colours: ["#ff00cc", "#3333ff", "#33f7ff"] },
    { id: "b:fairy", name: "Fairy", colours: ["#ff59d1", "#ffb800", "#77bc00"] }
  ].map((preset) => ({ ...preset, builtIn: true }));
  var presets = [];
  function setPresets(next) {
    presets = next;
  }
  function snapshot(s) {
    return { gradient: s.gradient, [EXTRA_KEY]: s[EXTRA_KEY], stops: s.stops.map((stop) => ({ ...stop })) };
  }
  function presetSettings(preset, current = settings) {
    if (!preset.builtIn) return { version: SCHEMA_VERSION, ...structuredClone(preset.settings), hover: current.hover };
    const stops = preset.colours.map((color, i) => ({ id: `s${i + 1}`, kind: "custom", color }));
    return { version: SCHEMA_VERSION, gradient: true, [EXTRA_KEY]: current[EXTRA_KEY], hover: current.hover, stops };
  }
  function sameSettings(a, b) {
    return a.gradient === b.gradient && a[EXTRA_KEY] === b[EXTRA_KEY] && a.stops.length === b.stops.length && a.stops.every((stop, i) => stop.kind === b.stops[i].kind && stop.color === b.stops[i].color);
  }
  var matchesPreset = (preset, s = settings) => sameSettings(s, presetSettings(preset, s));
  var presetById = (id) => BUILT_IN_PRESETS.find((p) => p.id === id) ?? presets.find((p) => p.id === id) ?? null;
  function validatePreset(entry) {
    if (!entry || typeof entry !== "object" || typeof entry.id !== "string" || !entry.id || typeof entry.name !== "string")
      return null;
    const name = entry.name.trim();
    if (!name || name.length > PRESET_NAME_MAX) return null;
    const valid = validateSettings({ ...entry.settings, version: SCHEMA_VERSION });
    return valid && { id: entry.id, name, settings: snapshot(valid) };
  }
  function loadPresets(raw = Spicetify.LocalStorage.get(presetsKey())) {
    if (raw == null) return [];
    let data = null;
    try {
      data = JSON.parse(raw);
    } catch {
    }
    if (!data || data.version !== PRESETS_VERSION || !Array.isArray(data.presets)) {
      console.warn(`[${P}] Saved presets were unreadable and have been ignored.`);
      return [];
    }
    const list = [];
    for (const entry of data.presets) {
      const preset = validatePreset(entry);
      if (!preset || list.length >= MAX_PRESETS || list.some((p) => p.id === preset.id)) continue;
      preset.name = uniqueName(preset.name, list);
      list.push(preset);
    }
    const dropped = data.presets.length - list.length;
    if (dropped) console.warn(`[${P}] ${dropped} saved preset${dropped === 1 ? " was" : "s were"} invalid and dropped.`);
    return list;
  }
  function savePresets() {
    Spicetify.LocalStorage.set(presetsKey(), JSON.stringify({ version: PRESETS_VERSION, presets }));
  }
  function uniqueName(name, list = presets, exceptId = null) {
    const base = name.trim().slice(0, PRESET_NAME_MAX);
    const taken = new Set([...BUILT_IN_PRESETS, ...list].filter((p) => p.id !== exceptId).map((p) => p.name.toLowerCase()));
    if (!taken.has(base.toLowerCase())) return base;
    for (let n = 2; ; n++) {
      const suffix = ` (${n})`;
      const candidate = base.slice(0, PRESET_NAME_MAX - suffix.length).trimEnd() + suffix;
      if (!taken.has(candidate.toLowerCase())) return candidate;
    }
  }
  var defaultPresetName = () => uniqueName(`Preset ${presets.length + 1}`);
  function nextPresetId() {
    const ids = new Set(presets.map((p) => p.id));
    let n = 1;
    while (ids.has(`p${n}`)) n++;
    return `p${n}`;
  }
  function addPreset(name) {
    if (presets.length >= MAX_PRESETS) return null;
    const preset = { id: nextPresetId(), name: uniqueName(name.trim() || defaultPresetName()), settings: snapshot(settings) };
    presets.push(preset);
    savePresets();
    return preset;
  }
  function renamePreset(id, name) {
    const preset = presets.find((p) => p.id === id);
    if (!preset || !name.trim()) return false;
    preset.name = uniqueName(name, presets, id);
    savePresets();
    return true;
  }
  function updatePreset(id) {
    const preset = presets.find((p) => p.id === id);
    if (!preset) return false;
    preset.settings = snapshot(settings);
    savePresets();
    return true;
  }
  function deletePreset(id) {
    const index = presets.findIndex((p) => p.id === id);
    if (index === -1) return null;
    const [preset] = presets.splice(index, 1);
    savePresets();
    return { preset, index };
  }
  function restorePreset({ preset, index }) {
    presets.splice(Math.min(index, presets.length), 0, preset);
    savePresets();
  }

  // src/shared/stops.js
  var selectedId = null;
  function setSelectedId(id) {
    selectedId = id;
  }
  function findStop(id) {
    return settings.stops.find((s) => s.id === id);
  }
  function nextStopId() {
    const ids = new Set(settings.stops.map((s) => s.id));
    let n = 1;
    while (ids.has(`s${n}`)) n++;
    return `s${n}`;
  }
  function addStop() {
    duplicateStop(settings.stops[settings.stops.length - 1].id);
  }
  function duplicateStop(id) {
    const index = settings.stops.findIndex((s) => s.id === id);
    if (index === -1 || settings.stops.length >= MAX_STOPS) return id;
    const copy = { ...settings.stops[index], id: nextStopId() };
    settings.stops.splice(index + 1, 0, copy);
    if (settings.stops.length === 2) settings.gradient = true;
    selectedId = copy.id;
    update();
    return copy.id;
  }
  function removeStop(id) {
    const index = settings.stops.findIndex((s) => s.id === id);
    if (index === -1 || settings.stops.length <= 1) return id;
    settings.stops.splice(index, 1);
    if (settings.stops.length === 1) settings.gradient = false;
    const neighbour = settings.stops[Math.min(index, settings.stops.length - 1)].id;
    if (selectedId === id) selectedId = neighbour;
    update();
    return neighbour;
  }
  function resetSettings() {
    setSettings(defaultSettings());
    selectedId = settings.stops[0].id;
    update();
  }
  function toggleGradient() {
    if (settings.stops.length < 2) return addStop();
    settings.gradient = !settings.gradient;
    update();
  }
  function setStopColour(id, colour) {
    const stop = findStop(id);
    stop.kind = "custom";
    stop.color = colour;
    update({ rerender: false });
  }
  function moveStop(id, index) {
    const from = settings.stops.findIndex((s) => s.id === id);
    if (from === -1 || index === from || index === from + 1) return;
    const [stop] = settings.stops.splice(from, 1);
    settings.stops.splice(index > from ? index - 1 : index, 0, stop);
    update();
  }
  function linkStopToTheme(id) {
    const stop = findStop(id);
    stop.kind = "theme";
    delete stop.color;
    update({ rerender: false });
  }

  // src/shared/reset.js
  var RESET_CONFIRM_MS = 3e3;
  var RESET_CONFIRM_LABEL = "Confirm reset?";
  function enableReset(m) {
    const button = m.resetButton;
    let timer = 0;
    const armed = () => button.classList.contains(`${P}-armed`);
    const disarm = () => {
      clearTimeout(timer);
      timer = 0;
      button.classList.remove(`${P}-armed`, "gradient-bars-armed", "gradient-bars-danger");
      m.resetLabel.textContent = "Reset";
    };
    button.addEventListener("click", () => {
      if (armed()) {
        disarm();
        resetSettings();
        return;
      }
      button.classList.add(`${P}-armed`, "gradient-bars-armed", "gradient-bars-danger");
      m.resetLabel.textContent = RESET_CONFIRM_LABEL;
      timer = setTimeout(disarm, RESET_CONFIRM_MS);
    });
    button.addEventListener("blur", () => armed() && disarm());
    disarmOnOutsideInput(m, () => armed() ? button : null, disarm);
    m.cleanups.push(disarm);
  }
  function disarmOnOutsideInput(m, armedEl, disarm) {
    const listen = (type, handler) => {
      document.addEventListener(type, handler, true);
      m.cleanups.push(() => document.removeEventListener(type, handler, true));
    };
    const elsewhere = (e) => {
      const el = armedEl();
      if (el && !el.contains(e.target)) disarm();
    };
    listen("pointerdown", elsewhere);
    listen("click", elsewhere);
    listen("keydown", (e) => {
      const el = armedEl();
      if (!el) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        disarm();
      } else if (!el.contains(e.target)) disarm();
    });
  }

  // src/shared/presets-ui.js
  var UNDO_MS = 1e4;
  var APPLY_LABEL = "Apply?";
  var SAVE_LABEL = "Save the current settings as a preset";
  var SAVE_FULL_LABEL = `Up to ${MAX_PRESETS} presets`;
  var OWN_PRESET_HINT = "Right-click to rename, update or delete";
  var chipEl = (id) => modal?.chips.querySelector(`.${P}-preset-chip[data-preset="${CSS.escape(id)}"]`) ?? null;
  var isOwnPreset = (id) => presets.some((p) => p.id === id);
  function enablePresets(m) {
    m.chips.addEventListener("click", (e) => {
      const chip = e.target.closest(`.${P}-chip`);
      if (!chip || chip.disabled) return;
      if (chip === m.saveChip) startNaming(m, "save");
      else clickChip(m, chip);
    });
    m.chips.addEventListener("contextmenu", (e) => {
      const chip = e.target.closest(`.${P}-preset-chip`);
      if (!chip || !isOwnPreset(chip.dataset.preset)) return;
      e.preventDefault();
      e.stopPropagation();
      const id = chip.dataset.preset;
      if (popover?.id === id && performance.now() - popover.openedAt < 500) return;
      const r = chip.getBoundingClientRect();
      const onChip = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      openChipMenu(id, onChip ? { at: { x: e.clientX, y: e.clientY } } : { keyboard: true });
    });
    m.chips.addEventListener("keydown", (e) => {
      const chip = e.target.closest(`.${P}-preset-chip`);
      if (!chip || !isOwnPreset(chip.dataset.preset) || !(e.key === "ContextMenu" || e.shiftKey && e.key === "F10")) return;
      e.preventDefault();
      openChipMenu(chip.dataset.preset, { keyboard: true });
    });
    m.chips.addEventListener("focusout", (e) => m.armed?.chip === e.target && disarmChip(m));
    disarmOnOutsideInput(m, () => m.armed?.chip ?? null, () => disarmChip(m));
    m.nameField.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        stopNaming(m, { commit: true });
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        stopNaming(m, { refocus: true });
      }
    });
    m.nameField.addEventListener("blur", () => stopNaming(m));
    m.renameItem.addEventListener("click", () => runChipAction((id) => startNaming(m, "rename", id)));
    m.updatePresetItem.addEventListener(
      "click",
      () => runChipAction((id) => {
        if (pendingUndo?.kind === "preset") clearUndo();
        if (updatePreset(id)) renderChipsLater(m, id);
      })
    );
    m.deletePresetItem.addEventListener("click", () => runChipAction((id) => deleteWithUndo(m, id)));
    m.undoButton.addEventListener("click", runUndo);
    enableSharing(m);
    m.cleanups.push(() => {
      disarmChip(m);
      clearUndo();
    });
  }
  var EXPORT_TITLE = "Copy a share code to the clipboard";
  var EXPORT_LABEL = "Export";
  var COPIED_LABEL = "Copied";
  var COPIED_MS = 2e3;
  var COPY_HINT = /Mac/i.test(navigator.platform) ? "Press ⌘C to copy" : "Press Ctrl+C to copy";
  var IMPORT_ERROR = "Not a valid code";
  var PREVIEW_CODE_MESSAGE = "Previewing code — Apply to use it";
  function enableSharing(m) {
    m.exportButton.addEventListener("click", () => copyCode(m));
    m.codeOutput.addEventListener("blur", () => m.codeFallback.hidden = true);
    m.importButton.addEventListener("click", () => toggleImport(m));
    m.importApply.addEventListener("click", () => importCode(m));
    m.codeInput.addEventListener("input", () => {
      setImportError(m, false);
      renderPreview();
      renderStatus();
    });
    m.codeInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        importCode(m);
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        toggleImport(m, false);
        m.importButton.focus({ preventScroll: true });
      }
    });
    m.cleanups.push(() => clearTimeout(m.copiedTimer));
  }
  async function copyCode(m) {
    const code = encodeCode(settings);
    const tier = await writeClipboard(code);
    if (modal !== m) return tier;
    showExportCopied(m, !!tier);
    if (!tier) {
      m.codeOutput.value = code;
      m.codeFallback.hidden = false;
      m.codeOutput.focus({ preventScroll: true });
      m.codeOutput.select();
      return null;
    }
    m.codeFallback.hidden = true;
    m.announce.textContent = "Share code copied";
    return tier;
  }
  function showExportCopied(m, copied) {
    clearTimeout(m.copiedTimer);
    m.exportLabel.textContent = copied ? COPIED_LABEL : EXPORT_LABEL;
    m.exportIcon.toggleAttribute("hidden", copied);
    m.exportCheck.toggleAttribute("hidden", !copied);
    if (copied) m.copiedTimer = setTimeout(() => showExportCopied(m, false), COPIED_MS);
  }
  function toggleImport(m, open = m.importPanel.hidden) {
    m.importPanel.hidden = !open;
    m.importButton.setAttribute("aria-expanded", String(open));
    if (open) {
      m.codeInput.value = "";
      setImportError(m, false);
      m.codeInput.focus({ preventScroll: true });
    }
    if (modal !== m) return;
    renderPreview();
    renderStatus();
  }
  function setImportError(m, invalid) {
    if (invalid) m.codeInput.setAttribute("aria-invalid", "true");
    else m.codeInput.removeAttribute("aria-invalid");
    m.importError.textContent = invalid ? IMPORT_ERROR : "";
  }
  function importCode(m) {
    const decoded = decodeShareCode(m.codeInput.value);
    if (!decoded) {
      setImportError(m, true);
      return false;
    }
    toggleImport(m, false);
    m.importButton.focus({ preventScroll: true });
    applySettings(decoded.settings, IMPORTED[decoded.from], m.importButton);
    return true;
  }
  function clickChip(m, chip) {
    const preset = presetById(chip.dataset.preset);
    if (!preset || matchesPreset(preset)) return;
    if (m.armed?.chip !== chip) return armChip(m, chip, preset);
    disarmChip(m);
    applySettings(presetSettings(preset), `Applied "${preset.name}"`, chip);
  }
  function armChip(m, chip, preset) {
    disarmChip(m);
    chip.classList.add(`${P}-armed`, "gradient-bars-armed");
    chip.querySelector(`.${P}-chip-label`).textContent = APPLY_LABEL;
    chip.setAttribute("aria-label", `Apply "${preset.name}"?`);
    m.armed = { chip, name: preset.name, settings: presetSettings(preset) };
    renderPreview();
    renderStatus();
  }
  function disarmChip(m) {
    if (!m.armed) return;
    const { chip } = m.armed;
    m.armed = null;
    const name = presetById(chip.dataset.preset)?.name ?? "";
    chip.classList.remove(`${P}-armed`, "gradient-bars-armed");
    chip.querySelector(`.${P}-chip-label`).textContent = name;
    chip.setAttribute("aria-label", name);
    if (modal !== m) return;
    renderPreview();
    renderStatus();
  }
  function previewing(m) {
    if (m.armed) return { settings: m.armed.settings, message: `Previewing "${m.armed.name}" — click it again to apply, Esc to cancel` };
    const code = m.importPanel.hidden ? null : decodeShareCode(m.codeInput.value);
    return code && { settings: code.settings, message: PREVIEW_CODE_MESSAGE };
  }
  function applySettings(next, message, focusAfterUndo = null) {
    const previous = structuredClone(settings);
    setSettings(next);
    setSelectedId(settings.stops[0].id);
    settingsReplaced();
    update();
    offerUndo(message, (hadFocus) => {
      setSettings(previous);
      setSelectedId(previous.stops[0].id);
      settingsReplaced();
      update();
      if (hadFocus && focusAfterUndo?.isConnected) focusAfterUndo.focus({ preventScroll: true });
    }, { trackSettings: true });
  }
  function deleteWithUndo(m, id) {
    const removed = deletePreset(id);
    if (!removed) return;
    renderChipsLater(m, (presets[removed.index] ?? presets[removed.index - 1])?.id ?? "save");
    offerUndo(`Deleted "${removed.preset.name}"`, (hadFocus) => {
      restorePreset(removed);
      renderChipsLater(m, hadFocus ? removed.preset.id : null);
    }, { kind: "preset" });
  }
  var pendingUndo = null;
  function offerUndo(message, restore, { trackSettings = false, kind = "settings" } = {}) {
    clearUndo();
    const after = trackSettings ? JSON.stringify(settings) : null;
    pendingUndo = { message, kind, restore, after, timer: setTimeout(clearUndo, UNDO_MS) };
    renderStatus();
  }
  function clearUndo() {
    if (!pendingUndo) return;
    clearTimeout(pendingUndo.timer);
    pendingUndo = null;
    renderStatus();
  }
  function runUndo() {
    const undo = pendingUndo;
    if (!undo) return;
    const hadFocus = !!modal && document.activeElement === modal.undoButton;
    clearUndo();
    undo.restore(hadFocus);
  }
  function renderStatus() {
    if (!modal) return;
    const preview = previewing(modal);
    const undo = !preview && pendingUndo;
    modal.undoLine.classList.toggle(`${P}-has-status`, !!(preview || undo));
    modal.undoText.textContent = preview ? preview.message : undo ? `${undo.message} · ` : "";
    modal.undoButton.hidden = !undo;
  }
  function renderChips(m) {
    disarmChip(m);
    if (!m.naming) m.saveChip.after(m.nameField);
    for (const chip of m.chips.querySelectorAll(`.${P}-preset-chip`)) chip.remove();
    m.builtInRow.append(...BUILT_IN_PRESETS.map(presetChip));
    for (const preset of presets) m.saveChip.before(presetChip(preset));
    const full = presets.length >= MAX_PRESETS;
    m.saveChip.disabled = full;
    m.saveChip.title = full ? SAVE_FULL_LABEL : SAVE_LABEL;
    renderPresetStates();
  }
  function renderChipsLater(m, focusId = null) {
    closePopover();
    disarmChip(m);
    setTimeout(() => {
      if (modal !== m) return;
      renderChips(m);
      const target = focusId === "save" ? m.saveChip : focusId ? chipEl(focusId) : null;
      target?.focus({ preventScroll: true });
    }, 0);
  }
  function presetChip(preset) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = `${P}-chip ${P}-preset-chip gradient-bars-chip`;
    chip.dataset.preset = preset.id;
    chip.setAttribute("aria-pressed", "false");
    chip.setAttribute("aria-label", preset.name);
    chip.title = preset.builtIn ? preset.name : `${preset.name}
${OWN_PRESET_HINT}`;
    chip.innerHTML = `<span class="${P}-chip-swatch" aria-hidden="true"></span><span class="${P}-chip-text"><span class="${P}-chip-label" aria-live="polite"></span><span class="${P}-sizer" aria-hidden="true"></span><span class="${P}-sizer" aria-hidden="true">${APPLY_LABEL}</span></span>`;
    chip.querySelector(`.${P}-chip-swatch`).style.backgroundImage = previewImage(presetSettings(preset));
    chip.querySelector(`.${P}-chip-label`).textContent = preset.name;
    chip.querySelector(`.${P}-sizer`).textContent = preset.name;
    return chip;
  }
  function renderPresetStates() {
    if (!modal) return;
    for (const chip of modal.chips.querySelectorAll(`.${P}-preset-chip`)) {
      const preset = presetById(chip.dataset.preset);
      chip.setAttribute("aria-pressed", String(!!preset && matchesPreset(preset)));
    }
  }
  function startNaming(m, mode, id = null) {
    if (m.naming) return;
    const preset = mode === "rename" ? presets.find((p) => p.id === id) : null;
    const chip = mode === "rename" ? chipEl(id) : m.saveChip;
    if (!chip || mode === "rename" && !preset) return;
    disarmChip(m);
    m.naming = { mode, id, chip };
    chip.before(m.nameField);
    chip.hidden = true;
    m.nameField.value = preset ? preset.name : defaultPresetName();
    m.nameField.setAttribute("aria-label", preset ? `New name for "${preset.name}"` : "Preset name");
    m.nameField.hidden = false;
    m.nameField.focus({ preventScroll: true });
    m.nameField.select();
  }
  function stopNaming(m, { commit = false, refocus = false } = {}) {
    const naming = m.naming;
    if (!naming) return;
    m.naming = null;
    m.nameField.hidden = true;
    m.saveChip.after(m.nameField);
    naming.chip.hidden = false;
    if (!commit) {
      if (refocus) naming.chip.focus({ preventScroll: true });
      return;
    }
    if (pendingUndo?.kind === "preset") clearUndo();
    if (naming.mode === "save") renderChipsLater(m, addPreset(m.nameField.value)?.id ?? "save");
    else {
      renamePreset(naming.id, m.nameField.value);
      renderChipsLater(m, naming.id);
    }
  }
  function openChipMenu(id, { at = null, keyboard = false } = {}) {
    const anchor = chipEl(id);
    if (!anchor || !isOwnPreset(id)) return;
    disarmChip(modal);
    setMenuKind("chip");
    if (showPopover(id, modal.menu, at, anchor) && keyboard) menuItems()[0]?.focus({ preventScroll: true });
  }
  function runChipAction(action) {
    if (!popover) return;
    const { id } = popover;
    closePopover();
    action(id);
  }

  // src/shared/settings.js
  var settings;
  function setSettings(next) {
    settings = next;
  }
  function migrate(data) {
    let current = data;
    while (current && typeof current === "object" && Number.isInteger(current.version) && current.version < SCHEMA_VERSION && typeof MIGRATIONS[current.version] === "function") {
      current = MIGRATIONS[current.version](structuredClone(current));
    }
    return current;
  }
  function loadSettings(raw = Spicetify.LocalStorage.get(settingsKey())) {
    if (raw == null) return defaultSettings();
    let data = null;
    try {
      data = migrate(JSON.parse(raw));
    } catch {
    }
    const valid = validateSettings(data);
    if (valid) return valid;
    if (KEEP_NEWER_SETTINGS && Number.isInteger(data?.version) && data.version > SCHEMA_VERSION) {
      console.warn(`[${P}] Saved settings are from a newer version of the extension; using defaults.`);
      return defaultSettings();
    }
    console.warn(`[${P}] Saved settings were invalid and have been reset to defaults.`);
    const defaults = defaultSettings();
    Spicetify.LocalStorage.set(settingsKey(), JSON.stringify(defaults));
    return defaults;
  }
  var saveTimer = 0;
  function saveSettings() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSettings, SAVE_DELAY);
  }
  function flushSettings() {
    if (!saveTimer) return;
    clearTimeout(saveTimer);
    saveTimer = 0;
    Spicetify.LocalStorage.set(settingsKey(), JSON.stringify(settings));
  }
  function cancelSave() {
    clearTimeout(saveTimer);
    saveTimer = 0;
  }
  function stopColour(stop) {
    return stop.kind === "theme" ? THEME_COLOUR : stop.color;
  }
  function isInert(s) {
    return !s.gradient && s.stops[0].kind === "theme";
  }
  function update({ rerender = true } = {}) {
    applyCss();
    if (modal) {
      rerender ? renderModal() : renderPreview();
      renderPresetStates();
    }
    if (pendingUndo?.after && pendingUndo.after !== JSON.stringify(settings)) clearUndo();
    afterSettingsChange();
    saveSettings();
  }

  // src/shared/stop-editor.js
  function dotEl(id) {
    return modal?.stopsRow.querySelector(`.${P}-stop[data-id="${CSS.escape(id)}"]`) ?? null;
  }
  function selectStop(id, { focusHex = false } = {}) {
    const stop = findStop(id);
    if (!stop || !modal) return;
    if (id !== selectedId) {
      dotEl(selectedId)?.classList.remove(`${P}-selected`);
      dotEl(selectedId)?.setAttribute("aria-current", "false");
      setSelectedId(id);
      dotEl(id).classList.add(`${P}-selected`);
      dotEl(id).setAttribute("aria-current", "true");
      showInPicker(stop);
    }
    if (focusHex) modal.hex.focus({ preventScroll: true });
  }
  var popover = null;
  var POPOVER_EDGE = 8;
  var POPOVER_GAP = 8;
  function showPopover(id, el, at = null, anchor = dotEl(id)) {
    closePopover();
    if (!anchor) return false;
    popover = { id, el, anchor, at, openedAt: performance.now() };
    el.hidden = false;
    placePopover();
    return true;
  }
  function closePopover({ focusDot = false } = {}) {
    if (!popover) return;
    const { el, anchor } = popover;
    popover = null;
    el.hidden = true;
    if (focusDot && anchor.isConnected) anchor.focus({ preventScroll: true });
  }
  var clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max));
  function placePopover() {
    const { el, anchor, at } = popover;
    el.style.left = el.style.top = "0px";
    const origin = el.getBoundingClientRect();
    const { width, height } = origin;
    let left, top;
    if (at) {
      left = at.x + width > innerWidth - POPOVER_EDGE ? at.x - width : at.x;
      top = at.y + height > innerHeight - POPOVER_EDGE ? at.y - height : at.y;
    } else {
      const r = anchor.getBoundingClientRect();
      left = r.left + r.width / 2 - width / 2;
      top = r.bottom + POPOVER_GAP;
      if (top + height > innerHeight - POPOVER_EDGE && r.top - POPOVER_GAP - height >= POPOVER_EDGE)
        top = r.top - POPOVER_GAP - height;
    }
    left = clamp(left, POPOVER_EDGE, innerWidth - POPOVER_EDGE - width);
    top = clamp(top, POPOVER_EDGE, innerHeight - POPOVER_EDGE - height);
    el.style.left = `${left - origin.left}px`;
    el.style.top = `${top - origin.top}px`;
  }
  function watchPopovers(m) {
    const listen = (target, type, handler) => {
      target.addEventListener(type, handler, true);
      m.cleanups.push(() => target.removeEventListener(type, handler, true));
    };
    const outside = (target) => popover && !popover.el.contains(target);
    listen(document, "pointerdown", (e) => outside(e.target) && closePopover());
    listen(document, "focusin", (e) => outside(e.target) && closePopover());
    listen(document, "keydown", (e) => {
      if (!popover || e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      closePopover({ focusDot: true });
    });
    listen(window, "resize", () => closePopover());
    listen(document, "scroll", () => closePopover());
  }
  function enableDotMenu(m) {
    m.stopsRow.addEventListener("contextmenu", (e) => {
      const el = e.target.closest(`.${P}-stop`);
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();
      const id = el.dataset.id;
      if (popover?.id === id && performance.now() - popover.openedAt < 500) return;
      const r = el.getBoundingClientRect();
      const onDot = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      openMenu(id, onDot ? { at: { x: e.clientX, y: e.clientY } } : { keyboard: true });
    });
    m.stopsRow.addEventListener("keydown", (e) => {
      const el = e.target.closest(`.${P}-stop`);
      if (!el || !(e.key === "ContextMenu" || e.shiftKey && e.key === "F10")) return;
      e.preventDefault();
      openMenu(el.dataset.id, { keyboard: true });
    });
    m.menu.addEventListener("keydown", (e) => {
      const items = menuItems();
      const i = items.indexOf(document.activeElement);
      const next = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: items.length - 1 }[e.key];
      if (next !== void 0) {
        e.preventDefault();
        items[(next + items.length) % items.length]?.focus();
      } else if (e.key === "Tab") {
        e.preventDefault();
        closePopover({ focusDot: true });
      }
    });
    m.duplicateItem.addEventListener("click", () => runMenuAction(duplicateStop));
    m.removeItem.addEventListener("click", () => runMenuAction(removeStop));
  }
  var menuItems = () => [...modal.menu.querySelectorAll(`.${P}-menu-item:not(:disabled):not([hidden])`)];
  function setMenuKind(kind) {
    for (const item of [modal.duplicateItem, modal.removeItem]) item.hidden = kind !== "dot";
    for (const item of [modal.renameItem, modal.updatePresetItem, modal.deletePresetItem]) item.hidden = kind !== "chip";
    modal.menu.setAttribute("aria-label", kind === "dot" ? "Colour actions" : "Preset actions");
  }
  function openMenu(id, { at = null, keyboard = false } = {}) {
    setMenuKind("dot");
    modal.duplicateItem.disabled = settings.stops.length >= MAX_STOPS;
    modal.removeItem.disabled = settings.stops.length <= 1;
    if (showPopover(id, modal.menu, at) && keyboard) menuItems()[0]?.focus({ preventScroll: true });
  }
  function runMenuAction(action) {
    if (!popover) return;
    const { id } = popover;
    closePopover();
    const focusId = action(id);
    dotEl(focusId)?.focus({ preventScroll: true });
  }
  var lastDragEnd = -Infinity;
  var STOP_GAP = 14;
  function enableDragAndDrop(m) {
    const row = m.stopsRow;
    let dragId = null;
    let dropIndex = -1;
    const endDrag = () => {
      dragId = null;
      lastDragEnd = performance.now();
      row.querySelector(`.${P}-dragging`)?.classList.remove(`${P}-dragging`);
      row.querySelector(`.${P}-marker`).hidden = true;
    };
    row.addEventListener("dragstart", (e) => {
      const el = e.target.closest?.(`.${P}-stop`);
      if (!el || settings.stops.length < 2) return e.preventDefault();
      closePopover();
      dragId = el.dataset.id;
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", dragId);
      e.dataTransfer.setDragImage(el, el.offsetWidth / 2, el.offsetHeight / 2);
      el.classList.add(`${P}-dragging`);
    });
    row.addEventListener("dragover", (e) => {
      if (!dragId) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      dropIndex = dropIndexAt(row, e.clientX, e.clientY);
      showDropMarker(row, dropIndex);
    });
    row.addEventListener("dragleave", (e) => {
      if (!row.contains(e.relatedTarget)) row.querySelector(`.${P}-marker`).hidden = true;
    });
    row.addEventListener("drop", (e) => {
      e.preventDefault();
      const id = dragId;
      endDrag();
      if (id) moveStop(id, dropIndex);
    });
    row.addEventListener("dragend", endDrag);
  }
  function enableKeyboardReorder(m) {
    m.stopsRow.addEventListener("keydown", (e) => {
      const el = e.target.closest(`.${P}-stop`);
      if (!el || !e.altKey || e.ctrlKey || e.shiftKey || e.metaKey) return;
      const id = el.dataset.id;
      const from = settings.stops.findIndex((s) => s.id === id);
      const last = settings.stops.length - 1;
      const to = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: last }[e.key];
      if (to === void 0) return;
      e.preventDefault();
      e.stopPropagation();
      if (from === -1 || to < 0 || to > last || to === from) return;
      moveStop(id, to > from ? to + 1 : to);
      dotEl(id)?.focus();
      m.announce.textContent = `Moved to position ${to + 1} of ${last + 1}`;
    });
  }
  function enableKeyboardRemove(m) {
    m.stopsRow.addEventListener("keydown", (e) => {
      const el = e.target.closest(`.${P}-stop`);
      if (!el || e.key !== "Delete" && e.key !== "Backspace" || e.altKey || e.ctrlKey || e.shiftKey || e.metaKey) return;
      e.preventDefault();
      e.stopPropagation();
      const index = settings.stops.findIndex((s) => s.id === el.dataset.id);
      if (index === -1 || settings.stops.length <= 1) return;
      removeStop(el.dataset.id);
      dotEl(settings.stops[Math.min(index, settings.stops.length - 1)].id)?.focus();
      m.announce.textContent = `Colour removed, ${settings.stops.length} left`;
    });
  }
  function dropIndexAt(row, x, y) {
    const stops = [...row.querySelectorAll(`.${P}-stop`)];
    const i = stops.findIndex((el) => {
      const r = el.getBoundingClientRect();
      return y < r.top || y <= r.bottom && x < r.left + r.width / 2;
    });
    return i === -1 ? stops.length : i;
  }
  function showDropMarker(row, index) {
    const stops = row.querySelectorAll(`.${P}-stop`);
    const marker = row.querySelector(`.${P}-marker`);
    const rowRect = row.getBoundingClientRect();
    const ref = stops[Math.min(index, stops.length - 1)].getBoundingClientRect();
    const x = index < stops.length ? ref.left - STOP_GAP / 2 : ref.right + STOP_GAP / 2;
    marker.style.left = `${x - rowRect.left - 1}px`;
    marker.style.top = `${ref.top - rowRect.top}px`;
    marker.hidden = false;
  }
  function renderStops() {
    const row = modal.stopsRow;
    row.textContent = "";
    settings.stops.forEach((stop, i) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = `${P}-stop`;
      el.draggable = true;
      el.dataset.id = stop.id;
      el.dataset.index = String(i + 1);
      el.classList.toggle(`${P}-selected`, stop.id === selectedId);
      el.setAttribute("aria-current", String(stop.id === selectedId));
      el.classList.toggle(`${P}-unused`, !settings.gradient && i > 0);
      row.appendChild(el);
      renderStop(stop);
    });
    const marker = document.createElement("div");
    marker.className = `${P}-marker`;
    marker.hidden = true;
    row.appendChild(marker);
  }
  function renderStop(stop) {
    const el = modal?.stopsRow.querySelector(`.${P}-stop[data-id="${stop.id}"]`);
    if (!el) return;
    const colour = resolveStop(stop);
    const isTheme = stop.kind === "theme";
    el.style.backgroundColor = colour;
    el.classList.toggle(`${P}-theme`, isTheme);
    const count = settings.stops.length;
    el.title = (isTheme ? "Theme colour" : colour) + (count > 1 ? `
${REORDER_HINT}` : "");
    el.setAttribute("aria-label", `Colour ${el.dataset.index} of ${count}: ${isTheme ? "theme colour" : colour}`);
  }

  // src/shared/picker.js
  var pickerHsv = { h: 0, s: 0, v: 0 };
  var pickerStop = () => modal ? findStop(selectedId) : null;
  var HEX_COPY_LABEL = "Copy hex code";
  var HEX_COPIED_MS = 1500;
  async function copyHex(m) {
    const stop = pickerStop();
    if (!stop) return null;
    const tier = await writeClipboard(resolveStop(stop));
    if (modal !== m) return tier;
    if (!tier) {
      m.hex.focus({ preventScroll: true });
      m.hex.select();
      return null;
    }
    clearTimeout(m.hexCopiedTimer);
    showHexCopied(m, true);
    m.hexCopiedTimer = setTimeout(() => showHexCopied(m, false), HEX_COPIED_MS);
    m.announce.textContent = "Hex code copied";
    return tier;
  }
  function showHexCopied(m, copied) {
    m.hexCopyIcon.toggleAttribute("hidden", copied);
    m.hexCopyCheck.toggleAttribute("hidden", !copied);
  }
  function showInPicker(stop, from = null) {
    pickerHsv = hexToHsv(resolveStop(stop), pickerHsv.h);
    renderPicker(stop, from);
  }
  function renderPicker(stop, from = null) {
    const m = modal;
    const hex = resolveStop(stop);
    const { h, s, v } = pickerHsv;
    m.sv.style.backgroundColor = `hsl(${h}, 100%, 50%)`;
    m.svHandle.style.left = `${s * 100}%`;
    m.svHandle.style.top = `${(1 - v) * 100}%`;
    m.sv.setAttribute("aria-valuetext", `Saturation ${Math.round(s * 100)}%, brightness ${Math.round(v * 100)}%`);
    m.hueHandle.style.left = `${h / 360 * 100}%`;
    m.hue.setAttribute("aria-valuenow", String(Math.round(h)));
    m.swatch.style.backgroundColor = hex;
    if (from !== "rgb")
      hexToRgb(hex).forEach((n, i) => {
        m.rgb[i].value = String(n);
        m.rgb[i].setAttribute("aria-invalid", "false");
      });
    if (from !== "hex") {
      m.hex.value = hex;
      m.hex.setAttribute("aria-invalid", "false");
    }
    const isTheme = stop.kind === "theme";
    m.useThemeButton.disabled = isTheme;
    m.useThemeButton.textContent = isTheme ? "Following theme colour" : "Use theme colour";
  }
  function commitPickerColour(hex, from = null) {
    const stop = pickerStop();
    if (!stop) return;
    if (from !== "hsv") pickerHsv = hexToHsv(hex, pickerHsv.h);
    if (stop.kind !== "custom" || stop.color !== hex) {
      setStopColour(stop.id, hex);
      renderStop(stop);
    }
    renderPicker(stop, from);
  }
  function enablePointerDrag(el, apply) {
    let active = false;
    let pending = null;
    let frame = 0;
    const at = (e) => {
      const r = el.getBoundingClientRect();
      return { x: clamp((e.clientX - r.left) / (r.width || 1), 0, 1), y: clamp((e.clientY - r.top) / (r.height || 1), 0, 1) };
    };
    const flush = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      if (!pending) return;
      const p = pending;
      pending = null;
      apply(p);
    };
    el.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      el.focus({ preventScroll: true });
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
      }
      active = true;
      apply(at(e));
    });
    el.addEventListener("pointermove", (e) => {
      if (!active) return;
      pending = at(e);
      frame ||= requestAnimationFrame(flush);
    });
    const end = (e) => {
      if (!active) return;
      active = false;
      if (e.type === "pointerup") pending = at(e);
      flush();
    };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  }
  function enableColourPicker(m) {
    const setHsv = (change) => {
      pickerHsv = { ...pickerHsv, ...change };
      commitPickerColour(hsvToHex(pickerHsv), "hsv");
    };
    enablePointerDrag(m.sv, ({ x, y }) => setHsv({ s: x, v: 1 - y }));
    enablePointerDrag(m.hue, ({ x }) => setHsv({ h: x * 360 }));
    m.sv.addEventListener("keydown", (e) => {
      const step = e.shiftKey ? 0.1 : 0.01;
      const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowDown: [0, -step], ArrowUp: [0, step] }[e.key];
      if (!delta) return;
      e.preventDefault();
      setHsv({ s: clamp(pickerHsv.s + delta[0], 0, 1), v: clamp(pickerHsv.v + delta[1], 0, 1) });
    });
    m.hue.addEventListener("keydown", (e) => {
      const step = e.shiftKey ? 10 : 1;
      const delta = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step }[e.key];
      if (!delta) return;
      e.preventDefault();
      setHsv({ h: clamp(pickerHsv.h + delta, 0, 360) });
    });
    for (const field of m.rgb)
      field.addEventListener("input", () => {
        const texts = m.rgb.map((f) => f.value.trim());
        const values = texts.map((t) => /^\d{1,3}$/.test(t) && +t <= 255 ? +t : null);
        m.rgb.forEach((f, i) => f.setAttribute("aria-invalid", String(values[i] === null && texts[i] !== "")));
        if (values.every((n) => n !== null)) commitPickerColour(rgbToHex(values), "rgb");
      });
    m.hex.addEventListener("input", () => {
      const hex = parseHex(m.hex.value);
      m.hex.setAttribute("aria-invalid", String(!hex && m.hex.value.trim() !== ""));
      if (hex) commitPickerColour(hex, "hex");
    });
    for (const field of [...m.rgb, m.hex]) {
      field.addEventListener("change", () => pickerStop() && renderPicker(pickerStop()));
      field.addEventListener("keydown", (e) => e.key === "Enter" && field.blur());
    }
    m.hexCopy.addEventListener("mousedown", (e) => e.preventDefault());
    m.hexCopy.addEventListener("click", () => copyHex(m));
    m.cleanups.push(() => clearTimeout(m.hexCopiedTimer));
    m.useThemeButton.addEventListener("click", () => {
      const stop = pickerStop();
      if (!stop || stop.kind === "theme") return;
      const hadFocus = document.activeElement === m.useThemeButton;
      linkStopToTheme(stop.id);
      renderStop(stop);
      showInPicker(stop);
      if (hadFocus) m.hex.focus({ preventScroll: true });
    });
    m.eyedropper?.addEventListener("click", async () => {
      const id = selectedId;
      try {
        const hex = toHex((await new window.EyeDropper().open()).sRGBHex);
        if (hex && modal === m && pickerStop()?.id === id) commitPickerColour(hex);
      } catch {
      }
    });
  }

  // src/shared/modal.js
  function modalCss() {
    return `
.${P}-modal { display: flex; flex-direction: column; gap: 20px; padding-top: 20px; }
.${P}-modal [hidden] { display: none; }
.${P}-gradient-row { display: flex; align-items: center; justify-content: space-between; }
.${P}-switch { position: relative; flex: none; }
${OPTION_ROW_CSS.trim()}
.${P}-dots { display: flex; align-items: flex-end; gap: 10px; }
.${P}-stops { position: relative; display: flex; flex-wrap: wrap; gap: 14px; padding: 4px; }
.${P}-stop { position: relative; width: 32px; height: 32px; padding: 0; border: 2px solid rgba(var(--spice-rgb-text), .25); border-radius: 50%; cursor: pointer; }
.${P}-stop.${P}-selected, .${P}-stop:focus-visible { outline: 2px solid var(--spice-text); outline-offset: 3px; }
.${P}-stop.${P}-unused { opacity: .5; }
.${P}-stop.${P}-dragging { opacity: .3; }
.${P}-announce { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; }
.${P}-stepper { flex: none; display: flex; gap: 2px; height: 32px; margin: 4px 0; }
.${P}-step { display: flex; align-items: center; justify-content: center; box-sizing: border-box; width: 36px; height: 100%; margin: 0; padding: 0; }
.${P}-marker { position: absolute; width: 2px; height: 32px; border-radius: 1px; background-color: var(--spice-button); pointer-events: none; }
.${P}-button { align-self: flex-start; }
.${P}-share-button { display: inline-flex; align-items: center; align-self: center; gap: 6px; }
.${P}-share-button > svg { flex: none; }
.${P}-share-text { display: inline-grid; justify-items: center; }
.${P}-share-text > span { grid-area: 1 / 1; }
.${P}-actions { display: flex; justify-content: center; align-items: center; }
.${P}-actions > .${P}-button { align-self: center; }
.${P}-reset { display: inline-grid; justify-items: center; }
.${P}-reset > span { grid-area: 1 / 1; }
.${P}-reset-sizer { visibility: hidden; }
.${P}-popover { position: fixed; z-index: 10; box-sizing: border-box; }
.${P}-popover[hidden] { display: none; }
.${P}-menu { display: flex; flex-direction: column; min-width: 140px; }
.${P}-colour-picker { display: flex; flex-wrap: wrap; gap: 16px; }
.${P}-sv { position: relative; flex: 1 1 202px; min-height: 150px; border-radius: 4px; background-image: linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent); cursor: crosshair; touch-action: none; }
.${P}-sv-handle, .${P}-hue-handle { position: absolute; box-sizing: border-box; border: 2px solid #fff; border-radius: 50%; box-shadow: 0 0 0 1px rgba(0, 0, 0, .6); pointer-events: none; }
.${P}-sv-handle { width: 14px; height: 14px; margin: -7px 0 0 -7px; }
.${P}-controls { flex: 1 1 202px; display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.${P}-tools { display: flex; align-items: center; gap: 10px; }
.${P}-eyedropper { flex: none; display: flex; align-items: center; justify-content: center; width: 28px; height: 28px; padding: 0; }
.${P}-swatch { flex: none; box-sizing: border-box; width: 24px; height: 24px; border: 1px solid rgba(var(--spice-rgb-text), .3); border-radius: 50%; }
.${P}-hue { position: relative; flex: 1; height: 12px; border-radius: 6px; background-image: linear-gradient(90deg, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00); cursor: pointer; touch-action: none; }
.${P}-hue-handle { top: 50%; width: 16px; height: 16px; margin: -8px 0 0 -8px; }
.${P}-sv:focus-visible, .${P}-hue:focus-visible { outline: 2px solid var(--spice-text); outline-offset: 2px; }
.${P}-rgb { display: flex; gap: 8px; }
.${P}-channel { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 4px; }
.${P}-hex-row { display: flex; align-items: center; justify-content: center; gap: 8px; }
.${P}-field { width: 100%; min-width: 0; box-sizing: border-box; }
.${P}-hex-wrap { position: relative; flex: none; display: flex; }
.${P}-hex { flex: none; width: calc(10ch + 24px); padding-right: 28px; }
.${P}-hex-copy { position: absolute; top: 50%; right: 2px; display: flex; align-items: center; justify-content: center; box-sizing: border-box; width: 24px; height: 24px; margin: -12px 0 0; padding: 0; }
.${P}-colour-picker .${P}-button { align-self: stretch; }
.${P}-presets > * { margin: 0; }
.${P}-presets > * + * { margin-top: 8px; }
.${P}-presets > .${P}-undo:not(.${P}-has-status) { margin-top: 0; }
.${P}-presets-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.${P}-text-button { display: inline-grid; }
.${P}-text-button > span { grid-area: 1 / 1; }
.${P}-sizer { visibility: hidden; }
.${P}-chips { display: flex; flex-direction: column; gap: 8px; }
.${P}-chip-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.${P}-chip { display: inline-flex; align-items: center; gap: 6px; box-sizing: border-box; }
.${P}-chip-swatch { flex: none; width: 12px; height: 12px; border-radius: 50%; }
.${P}-chip-text { display: inline-grid; justify-items: center; }
.${P}-chip-text > span { grid-area: 1 / 1; white-space: nowrap; }
.${P}-name-field { flex: none; width: 18ch; }
.${P}-presets-tools { display: flex; align-items: center; gap: 8px; }
.${P}-import-row { display: flex; align-items: center; gap: 8px; }
.${P}-import-row > .${P}-code-input { flex: 1; }
.${P}-import-row > .${P}-button { flex: none; align-self: center; }
.${P}-import-error:not(:empty) { margin-top: 6px; }
${FALLBACK_CSS}
`;
  }
  var FALLBACK_CSS = `
div:where(.${P}-modal) { color: var(--spice-text); }
span:where(.${P}-modal .${P}-label) { font-weight: 700; }
button:where(.${P}-modal .gradient-bars-switch) { width: 40px; height: 22px; padding: 0; border: 0; border-radius: 11px; background-color: rgba(var(--spice-rgb-text), .3); cursor: pointer; transition: background-color .15s; }
button:where(.${P}-modal .gradient-bars-switch)::after { content: ""; position: absolute; top: 3px; left: 3px; width: 16px; height: 16px; border-radius: 50%; background-color: var(--spice-text); transition: transform .15s; }
button:where(.${P}-modal .gradient-bars-switch[aria-checked="true"]) { background-color: var(--spice-button); }
button:where(.${P}-modal .gradient-bars-switch[aria-checked="true"])::after { transform: translateX(18px); }
div:where(.${P}-modal .gradient-bars-segments) { display: flex; gap: 2px; padding: 2px; border-radius: 6px; background-color: rgba(var(--spice-rgb-text), .1); }
button:where(.${P}-modal .gradient-bars-segment) { padding: 4px 12px; border: 0; border-radius: 4px; background: none; color: var(--spice-text); font: inherit; font-size: .875rem; font-weight: 700; white-space: nowrap; cursor: pointer; transition: background-color .15s; }
button:where(.${P}-modal .gradient-bars-segment[aria-checked="true"]) { background-color: var(--spice-button); }
button:where(.${P}-modal .gradient-bars-segment[aria-checked="true"].${P}-on-light) { color: var(--spice-main); }
button:where(.${P}-modal .gradient-bars-segment:hover:not(:disabled):not([aria-checked="true"])) { background-color: rgba(var(--spice-rgb-text), .1); }
button:where(.${P}-modal .gradient-bars-button, .${P}-modal .gradient-bars-chip) { border: 0; border-radius: 4px; background-color: rgba(var(--spice-rgb-text), .1); color: var(--spice-text); font: inherit; cursor: pointer; transition: background-color .15s; }
button:where(.${P}-modal .gradient-bars-button) { padding: 8px 16px; font-weight: 700; }
button:where(.${P}-modal .${P}-step) { padding: 0; color: var(--spice-subtext); }
button:where(.${P}-modal .${P}-share-button) { padding: 4px 12px 4px 10px; font-size: .8125rem; }
button:where(.${P}-modal .${P}-colour-picker .gradient-bars-button) { padding: 6px 12px; font-size: .875rem; }
button:where(.${P}-modal .${P}-import-row > .gradient-bars-button) { padding: 4px 14px; font-size: .875rem; }
button:where(.${P}-modal .gradient-bars-chip) { height: 28px; padding: 0 12px 0 7px; font-size: .8125rem; }
button:where(.${P}-modal .${P}-save-chip) { padding: 0 12px; color: var(--spice-subtext); }
button:where(.${P}-modal .gradient-bars-button:hover:not(:disabled), .${P}-modal .gradient-bars-chip:hover:not(:disabled)) { background-color: rgba(var(--spice-rgb-text), .2); color: var(--spice-text); }
button:where(.${P}-modal .gradient-bars-chip[aria-pressed="true"]) { background-color: color-mix(in srgb, var(--spice-button) 30%, transparent); }
button:where(.${P}-modal .gradient-bars-chip.gradient-bars-armed) { background-color: color-mix(in srgb, var(--spice-button) 15%, transparent); }
button:where(.${P}-modal .gradient-bars-button[aria-expanded="true"]) { background-color: rgba(var(--spice-rgb-text), .2); }
button:where(.${P}-modal .gradient-bars-danger, .${P}-modal .gradient-bars-danger:hover:not(:disabled)) { background-color: color-mix(in srgb, var(--spice-notification-error, #e91429) 15%, transparent); color: var(--spice-notification-error, #e91429); }
button:where(.${P}-modal .gradient-bars-button:disabled, .${P}-modal .gradient-bars-chip:disabled, .${P}-modal .gradient-bars-segment:disabled) { opacity: .5; cursor: not-allowed; }
button:where(.${P}-modal .${P}-step:disabled) { opacity: 1; }
:where(.${P}-modal .${P}-step:disabled > svg) { opacity: .5; }
button:where(.${P}-modal .gradient-bars-text-button) { padding: 2px 8px; border: 0; border-radius: 4px; background: none; color: var(--spice-subtext); font: inherit; font-size: .8125rem; font-weight: 700; cursor: pointer; }
button:where(.${P}-modal .gradient-bars-text-button:hover:not(:disabled)) { background-color: rgba(var(--spice-rgb-text), .1); color: var(--spice-text); }
button:where(.${P}-modal .${P}-undo-button) { padding: 2px 4px; color: var(--spice-text); text-decoration: underline; }
button:where(.${P}-modal .gradient-bars-icon-button) { border: 0; border-radius: 4px; background: none; color: var(--spice-subtext); cursor: pointer; }
button:where(.${P}-modal .${P}-eyedropper) { border-radius: 50%; color: var(--spice-text); }
button:where(.${P}-modal .gradient-bars-icon-button:hover) { background-color: rgba(var(--spice-rgb-text), .1); color: var(--spice-text); }
button:where(.${P}-modal .${P}-hex-copy:hover) { background: none; }
input:where(.${P}-modal .gradient-bars-field) { height: 28px; padding: 0 6px; border: 0; border-radius: 4px; background-color: rgba(var(--spice-rgb-text), .1); color: var(--spice-text); font: inherit; font-size: .875rem; text-align: center; }
input:where(.${P}-modal .gradient-bars-field:focus) { outline: none; box-shadow: inset 0 0 0 1px var(--spice-text); }
input:where(.${P}-modal .gradient-bars-field[aria-invalid="true"]) { box-shadow: inset 0 0 0 1px var(--spice-notification-error, #e91429); }
input:where(.${P}-modal .${P}-hex, .${P}-modal .${P}-code-output, .${P}-modal .${P}-code-input) { font-family: ui-monospace, Consolas, monospace; text-align: left; }
input:where(.${P}-modal .${P}-code-output, .${P}-modal .${P}-code-input) { font-size: .8125rem; }
input:where(.${P}-modal .${P}-name-field) { padding: 0 12px; text-align: left; }
button:where(.${P}-modal :is(.gradient-bars-switch, .gradient-bars-segment, .gradient-bars-button, .gradient-bars-chip, .gradient-bars-text-button, .gradient-bars-icon-button):focus-visible) { outline: 2px solid var(--spice-text); outline-offset: 2px; }
button:where(.${P}-modal :is(.${P}-step, .${P}-hex-copy):focus-visible) { outline-offset: -3px; }
div:where(.${P}-modal .gradient-bars-popover) { border-radius: 8px; background-color: var(--spice-card); box-shadow: 0 8px 24px rgba(0, 0, 0, .5); color: var(--spice-text); }
div:where(.${P}-modal .${P}-menu) { padding: 4px; }
button:where(.${P}-modal .gradient-bars-menu-item) { padding: 8px 12px; border: 0; border-radius: 4px; background: none; color: var(--spice-text); font: inherit; font-size: .875rem; text-align: left; cursor: pointer; }
button:where(.${P}-modal .gradient-bars-menu-item:hover:not(:disabled), .${P}-modal .gradient-bars-menu-item:focus-visible) { outline: none; background-color: rgba(var(--spice-rgb-text), .1); }
button:where(.${P}-modal .gradient-bars-menu-item:disabled) { opacity: .5; cursor: default; }
:where(.${P}-modal .${P}-channel, .${P}-modal .${P}-hex-row) { font-size: .75rem; color: var(--spice-subtext); }
p:where(.${P}-modal .${P}-help) { margin: 8px 0 0; font-size: .875rem; line-height: 1.5; color: var(--spice-subtext); }
p:where(.${P}-modal .${P}-undo) { font-size: .8125rem; color: var(--spice-subtext); }
p:where(.${P}-modal .${P}-code-hint) { margin: 6px 0 0; font-size: .75rem; color: var(--spice-subtext); }
p:where(.${P}-modal .${P}-import-error) { margin: 0; font-size: .75rem; color: var(--spice-notification-error, #e91429); }
`;
  var THEME_CLASSES = ["switch", "segments", "segment", "button", "chip", "text-button", "icon-button", "field", "popover", "menu-item"].map((name) => `gradient-bars-${name}`);
  var THEME_STATES = ["gradient-bars-armed", "gradient-bars-danger"];
  var PICKER_COLUMNS_MIN = 420;
  var REORDER_HINT = "Drag or Alt+←/→ to reorder";
  var ADD_LABEL = "Add colour";
  var ADD_FULL_LABEL = `Up to ${MAX_STOPS} colours`;
  var REMOVE_LABEL = "Remove selected colour";
  var REMOVE_LAST_LABEL = "At least one colour";
  var THEME_LABELS = { off: "Use theme colour", on: "Following theme colour" };
  var MINUS_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M2 7.25h12v1.5H2z"/></svg>';
  var PLUS_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M7.25 2h1.5v5.25H14v1.5H8.75V14h-1.5V8.75H2v-1.5h5.25z"/></svg>';
  var EXPORT_ICON = (
    // arrow up out of a tray (GPB #52)
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M8 1.5 4.5 5h2.75v5.5h1.5V5h2.75z"/><path d="M1 9.5h1.5v4h11v-4H15V15H1z"/></svg>'
  );
  var IMPORT_ICON = (
    // arrow down into a tray (GPB #52)
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M7.25 1.5h1.5V7h2.75L8 10.5 4.5 7h2.75z"/><path d="M1 9.5h1.5v4h11v-4H15V15H1z"/></svg>'
  );
  var COPY_ICON = (
    // two overlapping rounded squares: the hex field's copy button (GPB #56)
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M5 1.75A1.75 1.75 0 0 1 6.75 0h6.5A1.75 1.75 0 0 1 15 1.75v6.5A1.75 1.75 0 0 1 13.25 10H11V8.5h2.25a.25.25 0 0 0 .25-.25v-6.5a.25.25 0 0 0-.25-.25h-6.5a.25.25 0 0 0-.25.25V4H5z"/><path d="M1 6.75C1 5.784 1.784 5 2.75 5h6.5c.966 0 1.75.784 1.75 1.75v6.5A1.75 1.75 0 0 1 9.25 15h-6.5A1.75 1.75 0 0 1 1 13.25zm1.75-.25a.25.25 0 0 0-.25.25v6.5c0 .138.112.25.25.25h6.5a.25.25 0 0 0 .25-.25v-6.5a.25.25 0 0 0-.25-.25z"/></svg>'
  );
  var CHECK_ICON = (
    // shown in place of a copy button's icon after copying (GPB #54, GPB #56)
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M13.53 3.47a.75.75 0 0 1 0 1.06l-7 7a.75.75 0 0 1-1.06 0l-3-3a.75.75 0 1 1 1.06-1.06L6 9.94l6.47-6.47a.75.75 0 0 1 1.06 0z"/></svg>'
  );
  var withClass = (svg, className, hidden = false) => svg.replace("<svg ", `<svg class="${className}"${hidden ? " hidden" : ""} `);
  var EYEDROPPER_ICON = '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M13.35 2.65a2 2 0 0 0-2.83 0L8.9 4.27l-.7-.71-1.06 1.06.7.71-5.3 5.3a1.5 1.5 0 0 0-.44 1.07L2 14l2.3-.1a1.5 1.5 0 0 0 1.07-.44l5.3-5.3.71.7 1.06-1.06-.7-.71 1.61-1.61a2 2 0 0 0 0-2.83zM4.3 12.4l-.8.04.04-.8 5.37-5.37.76.76z"/></svg>';
  var modal = null;
  setCopyContainer(() => modal?.root ?? document.body);
  function openModal() {
    const root = document.createElement("div");
    root.className = `${P}-modal`;
    root.innerHTML = `
    <style>${modalCss()}</style>
    <div class="${P}-popover ${P}-menu gradient-bars-popover" role="menu" aria-label="Colour actions" hidden>
      <button type="button" role="menuitem" class="${P}-menu-item gradient-bars-menu-item ${P}-duplicate">Duplicate</button>
      <button type="button" role="menuitem" class="${P}-menu-item gradient-bars-menu-item ${P}-remove">Remove</button>
      <button type="button" role="menuitem" class="${P}-menu-item gradient-bars-menu-item ${P}-rename" hidden>Rename</button>
      <button type="button" role="menuitem" class="${P}-menu-item gradient-bars-menu-item ${P}-update-preset" hidden>Update to current colours</button>
      <button type="button" role="menuitem" class="${P}-menu-item gradient-bars-menu-item ${P}-delete-preset" hidden>Delete</button>
    </div>
    <span class="${P}-announce" aria-live="polite"></span>
    <div class="${P}-gradient-row">
      <span class="${P}-label" id="${P}-gradient-label">Gradient</span>
      <button type="button" class="${P}-switch gradient-bars-switch" role="switch" aria-labelledby="${P}-gradient-label"></button>
    </div>
    ${optionRowMarkup()}
    <div class="${P}-presets">
      <div class="${P}-presets-row">
        <span class="${P}-label" id="${P}-presets-label">Presets</span>
        <div class="${P}-presets-tools">
          <button type="button" class="${P}-button gradient-bars-button ${P}-share-button ${P}-export" title="${EXPORT_TITLE}">${withClass(EXPORT_ICON, `${P}-export-icon`)}${withClass(CHECK_ICON, `${P}-export-check`, true)}<span class="${P}-share-text"><span class="${P}-share-label ${P}-export-label">${EXPORT_LABEL}</span><span class="${P}-sizer" aria-hidden="true">${EXPORT_LABEL}</span><span class="${P}-sizer" aria-hidden="true">${COPIED_LABEL}</span></span></button>
          <button type="button" class="${P}-button gradient-bars-button ${P}-share-button ${P}-import" title="${IMPORT_TITLE}" aria-expanded="false" aria-controls="${P}-import-panel">${IMPORT_ICON}<span class="${P}-share-label">Import</span></button>
        </div>
      </div>
      <div class="${P}-chips" role="group" aria-labelledby="${P}-presets-label">
        <div class="${P}-chip-row ${P}-built-in-row"></div>
        <div class="${P}-chip-row ${P}-own-row">
          <button type="button" class="${P}-chip ${P}-save-chip gradient-bars-chip">+ Save</button>
          <input type="text" class="${P}-field gradient-bars-field ${P}-name-field" maxlength="${PRESET_NAME_MAX}" spellcheck="false" autocomplete="off" aria-label="Preset name" hidden>
        </div>
      </div>
      <div class="${P}-code-fallback" hidden>
        <input type="text" class="${P}-field gradient-bars-field ${P}-code-output" readonly spellcheck="false" aria-label="Share code (copy it from here)" aria-describedby="${P}-code-hint">
        <p class="${P}-code-hint" id="${P}-code-hint">${COPY_HINT}</p>
      </div>
      <div class="${P}-import-panel" id="${P}-import-panel" hidden>
        <div class="${P}-import-row">
          <input type="text" class="${P}-field gradient-bars-field ${P}-code-input" spellcheck="false" autocomplete="off" placeholder="${CODE_PLACEHOLDER}" aria-label="Paste a share code" aria-describedby="${P}-import-error">
          <button type="button" class="${P}-button gradient-bars-button ${P}-import-apply">Apply</button>
        </div>
        <p class="${P}-import-error" id="${P}-import-error" aria-live="polite"></p>
      </div>
      <p class="${P}-undo" aria-live="polite"><span class="${P}-undo-text"></span><button type="button" class="${P}-text-button gradient-bars-text-button ${P}-undo-button" hidden>Undo</button></p>
    </div>
    ${previewMarkup()}
    <div class="${P}-dots">
      <div class="${P}-stops"></div>
      <div class="${P}-stepper" role="group" aria-label="Colours">
        <button type="button" class="${P}-step gradient-bars-button ${P}-minus" aria-label="${REMOVE_LABEL}" title="${REMOVE_LABEL}">${MINUS_ICON}</button>
        <button type="button" class="${P}-step gradient-bars-button ${P}-plus" aria-label="${ADD_LABEL}" title="${ADD_LABEL}">${PLUS_ICON}</button>
      </div>
    </div>
    <div class="${P}-colour-picker" role="group" aria-label="Selected colour">
      <div class="${P}-sv" role="slider" tabindex="0" aria-label="Saturation and brightness"><div class="${P}-sv-handle"></div></div>
      <div class="${P}-controls">
        <div class="${P}-tools">
          ${window.EyeDropper ? `<button type="button" class="${P}-eyedropper gradient-bars-icon-button" aria-label="Pick a colour from the screen" title="Pick a colour from the screen">${EYEDROPPER_ICON}</button>` : ""}
          <div class="${P}-swatch"></div>
          <div class="${P}-hue" role="slider" tabindex="0" aria-label="Hue" aria-valuemin="0" aria-valuemax="360"><div class="${P}-hue-handle"></div></div>
        </div>
        <div class="${P}-rgb">
          ${["Red", "Green", "Blue"].map(
      (name) => `<label class="${P}-channel"><input type="text" class="${P}-field gradient-bars-field ${P}-channel-input" inputmode="numeric" maxlength="3" spellcheck="false" autocomplete="off" aria-label="${name}"><span>${name[0]}</span></label>`
    ).join("")}
        </div>
        <div class="${P}-hex-row">
          <label for="${P}-hex-input">HEX:</label>
          <span class="${P}-hex-wrap">
            <input type="text" class="${P}-field gradient-bars-field ${P}-hex" id="${P}-hex-input" spellcheck="false" autocomplete="off" maxlength="7" aria-label="Hex code">
            <button type="button" class="${P}-hex-copy gradient-bars-icon-button" aria-label="${HEX_COPY_LABEL}" title="${HEX_COPY_LABEL}">${withClass(COPY_ICON, `${P}-hex-copy-icon`)}${withClass(CHECK_ICON, `${P}-hex-copy-check`, true)}</button>
          </span>
        </div>
        <button type="button" class="${P}-button gradient-bars-button ${P}-use-theme">${THEME_LABELS.off}</button>
      </div>
    </div>
    <div class="${P}-actions">
      <button type="button" class="${P}-button gradient-bars-button ${P}-reset"><span class="${P}-reset-label" aria-live="polite">Reset</span><span class="${P}-reset-sizer" aria-hidden="true">${RESET_CONFIRM_LABEL}</span></button>
    </div>
    <p class="${P}-help">${HELP_LINES.join("<br>")}</p>`;
    const m = {
      root,
      gradientRow: root.querySelector(`.${P}-gradient-row`),
      switchButton: root.querySelector(`.${P}-switch`),
      ...extraRefs(root),
      // the extension's option row and preview strip
      presets: root.querySelector(`.${P}-presets`),
      presetsRow: root.querySelector(`.${P}-presets-row`),
      chips: root.querySelector(`.${P}-chips`),
      builtInRow: root.querySelector(`.${P}-built-in-row`),
      ownRow: root.querySelector(`.${P}-own-row`),
      saveChip: root.querySelector(`.${P}-save-chip`),
      nameField: root.querySelector(`.${P}-name-field`),
      exportButton: root.querySelector(`.${P}-export`),
      exportLabel: root.querySelector(`.${P}-export-label`),
      exportIcon: root.querySelector(`.${P}-export-icon`),
      exportCheck: root.querySelector(`.${P}-export-check`),
      codeFallback: root.querySelector(`.${P}-code-fallback`),
      importButton: root.querySelector(`.${P}-import`),
      codeOutput: root.querySelector(`.${P}-code-output`),
      importPanel: root.querySelector(`.${P}-import-panel`),
      codeInput: root.querySelector(`.${P}-code-input`),
      importApply: root.querySelector(`.${P}-import-apply`),
      importError: root.querySelector(`.${P}-import-error`),
      undoLine: root.querySelector(`.${P}-undo`),
      undoText: root.querySelector(`.${P}-undo-text`),
      undoButton: root.querySelector(`.${P}-undo-button`),
      preview: root.querySelector(`.${P}-preview`),
      dotsLine: root.querySelector(`.${P}-dots`),
      stopsRow: root.querySelector(`.${P}-stops`),
      stepper: root.querySelector(`.${P}-stepper`),
      minusButton: root.querySelector(`.${P}-minus`),
      plusButton: root.querySelector(`.${P}-plus`),
      actions: root.querySelector(`.${P}-actions`),
      resetButton: root.querySelector(`.${P}-reset`),
      resetLabel: root.querySelector(`.${P}-reset-label`),
      help: root.querySelector(`.${P}-help`),
      menu: root.querySelector(`.${P}-menu`),
      announce: root.querySelector(`.${P}-announce`),
      duplicateItem: root.querySelector(`.${P}-duplicate`),
      removeItem: root.querySelector(`.${P}-remove`),
      renameItem: root.querySelector(`.${P}-rename`),
      updatePresetItem: root.querySelector(`.${P}-update-preset`),
      deletePresetItem: root.querySelector(`.${P}-delete-preset`),
      picker: root.querySelector(`.${P}-colour-picker`),
      sv: root.querySelector(`.${P}-sv`),
      svHandle: root.querySelector(`.${P}-sv-handle`),
      hue: root.querySelector(`.${P}-hue`),
      hueHandle: root.querySelector(`.${P}-hue-handle`),
      swatch: root.querySelector(`.${P}-swatch`),
      eyedropper: root.querySelector(`.${P}-eyedropper`),
      rgb: [...root.querySelectorAll(`.${P}-channel-input`)],
      hex: root.querySelector(`.${P}-hex`),
      hexWrap: root.querySelector(`.${P}-hex-wrap`),
      hexCopy: root.querySelector(`.${P}-hex-copy`),
      hexCopyIcon: root.querySelector(`.${P}-hex-copy-icon`),
      hexCopyCheck: root.querySelector(`.${P}-hex-copy-check`),
      useThemeButton: root.querySelector(`.${P}-use-theme`),
      cleanups: []
    };
    m.switchButton.addEventListener("click", toggleGradient);
    enableOptionRow(m);
    const stepper = (button, action) => button.addEventListener("click", () => {
      const hadFocus = document.activeElement === button;
      action();
      if (hadFocus && button.disabled) dotEl(selectedId)?.focus({ preventScroll: true });
    });
    stepper(m.minusButton, () => removeStop(selectedId));
    stepper(m.plusButton, addStop);
    m.stopsRow.addEventListener("click", (e) => {
      const el = e.target.closest(`.${P}-stop`);
      if (!el || performance.now() - lastDragEnd < 300) return;
      selectStop(el.dataset.id, { focusHex: e.detail === 0 });
    });
    enableDotMenu(m);
    enableColourPicker(m);
    enableReset(m);
    enablePresets(m);
    Spicetify.PopupModal.display({ title: NAME, content: root });
    evenPopupBottom(root);
    modal = m;
    setSelectedId(settings.stops[0].id);
    renderModal();
    renderChips(m);
    watchModalClose(m);
    watchThemeColour(m);
    watchPopovers(m);
    enableDragAndDrop(m);
    enableKeyboardReorder(m);
    enableKeyboardRemove(m);
  }
  function evenPopupBottom(root) {
    const content = root.closest(".spicetify-popup-content");
    const container = root.closest(".spicetify-popup-container");
    if (!content || !container) return;
    container.style.paddingBottom = "0px";
    content.style.paddingBottom = getComputedStyle(content).paddingLeft;
  }
  function watchThemeColour(m) {
    const sync = () => {
      if (modal !== m) return;
      onThemeColour();
      for (const stop2 of settings.stops) if (stop2.kind === "theme") renderStop(stop2);
      const stop = pickerStop();
      if (stop?.kind === "theme") showInPicker(stop, document.activeElement === m.hex ? "hex" : null);
    };
    modalObserver(m, sync).observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
    Spicetify.Player.addEventListener("songchange", sync);
    m.cleanups.push(() => Spicetify.Player.removeEventListener("songchange", sync));
  }
  function watchModalClose(m) {
    const observer = modalObserver(m, () => {
      if (!m.root.isConnected) closeModal(m);
    });
    observer.observe(document.body, { childList: true });
    observer.observe(Spicetify.PopupModal, { childList: true });
  }
  var liveObservers = 0;
  function modalObserver(m, callback) {
    const observer = new MutationObserver(callback);
    liveObservers++;
    m.cleanups.push(() => {
      observer.disconnect();
      liveObservers--;
    });
    return observer;
  }
  function closeModal(m) {
    if (m.closed) return;
    m.closed = true;
    for (const cleanup of m.cleanups) cleanup();
    if (modal === m) modal = null;
    flushSettings();
  }
  function renderModal() {
    closePopover();
    if (!findStop(selectedId)) setSelectedId(settings.stops[0].id);
    renderSwitch();
    renderOptionRow();
    renderPreview();
    renderStops();
    showInPicker(findStop(selectedId));
    const count = settings.stops.length;
    modal.plusButton.disabled = count >= MAX_STOPS;
    modal.plusButton.title = count >= MAX_STOPS ? ADD_FULL_LABEL : ADD_LABEL;
    modal.minusButton.disabled = count <= 1;
    modal.minusButton.title = count <= 1 ? REMOVE_LAST_LABEL : REMOVE_LABEL;
  }
  function renderSwitch() {
    modal.switchButton.setAttribute("aria-checked", String(settings.gradient));
  }

  // src/shared/hover.js
  var DEFAULT_HOVER = "none";
  var HOVER_LABELS = { none: "None", brighten: "Brighten", glow: "Glow" };
  var BRIGHTEN = "brightness(1.2)";
  var GLOW_BLUR = "8px";
  var HOVER_TRANSITION = "filter .2s ease-out";
  function validHover(value) {
    const hover = value === void 0 ? DEFAULT_HOVER : value;
    return HOVER_MODES.includes(hover) ? hover : null;
  }
  var MOTION_QUERY = "(prefers-reduced-motion: reduce)";
  var reducedMotion = () => !!window.matchMedia?.(MOTION_QUERY).matches;
  function watchReducedMotion(apply) {
    window.matchMedia?.(MOTION_QUERY).addEventListener?.("change", () => apply());
  }
  var HOVER_ROW_CSS = `
.${P}-hover { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; }
`;
  function hoverRowMarkup() {
    return `
    <div class="${P}-hover">
      <span class="${P}-label" id="${P}-hover-label">Hover</span>
      <div class="${P}-hover-options gradient-bars-segments" role="radiogroup" aria-labelledby="${P}-hover-label">
        ${HOVER_MODES.map((mode) => `<button type="button" class="${P}-hover-option gradient-bars-segment" role="radio" data-hover="${mode}">${HOVER_LABELS[mode]}</button>`).join("")}
      </div>
    </div>`;
  }
  function hoverRefs(root) {
    return {
      hover: root.querySelector(`.${P}-hover`),
      hoverOptions: root.querySelector(`.${P}-hover-options`),
      hoverButtons: [...root.querySelectorAll(`.${P}-hover-option`)]
    };
  }
  function setHover(mode) {
    if (!HOVER_MODES.includes(mode) || mode === settings.hover) return;
    settings.hover = mode;
    update({ rerender: false });
    if (modal) renderHoverRow();
  }
  function enableHoverRow(m) {
    m.hoverOptions.addEventListener("click", (e) => {
      const button = e.target.closest(`.${P}-hover-option`);
      if (button) setHover(button.dataset.hover);
    });
    m.hoverOptions.addEventListener("keydown", (e) => {
      const button = e.target.closest(`.${P}-hover-option`);
      if (!button || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const i = m.hoverButtons.indexOf(button);
      const last = m.hoverButtons.length - 1;
      const next = { ArrowLeft: i ? i - 1 : last, ArrowRight: i === last ? 0 : i + 1, Home: 0, End: last }[e.key];
      if (next === void 0) return;
      e.preventDefault();
      setHover(m.hoverButtons[next].dataset.hover);
      m.hoverButtons[next].focus();
    });
  }
  function renderHoverRow() {
    const onLight = labelOnLight(modal.hoverOptions);
    for (const button of modal.hoverButtons) {
      const checked = button.dataset.hover === settings.hover;
      button.setAttribute("aria-checked", String(checked));
      button.tabIndex = checked ? 0 : -1;
      button.classList.toggle(`${P}-on-light`, checked && onLight);
    }
  }

  // src/gcb/bar.js
  var SELECTOR = '[data-testid="now-playing-bar"] > .encore-bright-accent-set:has(> svg[data-encore-id="icon"] + button[data-encore-id="textLink"])';
  var PARENT = '[data-testid="now-playing-bar"]';
  var UNSCOPED = SELECTOR.slice(`${PARENT} > `.length);
  var BAR_ICON = ':scope > svg[data-encore-id="icon"]';
  var BAR_LINK = ':scope > button[data-encore-id="textLink"]';
  var findBar = () => document.querySelector(SELECTOR);
  var lastBarBase = null;
  function barBase() {
    const bar = findBar();
    if (bar) {
      const rgb = parseRgb(getComputedStyle(bar).backgroundColor);
      if (rgb) lastBarBase = rgbToHex(rgb.map(Math.round));
    }
    return lastBarBase || rootColour("--spice-button-active") || themeHex();
  }

  // src/gcb/settings.js
  var KINDS = ["theme", "custom"];
  var TEXT_MODES = ["auto", "black", "white", "default"];
  var DEFAULT_TEXT = "auto";
  function defaultSettings() {
    return { version: SCHEMA_VERSION, gradient: false, textColour: DEFAULT_TEXT, hover: DEFAULT_HOVER, stops: [{ id: "s1", kind: "theme" }] };
  }
  var MIGRATIONS = {
    // 1 → 2: transparency is gone. Fully transparent stops (kind "transparent", or a #rrggbbaa with
    // alpha 00) are dropped, partly transparent ones (#rrggbbaa) keep their RGB. If that leaves no
    // stops, the defaults. Anything else is passed on as it was, for validateSettings() to judge.
    1: (data) => {
      if (!Array.isArray(data.stops) || !data.stops.length) return { ...data, version: 2 };
      const stops = data.stops.flatMap((stop) => {
        if (stop?.kind === "transparent") return [];
        const color = stop?.kind === "custom" && typeof stop.color === "string" ? stop.color : "";
        if (!/^#[0-9a-f]{8}$/i.test(color)) return [stop];
        return color.slice(7) === "00" ? [] : [{ ...stop, color: color.slice(0, 7) }];
      });
      return stops.length ? { ...data, version: 2, stops } : defaultSettings();
    }
  };
  function validateSettings(data) {
    if (!data || typeof data !== "object" || data.version !== SCHEMA_VERSION) return null;
    if (typeof data.gradient !== "boolean" || !Array.isArray(data.stops)) return null;
    if (data.stops.length < 1 || data.stops.length > MAX_STOPS) return null;
    const textColour = data.textColour === void 0 ? DEFAULT_TEXT : data.textColour;
    if (!TEXT_MODES.includes(textColour)) return null;
    const hover = validHover(data.hover);
    if (!hover) return null;
    const ids = /* @__PURE__ */ new Set();
    const stops = [];
    for (const stop of data.stops) {
      if (!stop || typeof stop.id !== "string" || !stop.id || ids.has(stop.id) || !KINDS.includes(stop.kind)) return null;
      ids.add(stop.id);
      if (stop.kind === "theme") stops.push({ id: stop.id, kind: "theme" });
      else if (HEX_RE.test(stop.color)) stops.push({ id: stop.id, kind: "custom", color: stop.color.toLowerCase() });
      else return null;
    }
    return { version: SCHEMA_VERSION, gradient: data.gradient && stops.length > 1, textColour, hover, stops };
  }
  var GPB_CODE_PREFIX = CODE_FORMATS.gpb.prefix;
  var TEXT_CODES = CODE_FORMATS.gcb.codes;
  var decodeCode = decodeShareCode;

  // src/gcb/ui.js
  var OPTION_ROW_CSS = HOVER_ROW_CSS + `
.gcb-text { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; }
.gcb-preview { display: flex; align-items: center; justify-content: flex-end; gap: 8px; box-sizing: border-box; height: 24px; padding: 0 12px; border-radius: 4px; overflow: hidden; font-size: .875rem; font-weight: 700; white-space: nowrap; }
.gcb-preview-icon { flex: none; }
`;
  function optionRowMarkup() {
    return `
    <div class="gcb-text">
      <span class="gcb-label" id="gcb-text-label">Text colour</span>
      <div class="gcb-modes gradient-bars-segments" role="radiogroup" aria-labelledby="gcb-text-label">
        ${TEXT_MODES.map((mode) => `<button type="button" class="gcb-mode gradient-bars-segment" role="radio" data-mode="${mode}">${TEXT_LABELS[mode]}</button>`).join("")}
      </div>
    </div>` + hoverRowMarkup();
  }
  function previewMarkup() {
    return `<div class="gcb-preview" role="img" aria-label="Preview of the Connect bar">${withClass(DEVICE_ICON, "gcb-preview-icon")}<span class="gcb-preview-label">${PREVIEW_LABEL}</span></div>`;
  }
  function extraRefs(root) {
    return {
      ...hoverRefs(root),
      // #3, #8
      text: root.querySelector(".gcb-text"),
      textLabel: root.querySelector("#gcb-text-label"),
      textModes: root.querySelector(".gcb-modes"),
      textButtons: [...root.querySelectorAll(".gcb-mode")],
      previewIcon: root.querySelector(".gcb-preview-icon"),
      previewLabel: root.querySelector(".gcb-preview-label")
    };
  }
  function enableOptionRow(m) {
    enableTextColour(m);
    enableHoverRow(m);
  }
  function renderOptionRow() {
    renderTextColour();
    renderHoverRow();
  }
  function onThemeColour() {
    renderTextColour();
    renderHoverRow();
    renderPreview();
  }
  function settingsReplaced() {
    recalcTextColour();
  }
  function afterSettingsChange() {
    scheduleTextColour();
  }
  function previewImage(s) {
    return barImage(s);
  }
  function openFromEntry() {
    return openSettings();
  }
  var PREVIEW_LABEL = "Playing on Device";
  var DEVICE_ICON = '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="M4 1.5A1.5 1.5 0 0 1 5.5 0h5A1.5 1.5 0 0 1 12 1.5v13a1.5 1.5 0 0 1-1.5 1.5h-5A1.5 1.5 0 0 1 4 14.5zm1.5 0v13h5v-13zM8 3.25a.75.75 0 1 0 0 1.5a.75.75 0 1 0 0-1.5zM8 7a2.25 2.25 0 1 0 0 4.5A2.25 2.25 0 1 0 8 7zm0 1.5a.75.75 0 1 0 0 1.5a.75.75 0 1 0 0-1.5z"/></svg>';
  var TEXT_LABELS = { auto: "Auto", black: "Black", white: "White", default: "Spotify default" };
  function setTextColour(mode) {
    if (!TEXT_MODES.includes(mode) || mode === settings.textColour) return;
    settings.textColour = mode;
    recalcTextColour();
    update({ rerender: false });
  }
  function enableTextColour(m) {
    m.textModes.addEventListener("click", (e) => {
      const button = e.target.closest(".gcb-mode");
      if (button) setTextColour(button.dataset.mode);
    });
    m.textModes.addEventListener("keydown", (e) => {
      const button = e.target.closest(".gcb-mode");
      if (!button || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const i = m.textButtons.indexOf(button);
      const last = m.textButtons.length - 1;
      const next = { ArrowLeft: i ? i - 1 : last, ArrowRight: i === last ? 0 : i + 1, Home: 0, End: last }[e.key];
      if (next === void 0) return;
      e.preventDefault();
      setTextColour(m.textButtons[next].dataset.mode);
      m.textButtons[next].focus();
    });
  }
  function renderTextColour() {
    const onLight = labelOnLight(modal.textModes);
    for (const button of modal.textButtons) {
      const checked = button.dataset.mode === settings.textColour;
      button.setAttribute("aria-checked", String(checked));
      button.tabIndex = checked ? 0 : -1;
      button.classList.toggle("gcb-on-light", checked && onLight);
    }
  }
  function renderPreview() {
    const { preview } = modal;
    const shown = previewing(modal)?.settings ?? settings;
    preview.style.backgroundColor = barBase();
    preview.style.backgroundImage = isInert(shown) ? "none" : barImage(shown);
    preview.style.color = textColourFor(shown);
  }
  var lastBarText = null;
  function spotifyTextColour() {
    const link = findBar()?.querySelector(BAR_LINK);
    const ours = document.getElementById("gcb-style")?.textContent.includes("--text-base");
    if (link && !ours) {
      const span = link.querySelector("span") ?? link;
      const rgb = parseRgb(getComputedStyle(span).color);
      if (rgb) lastBarText = rgbToHex(rgb.map(Math.round));
    }
    return lastBarText || rootColour("--spice-sidebar") || "#000000";
  }
  function textColourFor(s) {
    if (s.textColour === "default") return spotifyTextColour();
    if (s.textColour !== "auto") return appliedTextColour(s);
    if (s === settings && textResult?.colour) return textResult.colour;
    return pickTextColour(gradientSamples(s, textRegion ?? { from: 0, to: 1 }, textContext())).colour;
  }
  function enableBarContextMenu() {
    document.addEventListener(
      "contextmenu",
      (e) => {
        if (!e.target.closest?.(SELECTOR)) return;
        e.preventDefault();
        e.stopPropagation();
        if (!modal) openModal();
      },
      true
    );
    return "right-click on the Connect bar";
  }
  function openSettings() {
    return modal || openModal();
  }

  // src/gcb/text-colour.js
  var BLACK = "#000000";
  var WHITE = "#ffffff";
  var TEXT_DELAY = 100;
  var SAMPLES_BETWEEN = 8;
  var textRegion = null;
  function setTextRegion(region) {
    textRegion = region;
  }
  var textResult = null;
  var textTimer = 0;
  var textRuns = 0;
  function appliedTextColour(s = settings) {
    if (s.textColour === "black") return BLACK;
    if (s.textColour === "white") return WHITE;
    if (s.textColour === "auto") return textResult?.colour ?? null;
    return null;
  }
  function measureTextRegion(bar) {
    const icon = bar.querySelector(BAR_ICON);
    const link = bar.querySelector(BAR_LINK);
    const box = bar.getBoundingClientRect();
    const width = bar.clientWidth || box.width;
    if (!icon || !link || !width) return null;
    const left = box.left + bar.clientLeft;
    const from = clamp((icon.getBoundingClientRect().left - left) / width, 0, 1);
    const to = clamp((link.getBoundingClientRect().right - left) / width, 0, 1);
    return from <= to ? { from, to } : null;
  }
  var textContext = () => ({ theme: hexToRgb(themeHex()), base: hexToRgb(barBase()) });
  var stopRgb = (stop, { theme: theme2 }) => stop.kind === "theme" ? theme2 : hexToRgb(stop.color);
  function gradientSamples(s, { from, to }, ctx) {
    const colours = isInert(s) ? [ctx.base] : activeStops(s).map((stop) => stopRgb(stop, ctx));
    const last = colours.length - 1;
    const positions = colours.map((_, i) => last ? i / last : 0);
    const colourAt = (t) => {
      if (!last) return colours[0];
      const x = clamp(t, 0, 1) * last;
      const k = Math.min(Math.floor(x), last - 1);
      const u = x - k;
      return [0, 1, 2].map((i) => colours[k][i] + (colours[k + 1][i] - colours[k][i]) * u);
    };
    const between = Array.from({ length: SAMPLES_BETWEEN }, (_, k) => from + (to - from) * (k + 1) / (SAMPLES_BETWEEN + 1));
    const inside = positions.filter((p) => p > from && p < to);
    return [from, to, ...inside, ...between].sort((a, b) => a - b).map((t) => ({ t, rgb: colourAt(t) }));
  }
  function pickTextColour(samples) {
    const worst = (rgb) => Math.min(...samples.map((sample) => contrast(rgb, sample.rgb)));
    const black = worst([0, 0, 0]);
    const white = worst([255, 255, 255]);
    return { colour: white > black ? WHITE : BLACK, black, white };
  }
  function recalcTextColour({ region = null } = {}) {
    clearTimeout(textTimer);
    textTimer = 0;
    const bar = findBar();
    if (bar) textRegion = measureTextRegion(bar) ?? textRegion;
    const used = region ?? textRegion ?? { from: 0, to: 1 };
    const samples = gradientSamples(settings, used, textContext());
    const pick = pickTextColour(samples);
    const mode = settings.textColour;
    const colour = mode === "auto" ? pick.colour : appliedTextColour();
    textResult = {
      mode,
      colour,
      contrast: colour === BLACK ? pick.black : colour === WHITE ? pick.white : null,
      black: pick.black,
      white: pick.white,
      region: used,
      measured: !region && !!textRegion,
      barPresent: !!bar,
      samples: samples.length
    };
    textRuns++;
    applyCss();
    if (modal) {
      renderTextColour();
      renderPreview();
    }
    return textResult;
  }
  function scheduleTextColour() {
    clearTimeout(textTimer);
    textTimer = setTimeout(recalcTextColour, TEXT_DELAY);
  }
  var followsTheme = (s = settings) => s.textColour !== "default" && (isInert(s) || activeStops(s).some((stop) => stop.kind === "theme"));
  var asideObserver = null;
  var watchedAside = null;
  var bodyObserver = null;
  function watchBar() {
    const aside = document.querySelector(PARENT);
    if (aside && aside === watchedAside) return;
    asideObserver?.disconnect();
    asideObserver = null;
    watchedAside = aside;
    if (!aside) {
      if (bodyObserver) return;
      bodyObserver = new MutationObserver(() => {
        if (!document.querySelector(PARENT)) return;
        bodyObserver.disconnect();
        bodyObserver = null;
        watchBar();
        scheduleTextColour();
      });
      bodyObserver.observe(document.body, { childList: true, subtree: true });
      return;
    }
    asideObserver = new MutationObserver(onAsideMutation);
    asideObserver.observe(aside, { childList: true, subtree: true, characterData: true });
    if (aside.parentElement) asideObserver.observe(aside.parentElement, { childList: true });
  }
  function onAsideMutation(records) {
    if (!watchedAside?.isConnected) {
      watchBar();
      return scheduleTextColour();
    }
    const insideBar = (node) => (node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement)?.closest?.(SELECTOR);
    if (records.some((r) => r.target === watchedAside && r.type === "childList" || insideBar(r.target))) scheduleTextColour();
  }
  var onThemeChange = () => followsTheme() && scheduleTextColour();
  function watchTextTriggers() {
    watchBar();
    window.addEventListener("resize", scheduleTextColour);
    Spicetify.Player.addEventListener("songchange", onThemeChange);
    new MutationObserver(onThemeChange).observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
  }

  // src/gcb/render.js
  function activeStops(s) {
    return s.gradient ? s.stops : [s.stops[0]];
  }
  function barImage(s) {
    const colours = activeStops(s).map(stopColour);
    if (colours.length === 1) colours.push(colours[0]);
    return `linear-gradient(to right, ${colours.join(", ")})`;
  }
  function buildCss(s, textColour = null, reduced = reducedMotion()) {
    const declarations = [];
    if (!isInert(s)) declarations.push(`background-image: ${barImage(s)};`);
    if (textColour) declarations.push(`--text-base: ${textColour};`, `--essential-base: ${textColour};`);
    const hover = hoverCss(s, reduced);
    if (!declarations.length && !hover.length) return "";
    const bar = declarations.length ? [`${SELECTOR} {`, ...declarations.map((line) => `  ${line}`), `}`] : [];
    return [...bar, ...hover, ``].join("\n");
  }
  var HOVER_SELECTORS = { hover: `${SELECTOR}:hover`, glow: `${SELECTOR}::before`, glowHover: `${SELECTOR}:hover::before` };
  function hoverCss(s, reduced = reducedMotion()) {
    const transition = reduced ? [] : [`  transition: ${HOVER_TRANSITION};`];
    if (s.hover === "brighten")
      return [...reduced ? [] : [`${SELECTOR} {`, ...transition, `}`], `${HOVER_SELECTORS.hover} {`, `  filter: ${BRIGHTEN};`, `}`];
    if (s.hover !== "glow") return [];
    const image = isInert(s) ? "linear-gradient(var(--background-base), var(--background-base))" : barImage(s);
    return [
      `${HOVER_SELECTORS.glow} {`,
      `  content: "";`,
      `  position: absolute;`,
      `  inset: 0;`,
      `  z-index: -1;`,
      `  border-radius: inherit;`,
      `  background-image: ${image};`,
      `  filter: blur(0);`,
      ...transition,
      `  pointer-events: none;`,
      `}`,
      `${HOVER_SELECTORS.glowHover} {`,
      `  filter: blur(${GLOW_BLUR});`,
      `}`
    ];
  }
  function applyCss() {
    let style = document.getElementById("gcb-style");
    if (!style) {
      style = document.createElement("style");
      style.id = "gcb-style";
      document.head.appendChild(style);
    }
    const css = buildCss(settings, appliedTextColour());
    if (style.textContent !== css) style.textContent = css;
  }

  // src/shared/startup.js
  var startup = { phase: "waiting for Spicetify", waitingFor: [], entry: null, entryErrors: [], error: null, since: Date.now() };
  var sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  var api = (name) => window.Spicetify?.[name];
  var REQUIRED = ["LocalStorage", "PopupModal", "Player"];
  function waitForSpicetify() {
    const missing = () => REQUIRED.some((name) => !api(name));
    const started = () => {
      startup.waitingFor = [];
      startup.phase = "starting";
    };
    if (!missing()) {
      started();
      return null;
    }
    return (async () => {
      let warned = false;
      while (missing()) {
        startup.waitingFor = REQUIRED.filter((name) => !api(name));
        if (!warned && Date.now() - startup.since > 1e4) {
          warned = true;
          console.warn(`[${P}] Still waiting for Spicetify APIs: ${startup.waitingFor.join(", ")}`);
        }
        await sleep(300);
      }
      started();
    })();
  }

  // src/shared/entry.js
  var menuRegistered = false;
  var shared = null;
  function setShared(handle) {
    shared = handle;
  }
  var menuItemVerdicts = /* @__PURE__ */ new WeakMap();
  var ENTRY_ICON = '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M14.6 1.4a1.3 1.3 0 0 0-1.85 0L7.6 6.55l1.85 1.85 5.15-5.15a1.3 1.3 0 0 0 0-1.85zM6.7 7.5c-1.3 0-2.2 1-2.2 2.3 0 .5-.3.9-.9 1.1 1.5.9 4.3.7 4.9-1.3.1-.4.1-.7 0-1z"/><rect x="0.5" y="12.5" width="15" height="2.5" rx="1.25" opacity=".35"/><rect x="0.5" y="12.5" width="9" height="2.5" rx="1.25"/></svg>';
  var SELF = { id: P, name: NAME, open: openFromEntry };
  function joinGradientBars({ self = SELF, key = "__gradientBars", prefix = "gradient-bars", createButton = null } = {}) {
    const PROTOCOL = 1;
    const MULTI_LABEL = "Gradient bars";
    const GAP = 8;
    const makeButton = createButton ?? ((label, icon, onClick) => new window.Spicetify.Topbar.Button(label, icon, onClick));
    let button = null;
    let hideMenu = () => {
    };
    const errors = [];
    function ownerRegistry() {
      let menu = null;
      let anchor = null;
      let detach = null;
      const items = () => [...menu.querySelectorAll(`.${prefix}-item`)];
      const reg = {
        protocol: PROTOCOL,
        owner: self.id,
        entries: [],
        // Adds, or replaces by id; sorted by name.
        register(entry) {
          const i = reg.entries.findIndex((e) => e.id === entry.id);
          if (i === -1) reg.entries.push(entry);
          else reg.entries[i] = entry;
          reg.entries.sort((a, b) => a.name.localeCompare(b.name));
          reg.refresh();
        },
        refresh() {
          if (button) button.label = reg.entries.length === 1 ? reg.entries[0].name : MULTI_LABEL;
        },
        // One entry: open it. Two or more: toggle the menu. Entries are read at click time.
        click(at) {
          if (reg.entries.length === 1) return reg.entries[0].open();
          if (menu && !menu.hidden) return hide();
          const e = window.event;
          show(at, e ? e.type !== "click" || e.detail === 0 : !!at?.matches?.(":focus-visible"));
        }
      };
      function build() {
        menu = document.getElementById(`${prefix}-menu`);
        if (menu) return;
        menu = document.createElement("div");
        menu.id = `${prefix}-menu`;
        menu.setAttribute("role", "menu");
        menu.setAttribute("aria-label", MULTI_LABEL);
        menu.hidden = true;
        menu.innerHTML = `<style>
#${prefix}-menu { position: fixed; z-index: 9999; display: flex; flex-direction: column; box-sizing: border-box; min-width: 180px; padding: 4px; border-radius: 8px; background-color: var(--spice-card, var(--spice-main)); color: var(--spice-text); box-shadow: 0 8px 24px rgba(0, 0, 0, .5); }
#${prefix}-menu[hidden] { display: none; }
.${prefix}-item { padding: 8px 12px; border: 0; border-radius: 4px; background: none; color: inherit; font: inherit; font-size: .875rem; text-align: left; white-space: nowrap; cursor: pointer; }
.${prefix}-item:hover, .${prefix}-item:focus-visible { outline: none; background-color: color-mix(in srgb, var(--spice-button) 20%, transparent); }
</style>`;
        menu.addEventListener("keydown", (e) => {
          const list = items();
          const i = list.indexOf(document.activeElement);
          const next = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: list.length - 1 }[e.key];
          if (next !== void 0) {
            e.preventDefault();
            list[(next + list.length) % list.length]?.focus();
          } else if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (i !== -1) activate(i);
          } else if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            hide({ refocus: true });
          } else if (e.key === "Tab") hide();
        });
        menu.addEventListener("click", (e) => {
          const item = e.target.closest(`.${prefix}-item`);
          if (item) activate(items().indexOf(item));
        });
        document.body.append(menu);
      }
      function show(at, keyboard) {
        build();
        for (const item of items()) item.remove();
        for (const entry of reg.entries) {
          const item = document.createElement("button");
          item.type = "button";
          item.className = `${prefix}-item`;
          item.setAttribute("role", "menuitem");
          item.dataset.entry = entry.id;
          item.textContent = entry.name;
          menu.append(item);
        }
        anchor = at ?? null;
        menu.hidden = false;
        place();
        const outside = (e) => !menu.contains(e.target) && !anchor?.contains(e.target) && hide();
        const close = () => hide();
        document.addEventListener("pointerdown", outside, true);
        document.addEventListener("scroll", close, true);
        window.addEventListener("blur", close);
        window.addEventListener("resize", close);
        detach = () => {
          document.removeEventListener("pointerdown", outside, true);
          document.removeEventListener("scroll", close, true);
          window.removeEventListener("blur", close);
          window.removeEventListener("resize", close);
        };
        if (keyboard) items()[0]?.focus({ preventScroll: true });
      }
      function place() {
        const r = anchor?.getBoundingClientRect() ?? { right: innerWidth - GAP, bottom: GAP };
        const { width, height } = menu.getBoundingClientRect();
        const left = Math.min(Math.max(r.right - width, GAP), Math.max(GAP, innerWidth - GAP - width));
        const top = Math.min(Math.max(r.bottom + GAP, GAP), Math.max(GAP, innerHeight - GAP - height));
        menu.style.left = `${left}px`;
        menu.style.top = `${top}px`;
      }
      function hide({ refocus = false } = {}) {
        if (!menu || menu.hidden) return;
        menu.hidden = true;
        detach?.();
        detach = null;
        if (refocus && anchor?.isConnected) anchor.focus({ preventScroll: true });
      }
      hideMenu = hide;
      function activate(i) {
        const entry = reg.entries[i];
        hide();
        if (entry) setTimeout(() => entry.open(), 0);
      }
      return reg;
    }
    const found = window[key];
    let registry = null;
    let role;
    if (found?.protocol === PROTOCOL) {
      registry = found;
      role = "member";
    } else if (found) role = `own button (protocol ${found.protocol})`;
    else {
      registry = window[key] = ownerRegistry();
      role = "owner";
    }
    registry?.register(self);
    function ensureButton() {
      if (button || role === "member") return button;
      if (!createButton && !window.Spicetify?.Topbar?.Button) return null;
      try {
        if (registry) {
          button = makeButton(self.name, ENTRY_ICON, () => registry.click(button?.element));
          registry.refresh();
        } else button = makeButton(self.name, ENTRY_ICON, () => self.open());
      } catch (e) {
        errors.push(`Topbar: ${e?.message || e}`);
      }
      return button;
    }
    return {
      role,
      registry,
      errors,
      ensureButton,
      get button() {
        return button;
      },
      status: () => ({
        protocol: registry?.protocol ?? found?.protocol ?? PROTOCOL,
        role,
        owner: registry?.owner ?? null,
        entries: registry ? registry.entries.map((e) => e.id) : [self.id]
      }),
      // Test instances only: the live menu and registry stay for the page's lifetime.
      dispose() {
        hideMenu();
        document.getElementById(`${prefix}-menu`)?.remove();
        button?.element?.remove();
        if (role === "owner" && window[key] === registry) delete window[key];
      }
    };
  }
  function menuItemUsable() {
    const component = api("ReactComponent")?.MenuItem;
    if (!component || !["function", "object"].includes(typeof component)) return true;
    if (!menuItemVerdicts.has(component)) {
      const fn = typeof component === "function" ? component : component.render ?? component.type?.render ?? component.type;
      let source = "";
      try {
        source = Function.prototype.toString.call(fn);
      } catch {
      }
      menuItemVerdicts.set(component, !(source.includes("forceV2LeadingIcon") && !source.includes("aria-describedby")));
    }
    return menuItemVerdicts.get(component);
  }
  var MENU_ENTRY = "profile menu";
  var entryText = (text = startup.entry, usable = menuItemUsable()) => text && (usable ? text : text.replace(MENU_ENTRY, `${MENU_ENTRY} (hidden while Spicetify's MenuItem is broken)`));
  async function registerSpicetifyEntries() {
    const entries = await Promise.all([registerMenuEntry(), registerTopbarEntry()]);
    return entries.filter(Boolean).join(" + ") || null;
  }
  async function registerMenuEntry() {
    if (!api("Menu")?.Item) return null;
    for (let waited = 0; !window.Spicetify?.ReactJSX?.jsx && waited < 15e3; waited += 250) await sleep(250);
    if (!window.Spicetify?.ReactJSX?.jsx) {
      startup.entryErrors.push("Menu: Spicetify.ReactJSX not ready after 15 s");
      return null;
    }
    try {
      const item = new Spicetify.Menu.Item(ENTRY_LABEL, false, openFromEntry, ENTRY_ICON);
      const base = item.shouldAdd;
      item.shouldAdd = (...a) => menuItemUsable() && base(...a);
      item.register();
      window[`__${P}`].menuItem = item;
      menuRegistered = true;
      return MENU_ENTRY;
    } catch (e) {
      startup.entryErrors.push(`Menu: ${e?.message || e}`);
      return null;
    }
  }
  async function registerTopbarEntry() {
    if (shared.role === "member") return `shared top-bar button (owner: ${shared.registry.owner})`;
    for (let waited = 0; !api("Topbar")?.Button && waited < 15e3; waited += 250) await sleep(250);
    if (!api("Topbar")?.Button) return null;
    if (!shared.ensureButton()) {
      startup.entryErrors.push(...shared.errors);
      return null;
    }
    window[`__${P}`].topbarButton = shared.button;
    for (let waited = 0; waited < 4e3; waited += 250) {
      if (shared.button.element?.isConnected) return shared.role === "owner" ? OWNER_BUTTON_ENTRY : "top bar button";
      await sleep(250);
    }
    startup.entryErrors.push("Topbar: button created, not on screen yet (Spicetify hasn't found its top bar)");
    return null;
  }

  // src/shared/report.js
  var tagIssue = (issue) => String(issue).includes("#") ? String(issue) : `#${issue}`;
  function createResults() {
    const results = [];
    const check = (issue, name, pass, detail = "") => results.push({ id: results.length + 1, issue: tagIssue(issue), check: name, pass: !!pass, detail: String(detail) });
    const skip = (issue, name, reason) => results.push({ id: results.length + 1, issue: tagIssue(issue), check: name, pass: null, skipped: reason, detail: "" });
    return { results, check, skip };
  }
  function summarise(results) {
    const failed = results.filter((r) => r.pass === false).length;
    const skipped = results.filter((r) => r.pass === null).length;
    const passed = results.length - failed - skipped;
    return `${passed}/${results.length - skipped} passed${skipped ? `, ${skipped} skipped` : ""}${failed ? `, ${failed} FAILED` : ""}`;
  }
  function reportLines(tag, report) {
    const oneLine = (text) => String(text).replace(/\s*\n\s*/g, " ⏎ ");
    return [
      `[${tag}] self-test: ${report.summary}`,
      ...report.results.filter((r) => r.pass === false).map((r) => `  ✗ ${r.id} ${r.issue} ${r.check} — ${oneLine(r.detail)}`)
    ];
  }
  async function printReport(tag, lines, report, { full = false } = {}) {
    console.log(lines.join("\n"));
    const copied = !!await writeClipboard(full ? JSON.stringify(report, null, 2) : lines.join("\n"));
    if (!copied) console.warn(`[${tag}] Couldn't copy the report: it's the return value.`);
  }

  // src/shared/selftest.js
  var RED = "#ff0000";
  var GREEN = "#00ff00";
  var BLUE = "#0000ff";
  var PROBE = "#123456";
  var tick = () => new Promise((r) => setTimeout(r, 0));
  var custom = (id, color) => ({ id, kind: "custom", color });
  var theme = (id) => ({ id, kind: "theme" });
  var styleText = () => document.getElementById(`${P}-style`)?.textContent ?? null;
  var computedHex = (el, prop) => el ? toHex(getComputedStyle(el)[prop]) : null;
  async function waitFor(cond, timeout = 1e3) {
    const end = performance.now() + timeout;
    while (!cond() && performance.now() < end) await sleep(10);
    return cond();
  }
  async function withoutTransitions(elements, fn) {
    const before = elements.map((el) => [el, el.getAttribute("style")]);
    for (const el of elements) el.style.setProperty("transition", "none", "important");
    try {
      return await fn();
    } finally {
      for (const [el, style] of before) style === null ? el.removeAttribute("style") : el.setAttribute("style", style);
    }
  }
  var BAR_FILES = [FILE, "gradientBars.js"];
  var fileOf2 = (src) => src?.split(/[?#]/)[0].split("/").pop() ?? null;
  var FORWARDER_ATTR = "data-gradient-bars-forwarder";
  var scriptTags = () => document.querySelectorAll("script[src]");
  var loadedCopies = (scripts = scriptTags()) => [...scripts].filter((el) => !el.hasAttribute(FORWARDER_ATTR)).map((el) => el.src).filter((src) => BAR_FILES.includes(fileOf2(src)));
  var forwarders = (scripts = scriptTags()) => [...scripts].filter((el) => el.hasAttribute(FORWARDER_ATTR)).map((el) => el.src);
  var sameFileCopies = (copies = loadedCopies()) => copies.filter((src) => fileOf2(src) === fileOf2(SOURCE ?? FILE));
  var fileName = () => fileOf2(SOURCE ?? FILE);
  function copiesDetail(copies) {
    const own = sameFileCopies(copies);
    const others = copies.filter((src) => !own.includes(src));
    return [own[0], ...others.map((src) => `also ${src}, one of them skipped by the conflict rule`)].join("; ");
  }
  function checkHoverSettings(check) {
    const base = { ...defaultSettings(), gradient: true, stops: [custom("s1", RED), custom("s2", BLUE)] };
    const legacy = { ...base };
    delete legacy.hover;
    const warnings = [];
    const warn = console.warn;
    console.warn = (...args) => warnings.push(args.join(" "));
    let loaded;
    try {
      loaded = loadSettings(JSON.stringify(legacy));
    } finally {
      console.warn = warn;
    }
    check(
      HOVER_ISSUE,
      'Stored settings without "hover" (from before this option) load as "none", no warning',
      loaded.hover === "none" && loaded.stops.length === 2 && !warnings.length,
      `${loaded.hover}, ${warnings.length} warning(s)`
    );
    const trips = HOVER_MODES.map((hover2) => [hover2, validateSettings(JSON.parse(JSON.stringify({ ...base, hover: hover2 })))?.hover]);
    const others = ["sparkle", "", null, 1, "glow"].filter((value) => !HOVER_MODES.includes(value));
    const accepted = others.filter((value) => validateSettings({ ...base, hover: value }) !== null);
    check(
      HOVER_ISSUE,
      `Every hover option (${HOVER_MODES.join(", ")}) round-trips through storage; anything else is invalid settings`,
      trips.every(([hover2, back]) => hover2 === back) && !accepted.length,
      `${trips.map(([hover2, back]) => `${hover2} → ${back}`).join(", ")}; ${accepted.length} of ${others.length} other values accepted`
    );
    const current = { ...base, hover: HOVER_MODES[HOVER_MODES.length - 1] };
    const { version, hover, ...saved } = structuredClone(base);
    const own = presetSettings({ id: "p1", name: "Mine", settings: saved }, current);
    const builtIn = presetSettings(BUILT_IN_PRESETS[0], current);
    const stored = loadPresets(JSON.stringify({ version: 1, presets: [{ id: "p1", name: "Mine", settings: { ...saved, hover: "brighten" } }] }));
    check(
      HOVER_ISSUE,
      "Presets don't store the hover effect; applying a built-in or an own preset keeps the current one",
      builtIn.hover === current.hover && own.hover === current.hover && stored.length === 1 && !("hover" in stored[0].settings),
      `built-in → ${builtIn.hover}, own → ${own.hover}, stored keys ${stored[0] ? Object.keys(stored[0].settings).join(",") : "none"} (current ${current.hover})`
    );
    const code = encodeCode(current);
    const body = atob(code.slice(code.indexOf(":") + 1).replace(/-/g, "+").replace(/_/g, "/"));
    const decoded = decodeShareCode(code, current)?.settings;
    const intoNone = decodeShareCode(code, { ...current, hover: "none" })?.settings;
    check(
      HOVER_ISSUE,
      "Share codes don't carry the hover effect (format unchanged); importing one keeps the current hover effect",
      code === encodeCode({ ...current, hover: "none" }) && !/hover|"h"/.test(body) && decoded?.hover === current.hover && intoNone?.hover === "none",
      `${code}; imported with ${current.hover} → ${decoded?.hover}, with none → ${intoNone?.hover}`
    );
  }
  function themeRules(el) {
    const own = el?.closest(`.${P}-modal`)?.querySelector("style")?.sheet;
    const found = [];
    const walk = (rules) => {
      for (const rule of rules) {
        if (rule.selectorText?.includes("gradient-bars-")) {
          try {
            if (el.matches(rule.selectorText)) found.push(rule.selectorText);
          } catch {
          }
        }
        if (rule.cssRules) walk(rule.cssRules);
      }
    };
    for (const sheet of document.styleSheets) {
      if (sheet === own) continue;
      try {
        walk(sheet.cssRules);
      } catch {
      }
    }
    return found;
  }
  var themed = (el) => !!el && themeRules(el).length > 0;
  function selectorParts(selector) {
    const parts = [];
    let depth = 0;
    let part = "";
    for (const ch of selector) {
      if (ch === "(") depth++;
      if (ch === ")") depth--;
      if (ch === "," && !depth) {
        parts.push(part.trim());
        part = "";
      } else part += ch;
    }
    parts.push(part.trim());
    return parts;
  }
  function fallbackSpecificity(selector) {
    const start = selector.match(/^[a-z]*:where\(/)?.[0];
    if (!start) return false;
    let depth = 0;
    for (let i = start.length - 1; i < selector.length; i++) {
      if (selector[i] === "(") depth++;
      if (selector[i] === ")" && !--depth) return /^(::[a-z-]+)?$/.test(selector.slice(i + 1));
    }
    return false;
  }
  var LOOK_PROPERTY = /^(background|border|color$|box-shadow|font-weight|outline)/;
  var OWN_LOOK = new RegExp(`\\.${P}-(stop|marker|sv|sv-handle|hue|hue-handle|swatch|chip-swatch|preview|announce)(?![\\w-])`);
  async function checkThemeClasses(check, m) {
    const ISSUE = "gradient-bars#33";
    const expected = {
      "gradient-bars-switch": [m.switchButton],
      "gradient-bars-segments": [...m.root.querySelectorAll('[role="radiogroup"]')],
      "gradient-bars-segment": [...m.root.querySelectorAll('[role="radio"]')],
      "gradient-bars-button": [m.exportButton, m.importButton, m.importApply, m.useThemeButton, m.resetButton, m.minusButton, m.plusButton],
      "gradient-bars-chip": [...m.chips.querySelectorAll("button")],
      "gradient-bars-text-button": [m.undoButton],
      "gradient-bars-icon-button": [m.hexCopy, m.eyedropper].filter(Boolean),
      "gradient-bars-field": [...m.root.querySelectorAll("input")],
      "gradient-bars-popover": [m.menu],
      "gradient-bars-menu-item": [...m.menu.querySelectorAll('[role="menuitem"]')]
    };
    const missing = Object.entries(expected).flatMap(([name, els]) => els.length ? els.filter((el) => !el.classList.contains(name)).map((el) => `${name}: .${el.className}`) : [`${name}: no element`]);
    const controls = [...m.root.querySelectorAll("button, input")].filter((el) => !el.classList.contains(`${P}-stop`));
    const bare = controls.filter((el) => ![...el.classList].some((c) => THEME_CLASSES.includes(c)));
    check(
      ISSUE,
      `Every control (dots aside) carries one of the ${THEME_CLASSES.length} theme classes, the same in every extension`,
      !missing.length && !bare.length && Object.keys(expected).join() === THEME_CLASSES.join(),
      [...missing, ...bare.map((el) => `no theme class: ${el.tagName.toLowerCase()}.${el.className}`)].join("; ") || Object.entries(expected).map(([name, els]) => `${name.replace("gradient-bars-", "")} ${els.length}`).join(", ")
    );
    const rules = [...m.root.querySelector("style")?.sheet?.cssRules ?? []].filter((r) => r.selectorText);
    const loud = rules.filter((r) => r.selectorText.includes("gradient-bars-") && !selectorParts(r.selectorText).every(fallbackSpecificity));
    const lookOutside = rules.filter((r) => !selectorParts(r.selectorText).every(fallbackSpecificity) && !OWN_LOOK.test(r.selectorText) && [...r.style].some((prop) => LOOK_PROPERTY.test(prop)));
    check(
      ISSUE,
      "The fallback look is at most an element type plus :where() (0,0,1), so any theme class rule wins; layout rules set no colours, borders or weights",
      !loud.length && !lookOutside.length,
      [...loud.map((r) => `not :where: ${r.selectorText}`), ...lookOutside.map((r) => `look outside :where: ${r.selectorText} { ${[...r.style].filter((p) => LOOK_PROPERTY.test(p)).join(", ")} }`)].join("; ") || `${rules.filter((r) => selectorParts(r.selectorText).every(fallbackSpecificity)).length} fallback rules`
    );
    const samples = [m.switchButton, m.exportButton, m.chips.querySelector("button"), m.hex, m.root.querySelector('[role="radio"]'), m.duplicateItem].filter((el) => el && !themed(el));
    const probe = document.createElement("style");
    probe.textContent = `${THEME_CLASSES.map((c) => `.${c}`).join(", ")} { background-color: rgb(1, 2, 3); }`;
    const lost = await withoutTransitions(samples, async () => {
      document.head.append(probe);
      const wrong = samples.filter((el) => getComputedStyle(el).backgroundColor !== "rgb(1, 2, 3)").map((el) => `.${el.className}: ${getComputedStyle(el).backgroundColor}`);
      probe.remove();
      for (const el of samples) getComputedStyle(el).backgroundColor;
      return wrong;
    });
    check(
      ISSUE,
      "A theme's plain class rule (.gradient-bars-button …) wins over the fallback on the live controls",
      !lost.length,
      lost.join("; ") || (samples.length ? `${samples.length} controls took the probe colour` : "every sample is styled by the theme")
    );
    const plain = [["Export", m.exportButton], ["a chip", m.chips.querySelector("button")], ["the hex field", m.hex], ["a segment", m.root.querySelector('[role="radio"]')]];
    const fallbackProblems = plain.flatMap(([name, el]) => {
      if (themed(el)) return [];
      const cs = getComputedStyle(el);
      return cs.borderTopWidth === "0px" && cs.borderTopLeftRadius === "4px" ? [] : [`${name}: border ${cs.borderTopWidth}, radius ${cs.borderTopLeftRadius}`];
    });
    const byTheme = plain.filter(([, el]) => themed(el)).map(([name]) => name);
    check(
      ISSUE,
      "Fallback look where no theme styles a control: no outlines, 4 px corners (buttons, chips, fields, segments)",
      !fallbackProblems.length,
      fallbackProblems.join("; ") || (byTheme.length ? `styled by the theme: ${byTheme.join(", ")}` : "all four in the fallback look")
    );
  }
  async function checkHoverRow(check, m, { realClick, press, saveDelay }) {
    const nodes = [...m.hoverButtons];
    const shows = (hover) => settings.hover === hover && m.hoverButtons.every((b, i) => b === nodes[i] && b.isConnected && b.getAttribute("aria-checked") === "true" === (b.dataset.hover === hover) && b.tabIndex === (b.dataset.hover === hover ? 0 : -1));
    const state = () => `hover ${settings.hover}, checked ${m.hoverButtons.filter((b) => b.getAttribute("aria-checked") === "true").map((b) => b.dataset.hover).join() || "none"}, tabindex ${m.hoverButtons.map((b) => b.tabIndex).join()}, focus ${document.activeElement?.dataset?.hover ?? document.activeElement?.className}`;
    const style = () => document.getElementById(`${P}-style`)?.textContent ?? "";
    check(
      HOVER_ISSUE,
      `Hover row: a radiogroup of ${HOVER_MODES.map((h) => HOVER_LABELS[h]).join(", ")}, labelled "Hover"; plain buttons, no <select>`,
      m.hoverOptions.getAttribute("role") === "radiogroup" && m.hoverOptions.getAttribute("aria-labelledby") === `${P}-hover-label` && m.root.querySelector(`#${P}-hover-label`)?.textContent === "Hover" && m.hoverButtons.map((b) => b.textContent).join() === HOVER_MODES.map((h) => HOVER_LABELS[h]).join() && m.hoverButtons.every((b) => b.tagName === "BUTTON" && b.getAttribute("role") === "radio") && !m.hover.querySelector("select"),
      state()
    );
    const clicks = [];
    for (const hover of [...HOVER_MODES.slice(1), HOVER_MODES[0]]) {
      realClick(m.hoverButtons[HOVER_MODES.indexOf(hover)]);
      const live = hover === "none" ? !style().includes(":hover") : style().includes(":hover");
      clicks.push(`${hover}${shows(hover) && live ? "" : ` (expected ${hover}, stylesheet ${live ? "ok" : "wrong"})`}`);
    }
    check(
      HOVER_ISSUE,
      "Clicking each hover option applies it at once (:hover rules only when it isn't None), the row updated in place",
      !clicks.some((c) => c.includes("expected")),
      clicks.join(", ")
    );
    m.hoverButtons[0].focus();
    const last = HOVER_MODES.length - 1;
    const keys = [];
    for (const [key, index] of [["ArrowRight", 1], ["End", last], ["Home", 0], ["ArrowLeft", last], ["ArrowRight", 0]]) {
      press(document.activeElement, key);
      const want = HOVER_MODES[index];
      keys.push(`${key} → ${settings.hover}${shows(want) && document.activeElement === m.hoverButtons[index] ? "" : ` (expected ${want} focused)`}`);
    }
    const altKept = press(document.activeElement, "ArrowRight", { altKey: true });
    keys.push(`Alt+→ → ${settings.hover}${settings.hover === HOVER_MODES[0] && altKept ? "" : " (expected no change)"}`);
    check(
      HOVER_ISSUE,
      "Hover keyboard: →, End, Home and ← (wrapping) change the option and move focus; Alt+→ doesn't",
      !keys.some((k) => k.includes("expected")),
      keys.join(", ")
    );
    realClick(m.hoverButtons[last]);
    await sleep(saveDelay + 100);
    const stored = JSON.parse(Spicetify.LocalStorage.get(settingsKey()) ?? "{}").hover;
    realClick(m.hoverButtons[0]);
    check(HOVER_ISSUE, "The chosen hover option is saved", stored === HOVER_MODES[last], `stored ${stored}`);
  }
  function checkEntryText(check) {
    const ISSUE = "gradient-bars#6";
    const sample = "right-click on the bar + profile menu + top bar button";
    const usable = entryText(sample, true);
    const broken = entryText(sample, false);
    check(
      ISSUE,
      'Entry text says "hidden" exactly when MenuItem is broken (both cases)',
      usable === sample && broken.includes("profile menu (hidden") && entryText(null, false) === null,
      `${usable} | ${broken}`
    );
    const live = entryText() ?? "";
    check(
      ISSUE,
      'status().entry says "hidden" only while menuItemUsable() is false',
      live.includes("hidden") === (menuRegistered && !menuItemUsable()),
      `${live || "none"} (usable: ${menuItemUsable()}, registered: ${menuRegistered})`
    );
  }
  function checkDuplicateGuard(check) {
    const ISSUE = "gradient-bars#15";
    const local = { copy: P, source: `https://xpui.app.spotify.com/extensions/${FILE}`, via: null };
    const cdn = { copy: P, source: `https://cdn.jsdelivr.net/gh/VoidCrowned/spicetify-gradient-bars@main/dist/${FILE}?time=1`, via: null };
    const forwarded = { ...cdn, via: "forwarder" };
    const gb = { copy: "gb", source: "https://xpui.app.spotify.com/extensions/gradientBars.js", via: null };
    const older = { older: true };
    const trial = (first, second) => {
      const registry = {};
      const globals = {};
      const warnings = [];
      const warn = (message) => warnings.push(message);
      let firstRuns = true;
      if (first.older) globals[`__${P}`] = { version: "older" };
      else {
        firstRuns = claimBar({ id: P, ...first, version: "1", registry, globals, warn });
        globals[`__${P}`] = { version: "1", copy: first.copy };
      }
      const secondRuns = claimBar({ id: P, ...second, version: "2", registry, globals, warn });
      const entry = registry[P];
      const ok = firstRuns && !secondRuns && warnings.length === 1 && entry.skipped.length === 1 && entry.skipped[0].warnings === 1;
      return { ok, entry, detail: warnings.join(" | ") || "no warning" };
    };
    const twice = [
      ["a local file, then jsDelivr", local, cdn, "local file", "jsDelivr"],
      ["jsDelivr, then a local file", cdn, local, "jsDelivr", "local file"],
      ["the old-repo forwarder, then Gradient Bars", forwarded, gb, "old-repo forwarder", "local file"],
      ["Gradient Bars, then the old-repo forwarder", gb, forwarded, "local file", "old-repo forwarder"]
    ];
    for (const [order, first, second, activeFrom, skippedFrom] of twice) {
      const t = trial(first, second);
      check(
        ISSUE,
        `Duplicate guard, ${order}: the second copy skips with one warning naming both origins`,
        t.ok && t.entry.active.from === activeFrom && t.entry.skipped[0].from === skippedFrom && t.detail.includes(`(${activeFrom})`) && t.detail.includes(`(${skippedFrom})`),
        t.detail
      );
    }
    for (const [what, second] of [["the standalone file", local], ["Gradient Bars", gb]]) {
      const t = trial(older, second);
      check(
        ISSUE,
        `Duplicate guard: with an older copy running (only window.__${P}), ${what} skips with one warning`,
        t.ok && t.entry.active.older === true,
        t.detail
      );
    }
    const tag = (src, forwarder) => {
      const el = document.createElement("script");
      el.src = src;
      if (forwarder) el.setAttribute(FORWARDER_ATTR, "");
      return el;
    };
    const tags = [tag(`https://cdn.jsdelivr.net/gh/VoidCrowned/old-repo@main/${FILE}?time=1`, true), tag(cdn.source, false)];
    check(
      ISSUE,
      "A forwarder's own <script> isn't counted as a copy",
      loadedCopies(tags).length === 1 && loadedCopies(tags)[0] === cdn.source && forwarders(tags).length === 1,
      `copies: ${loadedCopies(tags).join(", ")}; forwarders: ${forwarders(tags).join(", ")}`
    );
    const from = copyStatus().from;
    check(
      ISSUE,
      "This copy knows where it was loaded from (status().copy.from)",
      ["local file", "jsDelivr", "old-repo forwarder"].includes(from),
      `${from}: ${SOURCE ?? "no source"}`
    );
  }
  function spicetifyVersion() {
    return window.Spicetify?.Config?.version ?? "unknown";
  }
  function otherFixes() {
    const fixes = window.__fixes?.fixes;
    return Array.isArray(fixes) ? Object.fromEntries(fixes.map((fix) => [fix?.id, fix?.state])) : null;
  }
  function closeOpenModal() {
    if (modal) {
      Spicetify.PopupModal.hide();
      closeModal(modal);
    }
  }
  function saveTestState() {
    flushSettings();
    const realKeys = () => [STORAGE_KEY, PRESETS_KEY].map((key) => Spicetify.LocalStorage.get(key));
    const realBefore = realKeys();
    useTestKeys(true);
    const savedSettings = structuredClone(settings);
    const savedPresets = structuredClone(presets);
    const style = document.documentElement.style;
    const savedButton = [style.getPropertyValue("--spice-button"), style.getPropertyPriority("--spice-button")];
    let probe = null;
    const guard = new MutationObserver(() => {
      if (probe && style.getPropertyValue("--spice-button").trim() !== probe) style.setProperty("--spice-button", probe, "important");
    });
    const rootStyle = {
      setProperty(name, value, priority) {
        if (name === "--spice-button") {
          probe = value;
          guard.observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
        }
        style.setProperty(name, value, priority);
      }
    };
    const restoreButton = () => {
      probe = null;
      guard.disconnect();
      if (savedButton[0]) style.setProperty("--spice-button", savedButton[0], savedButton[1]);
      else style.removeProperty("--spice-button");
    };
    const restore = () => {
      closeOpenModal();
      restoreButton();
      cancelSave();
      setSettings(savedSettings);
      settingsReplaced();
      applyCss();
      setPresets(savedPresets);
      useTestKeys(false);
    };
    const checkRealKeys = (check) => {
      const after = realKeys();
      const changed = [STORAGE_KEY, PRESETS_KEY].filter((key, i) => after[i] !== realBefore[i]);
      const left = Object.values(TEST_KEYS).filter((key) => Spicetify.LocalStorage.get(key) != null);
      check(
        "gradient-bars#13",
        "The real settings and presets keys are byte-identical before and after the run; the self-test keys are gone",
        !changed.length && !left.length,
        changed.length || left.length ? [changed.length && `changed: ${changed.join(", ")}`, left.length && `left: ${left.join(", ")}`].filter(Boolean).join("; ") : `${STORAGE_KEY} ${realBefore[0]?.length ?? "absent"}, ${PRESETS_KEY} ${realBefore[1]?.length ?? "absent"} characters, unchanged`
      );
    };
    return { rootStyle, restoreButton, restore, checkRealKeys };
  }
  var selfTestRunning = false;
  async function runSelfTest(options = {}, suite) {
    if (selfTestRunning) return console.warn(`[${P}] The self-test is already running.`);
    selfTestRunning = true;
    const { results, check, skip } = createResults();
    let environment2 = null;
    try {
      environment2 = await suite({ check, skip });
    } finally {
      selfTestRunning = false;
    }
    const report = { summary: summarise(results), environment: environment2, results };
    if (!options.quiet) await printReport(P, reportLines(P, report), report, options);
    return report;
  }
  function outline(el, depth = 0, maxDepth = 3, { encore = true } = {}) {
    if (!el || depth > maxDepth) return [];
    const testid = el.dataset?.testid ? `[data-testid="${el.dataset.testid}"]` : "";
    const encoreId = encore && el.dataset?.encoreId ? `[data-encore-id="${el.dataset.encoreId}"]` : "";
    const cls = [...el.classList ?? []].map((c) => `.${c}`).join("");
    const line = `${"  ".repeat(depth)}${el.tagName.toLowerCase()}${testid}${encoreId}${cls}`;
    return [line, ...[...el.children].flatMap((c) => outline(c, depth + 1, maxDepth, { encore }))];
  }
  function lintCss(css, { whole = () => [], rule = () => [], declaration = () => null }) {
    const problems = [];
    if (/!important/i.test(css)) problems.push("!important");
    problems.push(...whole(css));
    for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      const sel = selector.trim();
      problems.push(...rule(sel));
      for (const decl of body.split(";")) {
        const [prop, ...rest] = decl.split(":");
        const problem = declaration(sel, prop.trim(), rest.join(":").trim());
        if (problem) problems.push(problem);
      }
    }
    return problems;
  }

  // src/gcb/diagnostics.js
  function domProbe() {
    const all = (sel) => document.querySelectorAll(sel).length;
    const aside = document.querySelector(PARENT);
    return {
      bar: all(SELECTOR),
      unscoped: all(UNSCOPED),
      accentSets: all(".encore-bright-accent-set"),
      aside: !!aside,
      asideChildren: aside ? [...aside.children].map((c) => outline(c, 0, 0)[0]) : [],
      barOutline: [...document.querySelectorAll(".encore-bright-accent-set")].map((el) => outline(el, 0, 2).join("\n")).join("\n") || "no .encore-bright-accent-set on the page"
    };
  }
  function statusReport() {
    const report = {
      version: VERSION,
      copy: copyStatus(),
      // which copy runs this bar: the standalone file or Gradient Bars
      phase: startup.phase,
      waitingFor: startup.waitingFor,
      entry: entryText(),
      error: startup.error,
      spotify: window.Spicetify?.Platform?.version ?? null,
      spicetify: spicetifyVersion(),
      apis: Object.fromEntries(["LocalStorage", "PopupModal", "Player", "Menu", "Topbar", "ReactJSX"].map((n) => [n, !!api(n)])),
      entryErrors: startup.entryErrors,
      menu: { registered: menuRegistered, menuItemUsable: menuItemUsable() },
      topbar: { created: !!shared?.button, connected: !!shared?.button?.element?.isConnected },
      shared: shared?.status() ?? null,
      // While start-up waits for Spicetify, the text colour's state isn't initialised yet.
      textColour: startup.phase === "waiting for Spicetify" ? null : textStatus(),
      page: location.href,
      dom: domProbe()
    };
    console.log(`[gcb] ${report.phase}${report.entry ? `, entry: ${report.entry}` : ""}`);
    return report;
  }
  function textStatus() {
    const r = textResult;
    const round = (n) => typeof n === "number" ? Math.round(n * 1e3) / 1e3 : null;
    const mode = settings?.textColour ?? null;
    return {
      mode,
      colour: r?.colour ?? null,
      contrast: round(r?.contrast),
      black: round(r?.black),
      white: round(r?.white),
      region: r?.region ? { from: round(r.region.from), to: round(r.region.to), measured: r.measured } : null,
      barPresent: !!document.querySelector(SELECTOR)
    };
  }
  var notReady = (what) => () => console.warn(`[gcb] Not ready (${startup.phase}) — ${what} needs a started extension.`);

  // src/gcb/checks.js
  async function checkEntries(check, skip) {
    const st = statusReport();
    const menuApplicable = !!(api("Menu")?.Item && api("ReactJSX"));
    check(
      35,
      "Profile-menu entry registered without throwing (its own entry, guarded by menuItemUsable())",
      !menuApplicable || menuRegistered,
      menuApplicable ? startup.entryErrors.filter((e) => e.startsWith("Menu:")).join("; ") || `registered${menuItemUsable() ? "" : ", hidden while Spicetify's MenuItem is broken (spicetify/cli#4012)"}` : `not applicable: Spicetify.Menu.Item ${api("Menu")?.Item ? "exists" : "missing"}, Spicetify.ReactJSX ${api("ReactJSX") ? "exists" : "missing"}`
    );
    const MANIFEST_NAME = "Gradient Connect Bar";
    const shownNames = { ENTRY_LABEL, "settings title": TITLE, "SELF.name": SELF.name };
    const misnamed = Object.entries(shownNames).filter(([, value]) => value !== MANIFEST_NAME);
    check(
      1,
      `Product name: ENTRY_LABEL, the settings window title and SELF.name all read "${MANIFEST_NAME}", the manifest name`,
      !misnamed.length,
      misnamed.map(([key2, value]) => `${key2} "${value}"`).join(", ") || JSON.stringify(shownNames)
    );
    check(
      34,
      "Entry icon is GPB's: currentColor, 16 × 16 viewBox, no id= and no <defs>",
      ENTRY_ICON.includes("currentColor") && ENTRY_ICON.includes('viewBox="0 0 16 16"') && !ENTRY_ICON.includes("id=") && !ENTRY_ICON.includes("<defs"),
      `${ENTRY_ICON.length} characters`
    );
    check(
      34,
      "status() reports topbar, shared, entryErrors, menu and apis.ReactJSX",
      !!st.topbar && "created" in st.topbar && "connected" in st.topbar && !!st.shared && Array.isArray(st.entryErrors) && !!st.menu && "menuItemUsable" in st.menu && "ReactJSX" in st.apis,
      JSON.stringify({ topbar: st.topbar, shared: st.shared, menu: st.menu })
    );
    const role = shared?.role ?? "none";
    check(
      34,
      "Top-bar entry: our own button (owner, or next to another protocol) or the owner's shared one (member)",
      !api("Topbar")?.Button || (role === "member" ? !shared.button && !!shared.registry?.entries.some((e) => e.id === SELF.id) : !!shared?.button),
      !api("Topbar")?.Button ? "not applicable: Spicetify.Topbar.Button missing" : `${role}${shared?.button ? `, button "${shared.button.label}" ${shared.button.element?.isConnected ? "on screen" : "not on screen yet"}` : ", no button of ours"}`
    );
    const reg = window.__gradientBars;
    if (role.startsWith("own button")) check(34, "Live registry: protocol 1, our entry exactly once, sorted by name", true, `not ours to check: ${role}`);
    else {
      const names = reg?.entries.map((e) => e.name) ?? [];
      check(
        34,
        "Live registry: protocol 1, our entry exactly once, sorted by name",
        reg?.protocol === 1 && reg.entries.filter((e) => e.id === SELF.id).length === 1 && names.join("|") === [...names].sort((a2, b2) => a2.localeCompare(b2)).join("|") && shared.registry === reg,
        `owner ${reg?.owner}, entries ${reg?.entries.map((e) => e.id).join(", ")}`
      );
    }
    const gpb = window.__gpb;
    if (!gpb) skip(34, "With Gradient Progress Bar: exactly one top-bar button, the owner's", "Gradient Progress Bar isn't running");
    else if (!reg?.entries.some((e) => e.id === "gpb"))
      skip(
        34,
        "With Gradient Progress Bar: exactly one top-bar button, the owner's",
        `Gradient Progress Bar ${gpb.version} doesn't share the button yet: two buttons are expected until it does`
      );
    else {
      const created = { gcb: !!window.__gcb.status().topbar?.created, gpb: !!gpb.status?.().topbar?.created };
      check(
        34,
        "With Gradient Progress Bar: exactly one top-bar button, the owner's",
        Object.values(created).filter(Boolean).length === 1 && created[reg.owner],
        `owner ${reg.owner}; created ${JSON.stringify(created)}`
      );
    }
    const KEY = "__gradientBarsSelfTest";
    const OTHER_KEY = "__gradientBarsSelfTestOther";
    const PREFIX = "gradient-bars-selftest";
    const liveBefore = window.__gradientBars;
    const liveEntries = liveBefore?.entries.map((e) => e.id).join();
    const opened = [];
    const buttons = [];
    const fakeButton = (label, icon, onClick) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = `${PREFIX}-anchor`;
      el.textContent = "♪";
      Object.assign(el.style, { position: "fixed", top: "12px", right: "60px", width: "32px", height: "32px", zIndex: "99999" });
      el.addEventListener("click", () => onClick());
      document.body.append(el);
      const fake = { element: el, label, icon };
      buttons.push(fake);
      return fake;
    };
    const entry = (id, name) => ({ id: `${id}-selftest`, name, open: () => opened.push(id) });
    const clickAt = (el, keyboard = false) => el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: keyboard ? 0 : 1 }));
    const key = (el, k) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
    const menuEl = () => document.getElementById(`${PREFIX}-menu`);
    const shown = () => !!menuEl() && !menuEl().hidden;
    const menuItems2 = () => [...menuEl()?.querySelectorAll(`.${PREFIX}-item`) ?? []];
    let a, b, c;
    try {
      a = joinGradientBars({ self: entry("gcb", "Gradient Connect Bar"), key: KEY, prefix: PREFIX, createButton: fakeButton });
      a.ensureButton();
      const anchor = a.button?.element;
      clickAt(anchor);
      check(
        34,
        "Protocol test instance, one entry: the owner's button opens it directly (no menu), labelled with its name",
        a.role === "owner" && window[KEY]?.protocol === 1 && opened.join() === "gcb" && !shown() && a.button.label === "Gradient Connect Bar",
        `role ${a.role}, opened ${opened.join() || "nothing"}, menu ${shown() ? "shown" : "none"}, label "${a.button?.label}"`
      );
      b = joinGradientBars({ self: entry("gpb", "Gradient Progress Bar"), key: KEY, prefix: PREFIX, createButton: fakeButton });
      const memberButton = b.ensureButton();
      opened.length = 0;
      clickAt(anchor);
      const names = menuItems2().map((el) => el.textContent).join(", ");
      const r = anchor.getBoundingClientRect();
      const mr = menuEl()?.getBoundingClientRect();
      const roles = menuEl()?.getAttribute("role") === "menu" && menuItems2().every((el) => el.getAttribute("role") === "menuitem");
      check(
        34,
        "Two entries: one button only ('Gradient bars'); a click shows the menu with both, in name order, 8 px below the button, right edges aligned",
        b.role === "member" && !memberButton && buttons.length === 1 && a.button.label === "Gradient bars" && shown() && roles && names === "Gradient Connect Bar, Gradient Progress Bar" && !opened.length && document.activeElement !== menuItems2()[0] && Math.abs(mr.top - (r.bottom + 8)) <= 1 && Math.abs(mr.right - r.right) <= 1 && menuEl().parentElement === document.body,
        `member ${b.role}, buttons ${buttons.length}, label "${a.button.label}", items ${names}; menu ${mr ? `${mr.left.toFixed(0)},${mr.top.toFixed(0)}–${mr.right.toFixed(0)}` : "none"}, button bottom ${r.bottom.toFixed(0)}, right ${r.right.toFixed(0)}`
      );
      const steps = [];
      const step = (label, ok) => steps.push(`${label}${ok ? "" : " ✗"}`);
      document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true }));
      step("outside pointerdown closes", !shown());
      anchor.focus();
      clickAt(anchor, true);
      const items = menuItems2();
      step("keyboard open focuses the first item", shown() && document.activeElement === items[0]);
      key(document.activeElement, "ArrowDown");
      step("↓", document.activeElement === items[1]);
      key(document.activeElement, "ArrowDown");
      step("↓ wraps", document.activeElement === items[0]);
      key(document.activeElement, "ArrowUp");
      step("↑ wraps", document.activeElement === items[1]);
      key(document.activeElement, "Home");
      step("Home", document.activeElement === items[0]);
      key(document.activeElement, "End");
      step("End", document.activeElement === items[1]);
      key(document.activeElement, "Escape");
      step("Escape closes and refocuses the button", !shown() && document.activeElement === anchor);
      clickAt(anchor, true);
      key(document.activeElement, "Tab");
      step("Tab closes", !shown());
      clickAt(anchor);
      window.dispatchEvent(new Event("blur"));
      step("window blur closes", !shown());
      clickAt(anchor);
      window.dispatchEvent(new Event("resize"));
      step("resize closes", !shown());
      clickAt(anchor);
      clickAt(anchor);
      step("a second click on the button closes", !shown());
      check(
        34,
        "Menu keyboard and closing: first item focused from the keyboard, ↑/↓ wrap, Home/End, Escape, Tab, outside pointerdown, blur, resize",
        !steps.some((x) => x.endsWith("✗")),
        steps.join("; ")
      );
      opened.length = 0;
      clickAt(anchor);
      const second = menuItems2()[1];
      second.click();
      const hiddenFirst = !shown() && !opened.length && second.isConnected;
      await tick();
      const thenOpened = opened.join();
      anchor.focus();
      clickAt(anchor, true);
      key(document.activeElement, "Enter");
      const enterHidden = !shown() && opened.length === 1;
      await tick();
      check(
        34,
        "Activating an item hides the menu first, then opens that entry in the next task (click and Enter)",
        hiddenFirst && thenOpened === "gpb" && enterHidden && opened.join() === "gpb,gcb",
        `hidden first ${hiddenFirst}, then opened ${thenOpened}; Enter: hidden first ${enterHidden}, opened ${opened.join()}`
      );
      window[OTHER_KEY] = { protocol: 2, entries: [] };
      c = joinGradientBars({ self: entry("gcb", "Gradient Connect Bar"), key: OTHER_KEY, prefix: `${PREFIX}-other`, createButton: fakeButton });
      c.ensureButton();
      opened.length = 0;
      clickAt(c.button.element);
      check(
        34,
        "Another protocol: own button path, its own label, opens directly, the foreign registry untouched",
        c.role === "own button (protocol 2)" && !c.registry && c.button?.label === "Gradient Connect Bar" && opened.join() === "gcb" && JSON.stringify(window[OTHER_KEY]) === JSON.stringify({ protocol: 2, entries: [] }) && c.status().role === "own button (protocol 2)",
        `role ${c.role}, label "${c.button?.label}", opened ${opened.join()}, registry ${JSON.stringify(window[OTHER_KEY])}`
      );
    } catch (e) {
      check(34, "Protocol test instance ran", false, e?.stack || e);
    } finally {
      a?.dispose();
      b?.dispose();
      c?.dispose();
      delete window[KEY];
      delete window[OTHER_KEY];
      for (const fake of buttons) fake.element.remove();
    }
    check(
      34,
      "The live registry is untouched by the test instance; nothing of the test instance is left",
      window.__gradientBars === liveBefore && window.__gradientBars?.entries.map((e) => e.id).join() === liveEntries && !(KEY in window) && !(OTHER_KEY in window) && !document.querySelector(`[id^="${PREFIX}"], [class^="${PREFIX}"]`),
      `live entries ${window.__gradientBars?.entries.map((e) => e.id).join() ?? "none"}`
    );
  }
  var BAR_GONE = "Connect bar gone mid-run";
  var barStillThere = (bar) => !!bar?.isConnected && findBar() === bar;
  var barChecker = (check, skip, present) => (issue, name, pass, detail) => present() ? check(issue, name, pass, detail) : skip(issue, name, BAR_GONE);
  function checkBarGone(check) {
    const sim = createResults();
    let present = true;
    const barCheck = barChecker(sim.check, sim.skip, () => present);
    barCheck(3, "before", false, "a real failure");
    present = false;
    barCheck(3, "after, failing", false, "bar  , icon 0×0");
    barCheck(3, "after, passing", true);
    const [before, failing, passing] = sim.results;
    const detached = document.createElement("div");
    check(
      "gradient-bars#14",
      'Bar gone mid-run: later bar checks are skipped ("Connect bar gone mid-run"), not failed; earlier results stay',
      before.pass === false && [failing, passing].every((r) => r.pass === null && r.skipped === BAR_GONE) && summarise(sim.results) === "0/1 passed, 2 skipped, 1 FAILED" && !barStillThere(detached) && !barStillThere(null) && (!findBar() || barStillThere(findBar())),
      `${summarise(sim.results)}; detached element counts as gone ${!barStillThere(detached)}`
    );
  }
  async function runChecks(check, skip, rootStyle, restoreButton) {
    const scoped = document.querySelectorAll(SELECTOR).length;
    const unscoped = document.querySelectorAll(UNSCOPED).length;
    const counts = `scoped ${scoped}, without the "${PARENT} >" prefix ${unscoped}`;
    if (scoped > 1 || unscoped > 1) check(3, "Selector matches at most one element", false, `${counts}: more than one match`);
    else if (!scoped && unscoped) check(3, "Selector finds the bar inside the now-playing aside", false, `${counts}: parent changed`);
    else if (!scoped) skip(3, "Selector finds exactly one bar");
    else check(3, "Selector finds exactly one bar", true, counts);
    const bar = scoped === 1 ? findBar() : null;
    const barCheck = barChecker(check, skip, () => barStillThere(bar));
    const gone = () => bar && !barStillThere(bar);
    const css = (gradient, stops, text = null) => buildCss({ version: SCHEMA_VERSION, gradient, textColour: DEFAULT_TEXT, stops }, text);
    const image = (gradient, stops) => barImage({ version: SCHEMA_VERSION, gradient, textColour: DEFAULT_TEXT, stops });
    const eight = ["#ff0000", "#ff8000", "#ffff00", "#00ff00", "#00ffff", "#0000ff", "#8000ff", "#ff00ff"];
    const builds = {
      "1 stop (solid)": [image(false, [custom("s1", RED)]), `linear-gradient(to right, ${RED}, ${RED})`],
      "2 stops": [image(true, [custom("s1", RED), custom("s2", BLUE)]), `linear-gradient(to right, ${RED}, ${BLUE})`],
      "8 stops": [image(true, eight.map((c, i) => custom(`s${i + 1}`, c))), `linear-gradient(to right, ${eight.join(", ")})`],
      "theme stops": [image(true, [theme("s1"), custom("s2", RED), theme("s3")]), `linear-gradient(to right, ${THEME_COLOUR}, ${RED}, ${THEME_COLOUR})`],
      "gradient off, 3 stops → the first only": [image(false, [custom("s1", RED), custom("s2", GREEN), custom("s3", BLUE)]), `linear-gradient(to right, ${RED}, ${RED})`]
    };
    const wrongBuilds = Object.entries(builds).filter(([, [got, want]]) => got !== want);
    check(
      3,
      "Gradient builder: 1, 2 and 8 stops, theme stops, gradient off",
      !wrongBuilds.length,
      wrongBuilds.map(([label, [got, want]]) => `${label}: ${got} (expected ${want})`).join("; ") || `${Object.keys(builds).length} cases`
    );
    const inertCases = { default: buildCss(defaultSettings()), "solid theme with more stops": css(false, [theme("s1"), custom("s2", RED)]) };
    check(
      3,
      "A solid theme colour leaves the background alone (no rule without a text colour)",
      Object.values(inertCases).every((c) => c === ""),
      Object.entries(inertCases).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join("; ")
    );
    const themeCss = css(true, [theme("s1"), theme("s2")]);
    check(
      4,
      "Theme stop emits var(--spice-button …), never a resolved hex",
      themeCss.includes(THEME_COLOUR) && !/#[0-9a-f]{3,8}\b/i.test(themeCss.replaceAll(THEME_COLOUR, "")),
      themeCss.replace(/\s+/g, " ")
    );
    check(
      6,
      "No Spread modes and no progress-bar code: the gradient spans the full width",
      !/background-(size|position|repeat)|clip-path|transform|progress-bar/.test(css(true, [custom("s1", RED), custom("s2", BLUE)])) && !("mode" in defaultSettings()),
      css(true, [custom("s1", RED), custom("s2", BLUE)]).replace(/\s+/g, " ")
    );
    const samples = [
      [false, [custom("s1", RED)]],
      [true, [theme("s1"), custom("s2", RED), custom("s3", GREEN)], WHITE],
      [true, eight.map((c, i) => custom(`s${i + 1}`, c)), BLACK],
      [false, [theme("s1")], WHITE]
      // inert background, text colour only
    ];
    const lint = samples.flatMap(([gradient, stops, text]) => cssProblems(css(gradient, stops, text)));
    check(
      3,
      "CSS: one rule on SELECTOR, no !important, no hash-like class names, never --background-base",
      !lint.length,
      lint.join("; ") || `${samples.length} samples clean`
    );
    const parse = samples.flatMap(([gradient, stops, text]) => parseProblems(css(gradient, stops, text)));
    check(
      3,
      "CSS parses: every rule and declaration survives the browser's parser",
      !parse.length,
      parse.join("; ") || `${samples.length} samples parsed`
    );
    const opaqueCases = [...samples, [true, [theme("s1"), custom("s2", RED)]], [false, [custom("s1", BLUE)]]];
    const translucent = [];
    for (const [gradient, stops] of opaqueCases)
      for (const mode of TEXT_MODES) {
        setTestSettings(gradient, stops, mode);
        for (const found of opacityIn(styleText() + css(gradient, stops, appliedTextColour()))) translucent.push(`${mode}: ${found}`);
      }
    check(
      4,
      "Generated CSS contains no rgba(, no transparent and no 8-digit hex (every sample, every text colour mode)",
      !translucent.length,
      translucent.join("; ") || `${opaqueCases.length * TEXT_MODES.length} stylesheets`
    );
    const flagged = {
      "!important": cssProblems(`${SELECTOR} {
  background-image: none !important;
}
`),
      "a hashed class": cssProblems(`${SELECTOR}${HASHED_SAMPLE} {
  background-image: none;
}
`),
      "--background-base": cssProblems(`${SELECTOR} {
  --background-base: red;
}
`),
      "a global rule": cssProblems(`:root {
  background-image: none;
}
`),
      "a global --text-base": cssProblems(`:root {
  --text-base: #ffffff;
}
`),
      "transparent": cssProblems(`${SELECTOR} {
  background-image: linear-gradient(to right, transparent, red);
}
`),
      "rgba(": cssProblems(`${SELECTOR} {
  background-image: linear-gradient(to right, rgba(0, 0, 0, .5), red);
}
`),
      "an 8-digit hex": cssProblems(`${SELECTOR} {
  background-image: linear-gradient(to right, #ff000080, red);
}
`)
    };
    const missed = Object.entries(flagged).filter(([, found]) => !found.length).map(([label]) => label);
    check(
      3,
      "The CSS lint itself flags !important, a hashed class, --background-base, rules elsewhere (a global --text-base too) and translucent colours",
      !missed.length,
      missed.length ? `not flagged: ${missed.join(", ")}` : Object.values(flagged).map((p) => p.join("/")).join("; ")
    );
    const modalHashes = [...modalCss().matchAll(/([^{}]+)\{/g)].flatMap(([, sel]) => hashLike(sel));
    check(
      3,
      "Settings CSS: no hash-like class names, no !important, no --spice-rgb-button (Hazy leaves it stale)",
      !modalHashes.length && !/!important/.test(modalCss()) && !modalCss().includes("--spice-rgb-button"),
      modalHashes.join(", ") || "clean"
    );
    const barChecks = [
      "Bar's computed background-image = the generated gradient",
      "Bar's background-color (--background-base), size and radius untouched by our rules",
      "No inline style added to the bar",
      "Theme stop on the live bar follows a runtime --spice-button change, no JS"
    ];
    if (!bar) barChecks.forEach((name) => skip(3, name));
    else if (gone()) barChecks.forEach((name) => skip(3, name, BAR_GONE));
    else {
      const styleBefore = bar.getAttribute("style");
      const gradients = [
        [true, [custom("s1", RED), custom("s2", GREEN), custom("s3", BLUE)]],
        [true, [theme("s1"), custom("s2", GREEN), custom("s3", RED)]],
        [false, [custom("s1", BLUE)]]
      ];
      const mismatches = [];
      for (const [gradient, stops] of gradients) {
        setTestSettings(gradient, stops);
        const got = getComputedStyle(bar).backgroundImage;
        const want = computedImage(image(gradient, stops));
        if (got !== want) mismatches.push(`${got} (expected ${want})`);
      }
      barCheck(3, barChecks[0], !mismatches.length, mismatches.join("; ") || `${gradients.length} gradients`);
      const geometry = barWithAndWithout(bar, barGeometry);
      barCheck(3, barChecks[1], geometry.ours === geometry.spotify, `ours ${geometry.ours}; Spotify's ${geometry.spotify}`);
      barCheck(3, barChecks[2], bar.getAttribute("style") === styleBefore, `style="${bar.getAttribute("style") ?? ""}"`);
      setTestSettings(true, [theme("s1"), theme("s2")]);
      rootStyle.setProperty("--spice-button", PROBE, "important");
      const followed = getComputedStyle(bar).backgroundImage;
      restoreButton();
      barCheck(4, barChecks[3], followed.includes("rgb(18, 52, 86)"), followed);
    }
    setSettings(defaultSettings());
    update();
    const closeIfOpen = () => {
      if (!modal) return;
      Spicetify.PopupModal.hide();
      closeModal(modal);
    };
    const contextMenu = (el) => el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2 }));
    const elsewhere = [document.body, document.querySelector(PARENT)].filter(Boolean);
    const openedElsewhere = elsewhere.filter((el) => {
      contextMenu(el);
      const opened = !!modal;
      closeIfOpen();
      return opened;
    });
    check(
      5,
      "Right-click elsewhere (the page, the now-playing aside around the bar) doesn't open the settings",
      !openedElsewhere.length,
      `${elsewhere.length} targets${openedElsewhere.length ? `, opened on ${openedElsewhere.map((el) => el.tagName.toLowerCase()).join(", ")}` : ""}`
    );
    if (!bar) skip(5, "Right-click on the bar opens the settings and suppresses Spotify's menu");
    else if (gone()) skip(5, "Right-click on the bar opens the settings and suppresses Spotify's menu", BAR_GONE);
    else {
      const target = bar.querySelector(BAR_LINK)?.querySelector("span") ?? bar;
      const kept2 = contextMenu(target);
      const opened = !!modal?.root.isConnected;
      closeIfOpen();
      barCheck(
        5,
        "Right-click on the bar opens the settings and suppresses Spotify's menu",
        opened && !kept2,
        `opened ${opened}, default prevented ${!kept2}`
      );
    }
    if (!window.__gpb) skip(4, "Gradient Progress Bar alongside: separate stylesheets, no overlap", "Gradient Progress Bar isn't running");
    else {
      setTestSettings(true, [custom("s1", RED), custom("s2", BLUE)]);
      const gpbStyle = document.getElementById("gpb-style");
      const ours = document.getElementById("gcb-style");
      const gpbRules = [...gpbStyle?.sheet?.cssRules ?? []].filter((r) => r.selectorText);
      const gpbTargets = [...new Set(gpbRules.flatMap((r) => [...document.querySelectorAll(r.selectorText)]))];
      const songBar = document.querySelector('[data-testid="playback-progressbar"]');
      const ourTargets = [...document.querySelectorAll(SELECTOR)];
      const touches = (a, b) => a === b || a.contains(b) || b.contains(a);
      const overlaps = ourTargets.filter((el) => gpbTargets.some((t) => touches(el, t)) || songBar && touches(el, songBar));
      const gpbOnOurs = gpbRules.filter((r) => ourTargets.some((el) => el.matches(r.selectorText)));
      check(
        4,
        "Gradient Progress Bar alongside: both stylesheets present, neither rule matches the other's target",
        !!gpbStyle && !!ours && gpbStyle !== ours && !overlaps.length && !gpbOnOurs.length && !(songBar && songBar.matches(SELECTOR)) && !gpbRules.some((r) => r.selectorText === SELECTOR),
        `#gpb-style ${!!gpbStyle} (${gpbRules.length} rules, ${gpbTargets.length} targets), #gcb-style ${!!ours} (${ourTargets.length} targets); overlaps ${overlaps.length}, GPB rules on our bar ${gpbOnOurs.length}; GPB ${window.__gpb.version}`
      );
    }
    const about = (value, want, tolerance) => Math.abs(value - want) <= tolerance;
    const pairs = [[BLACK, WHITE, 21], ["#767676", WHITE, 4.54], ["#777777", WHITE, 4.48], [RED, WHITE, 4], [BLUE, WHITE, 8.59], ["#8372fd", BLACK, 5.79]];
    const wrongPairs = pairs.filter(([a, b, want]) => !about(contrast(hexToRgb(a), hexToRgb(b)), want, 0.01));
    check(
      13,
      "WCAG contrast of known pairs (21, 4.54, 4.48, 4.0, 8.59, 5.79 for #8372fd on black)",
      !wrongPairs.length,
      pairs.map(([a, b]) => `${a}/${b} ${contrast(hexToRgb(a), hexToRgb(b)).toFixed(3)}`).join(", ")
    );
    const hazy = { theme: hexToRgb("#8372fd"), base: hexToRgb("#8372fd") };
    const stopsOf = (colours) => colours.map((c, i) => c === "theme" ? theme(`s${i + 1}`) : custom(`s${i + 1}`, c));
    const pickFor = (colours, region, ctx = hazy) => pickTextColour(gradientSamples({ version: SCHEMA_VERSION, gradient: colours.length > 1, textColour: "auto", stops: stopsOf(colours) }, region, ctx));
    const whole = { from: 0, to: 1 };
    const right = { from: 0.8, to: 1 };
    const fmt = (p) => `${p.colour} (black ${p.black.toFixed(2)}, white ${p.white.toFixed(2)})`;
    const solidHazy = pickFor(["#8372fd"], whole);
    const inertHazy = pickFor(["theme"], whole);
    check(
      13,
      "#8372fd → black, ≈ 5.8:1 (as a colour and as Hazy's own bar colour behind a solid theme stop)",
      solidHazy.colour === BLACK && about(solidHazy.black, 5.79, 0.01) && inertHazy.colour === BLACK && about(inertHazy.black, 5.79, 0.01),
      `${fmt(solidHazy)}; inert ${fmt(inertHazy)}`
    );
    const darkToLight = pickFor([BLACK, WHITE], right);
    const lightToDark = pickFor([WHITE, BLACK], right);
    check(
      13,
      "Dark-left / light-right gradient, text at the right → black; the reverse → white",
      darkToLight.colour === BLACK && lightToDark.colour === WHITE,
      `${fmt(darkToLight)}; reverse ${fmt(lightToDark)}`
    );
    const lightWithDark = [WHITE, "#fff8e1", WHITE, "#1a1a1a", WHITE];
    const darkStopRegion = { from: 0.55, to: 0.95 };
    const worstCase = pickFor(lightWithDark, darkStopRegion);
    const darkSamples = gradientSamples({ version: SCHEMA_VERSION, gradient: true, textColour: "auto", stops: stopsOf(lightWithDark) }, darkStopRegion, hazy);
    const meanLuminance = darkSamples.reduce((sum, sample) => sum + luminance(sample.rgb), 0) / darkSamples.length;
    const byAverage = (meanLuminance + 0.05) / 0.05 > 1.05 / (meanLuminance + 0.05) ? "black" : "white";
    check(
      13,
      "A light gradient with a dark stop inside the text region → white (the worst case, not an average)",
      worstCase.colour === WHITE && byAverage === "black",
      `${fmt(worstCase)}; an average luminance (${meanLuminance.toFixed(3)}) would have picked ${byAverage}`
    );
    const counted = gradientSamples({ version: SCHEMA_VERSION, gradient: true, textColour: "auto", stops: stopsOf([RED, GREEN, BLUE, WHITE, BLACK]) }, { from: 0.2, to: 0.8 }, hazy);
    const atStops = counted.filter((sample) => [0.25, 0.5, 0.75].includes(sample.t)).map((sample) => rgbToHex(sample.rgb.map(Math.round)));
    const midway = gradientSamples({ version: SCHEMA_VERSION, gradient: true, textColour: "auto", stops: stopsOf([BLACK, WHITE]) }, { from: 0.5, to: 0.5 }, hazy);
    check(
      13,
      "Samples: both edges + every stop inside + 8 in between; at a stop the sample is the stop's own colour, between stops plain sRGB interpolation",
      counted.length === 2 + 3 + SAMPLES_BETWEEN && counted[0].t === 0.2 && counted[counted.length - 1].t === 0.8 && atStops.join() === [GREEN, BLUE, WHITE].join() && midway.every((sample) => sample.rgb.every((v) => about(v, 127.5, 0.01))),
      `${counted.length} samples at ${counted.map((sample) => sample.t.toFixed(2)).join(", ")}; at the stops ${atStops.join(", ")}; black→white at 50 %: ${midway[0].rgb.map((v) => v.toFixed(1)).join(", ")}`
    );
    rootStyle.setProperty("--spice-button", PROBE, "important");
    const liveTheme = textContext().theme;
    restoreButton();
    check(
      13,
      "Theme stops are resolved from getComputedStyle(document.documentElement) at the time of the calculation",
      rgbToHex(liveTheme) === PROBE,
      `${rgbToHex(liveTheme)} with --spice-button ${PROBE}`
    );
    const hopeless = pickFor([BLACK, WHITE], whole);
    check(
      13,
      "Both contrasts low (black → white across the text) → still the better one (tie: black), and no warning",
      hopeless.colour === BLACK && Object.keys(hopeless).join() === "colour,black,white",
      `${fmt(hopeless)}; keys ${Object.keys(hopeless).join()}`
    );
    const textChecks = [
      "Text region measured from the icon's left edge to the text's right edge, at the right-hand end",
      "Auto / Black / White: the text span's and the icon's computed colours equal the chosen colour",
      "Spotify default leaves the text and icon colours unchanged and writes no --text-base"
    ];
    if (!bar) {
      textChecks.forEach((name) => skip(textChecks.indexOf(name) ? 14 : 12, name));
      const keptRegion = textRegion;
      try {
        setTextRegion({ from: 0.9, to: 0.95 });
        const kept2 = recalcTextColour();
        setTextRegion(null);
        const unseen = recalcTextColour();
        check(
          15,
          "Without the bar the last region is kept; before it has ever been seen, the whole width counts",
          kept2.region.from === 0.9 && kept2.region.to === 0.95 && kept2.measured && !kept2.barPresent && unseen.region.from === 0 && unseen.region.to === 1 && !unseen.measured,
          `kept ${JSON.stringify(kept2.region)}, never seen ${JSON.stringify(unseen.region)}`
        );
      } finally {
        setTextRegion(keptRegion);
        recalcTextColour();
      }
    } else if (gone()) textChecks.forEach((name) => skip(textChecks.indexOf(name) ? 14 : 12, name, BAR_GONE));
    else {
      const link = bar.querySelector(BAR_LINK);
      const span = link?.querySelector("span") ?? link;
      const icon = bar.querySelector(BAR_ICON);
      setTestSettings(false, [custom("s1", "#8372fd")]);
      const r = textResult.region;
      const box = bar.getBoundingClientRect();
      const width = bar.clientWidth || box.width;
      const left = box.left + bar.clientLeft;
      const iconFrom = (icon.getBoundingClientRect().left - left) / width;
      const linkTo = (link.getBoundingClientRect().right - left) / width;
      barCheck(
        12,
        textChecks[0],
        textResult.measured && about(r.from, iconFrom, 1e-3) && about(r.to, linkTo, 1e-3) && r.from < r.to && r.from > 0.5 && r.to <= 1,
        `${r.from.toFixed(3)}–${r.to.toFixed(3)} of ${width} px (icon ${iconFrom.toFixed(3)}, text ends ${linkTo.toFixed(3)})`
      );
      const shown = () => ({ text: computedHex(span, "color"), icon: toHex(getComputedStyle(icon).fill) });
      const cases = [["auto", "#202020", WHITE], ["auto", "#8372fd", BLACK], ["black", "#202020", BLACK], ["white", "#8372fd", WHITE]];
      const wrongText = cases.filter(([mode, colour, want]) => {
        setTestSettings(false, [custom("s1", colour)], mode);
        const got = shown();
        return got.text !== want || got.icon !== want || appliedTextColour() !== want;
      }).map(([mode, colour, want]) => `${mode} on ${colour}: expected ${want}`);
      const last = shown();
      barCheck(14, textChecks[1], !wrongText.length, wrongText.join("; ") || `${cases.length} cases; last: text ${last.text}, icon ${last.icon}`);
      setTestSettings(true, [custom("s1", "#202020"), custom("s2", "#303030")], "default");
      const spotify = barWithAndWithout(bar, () => JSON.stringify(shown()));
      barCheck(
        14,
        textChecks[2],
        spotify.ours === spotify.spotify && !styleText().includes("--text-base") && appliedTextColour() === null,
        `ours ${spotify.ours}, Spotify's ${spotify.spotify}`
      );
    }
    const runsAfter = async (action) => {
      const before = textRuns;
      await action();
      await sleep(TEXT_DELAY + 60);
      return textRuns - before;
    };
    setTestSettings(true, [custom("s1", RED), custom("s2", BLUE)]);
    const onSettings = await runsAfter(() => {
      settings.stops[0].color = GREEN;
      update({ rerender: false });
      settings.stops[0].color = RED;
      update({ rerender: false });
    });
    const onResize = await runsAfter(() => window.dispatchEvent(new Event("resize")));
    const customSong = await runsAfter(() => onThemeChange());
    setTestSettings(true, [theme("s1"), custom("s2", BLUE)]);
    const themeSong = await runsAfter(() => onThemeChange());
    const themeRoot = await runsAfter(async () => {
      rootStyle.setProperty("--spice-button", PROBE, "important");
      await tick();
    });
    const followedProbe = textResult.black === pickTextColour(gradientSamples(settings, textResult.region, textContext())).black;
    restoreButton();
    await sleep(TEXT_DELAY + 60);
    const registered = Spicetify.Player.eventListeners?.songchange;
    const aside = document.querySelector(PARENT);
    check(
      15,
      "Debounced recalculation on settings changes (two quick edits → one run) and on window resize",
      onSettings === 1 && onResize === 1,
      `settings ${onSettings} run(s), resize ${onResize}`
    );
    check(
      15,
      "Song and :root colour changes recalculate only while a theme-colour stop is used",
      customSong === 0 && themeSong === 1 && themeRoot >= 1 && followedProbe && (!registered || registered.includes(onThemeChange)),
      `custom only ${customSong}, theme stop ${themeSong}, :root change ${themeRoot}; songchange listener ${registered ? registered.includes(onThemeChange) ? "registered" : "MISSING" : "not inspectable"}`
    );
    check(
      15,
      "The now-playing aside is watched for the bar appearing",
      !aside || watchedAside === aside && !!asideObserver,
      aside ? `watching ${watchedAside === aside ? "the current aside" : "a stale aside"}` : "no aside on the page; waiting for it"
    );
    const st = window.__gcb.status().textColour;
    const statusKeys = ["mode", "colour", "contrast", "region", "barPresent"];
    check(
      17,
      "status() reports the text colour as plain values: mode, chosen colour, worst-case contrast, region fractions, bar present; no warning",
      !!st && statusKeys.every((key) => key in st) && !("warning" in st) && st.mode === settings.textColour && st.colour === textResult.colour && typeof st.contrast === "number" && typeof st.region?.from === "number" && st.barPresent === !!bar,
      JSON.stringify(st)
    );
    setSettings(defaultSettings());
    update();
    const listenersBefore = songchangeCount();
    window.__gcb.openSettings();
    let m = modal;
    check(5, "Settings open with __gcb.openSettings()", m?.root.isConnected, "");
    if (!m) return;
    const stillOpen = (after) => {
      const open = m.root.isConnected && modal === m;
      check(5, `Settings still open after ${after}`, open, open ? "" : "modal closed itself");
      if (!open) {
        if (modal) closeModal(modal);
        openModal();
        m = modal;
      }
    };
    const dots = () => [...m.stopsRow.querySelectorAll(".gcb-stop")];
    const ringed = () => dots().filter((el) => el.classList.contains("gcb-selected"));
    const selectionIs = (id) => {
      const stop = findStop(id);
      const hex = stop && resolveStop(stop);
      return !!stop && selectedId === id && ringed().length === 1 && ringed()[0].dataset.id === id && m.hex.value === hex && m.rgb.map((f) => f.value).join() === hexToRgb(hex).join();
    };
    const selection = () => `selected ${selectedId}, ring on ${ringed().map((el) => el.dataset.id).join() || "none"}, hex "${m.hex.value}", stops ${settings.stops.map((s) => s.id).join()}`;
    const click = (el) => el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
    check(
      5,
      "On open the first dot is selected and the picker shows its colour",
      selectionIs(settings.stops[0].id) && m.hex.value !== "",
      selection()
    );
    const switchNode = m.switchButton;
    const switchState = () => `${settings.stops.map((s) => `${s.id}:${s.kind}${s.color ? ` ${s.color}` : ""}`).join(", ")}; gradient ${settings.gradient}, aria-checked ${switchNode.getAttribute("aria-checked")}, disabled ${switchNode.disabled}, focus .${document.activeElement?.className}`;
    check(
      5,
      "One stop → switch enabled and off",
      settings.stops.length === 1 && !switchNode.disabled && switchNode.getAttribute("aria-checked") === "false" && !settings.gradient,
      switchState()
    );
    const onlyStop = { ...settings.stops[0] };
    switchNode.focus();
    click(switchNode);
    await sleep(20);
    check(
      5,
      "Switch on with one colour → a copy of it after it (theme stays theme), gradient on, the new dot selected, focus on the switch",
      settings.stops.length === 2 && settings.gradient && settings.stops[0].id === onlyStop.id && settings.stops[1].kind === onlyStop.kind && selectionIs(settings.stops[1].id) && document.activeElement === switchNode && m.switchButton === switchNode && switchNode.getAttribute("aria-checked") === "true",
      `${switchState()}; ${selection()}`
    );
    stillOpen("switching the gradient on with one colour");
    click(m.switchButton);
    check(
      5,
      "Switch off → both stops kept, colour 2 dimmed",
      settings.stops.length === 2 && !settings.gradient && dots()[1]?.classList.contains("gcb-unused"),
      switchState()
    );
    click(m.switchButton);
    const ownOrTheme = (c) => c.startsWith("gcb-") || THEME_CLASSES.includes(c) || THEME_STATES.includes(c);
    const foreign = [m.root, ...m.root.querySelectorAll("*")].filter(
      (el) => el.id && !el.id.startsWith("gcb-") || [...el.classList].some((c) => !ownOrTheme(c))
    );
    check(
      5,
      "Every id and class in the settings starts with gcb-",
      !foreign.length,
      foreign.map((el) => `${el.tagName.toLowerCase()}#${el.id}.${[...el.classList].join(".")}`).join(", ") || "all prefixed"
    );
    const hazyHooks = m.root.querySelectorAll("#color-input, .slider, .toggle, .toggleWrapper, select");
    check(
      5,
      "Settings use none of Hazy's global hooks (#color-input, .slider, .toggle, .toggleWrapper, select)",
      !hazyHooks.length,
      `${hazyHooks.length} found`
    );
    const ownBar = [...document.querySelectorAll(`${SELECTOR}, ${UNSCOPED}`)].filter((el) => m.root.contains(el));
    check(7, "The preview strip never matches the bar's selector", !ownBar.length, `${ownBar.length} matches inside the settings`);
    const help = m.help;
    const helpLines = help.innerHTML.split(/<br\s*\/?>/).map((line) => line.trim());
    check(
      5,
      "Help text is the last element, after the action row, in its lines in order",
      helpLines.length === HELP_LINES.length && helpLines.every((line, i) => line === HELP_LINES[i]) && m.root.lastElementChild === help && m.actions.compareDocumentPosition(help) & Node.DOCUMENT_POSITION_FOLLOWING,
      `last child .${m.root.lastElementChild?.className}, text "${help.innerText ?? help.textContent}"`
    );
    check(
      5,
      "Picker is an inline panel between the dots and the Reset row, not a popover",
      m.picker.parentElement === m.root && m.picker.previousElementSibling === m.dotsLine && m.picker.nextElementSibling === m.actions && !m.picker.hidden && getComputedStyle(m.picker).position === "static",
      `after .${m.picker.previousElementSibling?.className}, before .${m.picker.nextElementSibling?.className}`
    );
    const tabOrder = [...m.dotsLine.querySelectorAll("button")].filter((el) => el.tabIndex >= 0);
    const tabNames = tabOrder.map((el) => el.classList.contains("gcb-stop") ? "dot" : el === m.minusButton ? "−" : el === m.plusButton ? "+" : el.className);
    check(
      5,
      "−|+ stepper: a group 'Colours' right after the dots, − then +, labelled, not draggable; tab order dots, −, +",
      m.stepper?.getAttribute("role") === "group" && m.stepper.getAttribute("aria-label") === "Colours" && !m.stopsRow.contains(m.stepper) && m.stopsRow.nextElementSibling === m.stepper && [...m.stepper.querySelectorAll("button")].every((b, i) => b === [m.minusButton, m.plusButton][i] && !b.draggable) && m.minusButton.getAttribute("aria-label") === REMOVE_LABEL && m.plusButton.getAttribute("aria-label") === ADD_LABEL && tabNames.join() === [...dots().map(() => "dot"), "−", "+"].join(),
      `tab order ${tabNames.join(", ")}`
    );
    const menuShown = () => !m.menu.hidden && popover?.el === m.menu && m.root.contains(m.menu);
    const rightClick = (el) => {
      const r = el.getBoundingClientRect();
      const at2 = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: at2.x, clientY: at2.y }));
      return at2;
    };
    const press = (el, key, init = {}) => el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }));
    const reachable = (el, scroll = true) => {
      if (scroll) el.scrollIntoView({ block: "nearest", behavior: "instant" });
      const r = el.getBoundingClientRect();
      return r.width > 0 && el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    };
    await sleep(350);
    const titleBar = [...(m.root.closest(".GenericModal") ?? document.body).querySelectorAll("*")].find(
      (el) => !el.contains(m.root) && !m.root.contains(el) && el.textContent.trim() === TITLE
    );
    const titleGap = titleBar ? m.gradientRow.getBoundingClientRect().top - titleBar.getBoundingClientRect().bottom : NaN;
    const helpGap = help.getBoundingClientRect().top - m.actions.getBoundingClientRect().bottom;
    check(
      5,
      "Spacing: title bar → Gradient row and action row → help text are both ≥ 16 px",
      titleGap >= 16 && helpGap >= 16,
      `title gap ${titleBar ? `${Math.round(titleGap)} px` : "title bar not found"}, help gap ${Math.round(helpGap)} px`
    );
    const rowRect = m.actions.getBoundingClientRect();
    const resetRect = m.resetButton.getBoundingClientRect();
    const centreX = (r) => r.left + r.width / 2;
    const centreY = (r) => r.top + r.height / 2;
    check(
      5,
      "Reset alone in the action row, centred (±1 px)",
      m.actions.children.length === 1 && Math.abs(centreX(resetRect) - centreX(rowRect)) <= 1,
      `Reset's centre ${(centreX(resetRect) - centreX(rowRect)).toFixed(1)} px from the row's`
    );
    const lastDot = dots()[dots().length - 1];
    const dotRect = lastDot.getBoundingClientRect();
    const stepperRect = m.stepper.getBoundingClientRect();
    const stepperGap = stepperRect.left - dotRect.right;
    check(
      5,
      `Stepper right after the last dot on the same line (${STOP_GAP} px), a dot's height, both halves hit-test to themselves`,
      Math.abs(centreY(stepperRect) - centreY(dotRect)) <= 2 && Math.abs(stepperGap - STOP_GAP) <= 1 && Math.abs(stepperRect.height - dotRect.height) <= 1 && reachable(m.minusButton, false) && reachable(m.plusButton, false),
      `gap ${stepperGap.toFixed(1)} px, stepper ${stepperRect.width.toFixed(1)}×${stepperRect.height.toFixed(1)}`
    );
    const dialog = m.root.closest(".GenericModal");
    const scroller = m.root.closest(".spicetify-popup-content");
    const scrollBefore = scroller?.scrollTop ?? 0;
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
    const bottomGap = dialog ? dialog.getBoundingClientRect().bottom - help.getBoundingClientRect().bottom : NaN;
    const sideGap = dialog ? m.root.getBoundingClientRect().left - dialog.getBoundingClientRect().left : NaN;
    if (scroller) scroller.scrollTop = scrollBefore;
    check(
      5,
      "Space below the help text matches the sides (≤ 4 px)",
      Math.abs(bottomGap - sideGap) <= 4,
      dialog ? `bottom ${bottomGap.toFixed(1)} px, side ${sideGap.toFixed(1)} px` : "dialog (.GenericModal) not found"
    );
    const cursor = rightClick(dots()[1]);
    const mr = m.menu.getBoundingClientRect();
    const near = (a, b) => Math.abs(a - b) < 1.5;
    const atCursor = (near(mr.left, cursor.x) || near(mr.right, cursor.x)) && (near(mr.top, cursor.y) || near(mr.bottom, cursor.y));
    check(
      5,
      "Right-click on a dot opens the menu inside the settings, at the cursor, both items reachable",
      menuShown() && atCursor && reachable(m.duplicateItem, false) && reachable(m.removeItem, false),
      `shown ${menuShown()}, menu ${Math.round(mr.left)},${Math.round(mr.top)}, cursor ${Math.round(cursor.x)},${Math.round(cursor.y)}`
    );
    m.removeItem.click();
    await sleep(20);
    stillOpen("Remove in the dot menu");
    check(
      5,
      "Remove down to one stop → gradient off, switch off but enabled, menu closed, the remaining dot selected",
      settings.stops.length === 1 && !settings.gradient && m.switchButton.getAttribute("aria-checked") === "false" && !m.switchButton.disabled && !menuShown() && selectionIs(settings.stops[0].id),
      `${settings.stops.length} stop(s), gradient ${settings.gradient}; ${selection()}`
    );
    rightClick(dots()[0]);
    check(
      5,
      "One stop → Remove disabled, Duplicate enabled",
      m.removeItem.disabled && !m.duplicateItem.disabled,
      `remove disabled ${m.removeItem.disabled}, duplicate disabled ${m.duplicateItem.disabled}`
    );
    m.duplicateItem.click();
    await sleep(20);
    stillOpen("Duplicate in the dot menu");
    check(
      5,
      "Duplicate from one stop → an identical copy after it, gradient on, the copy selected",
      settings.stops.length === 2 && settings.gradient && settings.stops[1].kind === settings.stops[0].kind && selectionIs(settings.stops[1].id),
      JSON.stringify(settings.stops)
    );
    setTestSettings(true, [theme("s1"), custom("s2", RED)]);
    rightClick(dots()[0]);
    m.duplicateItem.click();
    await sleep(20);
    check(
      4,
      "Duplicating a theme stop inserts a theme stop directly after it",
      settings.stops.map((s) => `${s.id}:${s.kind}`).join() === "s1:theme,s3:theme,s2:custom",
      settings.stops.map((s) => `${s.id}:${s.kind}`).join()
    );
    dots()[0].focus();
    press(dots()[0], "F10", { shiftKey: true });
    const firstFocused = menuShown() && document.activeElement === m.duplicateItem;
    press(document.activeElement, "ArrowDown");
    const secondFocused = document.activeElement === m.removeItem;
    press(document.activeElement, "Escape");
    check(
      5,
      "Keyboard: Shift+F10 opens the menu, arrows move, Escape closes and refocuses the dot",
      firstFocused && secondFocused && !menuShown() && document.activeElement === dots()[0],
      `first ${firstFocused}, arrow ${secondFocused}, closed ${!menuShown()}, focus ${document.activeElement?.className}`
    );
    stillOpen("Escape in the dot menu");
    const plusNode = m.plusButton;
    plusNode.focus();
    for (let i = 0; i < MAX_STOPS + 2 && !m.plusButton.disabled; i++) click(m.plusButton);
    await sleep(20);
    stillOpen("+ up to eight colours");
    check(
      5,
      "+ adds up to 8 stops, then is disabled ('Up to 8 colours') and focus moves to the selected dot",
      settings.stops.length === MAX_STOPS && m.plusButton.disabled && m.plusButton.title === ADD_FULL_LABEL && m.plusButton === plusNode && document.activeElement === dotEl(selectedId),
      `${settings.stops.length} stops, disabled ${m.plusButton.disabled}, title "${m.plusButton.title}"`
    );
    setTestSettings(true, [custom("s1", RED), custom("s2", GREEN), custom("s3", BLUE)]);
    selectStop("s2");
    m.minusButton.focus();
    click(m.minusButton);
    await sleep(20);
    check(
      5,
      "− removes the selected dot; the one now in its place is selected; focus stays on −",
      settings.stops.map((s) => s.id).join() === "s1,s3" && selectionIs("s3") && document.activeElement === m.minusButton,
      selection()
    );
    stillOpen("−");
    const frame = () => new Promise((r) => (requestAnimationFrame(() => r()), setTimeout(r, 100)));
    const pointer = (el, type, fx, fy) => {
      const r = el.getBoundingClientRect();
      el.dispatchEvent(new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
        pointerId: 1,
        pointerType: "mouse",
        isPrimary: true,
        button: type === "pointermove" ? -1 : 0,
        buttons: type === "pointerup" ? 0 : 1,
        clientX: r.left + r.width * fx,
        clientY: r.top + r.height * fy
      }));
    };
    setTestSettings(true, [theme("s1"), custom("s2", RED), custom("s3", BLUE)]);
    const themeDot = dots()[0];
    const rowBefore = dots();
    const inPlace = (hex) => dots().every((el, i) => el === rowBefore[i] && el.isConnected) && computedHex(themeDot, "backgroundColor") === hex && styleText().includes(hex) && selectedId === themeDot.dataset.id;
    const state = () => `${JSON.stringify(settings.stops[0])}, dot ${computedHex(themeDot, "backgroundColor")}, selected ${selectedId}`;
    selectStop("s2");
    click(themeDot);
    check(
      5,
      "Clicking the theme dot shows it in the picker; 'Following theme colour' disabled",
      selectionIs("s1") && m.useThemeButton.disabled && m.useThemeButton.textContent === THEME_LABELS.on,
      selection()
    );
    const opacityControls = [...m.root.querySelectorAll("button, input")].filter((el) => /transparen|opacity|alpha/i.test(`${el.className} ${el.textContent} ${el.title} ${el.getAttribute("aria-label") ?? ""}`));
    check(
      4,
      "No 'Make transparent' control (or any other transparency or opacity control) in the settings",
      !opacityControls.length && !m.root.querySelector(".gcb-use-transparent") && m.picker.querySelectorAll(".gcb-controls > .gcb-button").length === 1,
      opacityControls.map((el) => `${el.tagName.toLowerCase()}.${el.className} "${el.textContent}"`).join(", ") || "none"
    );
    const sr = m.sv.getBoundingClientRect();
    const cr = m.picker.querySelector(".gcb-controls").getBoundingClientRect();
    check(
      5,
      `Picker columns side by side (needs ≥ ${PICKER_COLUMNS_MIN} px of content)`,
      cr.left >= sr.right && Math.abs(cr.top - sr.top) < 1,
      `content ${Math.round(m.picker.getBoundingClientRect().width)} px`
    );
    const pickerControls = {
      "SV square": m.sv,
      "hue slider": m.hue,
      R: m.rgb[0],
      G: m.rgb[1],
      B: m.rgb[2],
      "hex field": m.hex,
      "hex copy button": m.hexCopy,
      "theme button": m.useThemeButton,
      ...m.eyedropper ? { eyedropper: m.eyedropper } : {}
    };
    const unreachable = Object.entries(pickerControls).filter(([, el]) => !reachable(el)).map(([name]) => name);
    check(
      5,
      "Every picker control is reachable (scrolled into view, its centre hit-tests to it)",
      !unreachable.length,
      unreachable.length ? `not reachable: ${unreachable.join(", ")}` : `${Object.keys(pickerControls).length} controls`
    );
    rootStyle.setProperty("--spice-button", PROBE, "important");
    await tick();
    const swatch = computedHex(themeDot, "backgroundColor");
    const pickerSeen = m.hex.value;
    restoreButton();
    await tick();
    check(
      4,
      "Theme dot and picker follow a runtime --spice-button change",
      swatch === PROBE && pickerSeen === PROBE,
      `dot ${swatch}, picker ${pickerSeen}`
    );
    pointer(m.sv, "pointerdown", 0.9, 0.1);
    pointer(m.sv, "pointermove", 0.5, 0.5);
    await frame();
    const svExpected = hsvToHex({ h: pickerHsv.h, s: 0.5, v: 0.5 });
    pointer(m.sv, "pointerup", 0.5, 0.5);
    check(
      5,
      "Dragging in the square: theme stop → custom, live, dot updated in place, bar CSS follows",
      settings.stops[0].kind === "custom" && settings.stops[0].color === svExpected && inPlace(svExpected),
      `expected ${svExpected}; ${state()}`
    );
    pointer(m.hue, "pointerdown", 1 / 3, 0.5);
    pointer(m.hue, "pointerup", 1 / 3, 0.5);
    check(5, "Dragging the hue bar to 120° → #408040 everywhere", settings.stops[0].color === "#408040" && inPlace("#408040") && m.hex.value === "#408040" && m.rgb.map((f) => f.value).join() === "64,128,64", state());
    [10, 20, 30].forEach((n, i) => m.rgb[i].value = String(n));
    m.rgb[2].dispatchEvent(new Event("input", { bubbles: true }));
    check(5, "R/G/B fields 10/20/30 → #0a141e everywhere", settings.stops[0].color === "#0a141e" && inPlace("#0a141e"), state());
    const typeHex = (value) => {
      m.hex.value = value;
      m.hex.dispatchEvent(new Event("input", { bubbles: true }));
    };
    typeHex("ABCDEF");
    const afterPlain = settings.stops[0].color;
    typeHex("#0f0");
    check(5, "Hex field accepts rrggbb and #rgb, case-insensitive", afterPlain === "#abcdef" && settings.stops[0].color === "#00ff00" && inPlace("#00ff00"), `${afterPlain}; ${state()}`);
    typeHex("#zz12");
    check(
      5,
      "Invalid hex is flagged and ignored",
      m.hex.getAttribute("aria-invalid") === "true" && settings.stops[0].color === "#00ff00",
      `aria-invalid ${m.hex.getAttribute("aria-invalid")}, colour ${settings.stops[0].color}`
    );
    m.hex.dispatchEvent(new Event("change", { bubbles: true }));
    stillOpen("editing the colour");
    check(
      5,
      "Custom stop → 'Use theme colour' enabled",
      !m.useThemeButton.disabled && m.useThemeButton.textContent === THEME_LABELS.off,
      m.useThemeButton.textContent
    );
    m.useThemeButton.focus();
    m.useThemeButton.click();
    await sleep(20);
    check(
      4,
      "'Use theme colour' → a theme stop, dot updated in place, button disabled, focus on the hex field; CSS has var(--spice-button …)",
      settings.stops[0].kind === "theme" && !("color" in settings.stops[0]) && dots()[0] === themeDot && m.useThemeButton.disabled && m.useThemeButton.textContent === THEME_LABELS.on && document.activeElement === m.hex && styleText().includes(THEME_COLOUR),
      JSON.stringify(settings.stops[0])
    );
    stillOpen("'Use theme colour'");
    {
      const realSources2 = { ...clipboardSources };
      let copied = null;
      try {
        clipboardSources.api = () => ({ copy: async (text) => copied = text });
        setTestSettings(true, [custom("s1", RED), custom("s2", GREEN), theme("s3")]);
        selectStop("s2");
        m.hexCopy.click();
        await sleep(20);
        const first = copied;
        selectStop("s3");
        m.hexCopy.click();
        await sleep(20);
        check(
          5,
          "Hex copy button copies the selected #rrggbb (a theme stop's: the resolved theme colour) and announces it",
          first === GREEN && copied === themeHex() && m.announce.textContent === "Hex code copied",
          `copied ${first}, then ${copied}`
        );
      } finally {
        Object.assign(clipboardSources, realSources2);
      }
    }
    setTestSettings(true, [custom("s1", RED), custom("s2", GREEN), custom("s3", BLUE)]);
    selectStop("s3");
    const stopEls = m.stopsRow.querySelectorAll(".gcb-stop");
    const dt = new DataTransfer();
    stopEls[0].dispatchEvent(new DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: dt }));
    const lastRect = stopEls[2].getBoundingClientRect();
    const at = { clientX: lastRect.right + 4, clientY: lastRect.top + lastRect.height / 2 };
    m.stopsRow.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt, ...at }));
    m.stopsRow.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt, ...at }));
    const dragged = settings.stops.map((s) => s.id).join();
    click(dots()[0]);
    check(
      5,
      "Dragging stop 1 past the last moves it to the end; a click straight after doesn't change the selection",
      dragged === "s2,s3,s1" && selectionIs("s3"),
      `order ${dragged}; ${selection()}`
    );
    setTestSettings(true, [custom("s1", RED), custom("s2", GREEN), custom("s3", BLUE)]);
    selectStop("s2");
    const stopOrder = () => settings.stops.map((s) => s.id).join();
    dotEl("s1").focus();
    press(dotEl("s1"), "ArrowRight", { altKey: true });
    const afterRight = stopOrder();
    press(dotEl("s1"), "End", { altKey: true });
    check(
      5,
      "Alt+→ and Alt+End move the focused dot; focus kept, selection unchanged, announced",
      afterRight === "s2,s1,s3" && stopOrder() === "s2,s3,s1" && document.activeElement === dotEl("s1") && selectionIs("s2") && m.announce.textContent === "Moved to position 3 of 3",
      `${afterRight} → ${stopOrder()}, announced "${m.announce.textContent}"`
    );
    stillOpen("Alt+arrow keys on a dot");
    dotEl("s3").focus();
    const deleteKept = press(dotEl("s3"), "Delete");
    check(
      5,
      "Delete on a focused dot removes it (key consumed), announced",
      stopOrder() === "s2,s1" && !deleteKept && m.announce.textContent === "Colour removed, 2 left",
      `${stopOrder()}`
    );
    stillOpen("Delete on a dot");
    const realClick = (el) => {
      const r = el.getBoundingClientRect();
      const init = {
        bubbles: true,
        cancelable: true,
        composed: true,
        button: 0,
        detail: 1,
        clientX: r.left + r.width / 2,
        clientY: r.top + r.height / 2
      };
      const ptr = { pointerId: 1, pointerType: "mouse", isPrimary: true };
      el.dispatchEvent(new PointerEvent("pointerdown", { ...init, ...ptr, buttons: 1 }));
      el.dispatchEvent(new MouseEvent("mousedown", { ...init, buttons: 1 }));
      el.dispatchEvent(new PointerEvent("pointerup", { ...init, ...ptr, buttons: 0 }));
      el.dispatchEvent(new MouseEvent("mouseup", init));
      el.dispatchEvent(new MouseEvent("click", init));
    };
    const resetBtn = m.resetButton;
    const isArmed = () => resetBtn.classList.contains("gcb-armed") && m.resetLabel.textContent === RESET_CONFIRM_LABEL;
    const isIdle = () => !resetBtn.classList.contains("gcb-armed") && m.resetLabel.textContent === "Reset";
    const beforeReset = JSON.stringify(settings);
    const idleWidth = resetBtn.getBoundingClientRect().width;
    realClick(resetBtn);
    check(
      5,
      "First click on Reset doesn't reset; 'Confirm reset?', same width",
      JSON.stringify(settings) === beforeReset && isArmed() && Math.abs(resetBtn.getBoundingClientRect().width - idleWidth) <= 1,
      m.resetLabel.textContent
    );
    press(resetBtn, "Escape");
    check(5, "Escape disarms Reset without resetting", isIdle() && JSON.stringify(settings) === beforeReset, m.resetLabel.textContent);
    stillOpen("Escape on an armed Reset");
    realClick(resetBtn);
    realClick(resetBtn);
    await sleep(TEXT_DELAY + 60);
    check(
      5,
      "Second click on Reset → defaults (no background rule, Auto text), the first dot selected, the same button reads 'Reset'",
      JSON.stringify(settings) === JSON.stringify(defaultSettings()) && !styleText().includes("background-image") && styleText() === buildCss(settings, appliedTextColour()) && settings.textColour === "auto" && m.textButtons[0].getAttribute("aria-checked") === "true" && selectionIs(settings.stops[0].id) && m.resetButton === resetBtn && isIdle(),
      `${JSON.stringify(settings)}; ${styleText().replace(/\s+/g, " ")}`
    );
    stillOpen("Reset");
    const textRowNodes = [...m.textButtons];
    const textState = () => `mode ${settings.textColour}, checked ${m.textButtons.filter((b) => b.getAttribute("aria-checked") === "true").map((b) => b.dataset.mode).join() || "none"}, tabindex ${m.textButtons.map((b) => b.tabIndex).join()}, focus ${document.activeElement?.dataset?.mode ?? document.activeElement?.className}`;
    const textShows = (mode) => settings.textColour === mode && m.textButtons.every((b, i) => b === textRowNodes[i] && b.isConnected && b.getAttribute("aria-checked") === "true" === (b.dataset.mode === mode) && b.tabIndex === (b.dataset.mode === mode ? 0 : -1));
    check(
      11,
      "Text colour row between the Gradient row and the Presets row: a radiogroup of Auto, Black, White, Spotify default; no <select>",
      m.gradientRow.nextElementSibling === m.text && m.text.nextElementSibling === m.hover && m.hover.nextElementSibling === m.presets && m.textModes.getAttribute("role") === "radiogroup" && m.textModes.getAttribute("aria-labelledby") === "gcb-text-label" && m.textButtons.map((b) => b.textContent).join() === "Auto,Black,White,Spotify default" && m.textButtons.every((b) => b.tagName === "BUTTON" && b.getAttribute("role") === "radio") && !m.root.querySelector("select") && m.textButtons.every((b) => reachable(b)),
      textState()
    );
    setTestSettings(true, [custom("s1", BLACK), custom("s2", WHITE)]);
    const hintProblems = [];
    const ourWarnings = [];
    const warn = console.warn;
    console.warn = (...args) => String(args[0]).startsWith("[gcb]") ? ourWarnings.push(args.join(" ")) : warn(...args);
    try {
      for (const [i, mode] of TEXT_MODES.entries()) {
        realClick(m.textButtons[i]);
        recalcTextColour({ region: { from: 0, to: 1 } });
        window.__gcb.status();
        const extra = [...m.text.children].filter((el) => el !== m.textLabel && el !== m.textModes);
        const hintLike = m.root.querySelector(".gcb-text-hint, .gcb-warning") ?? m.text.querySelector('[id$="-hint"], [aria-describedby]') ?? (m.text.nextElementSibling === m.hover ? null : m.text.nextElementSibling);
        const words = /\d(\.\d)?:1\b|4\.5|contrast|readab|warning/i.exec(m.text.textContent);
        const gap = m.hover.getBoundingClientRect().top - m.text.getBoundingClientRect().bottom;
        const rowGap2 = parseFloat(getComputedStyle(m.root).rowGap);
        if (!textShows(mode) || extra.length || hintLike || words || Math.abs(gap - rowGap2) > 0.5)
          hintProblems.push(`${mode}: ${extra.length} extra element(s), ${hintLike ? `.${hintLike.className}` : "no hint element"}, ${words ? `"${words[0]}"` : "no contrast text"}, gap ${gap.toFixed(1)} px (modal gap ${rowGap2} px)`);
      }
    } finally {
      console.warn = warn;
    }
    recalcTextColour();
    check(
      11,
      "No hint or warning under the Text colour row in any of the four modes, nothing logged; the Presets row follows at the modal's normal gap",
      !hintProblems.length && !ourWarnings.length,
      [...hintProblems, ...ourWarnings].join("; ") || `${TEXT_MODES.join(", ")}: no hint, ${m.text.children.length} children (label, radiogroup)`
    );
    setTestSettings(true, [custom("s1", RED), custom("s2", BLUE)]);
    realClick(m.textButtons[2]);
    const whiteCss = styleText();
    const previewWhite = toHex(getComputedStyle(m.previewLabel).color);
    check(
      11,
      "Clicking White applies it live: --text-base and --essential-base #ffffff in the bar's rule, the preview label white, the row updated in place",
      textShows("white") && whiteCss.includes("--text-base: #ffffff;") && whiteCss.includes("--essential-base: #ffffff;") && previewWhite === WHITE && toHex(getComputedStyle(m.previewIcon).fill) === WHITE,
      `${textState()}; preview ${previewWhite}`
    );
    realClick(m.textButtons[3]);
    check(
      11,
      "Spotify default writes no text colour; the preview shows Spotify's own",
      textShows("default") && !styleText().includes("--text-base") && toHex(getComputedStyle(m.previewLabel).color) === spotifyTextColour(),
      `${textState()}; preview ${toHex(getComputedStyle(m.previewLabel).color)}, Spotify's ${spotifyTextColour()}`
    );
    m.textButtons[3].focus();
    const textKeys = [];
    for (const [key, expected] of [["Home", "auto"], ["ArrowRight", "black"], ["End", "default"], ["ArrowRight", "auto"]]) {
      press(document.activeElement, key);
      const ok = textShows(expected) && document.activeElement === m.textButtons[TEXT_MODES.indexOf(expected)];
      textKeys.push(`${key} → ${settings.textColour}${ok ? "" : ` (expected ${expected} focused)`}`);
    }
    const altText = press(document.activeElement, "ArrowRight", { altKey: true });
    textKeys.push(`Alt+→ → ${settings.textColour}${settings.textColour === "auto" && altText ? "" : " (expected no change)"}`);
    check(
      11,
      "Keyboard: Home, →, End and → (wrapping) change the text colour and move focus; Alt+→ doesn't",
      !textKeys.some((step) => step.includes("expected")),
      textKeys.join(", ")
    );
    stillOpen("changing the text colour");
    await checkHoverRow(check, m, { realClick, press, saveDelay: SAVE_DELAY });
    stillOpen("changing the hover effect");
    realClick(m.textButtons[1]);
    await sleep(SAVE_DELAY + 100);
    const storedText = JSON.parse(Spicetify.LocalStorage.get(settingsKey()) ?? "{}").textColour;
    check(11, "The chosen text colour is saved", storedText === "black", `stored ${storedText}`);
    realClick(m.textButtons[0]);
    const fillProblems = [];
    await withoutTransitions(m.textButtons, async () => {
      for (const probe of ["#123456", "#ffe680"]) {
        rootStyle.setProperty("--spice-button", probe, "important");
        await sleep(250);
        const checked = m.textButtons.find((b) => b.getAttribute("aria-checked") === "true");
        if (themed(checked)) continue;
        const fill = parseRgb(getComputedStyle(checked).backgroundColor);
        const label = parseRgb(getComputedStyle(checked).color);
        const want = hexToRgb(probe);
        const ratio = label ? contrast(label, want) : 0;
        if (!fill || !fill.every((v, i) => Math.abs(v - want[i]) <= 1) || ratio < 4.5)
          fillProblems.push(`${probe}: fill ${getComputedStyle(checked).backgroundColor}, label ${getComputedStyle(checked).color} (${ratio.toFixed(2)}:1)`);
      }
    });
    restoreButton();
    await sleep(250);
    check(
      11,
      "The checked text colour button is filled with a runtime --spice-button; its label reaches 4.5:1 on a dark and a light probe",
      !fillProblems.length,
      fillProblems.join("; ") || (themed(m.textButtons[0]) ? "styled by the theme (#33)" : "both probes fine")
    );
    const gcbWarnings = (fn) => {
      const original = console.warn;
      let count = 0;
      console.warn = (...args) => String(args[0]).startsWith("[gcb]") ? count++ : original(...args);
      try {
        return [fn(), count];
      } finally {
        console.warn = original;
      }
    };
    const presetsJson = (list) => JSON.stringify({ version: PRESETS_VERSION, presets: list });
    const own = (id, name, sets) => ({ id, name, settings: sets });
    const sampleA = { gradient: true, textColour: "white", stops: [theme("s1"), custom("s2", RED)] };
    const sampleB = { gradient: false, textColour: "default", stops: [custom("s1", BLUE)] };
    const names = (list) => list.map((p) => p.name).join(", ");
    setPresets([own("p1", "One", sampleA), own("p2", "Two", sampleB)]);
    savePresets();
    const [reloadedPresets, reloadWarnings] = gcbWarnings(() => loadPresets());
    check(
      29,
      "Presets store: save → load round-trip in gcb:presets (theme and custom stops, gradient, text colour); gcb:settings untouched",
      JSON.stringify(reloadedPresets) === JSON.stringify(presets) && !reloadWarnings && PRESETS_KEY === "gcb:presets" && JSON.parse(Spicetify.LocalStorage.get(presetsKey())).version === PRESETS_VERSION,
      `${names(reloadedPresets)}; ${reloadWarnings} warning(s); ${Spicetify.LocalStorage.get(presetsKey()).length} characters`
    );
    const [kept, dropWarnings] = gcbWarnings(() => loadPresets(presetsJson([
      own("p1", "  Good  ", sampleA),
      own("p2", "Bad hex", { ...sampleA, stops: [custom("s1", "#12345")] }),
      own("p3", "   ", sampleB),
      own("p4", "x".repeat(PRESET_NAME_MAX + 1), sampleB),
      own("p5", "Bad text colour", { ...sampleB, textColour: "grey" }),
      { id: "p6", name: "No settings" },
      own("p1", "Same id", sampleB),
      own("p7", "good", sampleB)
    ])));
    check(
      29,
      "Invalid presets are dropped with one [gcb] warning; names trimmed; a name clash gets ' (2)'",
      names(kept) === "Good, good (2)" && dropWarnings === 1,
      `kept ${names(kept)}; ${dropWarnings} warning(s)`
    );
    const corrupt = ["{nope", JSON.stringify({ version: 2, presets: [] }), JSON.stringify([1, 2]), JSON.stringify({ version: 1 })].map((raw2) => gcbWarnings(() => loadPresets(raw2)));
    check(
      29,
      "A corrupt or unknown gcb:presets gives an empty list and one warning",
      corrupt.every(([list, warnings]) => list.length === 0 && warnings === 1),
      corrupt.map(([list, warnings]) => `${list.length} presets/${warnings} warning(s)`).join(", ")
    );
    const [capped, capWarnings] = gcbWarnings(
      () => loadPresets(presetsJson(Array.from({ length: MAX_PRESETS + 2 }, (_, i) => own(`p${i + 1}`, `Mine ${i + 1}`, sampleB))))
    );
    setPresets([own("p1", "Mine", sampleB)]);
    const clashes = [uniqueName("Mine"), uniqueName("fairy"), uniqueName(" Spaced "), uniqueName("y".repeat(30))];
    setPresets([own("p1", "y".repeat(PRESET_NAME_MAX), sampleB)]);
    const longClash = uniqueName("y".repeat(PRESET_NAME_MAX));
    check(
      29,
      `At most ${MAX_PRESETS} presets load; names are unique (built-ins included, any case), trimmed and ≤ ${PRESET_NAME_MAX} characters`,
      capped.length === MAX_PRESETS && capWarnings === 1 && clashes.join("|") === `Mine (2)|fairy (2)|Spaced|${"y".repeat(PRESET_NAME_MAX)}` && longClash.length === PRESET_NAME_MAX && longClash.endsWith(" (2)"),
      `${capped.length} loaded, ${capWarnings} warning(s); ${clashes.join(" | ")} | ${longClash}`
    );
    setPresets([]);
    savePresets();
    check(
      29,
      "Built-ins can't be deleted, renamed or updated",
      deletePreset("b:fairy") === null && !renamePreset("b:fairy", "Sea") && !updatePreset("b:fairy") && BUILT_IN_PRESETS[4].name === "Fairy",
      BUILT_IN_PRESETS.map((p) => p.id).join()
    );
    const builtInColours = {
      "b:void": ["Void", "#8372fd,#5a82ff,#8372fd"],
      "b:sunset": ["Sunset", "#6e33ff,#ff5f6d,#ffc371"],
      "b:aurora": ["Aurora", "#00f5a0,#00d9f5,#7f5af0"],
      "b:neon": ["Neon", "#ff00cc,#3333ff,#33f7ff"],
      "b:fairy": ["Fairy", "#ff59d1,#ffb800,#77bc00"]
    };
    const builtInMismatches = Object.entries(builtInColours).filter(([id, [name, colours]], i) => {
      const preset = BUILT_IN_PRESETS[i];
      const applied = preset && presetSettings(preset, { textColour: "black" });
      const back = applied && decodeCode(encodeCode(applied));
      return !preset || preset.id !== id || preset.name !== name || preset.colours.join() !== colours || applied.textColour !== "black" || !applied.gradient || !back || !sameSettings(back.settings, applied);
    }).map(([id]) => id);
    check(
      29,
      "The built-ins are GPB's five (Void, Sunset, Aurora, Neon, Fairy: ids, order, colours); applied they keep the current text colour",
      BUILT_IN_PRESETS.length === 5 && !builtInMismatches.length,
      builtInMismatches.length ? `mismatch: ${builtInMismatches.join(", ")}` : BUILT_IN_PRESETS.map((p) => `${p.name} ${p.colours.join("→")}`).join("; ")
    );
    const [renamedOnLoad, renameWarnings] = gcbWarnings(
      () => loadPresets(presetsJson([own("p3", "fairy", sampleB), own("p1", "Void", sampleA), own("p2", "Ocean", sampleB)]))
    );
    check(
      29,
      "Stored own presets whose names clash with a built-in are renamed on load (' (2)'), ids unchanged, no warning",
      names(renamedOnLoad) === "fairy (2), Void (2), Ocean" && renamedOnLoad.map((p) => p.id).join() === "p3,p1,p2" && !renameWarnings,
      `${names(renamedOnLoad)}; ids ${renamedOnLoad.map((p) => p.id).join()}; ${renameWarnings} warning(s)`
    );
    const FIXTURES = {
      gpbVoid: "gpb1:eyJnIjoxLCJtIjoiYyIsInMiOlsiODM3MmZkIiwiNWE4MmZmIiwiODM3MmZkIl19",
      gpbThemeAnchored: "gpb1:eyJnIjoxLCJtIjoiYSIsInMiOlsidCIsImZmNWY2ZCJdfQ",
      gcbVoidAuto: "gcb1:eyJnIjoxLCJ4IjoiYSIsInMiOlsiODM3MmZkIiwiNWE4MmZmIiwiODM3MmZkIl19",
      gcbThemeWhite: "gcb1:eyJnIjoxLCJ4IjoidyIsInMiOlsidCIsImZmNWY2ZCJdfQ",
      gcbSolidThemeDefault: "gcb1:eyJnIjowLCJ4IjoiZCIsInMiOlsidCJdfQ"
    };
    const shape = (decoded) => decoded ? `${decoded.from}: g ${decoded.settings.gradient ? 1 : 0}, ${decoded.settings.textColour}, ${decoded.settings.stops.map((stop) => stop.kind === "theme" ? "t" : stop.color).join("→")}` : "null";
    const decodeWith = (code, textColour) => decodeCode(code, { textColour });
    const fixtureResults = {
      gpbVoid: [shape(decodeWith(FIXTURES.gpbVoid, "white")), "gpb: g 1, white, #8372fd→#5a82ff→#8372fd"],
      gpbVoidAuto: [shape(decodeWith(FIXTURES.gpbVoid, "auto")), "gpb: g 1, auto, #8372fd→#5a82ff→#8372fd"],
      gpbThemeAnchored: [shape(decodeWith(FIXTURES.gpbThemeAnchored, "default")), "gpb: g 1, default, t→#ff5f6d"],
      gcbVoidAuto: [shape(decodeWith(FIXTURES.gcbVoidAuto, "black")), "gcb: g 1, auto, #8372fd→#5a82ff→#8372fd"],
      gcbThemeWhite: [shape(decodeWith(FIXTURES.gcbThemeWhite, "black")), "gcb: g 1, white, t→#ff5f6d"],
      gcbSolidThemeDefault: [shape(decodeWith(FIXTURES.gcbSolidThemeDefault, "black")), "gcb: g 0, default, t"]
    };
    const wrongFixtures = Object.entries(fixtureResults).filter(([, [got, want]]) => got !== want);
    check(
      36,
      "Fixtures decode as specified: gpb1: keeps the current text colour (Spread dropped), gcb1: brings its own",
      !wrongFixtures.length,
      wrongFixtures.map(([k, [got, want]]) => `${k}: ${got} (expected ${want})`).join("; ") || `${Object.keys(fixtureResults).length} decodes`
    );
    const voidAuto = encodeCode(presetSettings(BUILT_IN_PRESETS[0], { textColour: "auto" }));
    const reEncoded = ["gcbThemeWhite", "gcbSolidThemeDefault"].map((k) => encodeCode(decodeCode(FIXTURES[k]).settings) === FIXTURES[k]);
    check(
      36,
      "Export of the Void built-in with Auto gives exactly the gcb1: Void fixture; the other gcb1: fixtures re-encode to themselves",
      voidAuto === FIXTURES.gcbVoidAuto && reEncoded.every(Boolean),
      `${voidAuto}; re-encoded ${reEncoded.join(", ")}`
    );
    const codeCases = TEXT_MODES.flatMap((textColour) => [true, false].map((gradient) => ({ version: SCHEMA_VERSION, gradient, textColour, stops: [theme("a"), custom("b", RED), custom("c", "#00ff7f")] })));
    const roundTrips = codeCases.map((c) => {
      const back = decodeCode(encodeCode(c));
      return !!back && back.from === "gcb" && sameSettings(back.settings, c) && back.settings.stops.map((stop) => stop.id).join() === "s1,s2,s3";
    });
    check(
      36,
      "gcb1: round-trip: theme and custom stops, every text colour, gradient on and off (ids s1…sN)",
      roundTrips.every(Boolean) && voidAuto.startsWith(CODE_PREFIX),
      `${roundTrips.filter(Boolean).length}/${roundTrips.length}`
    );
    const raw = (prefix, data) => prefix + toBase64Url(data);
    const validBody = FIXTURES.gcbVoidAuto.slice(CODE_PREFIX.length);
    const invalidCodes = {
      garbage: "garbage",
      empty: "",
      "wrong prefix": `gcb2:${validBody}`,
      "prefix only": CODE_PREFIX,
      "not base64": `${CODE_PREFIX}@@@`,
      "9 stops": raw(CODE_PREFIX, { g: 1, x: "a", s: Array(9).fill("ff0000") }),
      "bad hex": raw(CODE_PREFIX, { g: 1, x: "a", s: ["zzzzzz"] }),
      "short hex": raw(CODE_PREFIX, { g: 1, x: "a", s: ["fff"] }),
      "unknown x": raw(CODE_PREFIX, { g: 1, x: "q", s: ["ff0000"] }),
      "no x": raw(CODE_PREFIX, { g: 1, s: ["ff0000"] }),
      "g 2": raw(CODE_PREFIX, { g: 2, x: "a", s: ["ff0000"] }),
      "gpb1: unknown m": raw(GPB_CODE_PREFIX, { g: 1, m: "x", s: ["ff0000"] }),
      "gpb1: no m": raw(GPB_CODE_PREFIX, { g: 1, s: ["ff0000"] }),
      "gpb1: x instead of m": raw(GPB_CODE_PREFIX, { g: 1, x: "a", s: ["ff0000"] }),
      "gpb1: 9 stops": raw(GPB_CODE_PREFIX, { g: 1, m: "c", s: Array(9).fill("ff0000") }),
      "gpb2:": `gpb2:${FIXTURES.gpbVoid.slice(5)}`
    };
    const accepted = Object.entries(invalidCodes).filter(([, code]) => decodeCode(code) !== null).map(([label]) => label);
    check(
      36,
      "Invalid codes are rejected: garbage, wrong prefixes, 9 stops, bad hex, an unknown x, a gpb1: code GPB itself wouldn't accept",
      !accepted.length,
      accepted.length ? `accepted: ${accepted.join(", ")}` : `${Object.keys(invalidCodes).length} rejected`
    );
    check(36, "Whitespace around a code is accepted", !!decodeCode(`  
${FIXTURES.gcbThemeWhite}	 `) && !!decodeCode(` ${FIXTURES.gpbVoid} `), "");
    renderChips(m);
    const chipIds = () => [...m.chips.querySelectorAll(".gcb-chip")].filter((el) => !el.hidden).map((el) => el === m.saveChip ? "save" : el.dataset.preset).join();
    const chipOf = (id) => chipEl(id);
    const pressed = () => [...m.chips.querySelectorAll('.gcb-preset-chip[aria-pressed="true"]')].map((el) => el.dataset.preset).join() || "none";
    const undoState = () => `undo "${m.undoText.textContent}"${m.undoButton.hidden ? " (no button)" : " + Undo"}`;
    const undoShows = (message) => m.undoText.textContent === `${message} · ` && !m.undoButton.hidden && m.undoLine.getAttribute("aria-live") === "polite";
    const presetsRect = m.presets.getBoundingClientRect();
    const toolsRect = m.presetsRow.querySelector(".gcb-presets-tools").getBoundingClientRect();
    const labelRect0 = m.presetsRow.querySelector(".gcb-label").getBoundingClientRect();
    const unreachableChips = [...m.chips.querySelectorAll(".gcb-chip"), m.exportButton, m.importButton].filter((el) => !reachable(el));
    check(
      29,
      "Presets row between the Text colour row and the preview: label left, Export and Import right, every chip reachable",
      m.presets.previousElementSibling === m.hover && m.hover.previousElementSibling === m.text && m.presets.nextElementSibling === m.preview && // Hover (#8) under Text colour
      Math.abs(labelRect0.left - presetsRect.left) <= 1 && Math.abs(toolsRect.right - presetsRect.right) <= 1 && !unreachableChips.length,
      `after .${m.presets.previousElementSibling?.className}, before .${m.presets.nextElementSibling?.className}` + (unreachableChips.length ? `; not reachable: ${unreachableChips.map((el) => el.textContent).join(", ")}` : "")
    );
    const shareButtons = [[m.exportButton, "Export", EXPORT_TITLE], [m.importButton, "Import", IMPORT_TITLE]];
    const shareProblems = shareButtons.flatMap(([el, label, title]) => {
      const cs = getComputedStyle(el);
      const svg = el.querySelector("svg");
      const problems = [];
      if (!svg || el.firstElementChild !== svg || Math.abs(svg.getBoundingClientRect().width - 14) > 0.5) problems.push(`${label}: icon`);
      const shownLabel = el.querySelector(".gcb-share-label")?.textContent;
      if (shownLabel !== label || el.title !== title) problems.push(`${label}: label "${shownLabel}", title "${el.title}"`);
      if (!themed(el) && parseInt(cs.fontWeight, 10) < 700) problems.push(`${label}: weight ${cs.fontWeight}`);
      return problems;
    });
    check(
      36,
      "Export and Import are buttons with a 14 px icon first, bold labels and their titles",
      !shareProblems.length,
      shareProblems.join("; ") || "both fine"
    );
    await checkThemeClasses(check, m);
    const chipSwatch = chipOf("b:aurora")?.querySelector(".gcb-chip-swatch");
    const swatchRect = chipSwatch?.getBoundingClientRect();
    const rowIds = (row) => [...row.querySelectorAll(".gcb-chip")].filter((el) => !el.hidden).map((el) => el === m.saveChip ? "save" : el.dataset.preset).join();
    const rowsSplit = (ownIds) => rowIds(m.builtInRow) === BUILT_IN_PRESETS.map((p) => p.id).join() && rowIds(m.ownRow) === [...ownIds, "save"].join();
    const rowGap = m.ownRow.getBoundingClientRect().top - m.builtInRow.getBoundingClientRect().bottom;
    check(
      29,
      "Chips: two rows (the built-ins; own presets and + Save), 8 px apart, 12 px swatches painted with barImage()",
      chipIds() === "b:void,b:sunset,b:aurora,b:neon,b:fairy,save" && rowsSplit([]) && Math.abs(rowGap - 8) <= 1 && swatchRect && Math.abs(swatchRect.width - 12) <= 0.5 && chipSwatch.style.backgroundImage.startsWith("linear-gradient"),
      `${chipIds()}; gap ${rowGap.toFixed(1)} px; swatch ${swatchRect?.width.toFixed(1)} px`
    );
    setTestSettings(true, [custom("s1", BLACK)], "auto");
    setTestSettings(false, [custom("s1", BLACK)], "auto");
    const notAPreset = JSON.stringify(settings);
    const cssBeforePreview = styleText();
    const stripProbe = document.createElement("span");
    const stripShows = (sets) => {
      stripProbe.style.backgroundImage = barImage(sets);
      return m.preview.style.backgroundImage === stripProbe.style.backgroundImage;
    };
    const stripText = () => toHex(getComputedStyle(m.previewLabel).color);
    const statusText = () => m.undoText.textContent;
    const previewMessage = (name) => `Previewing "${name}" — click it again to apply, Esc to cancel`;
    const untouched = () => JSON.stringify(settings) === notAPreset && styleText() === cssBeforePreview;
    const fairy = chipOf("b:fairy");
    const fairyLabel = () => fairy.querySelector(".gcb-chip-label").textContent;
    const idleChipWidth = fairy.getBoundingClientRect().width;
    const textBefore = stripText();
    realClick(fairy);
    const fairyText = textColourFor(presetSettings(BUILT_IN_PRESETS[4]));
    check(
      29,
      "First click arms a chip ('Apply?', same width) and previews it in the strip, its text colour too (Auto computed for its colours); nothing applied",
      fairy.classList.contains("gcb-armed") && fairyLabel() === APPLY_LABEL && Math.abs(fairy.getBoundingClientRect().width - idleChipWidth) <= 1 && stripShows(presetSettings(BUILT_IN_PRESETS[4])) && stripText() === fairyText && textBefore === WHITE && fairyText === BLACK && untouched() && statusText() === previewMessage("Fairy") && m.undoButton.hidden,
      `label "${fairyLabel()}", strip text ${textBefore} → ${stripText()} (Fairy with Auto: ${fairyText}), status "${statusText()}"`
    );
    stillOpen("arming a preset chip");
    press(fairy, "Escape");
    check(
      29,
      "Escape disarms: the strip (colours and text) shows the current settings again, the status line is empty, nothing applied",
      !fairy.classList.contains("gcb-armed") && fairyLabel() === "Fairy" && stripShows(settings) && stripText() === WHITE && !statusText() && untouched(),
      `label "${fairyLabel()}", strip text ${stripText()}, status "${statusText()}"`
    );
    realClick(fairy);
    await sleep(RESET_CONFIRM_MS + 500);
    const stillArmed = fairy.classList.contains("gcb-armed") && stripShows(presetSettings(BUILT_IN_PRESETS[4]));
    const aurora = chipOf("b:aurora");
    realClick(aurora);
    check(
      29,
      "No timeout while previewing; a click on another chip moves the arm and the preview to it",
      stillArmed && !fairy.classList.contains("gcb-armed") && aurora.classList.contains("gcb-armed") && stripShows(presetSettings(BUILT_IN_PRESETS[2])) && statusText() === previewMessage("Aurora") && untouched(),
      `still armed after ${(RESET_CONFIRM_MS + 500) / 1e3} s ${stillArmed}; armed ${m.armed?.chip.dataset.preset}`
    );
    realClick(dots()[0]);
    check(
      29,
      "A click elsewhere disarms: the strip reverts, the status line clears, nothing applied",
      !aurora.classList.contains("gcb-armed") && !m.armed && stripShows(settings) && !statusText() && untouched(),
      `status "${statusText()}"`
    );
    stillOpen("a click outside an armed chip");
    setTestSettings(true, [custom("s1", RED), custom("s2", GREEN)], "white");
    realClick(fairy);
    realClick(fairy);
    check(
      29,
      "Second click applies Fairy: its colours, gradient on, the text colour kept (White), the first dot selected; same chip node",
      sameSettings(settings, presetSettings(BUILT_IN_PRESETS[4])) && settings.textColour === "white" && styleText().includes("--text-base: #ffffff;") && selectionIs(settings.stops[0].id) && chipOf("b:fairy") === fairy && fairy.isConnected && stripShows(settings),
      `${settings.textColour}, ${settings.stops.map((x) => x.color).join(", ")}; ${selection()}`
    );
    stillOpen("applying a preset");
    const pressedProbe = document.createElement("span");
    pressedProbe.style.backgroundColor = "color-mix(in srgb, var(--spice-button) 30%, transparent)";
    m.root.append(pressedProbe);
    const pressedTint = getComputedStyle(pressedProbe).backgroundColor;
    pressedProbe.remove();
    const fairyBg = await withoutTransitions([fairy], async () => getComputedStyle(fairy).backgroundColor);
    check(
      29,
      "The active chip is marked (aria-pressed, the accent at 30 % unless the theme styles it); a built-in matches by colours only, whatever the text colour",
      pressed() === "b:fairy" && (themed(fairy) || fairyBg === pressedTint) && matchesPreset(BUILT_IN_PRESETS[4], { ...settings, textColour: "black" }),
      `pressed ${pressed()}, background ${themed(fairy) ? "styled by the theme" : `${fairyBg} (expected ${pressedTint})`}`
    );
    check(29, `Undo line after applying: 'Applied "Fairy" · Undo' in a polite live region`, undoShows('Applied "Fairy"'), undoState());
    const fairyApplied = JSON.stringify(settings);
    realClick(fairy);
    check(
      29,
      "A click on the active chip does nothing: not armed, nothing applied, the Undo kept",
      !fairy.classList.contains("gcb-armed") && !m.armed && JSON.stringify(settings) === fairyApplied && undoShows('Applied "Fairy"'),
      `armed ${!!m.armed}, ${undoState()}`
    );
    const sunset = chipOf("b:sunset");
    realClick(sunset);
    realClick(sunset);
    const sunsetApplied = sameSettings(settings, presetSettings(BUILT_IN_PRESETS[1])) && pressed() === "b:sunset";
    realClick(m.undoButton);
    check(
      29,
      "A new action replaces the pending undo: Undo goes back to Fairy, not further",
      sunsetApplied && sameSettings(settings, presetSettings(BUILT_IN_PRESETS[4])) && m.undoButton.hidden && !m.undoText.textContent,
      `${settings.stops.map((x) => x.color).join(", ")}; ${undoState()}`
    );
    setTestSettings(true, [theme("s1"), custom("s2", RED), custom("s3", GREEN)], "black");
    selectStop("s3");
    const exact = JSON.stringify(settings);
    realClick(fairy);
    realClick(fairy);
    realClick(m.undoButton);
    check(
      29,
      "Undo after applying restores exactly the previous settings (ids and text colour included), the selection on the first dot",
      JSON.stringify(settings) === exact && selectionIs("s1"),
      `${JSON.stringify(settings)}; ${selection()}`
    );
    stillOpen("Undo after applying");
    realClick(chipOf("b:neon"));
    realClick(chipOf("b:neon"));
    setStopColour(settings.stops[0].id, BLUE);
    check(29, "Editing the colours afterwards drops the pending undo", m.undoButton.hidden && !pendingUndo, undoState());
    setTestSettings(true, [theme("s1"), custom("s2", RED)], "default");
    const saveNode = m.saveChip;
    realClick(saveNode);
    const nameShown = !m.nameField.hidden && m.saveChip.hidden && document.activeElement === m.nameField && m.nameField.value === "Preset 1" && !m.nameField.closest(".gcb-popover") && saveNode.isConnected;
    press(m.nameField, "Escape");
    const cancelled = !presets.length && m.nameField.hidden && !m.saveChip.hidden && document.activeElement === m.saveChip;
    realClick(m.saveChip);
    m.nameField.value = "  Mine  ";
    press(m.nameField, "Enter");
    await tick();
    await tick();
    const mineId = presets[0]?.id;
    const mineChip = mineId && chipOf(mineId);
    check(
      29,
      "+ Save: an inline name field ('Preset 1'); Escape cancels; Enter saves 'Mine' with the text colour, its chip in row 2, active and focused",
      nameShown && cancelled && presets.length === 1 && presets[0].name === "Mine" && presets[0].settings.textColour === "default" && JSON.parse(Spicetify.LocalStorage.get(presetsKey()) ?? "{}").presets?.[0]?.settings.textColour === "default" && rowsSplit([mineId]) && mineChip?.getAttribute("aria-pressed") === "true" && document.activeElement === mineChip && m.saveChip === saveNode,
      `field ${nameShown}, cancelled ${cancelled}; ${chipIds()}; pressed ${pressed()}`
    );
    stillOpen("saving a preset");
    setTestSettings(true, [custom("s1", GREEN), custom("s2", BLUE)], "white");
    check(
      29,
      "An own preset doesn't match other settings that differ only in the text colour",
      !matchesPreset(presets[0], { ...presetSettings(presets[0]), textColour: "white" }) && pressed() === "none",
      `pressed ${pressed()}`
    );
    realClick(chipOf(mineId));
    const ownText = stripText();
    realClick(chipOf(mineId));
    check(
      29,
      "An own preset previews and restores everything: gradient, stops (theme stays theme) and its text colour (Spotify default)",
      ownText === spotifyTextColour() && sameSettings(settings, { gradient: true, textColour: "default", stops: [theme("x"), custom("y", RED)] }) && !styleText().includes("--text-base"),
      `preview text ${ownText}; ${JSON.stringify(settings)}`
    );
    stillOpen("applying an own preset");
    rightClick(chipOf("b:fairy"));
    const builtInMenu = menuShown();
    closePopover();
    rightClick(chipOf(mineId));
    const shownItems = [...m.menu.querySelectorAll(".gcb-menu-item")].filter((el) => !el.hidden).map((el) => el.textContent);
    const renameNode = m.renameItem;
    realClick(renameNode);
    const renaming = !m.nameField.hidden && m.nameField.value === "Mine" && chipOf(mineId)?.hidden && renameNode.isConnected && !menuShown();
    m.nameField.value = "Fairy";
    press(m.nameField, "Enter");
    await tick();
    await tick();
    check(
      29,
      "Own chips have Rename, Update to current colours, Delete (built-ins no menu); Rename in place, a clash with a built-in gets ' (2)'",
      !builtInMenu && shownItems.join() === "Rename,Update to current colours,Delete" && renaming && presets[0].name === "Fairy (2)" && chipOf(mineId)?.textContent.includes("Fairy (2)"),
      `built-in menu ${builtInMenu}; items ${shownItems.join(", ")}; name "${presets[0].name}"`
    );
    setTestSettings(true, [custom("s1", RED), custom("s2", GREEN), custom("s3", BLUE)], "black");
    rightClick(chipOf(mineId));
    realClick(m.updatePresetItem);
    await tick();
    await tick();
    check(
      29,
      "Update to current colours stores the current settings (text colour included); its chip turns active",
      sameSettings(presetSettings(presets[0]), settings) && presets[0].settings.textColour === "black" && chipOf(mineId)?.getAttribute("aria-pressed") === "true",
      `pressed ${pressed()}`
    );
    addPreset("Second");
    renderChips(m);
    const beforeDelete = JSON.stringify(presets);
    rightClick(chipOf(mineId));
    const deleteNode = m.deletePresetItem;
    realClick(deleteNode);
    await tick();
    await tick();
    const deleted = presets.length === 1 && !chipOf(mineId) && undoShows('Deleted "Fairy (2)"') && deleteNode.isConnected;
    realClick(m.undoButton);
    await tick();
    await tick();
    check(
      29,
      `Delete at once with 'Deleted "…" · Undo'; Undo restores the preset in its old place, in storage too`,
      deleted && JSON.stringify(presets) === beforeDelete && Spicetify.LocalStorage.get(presetsKey()) === presetsJson(JSON.parse(beforeDelete)),
      `deleted ${deleted}; ${names(presets)}`
    );
    stillOpen("deleting a preset");
    while (presets.length < MAX_PRESETS) addPreset("Fill");
    renderChips(m);
    check(
      29,
      `+ Save is disabled at ${MAX_PRESETS} presets ('Up to ${MAX_PRESETS} presets'); a ${MAX_PRESETS + 1}th isn't added`,
      m.saveChip.disabled && m.saveChip.title === SAVE_FULL_LABEL && addPreset("One more") === null && presets.length === MAX_PRESETS,
      `${presets.length} presets, disabled ${m.saveChip.disabled}`
    );
    setPresets([]);
    savePresets();
    renderChips(m);
    setTestSettings(true, [custom("s1", RED), custom("s2", GREEN)], "black");
    const beforeImport = JSON.stringify(settings);
    realClick(m.importButton);
    const importOpen = !m.importPanel.hidden && m.importButton.getAttribute("aria-expanded") === "true" && document.activeElement === m.codeInput;
    m.codeInput.value = "gcb1:not-a-code";
    const applyNode = m.importApply;
    realClick(applyNode);
    check(
      36,
      "Import: an invalid code is flagged (aria-invalid, 'Not a valid code') and changes nothing",
      importOpen && m.codeInput.getAttribute("aria-invalid") === "true" && m.importError.textContent === IMPORT_ERROR && JSON.stringify(settings) === beforeImport,
      `panel ${importOpen}, error "${m.importError.textContent}"`
    );
    const typeCode = (value) => {
      m.codeInput.value = value;
      m.codeInput.dispatchEvent(new Event("input", { bubbles: true }));
    };
    const cssBeforeImport = styleText();
    typeCode(`  ${FIXTURES.gcbThemeWhite}  `);
    const gcbPreview = stripShows(decodeCode(FIXTURES.gcbThemeWhite).settings) && stripText() === WHITE && statusText() === PREVIEW_CODE_MESSAGE && JSON.stringify(settings) === beforeImport && styleText() === cssBeforeImport;
    typeCode(FIXTURES.gpbVoid);
    const gpbPreview = stripShows(decodeCode(FIXTURES.gpbVoid).settings) && stripText() === BLACK && JSON.stringify(settings) === beforeImport;
    typeCode("");
    const clearedReverts = stripShows(settings) && !statusText();
    check(
      36,
      "A valid code in the Import field previews in the strip, text colour included (gcb1: White; gpb1: the current Black); clearing reverts",
      gcbPreview && gpbPreview && clearedReverts,
      `gcb1 ${gcbPreview}, gpb1 ${gpbPreview}, cleared ${clearedReverts}`
    );
    typeCode(FIXTURES.gcbThemeWhite);
    realClick(applyNode);
    const gcbApplied = sameSettings(settings, decodeCode(FIXTURES.gcbThemeWhite).settings) && settings.textColour === "white" && m.importPanel.hidden && undoShows("Imported code") && applyNode.isConnected;
    realClick(m.undoButton);
    const undone = JSON.stringify(settings) === beforeImport;
    check(
      36,
      "Import gcb1: applies its colours and its text colour (White), 'Imported code · Undo'; Undo restores exactly",
      gcbApplied && undone,
      `applied ${gcbApplied}, undone ${undone}; ${undoState()}`
    );
    realClick(m.importButton);
    typeCode(FIXTURES.gpbThemeAnchored);
    press(m.codeInput, "Enter");
    check(
      36,
      "Import gpb1: (GPB's code) applies its colours, keeps the current text colour (Black), 'Imported code from Gradient Progress Bar · Undo'",
      settings.gradient && settings.stops.map((x) => x.kind === "theme" ? "t" : x.color).join() === "t,#ff5f6d" && settings.textColour === "black" && undoShows("Imported code from Gradient Progress Bar") && !("mode" in settings),
      `${JSON.stringify(settings)}; ${undoState()}`
    );
    stillOpen("importing a code");
    realClick(m.undoButton);
    const realSources = { ...clipboardSources };
    const exportWidth = () => m.exportButton.getBoundingClientRect().width;
    const idleExportWidth = exportWidth();
    const showsCopied = () => m.exportLabel.textContent === COPIED_LABEL && m.exportIcon.hasAttribute("hidden") && !m.exportCheck.hasAttribute("hidden") && Math.abs(exportWidth() - idleExportWidth) <= 1;
    const showsExport = () => m.exportLabel.textContent === EXPORT_LABEL && !m.exportIcon.hasAttribute("hidden") && m.exportCheck.hasAttribute("hidden");
    let captured = null;
    const tierLog = [];
    const stubClipboard = ({ apiTier, write, exec }) => {
      tierLog.length = 0;
      captured = null;
      clipboardSources.api = () => apiTier && { copy: async (text) => {
        tierLog.push("ClipboardAPI");
        if (apiTier !== "ok") throw new Error("stub");
        captured = text;
      } };
      clipboardSources.clipboard = () => write && { writeText: async (text) => {
        tierLog.push("writeText");
        if (write !== "ok") throw new Error("stub");
        captured = text;
      } };
      clipboardSources.execCommand = (command) => {
        tierLog.push("execCommand");
        if (exec !== "ok" || command !== "copy") return false;
        captured = document.activeElement?.value ?? null;
        return true;
      };
    };
    try {
      setTestSettings(true, BUILT_IN_PRESETS[0].colours.map((c, i) => custom(`s${i + 1}`, c)), "auto");
      stubClipboard({ apiTier: "ok", write: "ok", exec: "ok" });
      const viaApi = await copyCode(m);
      check(
        36,
        "Export copies the gcb1: code through Spicetify's ClipboardAPI first (Void + Auto = the fixture); the button reads 'Copied' with the check, same width",
        viaApi === "ClipboardAPI" && tierLog.join() === "ClipboardAPI" && captured === FIXTURES.gcbVoidAuto && showsCopied() && m.announce.textContent === "Share code copied" && m.codeFallback.hidden,
        `tiers ${tierLog.join(" → ")}; copied ${captured}`
      );
      await sleep(COPIED_MS + 200);
      const backToExport = showsExport();
      stubClipboard({ apiTier: "fail", write: "fail", exec: "ok" });
      const viaExec = await copyCode(m);
      stubClipboard({ apiTier: "fail", write: "fail", exec: "fail" });
      realClick(m.exportButton);
      await waitFor(() => !m.codeFallback.hidden);
      check(
        36,
        `Export: 'Export' again after ${COPIED_MS / 1e3} s; execCommand when both async tiers fail; the selected code field when all three fail`,
        backToExport && viaExec === "execCommand" && tierLog.join() === "ClipboardAPI,writeText,execCommand" && !m.codeFallback.hidden && m.codeOutput.value === FIXTURES.gcbVoidAuto && document.activeElement === m.codeOutput && showsExport(),
        `back ${backToExport}, exec ${viaExec}, fallback shown ${!m.codeFallback.hidden}`
      );
      stillOpen("Export");
    } finally {
      Object.assign(clipboardSources, realSources);
    }
    m.codeFallback.hidden = true;
    setTestSettings(true, [theme("s1"), custom("s2", GREEN), custom("s3", RED)]);
    await sleep(50);
    const pv = m.preview;
    const pr = pv.getBoundingClientRect();
    const pcs = getComputedStyle(pv);
    const labelRect = m.previewLabel.getBoundingClientRect();
    const iconRect = m.previewIcon.getBoundingClientRect();
    check(
      7,
      "Preview strip: 24 px high, 4 px radius, between the Presets row and the dots",
      Math.abs(pr.height - 24) <= 0.5 && pcs.borderTopLeftRadius === "4px" && pcs.borderBottomRightRadius === "4px" && m.presets.nextElementSibling === pv && pv.nextElementSibling === m.dotsLine,
      `${pr.width.toFixed(1)}×${pr.height.toFixed(1)}, radius ${pcs.borderRadius}`
    );
    check(
      7,
      "Preview strip: the bar's gradient over the bar's own colour",
      pcs.backgroundImage === computedImage(barImage(settings)) && toHex(pcs.backgroundColor) === barBase(),
      `image ${pcs.backgroundImage}; colour ${toHex(pcs.backgroundColor)} (bar ${barBase()})`
    );
    check(
      7,
      "Preview strip: 'Playing on Device' with the icon before it at the right-hand end",
      m.previewLabel.textContent === PREVIEW_LABEL && iconRect.right <= labelRect.left && pr.right - labelRect.right <= 16 && labelRect.right <= pr.right && Math.abs(centreY(iconRect) - centreY(pr)) <= 1,
      `label ${labelRect.left.toFixed(1)}–${labelRect.right.toFixed(1)}, icon ${iconRect.left.toFixed(1)}–${iconRect.right.toFixed(1)}, strip right ${pr.right.toFixed(1)}`
    );
    setTestSettings(false, [theme("s1")]);
    check(
      7,
      "Preview strip with a solid theme colour: no image, just the bar's own colour",
      getComputedStyle(pv).backgroundImage === "none" && toHex(getComputedStyle(pv).backgroundColor) === barBase(),
      `${getComputedStyle(pv).backgroundImage}, ${getComputedStyle(pv).backgroundColor}`
    );
    if (!bar) skip(7, "Preview label matches the bar's text size, weight and icon size");
    else if (gone()) skip(7, "Preview label matches the bar's text size, weight and icon size", BAR_GONE);
    else {
      const link = bar.querySelector(BAR_LINK);
      const span = link?.querySelector("span") ?? link;
      const icon = bar.querySelector(BAR_ICON);
      const fontOf = (el) => `${getComputedStyle(el).fontSize} ${getComputedStyle(el).fontWeight}`;
      const size = (el) => `${el.getBoundingClientRect().width.toFixed(0)}×${el.getBoundingClientRect().height.toFixed(0)}`;
      barCheck(
        7,
        "Preview label matches the bar's text size, weight and icon size",
        fontOf(span) === fontOf(m.previewLabel) && size(icon) === size(m.previewIcon),
        `bar ${fontOf(span)}, icon ${size(icon)}; preview ${fontOf(m.previewLabel)}, icon ${size(m.previewIcon)}`
      );
    }
    const listenersOpen = songchangeCount();
    const observersOpen = liveObservers;
    Spicetify.PopupModal.hide();
    await tick();
    check(
      5,
      "Closing the settings removes the songchange listener and the observers, and leaves nothing of ours",
      listenersOpen === listenersBefore + 1 && songchangeCount() === listenersBefore && observersOpen > 0 && liveObservers === 0 && modal === null && !document.querySelector(".gcb-modal, .gcb-stop, .gcb-switch"),
      `songchange ${listenersBefore} → ${listenersOpen} → ${songchangeCount()}, observers ${observersOpen} → ${liveObservers}`
    );
    const loadQuietly = (raw2) => {
      const warnings = [];
      const warn2 = console.warn;
      console.warn = (...args) => warnings.push(args.join(" "));
      try {
        return { loaded: loadSettings(raw2), ours: warnings.filter((w) => w.startsWith("[gcb]")).length };
      } finally {
        console.warn = warn2;
      }
    };
    check(
      2,
      "Storage key is our own (gcb:…), never Gradient Progress Bar's",
      STORAGE_KEY !== GPB_STORAGE_KEY && STORAGE_KEY.startsWith("gcb:"),
      `${STORAGE_KEY} vs GPB's ${GPB_STORAGE_KEY}`
    );
    check(
      2,
      "Defaults: one theme stop, gradient off, text colour Auto",
      JSON.stringify(defaultSettings()) === JSON.stringify({ version: 2, gradient: false, textColour: "auto", hover: "none", stops: [{ id: "s1", kind: "theme" }] }),
      JSON.stringify(defaultSettings())
    );
    const invalid = {
      "corrupt JSON": "{broken",
      "not an object": "42",
      "bad hex": JSON.stringify({ version: 1, gradient: false, stops: [{ id: "s1", kind: "custom", color: "red" }] }),
      "unknown kind": JSON.stringify({ version: 1, gradient: false, stops: [{ id: "s1", kind: "rainbow" }] }),
      "no stops": JSON.stringify({ version: 1, gradient: false, stops: [] }),
      "9 stops": JSON.stringify({ version: 1, gradient: true, stops: Array.from({ length: 9 }, (_, i) => theme(`s${i}`)) }),
      "duplicate ids": JSON.stringify({ version: 1, gradient: true, stops: [theme("s1"), theme("s1")] }),
      "unknown text colour": JSON.stringify({ version: 1, gradient: false, textColour: "grey", stops: [theme("s1")] }),
      "old version without a migration": JSON.stringify({ version: 0, gradient: false, stops: [theme("s1")] }),
      "a transparent stop in version 2": JSON.stringify({ version: 2, gradient: true, stops: [theme("s1"), { id: "s2", kind: "transparent" }] }),
      "an 8-digit hex in version 2": JSON.stringify({ version: 2, gradient: false, stops: [custom("s1", "#ff000080")] })
    };
    const wrongLoads = Object.entries(invalid).map(([label, raw2]) => [label, loadQuietly(raw2)]).filter(([, { loaded: loaded2, ours }]) => JSON.stringify(loaded2) !== JSON.stringify(defaultSettings()) || ours !== 1);
    check(
      2,
      "Corrupt or old stored settings → defaults + exactly one [gcb] warning each",
      !wrongLoads.length,
      wrongLoads.map(([label, { ours }]) => `${label}: ${ours} warning(s)`).join("; ") || `${Object.keys(invalid).length} cases`
    );
    const newer = JSON.stringify({ version: SCHEMA_VERSION + 1, gradient: true, stops: [theme("s1")] });
    Spicetify.LocalStorage.set(settingsKey(), newer);
    const fromNewer = loadQuietly(newer);
    check(
      2,
      "Settings from a newer version → defaults + one warning; the stored value is left alone",
      JSON.stringify(fromNewer.loaded) === JSON.stringify(defaultSettings()) && fromNewer.ours === 1 && Spicetify.LocalStorage.get(settingsKey()) === newer,
      `${fromNewer.ours} warning(s)`
    );
    MIGRATIONS[0] = (data) => ({ ...data, version: 1, stops: data.colours.map((color, i) => custom(`s${i + 1}`, color)) });
    let migrated;
    try {
      migrated = loadQuietly(JSON.stringify({ version: 0, gradient: true, colours: [RED, BLUE] }));
    } finally {
      delete MIGRATIONS[0];
    }
    check(
      2,
      "Migration scaffold: a version-0 step (test only) upgrades old data without a warning",
      migrated.loaded.gradient && migrated.loaded.stops.map((s) => s.color).join() === `${RED},${BLUE}` && migrated.ours === 0,
      `${JSON.stringify(migrated.loaded)}, ${migrated.ours} warning(s)`
    );
    const beforeText = loadQuietly(JSON.stringify({ version: 1, gradient: true, stops: [theme("s1"), custom("s2", RED)] }));
    check(
      11,
      "Settings saved before the text colour option (no textColour) → Auto, no warning",
      beforeText.loaded.textColour === "auto" && beforeText.loaded.gradient && beforeText.loaded.stops.length === 2 && beforeText.ours === 0,
      `${JSON.stringify(beforeText.loaded)}, ${beforeText.ours} warning(s)`
    );
    const v1 = (stops, gradient = true) => JSON.stringify({ version: 1, gradient, textColour: "white", stops });
    const mixed = loadQuietly(v1([{ id: "s1", kind: "transparent" }, custom("s2", "#ff000080"), custom("s3", BLUE)]));
    const alphaZero = loadQuietly(v1([custom("s1", "#00ff0000"), theme("s2"), custom("s3", "#123456ff")]));
    const allClear = loadQuietly(v1([{ id: "s1", kind: "transparent" }, { id: "s2", kind: "transparent" }, custom("s3", "#ffffff00")]));
    const loaded = (r) => `${JSON.stringify(r.loaded)} (${r.ours} warning(s))`;
    check(
      2,
      "Migration 1 → 2: one transparent, one half-transparent and one opaque stop → two opaque stops (the half-transparent one keeps its RGB)",
      mixed.loaded.version === 2 && mixed.loaded.stops.map((stop) => stop.color).join() === `${RED},${BLUE}` && mixed.loaded.gradient && mixed.loaded.textColour === "white" && !mixed.ours && alphaZero.loaded.stops.map((stop) => `${stop.kind}${stop.color ? ` ${stop.color}` : ""}`).join() === "theme,custom #123456" && !alphaZero.ours,
      `${loaded(mixed)}; alpha 00 / opaque 8-digit: ${loaded(alphaZero)}`
    );
    check(
      2,
      "Migration 1 → 2: only transparent stops → the defaults",
      JSON.stringify(allClear.loaded) === JSON.stringify(defaultSettings()) && !allClear.ours,
      loaded(allClear)
    );
    setTestSettings(true, [theme("s1"), custom("s2", RED), custom("s4", BLUE)], "white");
    const writtenAtOnce = Spicetify.LocalStorage.get(settingsKey()) === JSON.stringify(settings);
    await sleep(SAVE_DELAY + 100);
    const reloaded = loadSettings();
    check(
      2,
      "Saves are debounced, then a load returns identical settings (round-trip, theme and custom stops, the text colour)",
      !writtenAtOnce && JSON.stringify(reloaded) === JSON.stringify(settings),
      `written at once ${writtenAtOnce}, ${JSON.stringify(reloaded)}`
    );
  }
  var HOVER = "gradient-bars#8";
  function checkHoverCss(check, skip) {
    const stops = [custom("s1", RED), custom("s2", GREEN), custom("s3", BLUE)];
    const with_ = (hover, extra = {}) => ({ version: SCHEMA_VERSION, gradient: true, textColour: DEFAULT_TEXT, hover, stops, ...extra });
    const samples = [
      ["brighten", with_("brighten")],
      ["glow", with_("glow")],
      ["glow, solid", with_("glow", { gradient: false, stops: [custom("s1", RED)] })],
      ["glow, inert theme colour", { ...defaultSettings(), hover: "glow" }],
      ["brighten, inert theme colour", { ...defaultSettings(), hover: "brighten" }]
    ];
    const problems = samples.flatMap(([label, s]) => [false, true].flatMap((reduced2) => {
      const css = buildCss(s, WHITE, reduced2);
      return [...cssProblems(css), ...parseProblems(css)].map((p) => `${label}${reduced2 ? " (reduced motion)" : ""}: ${p}`);
    }));
    check(
      HOVER,
      "Brighten and Glow pass the CSS lint and the browser's parser (gradient, solid, inert; with and without reduced motion)",
      !problems.length,
      problems.join("; ") || `${samples.length * 2} stylesheets`
    );
    const rules = (css) => [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map(([, sel, body]) => [sel.trim(), body]);
    const glowCss = buildCss(samples[1][1], null, false);
    const brightCss = buildCss(samples[0][1], null, false);
    const filtered = [...rules(glowCss), ...rules(brightCss)].filter(([, body]) => /filter: (?!blur\(0\))/.test(body)).map(([sel]) => sel);
    const reduced = buildCss(samples[1][1], null, true);
    check(
      HOVER,
      "The effect applies only under :hover (Glow rests unblurred behind the bar); reduced motion drops the transition, not the effect",
      filtered.length === 2 && filtered.every((sel) => sel.includes(":hover")) && glowCss.includes(`${HOVER_SELECTORS.glow} {`) && glowCss.includes("filter: blur(0);") && !reduced.includes("transition") && reduced.includes(`filter: blur(${GLOW_BLUR});`) && !/:hover|::before|filter|transition/.test(buildCss({ ...samples[1][1], hover: "none" }, null, false)),
      `filtered under: ${filtered.join(", ")}`
    );
    const solid = buildCss(samples[2][1], null, false);
    const inert = buildCss(samples[3][1], null, false);
    check(
      HOVER,
      "Glow is a copy of the bar's own gradient; one colour glows in that colour, an inert bar in its own --background-base",
      glowCss.includes(`background-image: ${barImage(samples[1][1])};`) && solid.includes(`background-image: linear-gradient(to right, ${RED}, ${RED});`) && inert.includes("background-image: linear-gradient(var(--background-base), var(--background-base));") && !inert.includes(`${SELECTOR} {
  background-image`),
      inert.replace(/\s+/g, " ").slice(0, 160)
    );
    const flags = {
      "filter on the bar at rest": cssProblems(`${SELECTOR} {
  filter: ${BRIGHTEN};
}
`),
      "a blurred glow at rest": cssProblems(`${HOVER_SELECTORS.glow} {
  filter: blur(${GLOW_BLUR});
}
`),
      "::after": cssProblems(`${SELECTOR}::after {
  content: "";
}
`),
      "another transition": cssProblems(`${SELECTOR} {
  transition: all 1s;
}
`),
      "background-color on the glow": cssProblems(`${HOVER_SELECTORS.glow} {
  background-color: red;
}
`)
    };
    const missed = Object.entries(flags).filter(([, found]) => !found.length).map(([label]) => label);
    check(
      HOVER,
      "The CSS lint flags a filter at rest, a blurred glow at rest, other pseudo-elements, other transitions and other glow properties",
      !missed.length,
      missed.length ? `not flagged: ${missed.join(", ")}` : Object.values(flags).map((p) => p.join("/")).join("; ")
    );
    const bar = findBar();
    const names = [
      "Live bar with Glow: the pseudo-element sits behind the bar (z-index -1, anchored to it), unblurred at rest, blurred on hover with the text still on top",
      "Live bar with Glow or Brighten: background, size, radius and inline style untouched at rest"
    ];
    if (!bar) return names.forEach((name) => skip(HOVER, name));
    const geometryBefore = barWithAndWithout(bar, barGeometry);
    setTestSettings(true, stops, DEFAULT_TEXT, "glow");
    const glow = getComputedStyle(bar, "::before");
    const restState = `content ${glow.content}, z-index ${glow.zIndex}, filter ${glow.filter}, position ${glow.position}; bar position ${getComputedStyle(bar).position}`;
    const restOk = glow.content === '""' && glow.zIndex === "-1" && (bar.matches(":hover") || glow.filter === "blur(0px)") && glow.position === "absolute" && getComputedStyle(bar).position !== "static";
    const simulated = Object.assign(document.createElement("style"), { id: "gcb-hover-probe", textContent: `${buildCss(settings, appliedTextColour(), true).replaceAll(":hover", "")}${HOVER_SELECTORS.glow} {
  transition: none;
}
` });
    document.head.append(simulated);
    let hovered;
    try {
      const span = bar.querySelector(BAR_LINK)?.querySelector("span");
      const r = span?.getBoundingClientRect();
      hovered = { filter: getComputedStyle(bar, "::before").filter, textOnTop: !!r && span.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) };
    } finally {
      simulated.remove();
    }
    const glowState = `${restState}; simulated hover: glow ${hovered.filter}, text on top ${hovered.textOnTop}`;
    const ok = restOk && hovered.filter === `blur(${GLOW_BLUR})` && hovered.textOnTop;
    const glowGeometry = barWithAndWithout(bar, barGeometry);
    setTestSettings(true, stops, DEFAULT_TEXT, "brighten");
    const brightRest = bar.matches(":hover") || getComputedStyle(bar).filter === "none";
    const brightGeometry = barWithAndWithout(bar, barGeometry);
    if (!document.contains(bar) || findBar() !== bar) return names.forEach((name) => skip(HOVER, name, BAR_GONE));
    check(HOVER, names[0], ok, glowState);
    check(
      HOVER,
      names[1],
      glowGeometry.ours === glowGeometry.spotify && brightGeometry.ours === brightGeometry.spotify && brightRest && geometryBefore.spotify === glowGeometry.spotify && !bar.getAttribute("style"),
      `glow ${glowGeometry.ours === glowGeometry.spotify ? "same" : `${glowGeometry.ours} vs ${glowGeometry.spotify}`}; brighten at rest filter ${getComputedStyle(bar).filter}`
    );
  }

  // src/gcb/selftest.js
  var NO_BAR = "bar not present — play on another device";
  var HASHED_SAMPLE = ".alQyi9QVSuY6ma3oYVy6";
  var songchangeCount = () => Spicetify.Player.eventListeners?.songchange?.length ?? 0;
  function setTestSettings(gradient, stops, textColour = DEFAULT_TEXT, hover = DEFAULT_HOVER) {
    setSettings({ version: SCHEMA_VERSION, gradient, textColour, hover, stops: stops.map((s) => ({ ...s })) });
    update();
    recalcTextColour();
  }
  var ALLOWED_PROPS = ["background-image", "--text-base", "--essential-base"];
  var HOVER_PROPS = {
    [HOVER_SELECTORS.hover]: { filter: BRIGHTEN },
    [HOVER_SELECTORS.glow]: {
      content: '""',
      position: "absolute",
      inset: "0",
      "z-index": "-1",
      "border-radius": "inherit",
      "background-image": null,
      filter: "blur(0)",
      transition: HOVER_TRANSITION,
      "pointer-events": "none"
    },
    [HOVER_SELECTORS.glowHover]: { filter: `blur(${GLOW_BLUR})` }
  };
  var OUR_SELECTORS = [SELECTOR, ...Object.values(HOVER_SELECTORS)];
  var HASH_LIKE = /(?<![\w-])[\w-]{16,20}(?![\w-])/g;
  var hashLike = (selector) => (selector.match(HASH_LIKE) ?? []).filter((t) => /[a-z]/.test(t) && /[A-Z]/.test(t));
  var OPACITY_RE = /rgba\(|\btransparent\b|#[0-9a-f]{8}\b/gi;
  var opacityIn = (css) => css.match(OPACITY_RE) ?? [];
  function cssProblems(css) {
    return lintCss(css, {
      whole: (text) => opacityIn(text).map((found) => `translucent colour ${found}`),
      rule: (sel) => [
        ...!OUR_SELECTORS.includes(sel) ? [`rule not on the Connect bar: ${sel}`] : [],
        ...hashLike(sel).map((token) => `hash-like class name ${token}`)
      ],
      declaration: (sel, name, value) => {
        if (!name) return null;
        if (name === "--background-base") return "sets --background-base";
        if (sel === SELECTOR) return ALLOWED_PROPS.includes(name) || name === "transition" && value === HOVER_TRANSITION ? null : `sets ${name}`;
        const allowed = HOVER_PROPS[sel] ?? {};
        if (!(name in allowed)) return `sets ${name} in ${sel}`;
        return allowed[name] === null || allowed[name] === value ? null : `sets ${name}: ${value} in ${sel}`;
      }
    });
  }
  function parseProblems(css) {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    const rules = [...sheet.cssRules];
    const written = [...css.matchAll(/\{([^}]*)\}/g)].map(([, body]) => body.split(";").filter((d) => d.trim()).length);
    const problems = [];
    if (rules.length !== written.length) problems.push(`${rules.length} of ${written.length} rules parsed`);
    const names = [...css.matchAll(/\{([^}]*)\}/g)].map(([, body]) => body.split(";").map((d) => d.split(":")[0].trim()).filter(Boolean));
    rules.forEach((rule, i) => {
      const lost = (names[i] ?? []).filter((name) => !rule.style?.getPropertyValue(name));
      if (lost.length || (rule.style?.length ?? 0) < written[i]) problems.push(`rule ${i + 1}: ${lost.join(", ") || `${rule.style?.length} of ${written[i]}`} not parsed`);
      if (!OUR_SELECTORS.includes(rule.selectorText?.replace(/\s+/g, " "))) problems.push(`rule ${i + 1}: selector parsed as ${rule.selectorText}`);
    });
    return problems;
  }
  var probeEl = null;
  function computedImage(image) {
    probeEl ??= Object.assign(document.createElement("span"), { className: "gcb-probe", hidden: true });
    if (!probeEl.isConnected) document.body.append(probeEl);
    probeEl.style.backgroundImage = image;
    const out = getComputedStyle(probeEl).backgroundImage;
    probeEl.remove();
    return out;
  }
  function barWithAndWithout(bar, read) {
    const sheet = document.getElementById("gcb-style")?.sheet;
    if (sheet) sheet.disabled = true;
    const spotify = read(bar);
    if (sheet) sheet.disabled = false;
    return { ours: read(bar), spotify };
  }
  var barGeometry = (bar) => {
    const cs = getComputedStyle(bar);
    const r = bar.getBoundingClientRect();
    return `${r.width.toFixed(1)}×${r.height.toFixed(1)}, radius ${cs.borderRadius}, background-color ${cs.backgroundColor}`;
  };
  function environment() {
    return {
      extension: VERSION,
      source: SOURCE,
      copies: loadedCopies(),
      forwarders: forwarders(),
      // #15: the old repos' files, which only load a copy from this repo
      copy: copyStatus(),
      spotify: Spicetify.Platform?.version ?? null,
      spicetify: spicetifyVersion(),
      theme: Spicetify.Config?.current_theme ?? null,
      colourScheme: Spicetify.Config?.color_scheme ?? null,
      extensions: Spicetify.Config?.extensions ?? null,
      gpb: window.__gpb?.version ?? null,
      // Gradient Progress Bar, if it runs alongside
      eyedropper: !!window.EyeDropper,
      // the picker's eyedropper button exists only with it
      spiceButton: getComputedStyle(document.documentElement).getPropertyValue("--spice-button").trim() || null,
      barBase: barBase(),
      textColour: textStatus(),
      entry: entryText(),
      phase: startup.phase,
      entryErrors: startup.entryErrors,
      menu: { registered: menuRegistered, menuItemUsable: menuItemUsable() },
      // info only, never a check
      topbar: { created: !!shared?.button, connected: !!shared?.button?.element?.isConnected },
      shared: shared?.status() ?? null,
      spicetifyFixes: otherFixes(),
      // whether the separate spicetify-fixes extension is what makes the entries work
      startupError: startup.error,
      dom: domProbe()
      // includes an outline of the bar and the aside, for selector fixes after Spotify updates
    };
  }
  function selfTest(options) {
    return runSelfTest(options, async ({ check, skip: skipFor }) => {
      const skip = (issue, name, reason = NO_BAR) => skipFor(issue, name, reason);
      for (let waited = 0; startup.phase === "registering entry point" && waited < 21e3; waited += 300) await sleep(300);
      const env = environment();
      const state = saveTestState();
      closeOpenModal();
      try {
        const copies = sameFileCopies(env.copies);
        check(
          1,
          "Exactly one copy of the extension is loaded",
          copies.length === 1,
          copies.length === 1 ? copiesDetail(env.copies) : `${copies.length} copies: ${copies.join(", ") || "none found"} (running: ${SOURCE ?? "unknown"}). Keep either the Marketplace install or the local CLI install (spicetify config extensions ${fileName()}-), not both.`
        );
        checkDuplicateGuard(check);
        checkEntryText(check);
        checkBarGone(check);
        await checkEntries(check, skip);
        await runChecks(check, skip, state.rootStyle, state.restoreButton);
        checkHoverSettings(check);
        checkHoverCss(check, skip);
      } catch (e) {
        check(9, "Self-test ran to completion", false, e?.stack || e);
      } finally {
        state.restore();
        state.checkRealKeys(check);
      }
      return env;
    });
  }

  // src/gcb/index.js
  async function main() {
    if (!claimBar()) return;
    window.__gcb = {
      version: VERSION,
      copy: COPY,
      status: () => statusReport(),
      selfTest: async () => {
        notReady("the self-test")();
        return statusReport();
      },
      openSettings: notReady("the settings")
    };
    const waiting = waitForSpicetify();
    if (waiting) await waiting;
    try {
      removeTestKeys();
      setSettings(loadSettings());
      setPresets(loadPresets());
      window.addEventListener("beforeunload", flushSettings);
      recalcTextColour();
      watchReducedMotion(applyCss);
      watchTextTriggers();
      window.__gcb = { version: VERSION, copy: COPY, status: () => statusReport(), selfTest, openSettings };
      startup.entry = enableBarContextMenu();
      setShared(joinGradientBars());
      startup.phase = "registering entry point";
      const extra = await registerSpicetifyEntries();
      if (extra) startup.entry += ` + ${extra}`;
      startup.phase = "ready";
      console.log(`[gcb] v${VERSION} ready — open the settings with a ${entryText()}, or __gcb.openSettings().`);
      if (startup.entryErrors.length) console.warn("[gcb] Spicetify entry points unavailable:", startup.entryErrors.join("; "));
    } catch (e) {
      startup.phase = "failed";
      startup.error = e?.stack || String(e);
      console.error("[gcb] Start-up failed:", e);
    }
  }
  main();
})();

// ── Gradient Bars: window.__gb ──────────────────────────────────────────────────────────────────────
(() => {
  // src/gb/config.js
  var P = "gb";
  var VERSION = "1.2.0";
  var SOURCE = document.currentScript?.src || null;

  // src/shared/claim.js
  var COPY = "gb";
  var COPY_NAMES = { gpb: "Gradient Progress Bar", gcb: "Gradient Connect Bar", gb: "Gradient Bars" };
  var COPY_FILES = { gpb: "gradientProgressBar.js", gcb: "gradientConnectBar.js", gb: "gradientBars.js" };
  var fileOf = (copy) => COPY_FILES[copy.copy] ?? copy.copy;
  var VIA = document.currentScript?.dataset?.gradientBarsVia ?? null;
  function originOf(source, via = null) {
    if (via === "forwarder") return "old-repo forwarder";
    if (!source) return "unknown";
    if (source.startsWith("https://cdn.jsdelivr.net/")) return "jsDelivr";
    if (new URL(source, location.href).pathname.startsWith("/extensions/")) return "local file";
    return "other";
  }
  var describe = (copy) => `${fileOf(copy)}${copy.from && copy.from !== "unknown" ? ` (${copy.from})` : ""}`;
  function claimBar({ id = P, copy = COPY, version = VERSION, source = SOURCE, via = VIA, registry = null, globals = window, warn = console.warn } = {}) {
    const copies = registry ?? (globals.__gradientBarsCopies ??= {});
    const entry = copies[id] ??= { active: null, skipped: [] };
    const me = { copy, version, source, via, from: originOf(source, via), warnings: 0 };
    const running = globals[`__${id}`];
    if (!entry.active && running) entry.active = { copy: running.copy ?? id, version: running.version ?? null, source: null, via: null, from: null, older: !running.copy };
    if (entry.active) {
      entry.skipped.push(me);
      me.warnings++;
      warn(`[${id}] ${COPY_NAMES[id]} already runs from ${describe(entry.active)}, so this copy (${describe(me)}) skips it. Keep only one of them installed.`);
      return false;
    }
    entry.active = me;
    return true;
  }

  // src/shared/clipboard.js
  var CLIPBOARD_TIMEOUT_MS = 1500;
  var copyContainer = () => document.body;
  var clipboardSources = {
    // where the tiers come from; the self-test swaps these for stubs
    api: () => window.Spicetify?.Platform?.ClipboardAPI,
    clipboard: () => navigator.clipboard,
    execCommand: (command) => document.execCommand(command)
  };
  async function writeClipboard(text) {
    const settle = (promise) => Promise.race([
      promise,
      new Promise((_, reject) => setTimeout(() => reject(new Error("clipboard timeout")), CLIPBOARD_TIMEOUT_MS))
    ]);
    const asyncTiers = [
      ["ClipboardAPI", () => {
        const clipboardApi = clipboardSources.api();
        if (typeof clipboardApi?.copy !== "function") throw new Error("no ClipboardAPI");
        return clipboardApi.copy(text);
      }],
      ["writeText", () => {
        const clipboard = clipboardSources.clipboard();
        if (typeof clipboard?.writeText !== "function") throw new Error("no clipboard");
        return clipboard.writeText(text);
      }]
    ];
    for (const [name, write] of asyncTiers) {
      try {
        await settle(Promise.resolve().then(write));
        return name;
      } catch {
      }
    }
    return execCommandCopy(text) ? "execCommand" : null;
  }
  function execCommandCopy(text) {
    const buffer = document.createElement("textarea");
    buffer.className = `${P}-copy-buffer`;
    buffer.value = text;
    buffer.readOnly = true;
    buffer.tabIndex = -1;
    buffer.setAttribute("aria-hidden", "true");
    Object.assign(buffer.style, { position: "fixed", top: "0", left: "0", width: "1px", height: "1px", padding: "0", border: "0", opacity: "0", pointerEvents: "none" });
    const focused = document.activeElement;
    copyContainer().append(buffer);
    buffer.focus({ preventScroll: true });
    buffer.select();
    let copied = false;
    try {
      copied = clipboardSources.execCommand("copy") === true;
    } catch {
    }
    buffer.remove();
    if (focused?.isConnected && focused !== document.body) focused.focus({ preventScroll: true });
    return copied;
  }

  // src/shared/report.js
  var tagIssue = (issue) => String(issue).includes("#") ? String(issue) : `#${issue}`;
  function createResults() {
    const results = [];
    const check = (issue, name, pass, detail = "") => results.push({ id: results.length + 1, issue: tagIssue(issue), check: name, pass: !!pass, detail: String(detail) });
    const skip = (issue, name, reason) => results.push({ id: results.length + 1, issue: tagIssue(issue), check: name, pass: null, skipped: reason, detail: "" });
    return { results, check, skip };
  }
  function summarise(results) {
    const failed = results.filter((r) => r.pass === false).length;
    const skipped = results.filter((r) => r.pass === null).length;
    const passed = results.length - failed - skipped;
    return `${passed}/${results.length - skipped} passed${skipped ? `, ${skipped} skipped` : ""}${failed ? `, ${failed} FAILED` : ""}`;
  }
  function reportLines(tag, report) {
    const oneLine = (text) => String(text).replace(/\s*\n\s*/g, " ⏎ ");
    return [
      `[${tag}] self-test: ${report.summary}`,
      ...report.results.filter((r) => r.pass === false).map((r) => `  ✗ ${r.id} ${r.issue} ${r.check} — ${oneLine(r.detail)}`)
    ];
  }
  async function printReport(tag, lines, report, { full = false } = {}) {
    console.log(lines.join("\n"));
    const copied = !!await writeClipboard(full ? JSON.stringify(report, null, 2) : lines.join("\n"));
    if (!copied) console.warn(`[${tag}] Couldn't copy the report: it's the return value.`);
  }

  // src/gb/checks.js
  async function gbChecks() {
    const { results, check } = createResults();
    const st = status();
    const copies = window.__gradientBarsCopies ?? {};
    for (const id of BARS) {
      const entry = copies[id];
      const fromHere = entry && [entry.active, ...entry.skipped].some((c) => c?.copy === "gb");
      check(
        1,
        `${COPY_NAMES[id]}: this file started its copy (it runs, or skipped with a warning)`,
        fromHere,
        entry ? `active ${entry.active?.copy}, skipped ${entry.skipped.map((c) => c.copy).join(", ") || "none"}` : "no entry in window.__gradientBarsCopies"
      );
      check(
        1,
        `${COPY_NAMES[id]}: exactly one copy runs, and status() names it`,
        !!entry?.active && st.bars[id].copy === entry.active.copy && ["gb", id].includes(entry.active.copy) && window[`__${id}`]?.copy === entry.active.copy,
        `status(): ${st.bars[id].copy}, registry: ${entry?.active?.copy}, window.__${id}.copy: ${window[`__${id}`]?.copy}`
      );
      const warned = entry?.skipped.map((c) => c.warnings) ?? [];
      check(
        1,
        `${COPY_NAMES[id]}: every skipped copy logged exactly one warning`,
        warned.every((n) => n === 1),
        warned.length ? `${entry.skipped.map((c) => `${c.copy}: ${c.warnings}`).join(", ")}` : "no copy skipped"
      );
      const styles = document.querySelectorAll(`#${id}-style`).length;
      check(1, `${COPY_NAMES[id]}: one stylesheet, so a skipped copy added none`, styles === 1, `${styles} × <style id="${id}-style">`);
    }
    const reg = window.__gradientBars;
    const ids = reg?.entries.map((e) => e.id) ?? [];
    check(
      1,
      "The shared top-bar button lists both bars, once each",
      !window.Spicetify?.Topbar?.Button || reg?.protocol === 1 && ids.filter((i) => i === "gpb").length === 1 && ids.filter((i) => i === "gcb").length === 1,
      window.Spicetify?.Topbar?.Button ? `owner ${reg?.owner}, entries ${ids.join(", ") || "none"}` : "not applicable: Spicetify.Topbar.Button missing"
    );
    const trial = (first, second, older2 = false) => {
      const registry = {};
      const globals = {};
      const warnings = [];
      const warn = (message) => warnings.push(message);
      let firstRuns = true;
      if (older2) globals.__gpb = { version: "1.7.0" };
      else {
        firstRuns = claimBar({ id: "gpb", copy: first, version: "1", source: null, registry, globals, warn });
        globals.__gpb = { version: "1", copy: first };
      }
      const secondRuns = claimBar({ id: "gpb", copy: second, version: "2", source: null, registry, globals, warn });
      return { firstRuns, secondRuns, warnings, entry: registry.gpb };
    };
    const gbFirst = trial("gb", "gpb");
    check(
      1,
      "Conflict rule: Gradient Bars first, the standalone copy skips the bar with one warning",
      gbFirst.firstRuns && !gbFirst.secondRuns && gbFirst.warnings.length === 1 && gbFirst.entry.active.copy === "gb" && gbFirst.entry.skipped.length === 1 && gbFirst.entry.skipped[0].copy === "gpb" && gbFirst.entry.skipped[0].warnings === 1,
      gbFirst.warnings[0] ?? "no warning"
    );
    const standaloneFirst = trial("gpb", "gb");
    check(
      1,
      "Conflict rule: the standalone copy first, Gradient Bars skips the bar with one warning",
      standaloneFirst.firstRuns && !standaloneFirst.secondRuns && standaloneFirst.warnings.length === 1 && standaloneFirst.entry.active.copy === "gpb" && standaloneFirst.entry.skipped[0]?.copy === "gb",
      standaloneFirst.warnings[0] ?? "no warning"
    );
    const older = trial(null, "gb", true);
    check(
      1,
      "Conflict rule: an older copy without the rule (only window.__gpb) counts as running",
      !older.secondRuns && older.warnings.length === 1 && older.entry.active.copy === "gpb" && older.entry.active.older === true,
      older.warnings[0] ?? "no warning"
    );
    return { summary: summarise(results), environment: st, results };
  }

  // src/gb/index.js
  var BARS = ["gpb", "gcb"];
  function status() {
    const bars = Object.fromEntries(BARS.map((id) => {
      const entry = window.__gradientBarsCopies?.[id];
      const api = window[`__${id}`];
      return [id, {
        name: COPY_NAMES[id],
        copy: entry?.active?.copy ?? (api ? id : null),
        version: entry?.active?.version ?? api?.version ?? null,
        from: entry?.active?.from ?? null,
        // #15: local file, jsDelivr or old-repo forwarder (null: an older copy)
        source: entry?.active?.source ?? null,
        skipped: entry?.skipped.map((c) => `${c.copy}${c.version ? ` ${c.version}` : ""}${c.from ? ` (${c.from})` : ""}`) ?? []
      }];
    }));
    return { version: VERSION, source: SOURCE, bars };
  }
  async function selfTest(options = {}) {
    const reports = {};
    const lines = [];
    for (const id of BARS) {
      const api = window[`__${id}`];
      const report = typeof api?.selfTest === "function" ? await api.selfTest({ quiet: true }) : null;
      reports[id] = report ?? null;
      if (report?.results) lines.push(...reportLines(id, report));
      else lines.push(`[${id}] self-test: not run (${api ? "already running, or this copy is too old to report" : `${COPY_NAMES[id]} isn't running`})`);
    }
    reports.gb = await gbChecks();
    lines.push(...reportLines(P, reports.gb));
    await printReport(P, lines, reports, options);
    return reports;
  }
  function main() {
    window.__gb = { version: VERSION, status, selfTest };
  }
  main();
})();
