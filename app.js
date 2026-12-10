const STORAGE_KEY = "fieldnotes-character-ledger-v1";
const CHARACTER_INDEX_KEY = "fieldnotes-character-archive-v1";
const ACTIVE_CHARACTER_KEY = "fieldnotes-active-character-v1";
const HOMEBREW_INDEX_KEY = "fieldnotes-homebrew-index-v1";
const THEME_STORAGE_KEY = "fieldnotes-theme-palette-v1";
const ROLL_MODE_STORAGE_KEY = "fieldnotes-roll-mode-v1";
const DEFAULT_THEME = { paper: "#f5f4ed", white: "#fffefa", forest: "#213b32", olive: "#65764d", rust: "#ae5e43", ink: "#26332d" };
const THEME_PRESETS = {
  woodland: { ...DEFAULT_THEME },
  night: { paper: "#dfe5dc", white: "#f7f8f2", forest: "#263b38", olive: "#536d53", rust: "#ad573d", ink: "#28352f" },
  ember: { paper: "#f3ece4", white: "#fffaf3", forest: "#4a302b", olive: "#69754c", rust: "#b44d34", ink: "#362e2a" }
};
const ADDITIONAL_RACES = [{ name: "Amethyst Greatwyrm", source: "FTD" }];
const DATA_BASE_URLS = [
  "https://raw.githubusercontent.com/5etools-mirror-3/5etools-src/main/data",
  "https://5e.tools/data"
];
const classes = {
  Artificer: { die: "d8", saves: ["con", "int"], ability: "int", resource: "Infusions" },
  Barbarian: { die: "d12", saves: ["str", "con"], ability: "str", resource: "Rage" },
  Bard: { die: "d8", saves: ["dex", "cha"], ability: "cha", resource: "Bardic Inspiration" },
  Cleric: { die: "d8", saves: ["wis", "cha"], ability: "wis", resource: "Channel Divinity" },
  Druid: { die: "d8", saves: ["int", "wis"], ability: "wis", resource: "Wild Shape" },
  Fighter: { die: "d10", saves: ["str", "con"], ability: "str", resource: "Second Wind" },
  Monk: { die: "d8", saves: ["str", "dex"], ability: "dex", resource: "Ki points" },
  Paladin: { die: "d10", saves: ["wis", "cha"], ability: "cha", resource: "Lay on Hands" },
  Ranger: { die: "d10", saves: ["str", "dex"], ability: "dex", resource: "Favored foe" },
  Rogue: { die: "d8", saves: ["dex", "int"], ability: "dex", resource: "Expertise" },
  Sorcerer: { die: "d6", saves: ["con", "cha"], ability: "cha", resource: "Sorcery points" },
  Warlock: { die: "d8", saves: ["wis", "cha"], ability: "cha", resource: "Pact feature" },
  Wizard: { die: "d6", saves: ["int", "wis"], ability: "int", resource: "Arcane recovery" },
  Custom: { die: "d8", saves: [], ability: "", resource: "" }
};
const abilities = [
  ["str", "Strength"], ["dex", "Dexterity"], ["con", "Constitution"],
  ["int", "Intelligence"], ["wis", "Wisdom"], ["cha", "Charisma"]
];
const skills = [
  ["acrobatics", "Acrobatics", "dex"], ["animalHandling", "Animal Handling", "wis"],
  ["arcana", "Arcana", "int"], ["athletics", "Athletics", "str"],
  ["deception", "Deception", "cha"], ["history", "History", "int"],
  ["insight", "Insight", "wis"], ["intimidation", "Intimidation", "cha"],
  ["investigation", "Investigation", "int"], ["medicine", "Medicine", "wis"],
  ["nature", "Nature", "int"], ["perception", "Perception", "wis"],
  ["performance", "Performance", "cha"], ["persuasion", "Persuasion", "cha"],
  ["religion", "Religion", "int"], ["sleightOfHand", "Sleight of Hand", "dex"],
  ["stealth", "Stealth", "dex"], ["survival", "Survival", "wis"]
];
const defaultSheet = {
  name: "", className: "Barbarian", race: "", subclass: "", subclassSource: "", background: "", level: 1,
  scores: { str: 15, dex: 13, con: 14, int: 10, wis: 12, cha: 8 },
  armorClass: 10, speed: 30, currentHp: 12, maxHp: 12, hitDie: "d12",
  resourceName: "Rage", resourceCurrent: 0, resourceMax: 2,
  saveProficiencies: { str: true, dex: false, con: true, int: false, wis: false, cha: false },
  skillProficiencies: {}, skillExpertise: {}, classFeatures: [], feats: [], features: "", spellAbility: "", spellSlots: Array(9).fill(0), spells: [], inventory: [],
  inspiration: false, deathSaves: { successes: 0, failures: 0 },
  baseCreature: null
};

function normalizeSheet(value) {
  return {
    ...structuredClone(defaultSheet), ...(value || {}),
    scores: { ...defaultSheet.scores, ...(value?.scores || {}) },
    saveProficiencies: { ...defaultSheet.saveProficiencies, ...(value?.saveProficiencies || {}) },
    skillProficiencies: { ...defaultSheet.skillProficiencies, ...(value?.skillProficiencies || {}) },
    skillExpertise: { ...defaultSheet.skillExpertise, ...(value?.skillExpertise || {}) },
    spellSlots: Array.from({ length: 9 }, (_, index) => Number(value?.spellSlots?.[index] || 0)),
    classFeatures: Array.isArray(value?.classFeatures) ? value.classFeatures : [],
    feats: Array.isArray(value?.feats) ? value.feats : [],
    spells: Array.isArray(value?.spells) ? value.spells : [],
    inventory: Array.isArray(value?.inventory) ? value.inventory : [],
    inspiration: Boolean(value?.inspiration),
    deathSaves: {
      successes: Math.max(0, Math.min(3, Math.floor(Number(value?.deathSaves?.successes) || 0))),
      failures: Math.max(0, Math.min(3, Math.floor(Number(value?.deathSaves?.failures) || 0)))
    }
  };
}

let characters = loadCharacterIndex();
let themeColors = loadTheme();
let activeCharacterId = characters[0]?.id || "";
try { activeCharacterId = localStorage.getItem(ACTIVE_CHARACTER_KEY) || activeCharacterId; } catch { /* Continue without browser storage. */ }
let sheet = normalizeSheet(characters.find((character) => character.id === activeCharacterId)?.sheet || defaultSheet);
let homebrewRecords = loadHomebrewIndex();
let catalogData = { books: [], adventures: [], classes: [], races: [], classProgression: {}, feats: [], monsterSources: {} };
let currentLibraryKind = "books";
let pendingTargetLevel = null;
let currentLevelFeature = null;
let creationStep = "identity";
let currentMonsterEntries = [];
let selectedMonster = null;
const monsterCatalogCache = new Map();
let monsterLoadToken = 0;
let saveTimer;
let toastTimer;
let catalogKind = "spells";
let selectedCatalogEntry = null;
const catalogCache = { spells: null, items: null };
const catalogLoading = { spells: null, items: null };
const $ = (selector) => document.querySelector(selector);
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

function storeLocal(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function loadTheme() {
  try {
    const stored = JSON.parse(localStorage.getItem(THEME_STORAGE_KEY) || "{}");
    return Object.fromEntries(Object.keys(DEFAULT_THEME).map((key) => [key, /^#[0-9a-f]{6}$/i.test(stored[key] || "") ? stored[key] : DEFAULT_THEME[key]]));
  } catch {
    return { ...DEFAULT_THEME };
  }
}

function applyTheme() {
  const root = document.documentElement;
  for (const [key, value] of Object.entries(themeColors)) root.style.setProperty(`--${key}`, value);
  document.querySelectorAll("[data-theme-color]").forEach((input) => { input.value = themeColors[input.dataset.themeColor]; });
  document.querySelectorAll("[data-theme-preset]").forEach((button) => {
    const preset = THEME_PRESETS[button.dataset.themePreset];
    button.classList.toggle("active", Object.keys(DEFAULT_THEME).every((key) => preset[key] === themeColors[key]));
  });
}

function saveTheme() {
  storeLocal(THEME_STORAGE_KEY, JSON.stringify(themeColors));
  applyTheme();
}

function loadSheet() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!stored || typeof stored !== "object") return structuredClone(defaultSheet);
    return {
      ...structuredClone(defaultSheet), ...stored,
      scores: { ...defaultSheet.scores, ...(stored.scores || {}) },
      saveProficiencies: { ...defaultSheet.saveProficiencies, ...(stored.saveProficiencies || {}) },
      skillProficiencies: { ...defaultSheet.skillProficiencies, ...(stored.skillProficiencies || {}) },
      skillExpertise: { ...defaultSheet.skillExpertise, ...(stored.skillExpertise || {}) },
      classFeatures: Array.isArray(stored.classFeatures) ? stored.classFeatures : [],
      feats: Array.isArray(stored.feats) ? stored.feats : [],
      spellSlots: Array.from({ length: 9 }, (_, index) => Number(stored.spellSlots?.[index] || 0)),
      spells: Array.isArray(stored.spells) ? stored.spells : [],
      inventory: Array.isArray(stored.inventory) ? stored.inventory : []
    };
  } catch {
    return structuredClone(defaultSheet);
  }
}

function createId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const random = Math.random() * 16 | 0;
    return (char === "x" ? random : (random & 3 | 8)).toString(16);
  });
}

function loadCharacterIndex() {
  try {
    const stored = JSON.parse(localStorage.getItem(CHARACTER_INDEX_KEY) || "[]");
    if (Array.isArray(stored) && stored.length) return stored.filter((entry) => entry?.id && entry.sheet);
  } catch {
    // Continue with the legacy single-sheet value.
  }
  try {
    const legacy = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (legacy && typeof legacy === "object" && !Array.isArray(legacy)) {
      return [{ id: createId(), name: legacy.name || "Imported character", className: legacy.className || "Barbarian", race: legacy.race || "", level: legacy.level || 1, updatedAt: new Date().toISOString(), sheet: { ...structuredClone(defaultSheet), ...legacy } }];
    }
  } catch {
    // A malformed legacy value should not prevent creating a new sheet.
  }
  return [];
}

function loadHomebrewIndex() {
  try {
    const stored = JSON.parse(localStorage.getItem(HOMEBREW_INDEX_KEY) || "[]");
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

function currentCharacterRecord() {
  return characters.find((character) => character.id === activeCharacterId);
}

function makeCharacterRecord(id, characterSheet) {
  return {
    id,
    name: characterSheet.name || "Unnamed adventurer",
    className: characterSheet.className || "Custom",
    race: characterSheet.race || "",
    level: Number(characterSheet.level) || 1,
    updatedAt: new Date().toISOString(),
    sheet: structuredClone(characterSheet)
  };
}

async function loadCharacterFiles() {
  try {
    const response = await fetch("/api/characters");
    if (!response.ok) return;
    const serverRecords = await response.json();
    if (!Array.isArray(serverRecords)) return;
    for (const record of serverRecords) {
      if (!record?.id || !record.sheet) continue;
      const index = characters.findIndex((entry) => entry.id === record.id);
      if (index < 0) characters.push(record);
      else characters[index] = record;
    }
    storeLocal(CHARACTER_INDEX_KEY, JSON.stringify(characters));
    if (!activeCharacterId && characters.length) {
      activeCharacterId = characters[0].id;
      sheet = normalizeSheet(characters[0].sheet);
    } else if (activeCharacterId) {
      const active = characters.find((character) => character.id === activeCharacterId);
      if (active?.sheet) sheet = normalizeSheet(active.sheet);
    }
  } catch {
    // File API is unavailable when the page is opened directly; localStorage remains active.
  }
}

async function loadHomebrewFiles() {
  try {
    const response = await fetch("/api/homebrew");
    if (!response.ok) return;
    const records = await response.json();
    if (!Array.isArray(records)) return;
    for (const record of records) {
      if (!record?.id || !record.kind || !record.name) continue;
      const index = homebrewRecords.findIndex((entry) => entry.id === record.id);
      if (index < 0) homebrewRecords.push(record);
      else homebrewRecords[index] = record;
    }
    storeLocal(HOMEBREW_INDEX_KEY, JSON.stringify(homebrewRecords));
  } catch {
    // Keep using the browser copy when the localhost file service is unavailable.
  }
}

async function loadLibraryCatalogs() {
  const [bookData, adventureData, raceData, classIndex, featData] = await Promise.all([
    fetchCatalogFile("books.json"),
    fetchCatalogFile("adventures.json"),
    fetchCatalogFile("races.json"),
    fetchCatalogFile("class/index.json"),
    fetchCatalogFile("feats.json")
  ]);
  catalogData.books = (bookData.book || []).map((book) => ({ name: book.name, source: book.source || book.id, id: book.id || book.source }));
  catalogData.adventures = (adventureData.adventure || []).map((adventure) => ({ name: adventure.name, source: adventure.source || adventure.id, id: adventure.id || adventure.source }));
  const raceMap = new Map();
  for (const race of [...(raceData.race || []), ...(raceData.subrace || [])]) {
    if (!race.name) continue;
    const existing = raceMap.get(race.name);
    if (!existing || race.source === "PHB" || race.source === "XPHB") raceMap.set(race.name, { name: race.name, source: race.source || "" });
  }
  catalogData.races = [...raceMap.values()].sort((left, right) => left.name.localeCompare(right.name));
  catalogData.feats = [...new Map((featData.feat || []).filter((feat) => feat.name).map((feat) => [`${feat.name}|${feat.source}`, { name: feat.name, source: feat.source || "" }])).values()]
    .sort((left, right) => left.name.localeCompare(right.name));
  const classResults = await Promise.allSettled(Object.entries(classIndex).map(async ([key, file]) => {
    const classData = await fetchCatalogFile(`class/${file}`);
    return (classData.class || []).map((entry) => ({
      name: entry.name,
      source: entry.source || key.toUpperCase(),
      hitDie: entry.hd?.faces || null,
      features: (entry.classFeatures || []).map((featureRef) => {
        const parts = String(typeof featureRef === "string" ? featureRef : featureRef.classFeature || "").split("|");
        return { name: parts[0] || "Class feature", level: Number(parts[3]) || 0, source: parts[4] || entry.source, subclass: Boolean(featureRef.gainSubclassFeature) };
      }),
      subclasses: (classData.subclass || [])
        .filter((subclass) => subclass.className === entry.name && (subclass.classSource || entry.source) === entry.source)
        .map((subclass) => {
          const copiedFrom = subclass._copy && (classData.subclass || []).find((candidate) =>
            candidate.name === subclass._copy.name && candidate.source === subclass._copy.source &&
            candidate.classSource === subclass._copy.classSource && Array.isArray(candidate.subclassFeatures));
          const featureRefs = subclass.subclassFeatures || copiedFrom?.subclassFeatures || [];
          return {
            name: subclass.name,
            source: subclass.source || entry.source,
            classSource: subclass.classSource || entry.source,
            features: featureRefs.map((featureRef) => {
              const parts = String(typeof featureRef === "string" ? featureRef : featureRef.subclassFeature || "").split("|");
              return { name: parts[0] || "Subclass feature", level: Number(parts[5]) || 0, source: parts[6] || subclass.source || entry.source };
            })
          };
        })
    }));
  }));
  const classMap = new Map();
  for (const result of classResults) {
    if (result.status !== "fulfilled") continue;
    for (const entry of result.value) {
      if (!entry.name) continue;
      if (!classMap.has(entry.name) || entry.source === "PHB" || entry.source === "XPHB") {
        classMap.set(entry.name, entry);
        catalogData.classProgression[entry.name] = { source: entry.source, features: entry.features, subclasses: entry.subclasses };
      }
    }
  }
  catalogData.classes = [...classMap.values()].sort((left, right) => left.name.localeCompare(right.name));
  renderClassOptions();
  renderRaceOptions();
  populateCreationChoices();
  renderHomeBooks();
  renderLibraryList();
}

async function loadMonsterCatalog() {
  const sourceSelect = $("#monster-source-select");
  const monsterSelect = $("#monster-select");
  const status = $("#monster-status");
  try {
    catalogData.monsterSources = await fetchCatalogFile("bestiary/index.json");
    renderMonsterSourceOptions();
    const sources = Object.keys(catalogData.monsterSources).sort((left, right) => left.localeCompare(right));
    const defaultSource = sources.includes("MM") ? "MM" : sources[0];
    if (defaultSource) {
      sourceSelect.value = defaultSource;
      await loadMonsterSource(defaultSource);
    }
  } catch (error) {
    sourceSelect.innerHTML = '<option value="">Monster catalog unavailable</option>';
    monsterSelect.innerHTML = '<option value="">Paste a stat block instead</option>';
    status.textContent = `Monster catalog unavailable: ${error.message} You can still paste a stat block.`;
    status.classList.add("error");
  }
}

function renderMonsterSourceOptions(selected = $("#monster-source-select").value) {
  const select = $("#monster-source-select");
  const books = new Map(catalogData.books.map((book) => [book.source, book.name]));
  const sources = Object.keys(catalogData.monsterSources).sort((left, right) => left.localeCompare(right));
  select.innerHTML = `<option value="">Choose a sourcebook</option>${sources.map((source) =>
    `<option value="${esc(source)}">${esc(source)}${books.has(source) ? ` | ${esc(books.get(source))}` : ""}</option>`
  ).join("")}`;
  if (sources.includes(selected)) select.value = selected;
}

async function loadMonsterSource(source) {
  const file = catalogData.monsterSources[source];
  if (!file) return;
  const token = ++monsterLoadToken;
  const status = $("#monster-status");
  const monsterSelect = $("#monster-select");
  selectedMonster = null;
  currentMonsterEntries = [];
  monsterSelect.disabled = true;
  monsterSelect.innerHTML = '<option value="">Loading monsters...</option>';
  status.classList.remove("error");
  status.textContent = `Loading monsters from ${source}...`;
  try {
    let data = monsterCatalogCache.get(source);
    if (!data) {
      data = await fetchCatalogFile(`bestiary/${file}`);
      monsterCatalogCache.set(source, data);
    }
    if (token !== monsterLoadToken) return;
    currentMonsterEntries = (data.monster || []).filter((monster) => monster.name).sort((left, right) => left.name.localeCompare(right.name));
    monsterSelect.innerHTML = `<option value="">Choose a monster</option>${currentMonsterEntries.map((monster, index) => {
      const cr = monster.cr?.cr || monster.cr;
      return `<option value="${index}">${esc(monster.name)}${cr ? ` | CR ${esc(cr)}` : ""}</option>`;
    }).join("")}`;
    monsterSelect.disabled = currentMonsterEntries.length === 0;
    status.textContent = `${currentMonsterEntries.length} monsters loaded from ${source}. Choose one to use it as your character ancestry and stat base.`;
  } catch (error) {
    if (token !== monsterLoadToken) return;
    monsterSelect.innerHTML = '<option value="">Could not load monsters</option>';
    status.textContent = `Could not load monsters from ${source}: ${error.message} You can still paste a stat block.`;
    status.classList.add("error");
  }
}

function renderCharacterArchive() {
  const list = $("#character-list");
  if (!list) return;
  $("#character-count").textContent = characters.length;
  $("#character-file-count").textContent = `${characters.length} ${characters.length === 1 ? "file" : "files"}`;
  if (!characters.length) {
    list.innerHTML = '<p class="empty-state">Your character archive is empty. Create an adventurer to get started.</p>';
    return;
  }
  list.innerHTML = [...characters].sort((left, right) => (right.updatedAt || "").localeCompare(left.updatedAt || "")).map((character) => `
    <article class="character-card">
      <div class="character-card-top"><strong class="character-card-name">${esc(character.name || "Unnamed adventurer")}</strong><span class="character-card-level">LEVEL ${esc(character.level || 1)}</span></div>
      <p class="character-card-meta">${esc([character.race, character.className].filter(Boolean).join(" | ") || "Unassigned")}</p>
      <code class="record-file-path">data/characters/${esc(character.id)}.json</code>
      <div class="character-card-actions"><button class="button button-quiet" data-open-character="${esc(character.id)}" type="button">Open sheet</button><button class="text-button danger" data-delete-character="${esc(character.id)}" type="button">Delete</button></div>
    </article>`).join("");
}

function renderHomeBooks() {
  const container = $("#home-books");
  if (!container) return;
  if (!catalogData.books.length) {
    container.innerHTML = '<p class="empty-state">Book catalog unavailable. Open the Library to retry.</p>';
    return;
  }
  container.innerHTML = catalogData.books.slice(0, 8).map((book) => `
    <a class="home-book-link" href="https://5e.tools/book.html#${encodeURIComponent(String(book.source).toLowerCase())}" target="_blank" rel="noopener noreferrer"><span class="home-book-code">${esc(book.source)}</span><span class="home-book-title">${esc(book.name)}</span><span aria-hidden="true">&#8599;</span></a>`).join("");
}

function renderLibraryList() {
  const list = $("#book-list");
  if (!list) return;
  const entries = currentLibraryKind === "books" ? catalogData.books : catalogData.adventures;
  const query = $("#library-search").value.trim().toLocaleLowerCase();
  const matches = entries.filter((entry) => !query || `${entry.name} ${entry.source}`.toLocaleLowerCase().includes(query));
  $("#library-status").textContent = entries.length ? `${matches.length} of ${entries.length} ${currentLibraryKind} in the catalog.` : "Catalog is loading or unavailable.";
  if (!matches.length) {
    list.innerHTML = '<p class="empty-state">No matching titles in this shelf.</p>';
    return;
  }
  list.innerHTML = matches.map((entry) => {
    const page = currentLibraryKind === "books" ? "book.html" : "adventure.html";
    return `<a class="book-card" href="https://5e.tools/${page}#${encodeURIComponent(String(entry.source).toLowerCase())}" target="_blank" rel="noopener noreferrer"><span class="book-card-code">${esc(entry.source)}</span><span class="book-card-copy"><strong>${esc(entry.name)}</strong><small>${currentLibraryKind === "books" ? "SOURCEBOOK" : "ADVENTURE"}</small></span><span aria-hidden="true">&#8599;</span></a>`;
  }).join("");
}

function renderHomebrewList() {
  const list = $("#homebrew-list");
  if (!list) return;
  if (!homebrewRecords.length) {
    list.innerHTML = '<p class="empty-state">No homebrew options yet.</p>';
    return;
  }
  list.innerHTML = [...homebrewRecords].sort((left, right) => left.name.localeCompare(right.name)).map((record) => `
    <article class="homebrew-card"><div><strong>${esc(record.name)}</strong><small>${esc(record.kind)}</small></div><p>${esc(record.summary || "")}</p><code>${esc(JSON.stringify(record.details || {}))}</code><code class="record-file-path">data/homebrew/${esc(record.kind)}/${esc(record.id)}.json</code><button class="text-button danger" data-delete-homebrew="${esc(record.id)}" type="button">Delete file</button></article>`).join("");
}

function populateCreationChoices() {
  const classSelect = $("#new-character-class");
  const raceSelect = $("#new-character-race");
  if (!classSelect || !raceSelect) return;
  const classNames = catalogData.classes.length ? catalogData.classes.map((entry) => entry.name) : Object.keys(classes).filter((name) => name !== "Custom");
  classSelect.innerHTML = classNames.map((name) => `<option value="${esc(name)}">${esc(name)}</option>`).join("");
  const raceOptions = [...catalogData.races];
  if (!raceOptions.some((entry) => entry.name === "Human")) raceOptions.push({ name: "Human", source: "" });
  for (const race of ADDITIONAL_RACES) {
    if (!raceOptions.some((entry) => entry.name === race.name)) raceOptions.push(race);
  }
  raceSelect.innerHTML = raceOptions.length
    ? raceOptions.map((race) => `<option value="${esc(race.name)}">${esc(race.name)}${race.source ? ` | ${esc(race.source)}` : ""}</option>`).join("")
    : '<option value="Human">Human</option>';
  renderCreationSubclassChoices(classSelect.value);
}

function renderCreationSubclassChoices(className) {
  const select = $("#new-character-subclass");
  if (!select) return;
  const subclasses = catalogData.classProgression[className]?.subclasses || [];
  select.innerHTML = `<option value="">Not chosen</option>${subclasses.map((subclass, index) =>
    `<option value="${index}">${esc(subclass.name)} | ${esc(subclass.source)}</option>`
  ).join("")}`;
  select.disabled = subclasses.length === 0;
}

function renderCreationScores() {
  $("#creation-scores").innerHTML = abilities.map(([key, label]) => `
    <label class="creation-score"><span>${label.toUpperCase()}</span><input type="number" min="1" max="9999" value="${defaultSheet.scores[key]}" data-create-score="${key}" aria-label="${label} score"><output data-create-mod="${key}">${signed(modifier(defaultSheet.scores[key]))}</output></label>`).join("");
}

function setCreationStep(step) {
  creationStep = step;
  document.querySelectorAll("[data-create-panel]").forEach((panel) => { panel.hidden = panel.dataset.createPanel !== step; });
  document.querySelectorAll("[data-create-indicator]").forEach((indicator) => indicator.classList.toggle("active", indicator.dataset.createIndicator === step));
  $("#creation-review-name").textContent = $("#new-character-name").value.trim() || "Unnamed adventurer";
  const className = $("#new-character-class").value || "Choose a class";
  const raceName = $("#new-character-race").value || "Choose a race";
  const selectedSubclass = $("#new-character-subclass").value === ""
    ? null
    : catalogData.classProgression[className]?.subclasses?.[Number($("#new-character-subclass").value)];
  $("#creation-review-class").textContent = `${raceName} | ${className}${selectedSubclass ? ` | ${selectedSubclass.name}` : ""}`;
}

async function openCreateCharacter() {
  populateCreationChoices();
  $("#new-character-name").value = "";
  $("#new-character-level").value = "1";
  renderCreationScores();
  setCreationStep("identity");
  $("#character-dialog").showModal();
  $("#new-character-name").focus();
  if (!catalogData.classes.length) {
    try { await loadLibraryCatalogs(); } catch { /* The built-in 5e choices remain usable offline. */ }
  }
}

function openView(view) {
  $("#home-view").hidden = view !== "home";
  $("#library-view").hidden = view !== "library";
  $("#editor-view").hidden = view !== "sheet";
  document.querySelectorAll("[data-view]").forEach((link) => link.classList.toggle("active", link.dataset.view === view));
  if (view === "library") {
    if (!catalogData.books.length) loadLibraryCatalogs().catch(() => renderLibraryList());
    renderHomebrewList();
  }
  if (view === "sheet" && !activeCharacterId) openCreateCharacter();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function initializeApp() {
  applyTheme();
  try {
    const savedRollMode = localStorage.getItem(ROLL_MODE_STORAGE_KEY);
    if (["normal", "advantage", "disadvantage"].includes(savedRollMode)) $("#roll-mode").value = savedRollMode;
  } catch {
    // Keep the default roll mode when browser storage is unavailable.
  }
  renderCharacterArchive();
  renderHomebrewList();
  renderCreationScores();
  renderRaceOptions();
  openView("home");
  await Promise.allSettled([loadCharacterFiles(), loadHomebrewFiles(), loadLibraryCatalogs(), loadMonsterCatalog()]);
  renderMonsterSourceOptions();
  for (const record of homebrewRecords) {
    if (record.kind === "classes" && !catalogData.classes.some((entry) => entry.name === record.name)) {
      catalogData.classes.push({ name: record.name, source: "Homebrew", hitDie: Number(record.details?.hitDie) || null });
    }
    if (record.kind === "races" && !catalogData.races.some((entry) => entry.name === record.name)) {
      catalogData.races.push({ name: record.name, source: "Homebrew" });
    }
  }
  catalogData.classes.sort((left, right) => left.name.localeCompare(right.name));
  catalogData.races.sort((left, right) => left.name.localeCompare(right.name));
  if (activeCharacterId && catalogData.classProgression[sheet.className]) {
    const previousFeatures = JSON.stringify(sheet.classFeatures);
    populateClassFeatures();
    render();
    if (JSON.stringify(sheet.classFeatures) !== previousFeatures) queueSave();
  }
  renderClassOptions();
  renderRaceOptions();
  populateCreationChoices();
  renderCharacterArchive();
  renderHomebrewList();
}

async function deleteCharacter(id) {
  const record = characters.find((character) => character.id === id);
  if (!record || !window.confirm(`Delete ${record.name || "this character"}? Its local JSON file will be removed when the file server is running.`)) return;
  characters = characters.filter((character) => character.id !== id);
  storeLocal(CHARACTER_INDEX_KEY, JSON.stringify(characters));
  fetch(`/api/characters/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
  if (activeCharacterId === id) {
    activeCharacterId = characters[0]?.id || "";
    storeLocal(ACTIVE_CHARACTER_KEY, activeCharacterId);
    sheet = normalizeSheet(characters[0]?.sheet || defaultSheet);
    openView("home");
  }
  renderCharacterArchive();
  showToast("Character removed from archive");
}

function saveHomebrewFile() {
  const name = $("#homebrew-name").value.trim();
  const kind = $("#homebrew-kind").value;
  const summary = $("#homebrew-summary").value.trim();
  const detailsText = $("#homebrew-details").value.trim();
  let details = {};
  try {
    if (detailsText) details = JSON.parse(detailsText);
    if (!details || typeof details !== "object" || Array.isArray(details)) throw new Error("Details must be a JSON object.");
  } catch (error) {
    $("#homebrew-error").textContent = error.message || "Details must be valid JSON.";
    return;
  }
  const record = { id: createId(), kind, name, summary, details, source: "Homebrew", createdAt: new Date().toISOString() };
  homebrewRecords.push(record);
  storeLocal(HOMEBREW_INDEX_KEY, JSON.stringify(homebrewRecords));
  fetch("/api/homebrew", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(record)
  }).then((response) => {
    if (!response.ok) showToast("Saved in this browser; run server.py to create a JSON file");
  }).catch(() => showToast("Saved in this browser; run server.py to create a JSON file"));
  if (kind === "classes") {
    catalogData.classes.push({ name, source: "Homebrew", hitDie: Number(details.hitDie) || null });
    renderClassOptions();
    populateCreationChoices();
  }
  if (kind === "races") {
    catalogData.races.push({ name, source: "Homebrew" });
    catalogData.races.sort((left, right) => left.name.localeCompare(right.name));
    populateCreationChoices();
  }
  renderHomebrewList();
  $("#homebrew-dialog").close();
  showToast("Homebrew option saved");
}

async function importSourceData(file) {
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    const data = parsed.data && typeof parsed.data === "object" ? parsed.data : parsed;
    const fallbackSource = /humblewood/i.test(file.name) ? "Humblewood" : "Imported JSON";
    const collections = [
      ["spells", ["spell", "spells"]],
      ["items", ["item", "items", "baseitem"]],
      ["monsters", ["monster", "monsters"]],
      ["classes", ["class", "classes"]],
      ["races", ["race", "races", "subrace"]]
    ];
    const imported = [];
    for (const [kind, keys] of collections) {
      for (const key of keys) {
        const values = data[key];
        if (!Array.isArray(values)) continue;
        for (const entry of values) {
          if (!entry || typeof entry !== "object" || !entry.name) continue;
          const source = entry.source || data.source || parsed.source || fallbackSource;
          if (homebrewRecords.some((record) => record.kind === kind && record.name === entry.name && record.source === source)) continue;
          imported.push({
            id: createId(),
            kind,
            name: String(entry.name).slice(0, 100),
            summary: `${source} | Imported source data`,
            source,
            details: entry,
            createdAt: new Date().toISOString()
          });
        }
      }
    }
    if (!imported.length) {
      showToast("No supported 5e.tools records found in that file");
      return;
    }
    if (!window.confirm(`Import ${imported.length} options from ${file.name} into individual homebrew JSON files?`)) return;
    homebrewRecords.push(...imported);
    storeLocal(HOMEBREW_INDEX_KEY, JSON.stringify(homebrewRecords));
    for (const record of imported) {
      if (record.kind === "classes" && !catalogData.classes.some((entry) => entry.name === record.name)) {
        catalogData.classes.push({ name: record.name, source: record.source, hitDie: Number(record.details.hd?.faces) || null });
      }
      if (record.kind === "races" && !catalogData.races.some((entry) => entry.name === record.name)) {
        catalogData.races.push({ name: record.name, source: record.source });
      }
    }
    catalogData.classes.sort((left, right) => left.name.localeCompare(right.name));
    catalogData.races.sort((left, right) => left.name.localeCompare(right.name));
    renderHomebrewList();
    renderClassOptions();
    populateCreationChoices();
    const batches = [];
    for (let index = 0; index < imported.length; index += 20) batches.push(imported.slice(index, index + 20));
    let fileCount = 0;
    for (const batch of batches) {
      const results = await Promise.allSettled(batch.map((record) => fetch("/api/homebrew", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(record)
      })));
      fileCount += results.filter((result) => result.status === "fulfilled" && result.value.ok).length;
    }
    showToast(fileCount === imported.length ? `${imported.length} options saved as individual files` : `${imported.length} options imported; start server.py to write JSON files`);
  } catch (error) {
    showToast(error.message || "Could not import that JSON file");
  } finally {
    $("#source-import-file").value = "";
  }
}

function modifier(score) {
  return Math.floor((Number(score) - 10) / 2) || 0;
}

function signed(value) {
  return `${value >= 0 ? "+" : ""}${value}`;
}

function rollCheck(label, modifierValue, mode = $("#roll-mode").value) {
  const first = Math.floor(Math.random() * 20) + 1;
  const second = mode === "normal" ? null : Math.floor(Math.random() * 20) + 1;
  const natural = second === null
    ? first
    : mode === "advantage" ? Math.max(first, second) : Math.min(first, second);
  const modifier = Number(modifierValue) || 0;
  const total = natural + modifier;
  const dice = second === null ? `${first}` : `${first}, ${second}`;
  const tray = $("#roll-tray");
  tray.hidden = false;
  tray.classList.toggle("critical", natural === 20);
  tray.classList.toggle("fumble", natural === 1);
  $("#roll-result").textContent = `${label} · ${signed(total)}`;
  $("#roll-breakdown").textContent = second === null
    ? `d20 (${dice}) ${modifier === 0 ? "" : `${modifier >= 0 ? "+" : "−"} ${Math.abs(modifier)} `}= ${total}`
    : `${mode === "advantage" ? "Advantage" : "Disadvantage"} · d20 (${dice}) → ${natural} ${modifier === 0 ? "" : `${modifier >= 0 ? "+" : "−"} ${Math.abs(modifier)} `}= ${total}`;
  return { natural, total };
}

function proficiencyBonus() {
  return 2 + Math.floor((Math.max(1, Number(sheet.level) || 1) - 1) / 4);
}

function renderAbilities() {
  $("#ability-list").innerHTML = abilities.map(([key, label]) => `
    <div class="ability-row">
      <label class="ability-name" for="score-${key}">${label.toUpperCase()}</label>
      <input class="ability-score" id="score-${key}" data-ability="${key}" type="number" min="1" max="9999" value="${esc(sheet.scores[key])}" aria-label="${label} score">
      <output class="ability-mod" id="mod-${key}">${signed(modifier(sheet.scores[key]))}</output>
      <button class="roll-button" type="button" data-roll-ability="${key}" aria-label="Roll ${label} check">d20</button>
    </div>`).join("");
}

function renderProficiencies() {
  const saves = abilities.map(([key, label]) => `
    <div class="check-row"><label><input type="checkbox" data-save="${key}" ${sheet.saveProficiencies[key] ? "checked" : ""}><span>${label}</span></label><output class="save-bonus" id="save-${key}"></output><button class="roll-button" type="button" data-roll-save="${key}" aria-label="Roll ${label} saving throw">d20</button></div>`).join("");
  $("#saving-throws").innerHTML = saves;
  $("#skill-list").innerHTML = skills.map(([key, label]) => `
    <div class="skill-row"><label class="skill-proficiency"><input type="checkbox" data-skill="${key}" ${sheet.skillProficiencies[key] ? "checked" : ""}><span>${label}</span></label><output class="skill-bonus" id="skill-${key}"></output><label class="expertise-toggle" title="Expertise"><input type="checkbox" data-expertise="${key}" ${sheet.skillExpertise[key] ? "checked" : ""}><span>EXP</span></label><button class="roll-button" type="button" data-roll-skill="${key}" aria-label="Roll ${label} check">d20</button></div>`).join("");
}

function renderDeathSaves() {
  for (const kind of ["successes", "failures"]) {
    const container = $(`#death-${kind}`);
    const count = sheet.deathSaves[kind];
    container.innerHTML = Array.from({ length: 3 }, (_, index) =>
      `<button class="death-save-pip ${index < count ? `marked ${kind}` : ""}" type="button" data-death-save="${kind}" data-death-index="${index}" aria-pressed="${index < count}" aria-label="${kind === "successes" ? "Success" : "Failure"} ${index + 1} of 3"></button>`
    ).join("");
  }
  const status = $("#death-save-status");
  if (sheet.currentHp > 0) status.textContent = "Track successes and failures while at 0 HP.";
  else if (sheet.deathSaves.successes >= 3) status.textContent = "Stable — 3 successful death saves.";
  else if (sheet.deathSaves.failures >= 3) status.textContent = "3 failed death saves.";
  else status.textContent = `${sheet.deathSaves.successes} successes · ${sheet.deathSaves.failures} failures`;
  $("#death-save-roll").disabled = sheet.currentHp > 0 || sheet.deathSaves.successes >= 3 || sheet.deathSaves.failures >= 3;
}

function renderClassOptions() {
  const select = $("#class-select");
  const classNames = [...new Set([...Object.keys(classes), ...catalogData.classes.map((entry) => entry.name)])];
  select.innerHTML = classNames.map((name) => `<option value="${esc(name)}">${esc(name)}</option>`).join("");
  if (!classNames.includes(sheet.className)) {
    const customOption = document.createElement("option");
    customOption.value = sheet.className;
    customOption.textContent = sheet.className;
    select.insertBefore(customOption, select.lastElementChild);
  }
  select.value = sheet.className;
  renderSubclassOptions();
}

function renderSubclassOptions() {
  const select = $("#subclass-input");
  if (!select) return;
  const subclasses = catalogData.classProgression[sheet.className]?.subclasses || [];
  const selectedIndex = subclasses.findIndex((subclass) =>
    subclass.name === sheet.subclass && (!sheet.subclassSource || subclass.source === sheet.subclassSource));
  const isCustom = Boolean(sheet.subclass && selectedIndex < 0);
  select.innerHTML = `<option value="">Not chosen</option>${subclasses.map((subclass, index) =>
    `<option value="${index}" ${index === selectedIndex ? "selected" : ""}>${esc(subclass.name)} | ${esc(subclass.source)}</option>`
  ).join("")}<option value="custom">Other / custom...</option>`;
  if (isCustom) select.value = "custom";
  const customInput = $("#custom-subclass-input");
  customInput.hidden = select.value !== "custom";
  customInput.value = isCustom ? sheet.subclass : "";
  select.disabled = false;
  if (selectedIndex < 0 && !sheet.subclass) select.value = "";
}

function renderRaceOptions() {
  const list = $("#race-options");
  if (!list) return;
  const names = new Set([...list.options].map((option) => option.value));
  for (const race of catalogData.races) if (race.name) names.add(race.name);
  for (const race of ADDITIONAL_RACES) names.add(race.name);
  if (sheet.race) names.add(sheet.race);
  list.innerHTML = [...names].sort((left, right) => left.localeCompare(right))
    .map((name) => `<option value="${esc(name)}"></option>`).join("");
}

function renderLevelOptions() {
  const select = $("#level-input");
  if (!select.options.length) {
    select.innerHTML = Array.from({ length: 20 }, (_, index) =>
      `<option value="${index + 1}">${index + 1}</option>`).join("");
  }
}

function renderClassSummary() {
  const details = classes[sheet.className] || classes.Custom;
  const remoteClass = catalogData.classes.find((entry) => entry.name === sheet.className);
  const hitDie = sheet.hitDie || details.die || (remoteClass?.hitDie ? `d${remoteClass.hitDie}` : "d8");
  $("#hit-die").value = hitDie;
  const saves = details.saves.length ? details.saves.map((key) => key.toUpperCase()).join(" & ") : "Choose saving throws";
  $("#class-summary").innerHTML = `${esc(hitDie)} hit die <span>&middot;</span> ${esc(saves)} saves`;
  $("#resource-name").value = sheet.resourceName ?? details.resource;
}

function renderSpellSlots() {
  const activeLevel = Math.min(9, Math.max(0, Number(sheet.level) || 1));
  $("#spell-slots").innerHTML = sheet.spellSlots.map((count, index) => `
    <label class="slot-cell ${index + 1 > activeLevel ? "disabled" : ""}"><span>${index + 1}${[1, 2, 3].includes(index + 1) ? ["st", "nd", "rd"][index] : "th"}</span><input type="number" min="0" max="99" value="${esc(count)}" data-slot="${index}" aria-label="Level ${index + 1} spell slots"></label>`).join("");
}

function renderSpells() {
  const list = $("#spell-list");
  if (!sheet.spells.length) {
    list.innerHTML = '<p class="empty-state">No spells recorded yet.</p>';
    return;
  }
  list.innerHTML = sheet.spells.map((spell, index) => `
    <div class="spell-row">
      <span class="spell-level-tag">${Number(spell.level) === 0 ? "CANTRIP" : `LEVEL ${esc(spell.level)}`}</span>
      <span class="spell-name">${esc(spell.name)}${spell.prepared ? '<i class="spell-prepared" title="Prepared"></i>' : ""}</span>
      <span class="spell-detail">${esc(spell.school || spell.notes || "")} ${spell.source ? `| ${esc(spell.source)}` : ""}</span>
      <button class="remove-spell" data-remove-spell="${index}" type="button" aria-label="Remove ${esc(spell.name)}">&times;</button>
    </div>`).join("");
}

function renderInventory() {
  const list = $("#inventory-list");
  const items = sheet.inventory || [];
  const totalWeight = items.reduce((total, item) => total + (Number(item.weight) || 0) * (Number(item.quantity) || 1), 0);
  $("#inventory-count").textContent = `${items.reduce((total, item) => total + (Number(item.quantity) || 1), 0)} items`;
  $("#inventory-weight").textContent = `${Number(totalWeight.toFixed(1))} lb`;
  if (!items.length) {
    list.innerHTML = '<p class="empty-state">No equipment recorded yet.</p>';
    return;
  }
  list.innerHTML = items.map((item, index) => `
    <div class="inventory-row">
      <div class="inventory-item-copy"><strong>${esc(item.name)}</strong><small>${esc([item.type || item.notes, item.rarity, item.source].filter(Boolean).join(" | ") || "Custom item")}</small></div>
      <label class="quantity-field"><span>QTY</span><input type="number" min="1" max="999" value="${esc(item.quantity || 1)}" data-item-quantity="${index}" aria-label="${esc(item.name)} quantity"></label>
      <label class="equipped-field" title="Equipped"><input type="checkbox" data-item-equipped="${index}" ${item.equipped ? "checked" : ""}><span>EQ</span></label>
      <button class="remove-spell" data-remove-item="${index}" type="button" aria-label="Remove ${esc(item.name)}">&times;</button>
    </div>`).join("");
}

function renderProgressionLists() {
  const classFeatures = sheet.classFeatures || [];
  const feats = sheet.feats || [];
  $("#class-feature-list").innerHTML = classFeatures.map((feature) => `
    <div class="progression-row"><span>${esc(feature.name)}</span><small>LEVEL ${esc(feature.level)} | ${esc(feature.source || sheet.className)}</small></div>`).join("");
  $("#feat-list").innerHTML = feats.map((feat) => `
    <div class="progression-row"><span>${esc(feat.name)}</span><small>FEAT | ${esc(feat.source || "CUSTOM")}</small></div>`).join("");
}

function getClassFeaturesAtLevel(className, level) {
  const progression = catalogData.classProgression[className];
  const classFeatures = (progression?.features || []).filter((feature) => feature.level === level && !feature.subclass);
  const subclass = (progression?.subclasses || []).find((entry) =>
    entry.name === sheet.subclass && (!sheet.subclassSource || entry.source === sheet.subclassSource));
  const subclassFeatures = (subclass?.features || []).filter((feature) => feature.level === level);
  return [...classFeatures, ...subclassFeatures];
}

function getClassFeaturesThroughLevel(className, level) {
  const progression = catalogData.classProgression[className];
  const classFeatures = (progression?.features || []).filter((feature) => feature.level <= level && !feature.subclass);
  const subclass = (progression?.subclasses || []).find((entry) =>
    entry.name === sheet.subclass && (!sheet.subclassSource || entry.source === sheet.subclassSource));
  const subclassFeatures = (subclass?.features || []).filter((feature) => feature.level <= level);
  return [...classFeatures, ...subclassFeatures].map((feature) => ({ ...feature }));
}

function populateClassFeatures(className = sheet.className, level = sheet.level) {
  sheet.classFeatures = getClassFeaturesThroughLevel(className, level);
}

function renderLevelFeatOptions() {
  const query = $("#feat-search").value.trim().toLocaleLowerCase();
  const matches = catalogData.feats.filter((feat) => `${feat.name} ${feat.source}`.toLocaleLowerCase().includes(query)).slice(0, 250);
  $("#level-up-feat").innerHTML = matches.map((feat, index) => `<option value="${index}">${esc(feat.name)} | ${esc(feat.source)}</option>`).join("");
  $("#feat-status").textContent = `${catalogData.feats.length} feats loaded; showing ${matches.length}.`;
  $("#level-up-feat").dataset.matchList = JSON.stringify(matches);
}

function openLevelUpChoice(level, unlockedFeatures) {
  currentLevelFeature = { level, unlockedFeatures };
  const asi = unlockedFeatures.some((feature) => /ability score improvement/i.test(feature.name));
  $("#level-up-title").textContent = `Level ${level} reached`;
  $("#level-up-badge").textContent = `LEVEL ${level}`;
  $("#level-up-summary").textContent = `Your hit point maximum increased. New ${sheet.className} features are added to the sheet automatically.`;
  $("#level-up-feature-list").innerHTML = unlockedFeatures.length
    ? unlockedFeatures.map((feature) => `<div class="level-up-feature">${esc(feature.name)}<small>${esc(feature.source || "Class")}</small></div>`).join("")
    : '<div class="level-up-feature">No class feature listed for this level.</div>';
  $("#asi-panel").hidden = !asi;
  $("#level-up-warning").hidden = true;
  $("#level-feature-note").value = "";
  if (asi) {
    $("#level-up-choice").value = "ability";
    $("#asi-mode").value = "two";
    $("#asi-second-field").hidden = true;
    const options = abilities.map(([key, label]) => `<option value="${key}">${label}</option>`).join("");
    $("#asi-first").innerHTML = options;
    $("#asi-second").innerHTML = options;
    $("#asi-second").selectedIndex = Math.min(1, abilities.length - 1);
    if (catalogData.feats.length) renderLevelFeatOptions();
    $("#level-up-choice").querySelector("option[value='feat']").disabled = catalogData.feats.length === 0;
    $("#level-up-choice").onchange = () => {
      const chooseFeat = $("#level-up-choice").value === "feat";
      $("#ability-choice-panel").hidden = chooseFeat;
      $("#feat-choice-panel").hidden = !chooseFeat;
    };
  }
  $("#level-up-dialog").showModal();
}

function advanceToNextLevel() {
  if (pendingTargetLevel === null || sheet.level >= pendingTargetLevel) {
    pendingTargetLevel = null;
    return;
  }
  const nextLevel = sheet.level + 1;
  const unlocked = getClassFeaturesAtLevel(sheet.className, nextLevel);
  sheet.level = nextLevel;
  sheet.classFeatures ||= [];
  sheet.classFeatures.push(...unlocked.map((feature) => ({ ...feature })));
  const faces = Number(String(sheet.hitDie).replace(/^d/i, "")) || 8;
  const hpGain = Math.max(1, Math.floor(faces / 2) + 1 + modifier(sheet.scores.con));
  sheet.maxHp = Math.max(1, Number(sheet.maxHp) || 1) + hpGain;
  sheet.currentHp = Math.max(0, Number(sheet.currentHp) || 0) + hpGain;
  render();
  openLevelUpChoice(nextLevel, unlocked);
}

function requestLevelChange(targetLevel) {
  const target = Math.max(1, Math.min(20, Number(targetLevel) || 1));
  if (target <= sheet.level) {
    pendingTargetLevel = null;
    sheet.level = target;
    if (catalogData.classProgression[sheet.className]) populateClassFeatures();
    render();
    queueSave();
    return;
  }
  pendingTargetLevel = target;
  if (!catalogData.classProgression[sheet.className]) loadLibraryCatalogs().catch(() => {}).finally(advanceToNextLevel);
  else advanceToNextLevel();
}

function render() {
  renderClassOptions();
  renderLevelOptions();
  renderAbilities();
  renderProficiencies();
  renderSpellSlots();
  renderSpells();
  renderInventory();
  renderProgressionLists();
  renderDeathSaves();
  $("#character-name").value = sheet.name;
  $("#race-input").value = sheet.race;
  $("#subclass-input").value = sheet.subclass;
  $("#background-input").value = sheet.background;
  $("#level-input").value = sheet.level;
  $("#level-display").textContent = sheet.level;
  $("#armor-class").value = sheet.armorClass;
  $("#speed").value = sheet.speed;
  $("#current-hp").value = sheet.currentHp;
  $("#max-hp").value = sheet.maxHp;
  $("#resource-current").value = sheet.resourceCurrent;
  $("#resource-max").value = sheet.resourceMax;
  $("#features-input").value = sheet.features;
  $("#spell-ability").value = sheet.spellAbility;
  $("#inspiration").checked = sheet.inspiration;
  renderClassSummary();
  updateDerived();
  updateMonsterSource();
}

function updateDerived() {
  const prof = proficiencyBonus();
  for (const [key] of abilities) {
    const value = Number(sheet.scores[key]) || 0;
    const mod = modifier(value);
    $(`#mod-${key}`).textContent = signed(mod);
    $(`#save-${key}`).textContent = signed(mod + (sheet.saveProficiencies[key] ? prof : 0));
  }
  for (const [key, , ability] of skills) {
    const training = sheet.skillExpertise[key] ? prof * 2 : (sheet.skillProficiencies[key] ? prof : 0);
    const bonus = modifier(sheet.scores[ability]) + training;
    const output = $(`#skill-${key}`);
    if (output) output.textContent = signed(bonus);
  }
  $("#proficiency-bonus").textContent = signed(prof);
  const perceptionTraining = sheet.skillExpertise.perception ? prof * 2 : (sheet.skillProficiencies.perception ? prof : 0);
  const perception = modifier(sheet.scores.wis) + perceptionTraining;
  $("#passive-perception").textContent = 10 + perception;
  $("#initiative").textContent = signed(modifier(sheet.scores.dex));
  const current = Math.max(0, Number(sheet.currentHp) || 0);
  const max = Math.max(1, Number(sheet.maxHp) || 1);
  const percent = Math.min(100, Math.round((current / max) * 100));
  $("#hp-track-fill").style.width = `${percent}%`;
  $("#hp-percent").textContent = `${percent}%`;
  if (sheet.spellAbility) {
    const spellMod = modifier(sheet.scores[sheet.spellAbility]);
    $("#spell-dc").textContent = 8 + prof + spellMod;
    $("#spell-attack").textContent = signed(prof + spellMod);
  } else {
    $("#spell-dc").textContent = "--";
    $("#spell-attack").textContent = "--";
  }
}

function queueSave() {
  $("#save-status").textContent = "Saving...";
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    persistSheet();
  }, 180);
}

function persistSheet() {
  try {
    if (!activeCharacterId) {
      $("#save-status").textContent = "Create a character first";
      return false;
    }
    const record = makeCharacterRecord(activeCharacterId, sheet);
    const existingIndex = characters.findIndex((character) => character.id === activeCharacterId);
    if (existingIndex < 0) characters.push(record);
    else characters[existingIndex] = record;
    const savedInBrowser = storeLocal(CHARACTER_INDEX_KEY, JSON.stringify(characters))
      && storeLocal(ACTIVE_CHARACTER_KEY, activeCharacterId)
      && storeLocal(STORAGE_KEY, JSON.stringify(sheet));
    $("#save-status").textContent = savedInBrowser ? "Saved locally" : "Saving JSON file...";
    fetch("/api/characters", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(record)
    }).then((response) => {
      if (activeCharacterId !== record.id) return;
      if (response.ok) $("#save-status").textContent = "Saved to JSON file";
      else if (!savedInBrowser) $("#save-status").textContent = "Storage unavailable";
    }).catch(() => {
      if (!savedInBrowser && activeCharacterId === record.id) $("#save-status").textContent = "Storage unavailable";
    });
    renderCharacterArchive();
    return true;
  } catch {
    $("#save-status").textContent = "Storage unavailable";
    return false;
  }
}

function saveNow() {
  clearTimeout(saveTimer);
  if (persistSheet()) showToast("Character saved on this device");
}

async function fetchCatalogFile(path) {
  let lastError;
  for (const baseUrl of DATA_BASE_URLS) {
    try {
      const response = await fetch(`${baseUrl}/${path}`, { cache: "force-cache" });
      if (!response.ok) throw new Error(`Catalog request failed (${response.status}).`);
      return await response.json();
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error(lastError?.message || "Catalog data could not be loaded.");
}

function getSchoolName(code) {
  return ({ A: "Abjuration", C: "Conjuration", D: "Divination", E: "Enchantment", V: "Evocation", I: "Illusion", N: "Necromancy", T: "Transmutation" })[code] || code || "Spell";
}

async function loadSpellCatalog() {
  if (catalogCache.spells) return catalogCache.spells;
  if (catalogLoading.spells) return catalogLoading.spells;
  catalogLoading.spells = (async () => {
    const index = await fetchCatalogFile("spells/index.json");
    const responses = await Promise.allSettled(Object.entries(index).map(async ([source, path]) => {
      const data = await fetchCatalogFile(`spells/${path}`);
      return (data.spell || []).map((entry) => ({
        name: entry.name,
        source: entry.source || source,
        level: Number(entry.level) || 0,
        school: getSchoolName(entry.school),
        type: "Spell"
      }));
    }));
    const entries = responses.flatMap((result) => result.status === "fulfilled" ? result.value : []);
    if (!entries.length) throw new Error("No spell sources could be loaded. Check your connection, or add spells manually.");
    catalogCache.spells = entries.sort((left, right) => left.name.localeCompare(right.name));
    return catalogCache.spells;
  })().finally(() => { catalogLoading.spells = null; });
  return catalogLoading.spells;
}

async function loadItemCatalog() {
  if (catalogCache.items) return catalogCache.items;
  if (catalogLoading.items) return catalogLoading.items;
  catalogLoading.items = (async () => {
    const [itemData, baseData] = await Promise.all([fetchCatalogFile("items.json"), fetchCatalogFile("items-base.json")]);
    const entries = [...(itemData.item || []), ...(baseData.baseitem || [])].map((entry) => ({
      name: entry.name,
      source: entry.source || "",
      type: entry.type || (entry.wondrous ? "Magic item" : "Equipment"),
      rarity: typeof entry.rarity === "string" ? entry.rarity : "",
      weight: Number(entry.weight) || 0,
      value: entry.value || ""
    })).filter((entry) => entry.name);
    if (!entries.length) throw new Error("No equipment sources could be loaded. Check your connection, or add items manually.");
    catalogCache.items = [...new Map(entries.map((entry) => [`${entry.name.toLowerCase()}|${entry.source}`, entry])).values()]
      .sort((left, right) => left.name.localeCompare(right.name));
    return catalogCache.items;
  })().finally(() => { catalogLoading.items = null; });
  return catalogLoading.items;
}

function getCatalogEntries(kind) {
  const homebrew = homebrewRecords.filter((record) => record.kind === kind).map((record) => ({
    name: record.name,
    source: "Homebrew",
    level: kind === "spells" ? Number(record.details?.level) || 0 : undefined,
    school: kind === "spells" ? record.details?.school || "" : "",
    type: kind === "spells" ? "Spell" : record.details?.type || "Homebrew item",
    rarity: record.details?.rarity || "",
    weight: Number(record.details?.weight) || 0,
    isHomebrew: true
  }));
  return [...homebrew, ...(catalogCache[kind] || [])];
}

function renderCatalogSourceOptions() {
  const sourceSelect = $("#catalog-source");
  const previous = sourceSelect.value;
  const sources = [...new Set(getCatalogEntries(catalogKind).map((entry) => entry.source).filter(Boolean))].sort();
  sourceSelect.innerHTML = '<option value="">All sources</option>' + sources.map((source) => `<option value="${esc(source)}">${esc(source)}</option>`).join("");
  sourceSelect.value = sources.includes(previous) ? previous : "";
}

function renderCatalogResults() {
  const entries = getCatalogEntries(catalogKind);
  const query = $("#catalog-search").value.trim().toLocaleLowerCase();
  const source = $("#catalog-source").value;
  const matches = [];
  entries.forEach((entry, index) => {
    if (source && entry.source !== source) return;
    if (query && !`${entry.name} ${entry.source} ${entry.school || ""} ${entry.type || ""} ${entry.rarity || ""}`.toLocaleLowerCase().includes(query)) return;
    if (matches.length < 100) matches.push({ entry, index });
  });
  const list = $("#catalog-results");
  if (!matches.length) {
    list.innerHTML = '<p class="empty-state">No matches. Try a shorter search or another book.</p>';
    $("#catalog-status").textContent = `${entries.length.toLocaleString()} catalog entries loaded.`;
    return;
  }
  list.innerHTML = matches.map(({ entry, index }) => `
    <button class="catalog-result ${selectedCatalogEntry === entry ? "selected" : ""}" type="button" data-catalog-entry="${index}">
      <span class="catalog-result-name">${esc(entry.name)}</span>
      <span class="catalog-result-meta">${esc([entry.level !== undefined ? (entry.level === 0 ? "Cantrip" : `Level ${entry.level}`) : entry.type, entry.school, entry.rarity, entry.source].filter(Boolean).join(" | "))}</span>
    </button>`).join("");
  $("#catalog-status").textContent = `${entries.length.toLocaleString()} catalog entries loaded. Showing ${matches.length}${matches.length === 100 ? " of more matches" : " matches"}.`;
}

async function openCatalog(kind) {
  catalogKind = kind;
  selectedCatalogEntry = null;
  $("#catalog-title").textContent = kind === "spells" ? "Browse spells" : "Browse equipment";
  $("#catalog-search").value = "";
  $("#catalog-add").disabled = true;
  document.querySelectorAll("[data-catalog-kind]").forEach((button) => button.classList.toggle("active", button.dataset.catalogKind === kind));
  if (!$("#catalog-dialog").open) $("#catalog-dialog").showModal();
  $("#catalog-search").focus();
  if (catalogCache[kind]) {
    renderCatalogSourceOptions();
    renderCatalogResults();
    return;
  }
  $("#catalog-status").textContent = "Loading 5e.tools catalog...";
  $("#catalog-results").innerHTML = '<p class="empty-state">Fetching the searchable list...</p>';
  try {
    await (kind === "spells" ? loadSpellCatalog() : loadItemCatalog());
    if (catalogKind !== kind) return;
    renderCatalogSourceOptions();
    renderCatalogResults();
  } catch (error) {
    if (catalogKind !== kind) return;
    $("#catalog-status").textContent = `${error.message} You can still add entries manually.`;
    renderCatalogSourceOptions();
    renderCatalogResults();
  }
}

function addCatalogEntry() {
  if (!selectedCatalogEntry) return;
  const entry = selectedCatalogEntry;
  if (catalogKind === "spells") {
    const exists = sheet.spells.some((spell) => spell.name.toLocaleLowerCase() === entry.name.toLocaleLowerCase() && spell.source === entry.source);
    if (exists) {
      showToast("That spell is already in the spellbook");
      return;
    }
    sheet.spells.push({ name: entry.name, level: entry.level, prepared: false, school: entry.school, source: entry.source });
    renderSpells();
  } else {
    const existing = sheet.inventory.find((item) => item.name.toLocaleLowerCase() === entry.name.toLocaleLowerCase() && item.source === entry.source);
    if (existing) existing.quantity = (Number(existing.quantity) || 1) + 1;
    else sheet.inventory.push({ name: entry.name, source: entry.source, type: entry.type, rarity: entry.rarity, weight: entry.weight, quantity: 1, equipped: false });
    renderInventory();
  }
  queueSave();
  $("#catalog-dialog").close();
  showToast(catalogKind === "spells" ? "Spell added to spellbook" : "Item added to inventory");
}

function setValue(key, value) {
  sheet[key] = value;
  queueSave();
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2400);
}

function updateMonsterSource() {
  const source = $("#monster-source");
  if (!sheet.baseCreature?.name) {
    source.hidden = true;
    source.textContent = "";
    return;
  }
  source.hidden = false;
  source.innerHTML = `<span>CHARACTER BASED ON</span><strong>${esc(sheet.baseCreature.name)}</strong>`;
}

function parseMonsterBlock(text) {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const field = (pattern) => text.match(pattern)?.[1];
  const name = lines.find((line) => !/^(large|medium|small|tiny|huge|gargantuan)\b/i.test(line) && !/^(armor class|hit points|speed|str\s)/i.test(line)) || "Monster base";
  const armor = field(/armor\s+class\s+(\d{1,2})/i);
  const hp = field(/hit\s+points\s+(\d+)/i);
  const speedLine = field(/speed\s+([^\r\n]+)/i);
  const speed = speedLine ? speedLine.match(/(\d+)\s*ft\b/i)?.[1] : null;
  const scorePattern = /\bSTR\s+(\d{1,2})\s*(?:\([+-]?\d+\))?\s+DEX\s+(\d{1,2})\s*(?:\([+-]?\d+\))?\s+CON\s+(\d{1,2})\s*(?:\([+-]?\d+\))?\s+INT\s+(\d{1,2})\s*(?:\([+-]?\d+\))?\s+WIS\s+(\d{1,2})\s*(?:\([+-]?\d+\))?\s+CHA\s+(\d{1,2})/i;
  const scores = text.match(scorePattern)?.slice(1).map(Number);
  if (!armor && !hp && !scores && !speed) throw new Error("No recognizable AC, hit points, speed, or ability scores found. Paste a stat block and try again.");
  return { name: name.slice(0, 80), armor, hp, speed, scores };
}

function applyMonsterStats(parsed, raw, source = "") {
  const status = $("#monster-status");
  if (parsed.armor) sheet.armorClass = Number(parsed.armor);
  if (parsed.hp) sheet.maxHp = Number(parsed.hp);
  if (parsed.hp) sheet.currentHp = Number(parsed.hp);
  if (parsed.speed) sheet.speed = Number(parsed.speed);
  if (parsed.scores) abilities.forEach(([key], index) => { sheet.scores[key] = parsed.scores[index]; });
  sheet.race = parsed.name;
  renderRaceOptions();
  sheet.baseCreature = { name: parsed.name, source, statBlock: raw };
  status.classList.remove("error");
  const parts = [parsed.armor ? "AC" : "", parsed.hp ? "hit points" : "", parsed.scores ? "ability scores" : "", parsed.speed ? "speed" : ""].filter(Boolean);
  status.textContent = `Applied ${parts.join(", ")} from ${parsed.name}; ancestry set to ${parsed.name}. Edit any field to personalize it.`;
  render();
  queueSave();
  showToast("Monster stats applied to the sheet");
}

function getMonsterStats(monster) {
  const armorValues = (Array.isArray(monster.ac) ? monster.ac : [monster.ac])
    .map((entry) => Number(typeof entry === "object" ? entry?.ac : entry))
    .filter(Number.isFinite);
  const hp = Number(monster.hp?.average);
  const walkingSpeed = monster.speed?.walk ?? monster.speed;
  const speed = Number(typeof walkingSpeed === "number" ? walkingSpeed : String(walkingSpeed || "").match(/(\d+)\s*ft/i)?.[1]);
  const scores = ["str", "dex", "con", "int", "wis", "cha"].map((key) => Number(monster[key]));
  const validScores = scores.every(Number.isFinite) ? scores : null;
  const parsed = {
    name: String(monster.name || "Monster").slice(0, 80),
    armor: armorValues[0] || null,
    hp: Number.isFinite(hp) && hp > 0 ? hp : null,
    speed: Number.isFinite(speed) && speed > 0 ? speed : null,
    scores: validScores
  };
  if (!parsed.armor && !parsed.hp && !parsed.speed && !parsed.scores) {
    throw new Error("This monster has no usable AC, hit points, speed, or ability scores.");
  }
  return parsed;
}

function applyMonsterBase() {
  const raw = $("#monster-input").value.trim();
  const status = $("#monster-status");
  try {
    if (selectedMonster) {
      const parsed = getMonsterStats(selectedMonster);
      const source = selectedMonster.source || $("#monster-source-select").value;
      const statBlock = [
        parsed.name,
        parsed.armor ? `Armor Class ${parsed.armor}` : "",
        parsed.hp ? `Hit Points ${parsed.hp}` : "",
        parsed.speed ? `Speed ${parsed.speed} ft.` : "",
        parsed.scores ? `STR ${parsed.scores[0]} DEX ${parsed.scores[1]} CON ${parsed.scores[2]} INT ${parsed.scores[3]} WIS ${parsed.scores[4]} CHA ${parsed.scores[5]}` : ""
      ].filter(Boolean).join("\n");
      applyMonsterStats(parsed, statBlock, source);
      return;
    }
    if (!raw) throw new Error("Choose a monster or paste a stat block first.");
    applyMonsterStats(parseMonsterBlock(raw), raw);
  } catch (error) {
    status.textContent = error.message;
    status.classList.add("error");
  }
}

function downloadSheet() {
  const blob = new Blob([JSON.stringify({ format: "fieldnotes-character-sheet", version: 1, sheet }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${(sheet.name || "character-sheet").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "character-sheet"}.json`;
  link.click();
  URL.revokeObjectURL(url);
  showToast("Character sheet exported");
}

async function importSheet(file) {
  if (!file) return;
  try {
    const imported = JSON.parse(await file.text());
    const next = imported.sheet || imported;
    if (!next || typeof next !== "object" || Array.isArray(next)) throw new Error("The selected file is not a character sheet.");
    sheet = normalizeSheet(next);
    render();
    queueSave();
    showToast("Character sheet imported");
  } catch (error) {
    showToast(error.message || "Could not read that sheet");
  }
}

function bindEvents() {
  $("#character-name").addEventListener("input", (event) => setValue("name", event.target.value));
  $("#class-select").addEventListener("change", (event) => {
    const previous = classes[sheet.className] || classes.Custom;
    const nextName = event.target.value;
    const next = classes[nextName] || classes.Custom;
    const remoteClass = catalogData.classes.find((entry) => entry.name === nextName);
    sheet.className = nextName;
    sheet.subclass = "";
    sheet.subclassSource = "";
    populateClassFeatures(nextName);
    sheet.hitDie = next.die || (remoteClass?.hitDie ? `d${remoteClass.hitDie}` : "d8");
    if (!sheet.resourceName || sheet.resourceName === previous.resource) sheet.resourceName = next.resource || "";
    sheet.saveProficiencies = Object.fromEntries(abilities.map(([key]) => [key, next.saves.includes(key)]));
    render();
    queueSave();
  });
  $("#subclass-input").addEventListener("change", (event) => {
    if (event.target.value === "custom") {
      sheet.subclass = sheet.subclassSource === "__custom__" ? sheet.subclass : "";
      sheet.subclassSource = "__custom__";
      $("#custom-subclass-input").hidden = false;
      $("#custom-subclass-input").value = sheet.subclass;
      populateClassFeatures();
      renderProgressionLists();
      queueSave();
      return;
    }
    const subclasses = catalogData.classProgression[sheet.className]?.subclasses || [];
    const selected = event.target.value === "" ? null : subclasses[Number(event.target.value)];
    sheet.subclass = selected?.name || "";
    sheet.subclassSource = selected?.source || "";
    populateClassFeatures();
    render();
    queueSave();
  });
  $("#custom-subclass-input").addEventListener("input", (event) => {
    sheet.subclass = event.target.value;
    sheet.subclassSource = "__custom__";
    populateClassFeatures();
    renderProgressionLists();
    queueSave();
  });
  for (const [selector, key] of [["#race-input", "race"], ["#background-input", "background"], ["#features-input", "features"], ["#resource-name", "resourceName"]]) {
    $(selector).addEventListener("input", (event) => setValue(key, event.target.value));
  }
  $("#new-character-class").addEventListener("change", (event) => renderCreationSubclassChoices(event.target.value));
  $("#new-character-subclass").addEventListener("change", () => {
    const className = $("#new-character-class").value;
    const selected = $("#new-character-subclass").value === "" ? null : catalogData.classProgression[className]?.subclasses?.[Number($("#new-character-subclass").value)];
    $("#creation-review-class").textContent = `${$("#new-character-race").value} | ${className}${selected ? ` | ${selected.name}` : ""}`;
  });
  $("#level-input").addEventListener("change", (event) => {
    requestLevelChange(event.target.value);
  });
  $("#level-up-button").addEventListener("click", () => requestLevelChange(Number(sheet.level) + 1));
  document.querySelectorAll("[data-step]").forEach((button) => button.addEventListener("click", () => {
    requestLevelChange(Number(sheet.level) + Number(button.dataset.step));
  }));
  $("#ability-list").addEventListener("input", (event) => {
    if (!event.target.matches("[data-ability]")) return;
    sheet.scores[event.target.dataset.ability] = Math.max(1, Math.min(9999, Number(event.target.value) || 1));
    updateDerived();
    queueSave();
  });
  $("#ability-list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-roll-ability]");
    if (!button) return;
    const key = button.dataset.rollAbility;
    rollCheck(`${key.toUpperCase()} check`, modifier(sheet.scores[key]));
  });
  $("#saving-throws").addEventListener("change", (event) => {
    if (!event.target.matches("[data-save]")) return;
    sheet.saveProficiencies[event.target.dataset.save] = event.target.checked;
    updateDerived();
    queueSave();
  });
  $("#saving-throws").addEventListener("click", (event) => {
    const button = event.target.closest("[data-roll-save]");
    if (!button) return;
    const key = button.dataset.rollSave;
    rollCheck(`${key.toUpperCase()} save`, modifier(sheet.scores[key]) + (sheet.saveProficiencies[key] ? proficiencyBonus() : 0));
  });
  $("#skill-list").addEventListener("change", (event) => {
    if (event.target.matches("[data-skill]")) {
      const key = event.target.dataset.skill;
      sheet.skillProficiencies[key] = event.target.checked;
      if (!event.target.checked) sheet.skillExpertise[key] = false;
    } else if (event.target.matches("[data-expertise]")) {
      const key = event.target.dataset.expertise;
      sheet.skillExpertise[key] = event.target.checked;
      if (event.target.checked) sheet.skillProficiencies[key] = true;
    } else return;
    renderProficiencies();
    updateDerived();
    queueSave();
  });
  $("#skill-list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-roll-skill]");
    if (!button) return;
    const [key, , ability] = skills.find(([skillKey]) => skillKey === button.dataset.rollSkill) || [];
    if (!key) return;
    const training = sheet.skillExpertise[key] ? proficiencyBonus() * 2 : (sheet.skillProficiencies[key] ? proficiencyBonus() : 0);
    rollCheck(`${key.replace(/([A-Z])/g, " $1")} check`, modifier(sheet.scores[ability]) + training);
  });
  $("[data-roll-initiative]").addEventListener("click", () => rollCheck("Initiative", modifier(sheet.scores.dex)));
  $("#roll-mode").addEventListener("change", (event) => {
    storeLocal(ROLL_MODE_STORAGE_KEY, event.target.value);
  });
  $("#inspiration").addEventListener("change", (event) => {
    setValue("inspiration", event.target.checked);
  });
  document.querySelectorAll("#death-successes, #death-failures").forEach((container) => {
    container.addEventListener("click", (event) => {
      const button = event.target.closest("[data-death-save]");
      if (!button) return;
      const kind = button.dataset.deathSave;
      const selectedCount = Number(button.dataset.deathIndex) + 1;
      sheet.deathSaves[kind] = sheet.deathSaves[kind] === selectedCount ? selectedCount - 1 : selectedCount;
      renderDeathSaves();
      queueSave();
    });
  });
  $("#death-save-roll").addEventListener("click", () => {
    if (sheet.currentHp > 0) return;
    const result = rollCheck("Death save", 0);
    if (result.natural === 20) {
      sheet.currentHp = 1;
      sheet.deathSaves = { successes: 0, failures: 0 };
      render();
      showToast("Natural 20 — you regain 1 hit point");
    } else if (result.natural === 1) {
      sheet.deathSaves.failures = Math.min(3, sheet.deathSaves.failures + 2);
      renderDeathSaves();
    } else if (result.natural >= 10) {
      sheet.deathSaves.successes = Math.min(3, sheet.deathSaves.successes + 1);
      renderDeathSaves();
    } else {
      sheet.deathSaves.failures = Math.min(3, sheet.deathSaves.failures + 1);
      renderDeathSaves();
    }
    queueSave();
  });
  $("#dismiss-roll").addEventListener("click", () => { $("#roll-tray").hidden = true; });
  for (const [selector, key, min, max] of [["#armor-class", "armorClass", 0, 99], ["#speed", "speed", 0, 999], ["#current-hp", "currentHp", 0, 9999], ["#max-hp", "maxHp", 1, 9999], ["#resource-current", "resourceCurrent", 0, 999], ["#resource-max", "resourceMax", 0, 999]]) {
    $(selector).addEventListener("input", (event) => {
      const previous = Number(sheet[key]) || 0;
      sheet[key] = Math.max(min, Math.min(max, Number(event.target.value) || 0));
      if (key === "currentHp" && previous === 0 && sheet.currentHp > 0) sheet.deathSaves = { successes: 0, failures: 0 };
      updateDerived();
      if (key === "currentHp") renderDeathSaves();
      queueSave();
    });
  }
  $("#hit-die").addEventListener("change", (event) => setValue("hitDie", event.target.value));
  $("#spell-ability").addEventListener("change", (event) => {
    sheet.spellAbility = event.target.value;
    updateDerived();
    queueSave();
  });
  $("#spell-slots").addEventListener("input", (event) => {
    if (!event.target.matches("[data-slot]")) return;
    sheet.spellSlots[Number(event.target.dataset.slot)] = Math.max(0, Number(event.target.value) || 0);
    queueSave();
  });
  $("#add-spell").addEventListener("click", () => {
    $("#spell-form").reset();
    $("#spell-dialog").showModal();
    $("#spell-name").focus();
  });
  $("#browse-spells").addEventListener("click", () => openCatalog("spells"));
  $("#browse-items").addEventListener("click", () => openCatalog("items"));
  $("#catalog-close").addEventListener("click", () => $("#catalog-dialog").close());
  document.querySelectorAll("[data-catalog-kind]").forEach((button) => button.addEventListener("click", () => openCatalog(button.dataset.catalogKind)));
  $("#catalog-search").addEventListener("input", renderCatalogResults);
  $("#catalog-source").addEventListener("change", renderCatalogResults);
  $("#catalog-results").addEventListener("click", (event) => {
    const result = event.target.closest("[data-catalog-entry]");
    if (!result) return;
    selectedCatalogEntry = getCatalogEntries(catalogKind)[Number(result.dataset.catalogEntry)] || null;
    $("#catalog-add").disabled = !selectedCatalogEntry;
    renderCatalogResults();
  });
  $("#catalog-add").addEventListener("click", addCatalogEntry);
  $("#catalog-manual").addEventListener("click", () => {
    const kind = catalogKind;
    $("#catalog-dialog").close();
    if (kind === "spells") {
      $("#spell-form").reset();
      $("#spell-dialog").showModal();
      $("#spell-name").focus();
    } else {
      $("#item-form").reset();
      $("#item-dialog").showModal();
      $("#item-name").focus();
    }
  });
  $("#add-item").addEventListener("click", () => {
    openCatalog("items");
  });
  $("#item-form").addEventListener("submit", (event) => {
    if (event.submitter?.id !== "save-item") return;
    event.preventDefault();
    const name = $("#item-name").value.trim();
    if (!name) return;
    sheet.inventory.push({
      name,
      quantity: Math.max(1, Number($("#item-quantity").value) || 1),
      weight: Math.max(0, Number($("#item-weight").value) || 0),
      notes: $("#item-notes").value.trim(),
      source: "",
      equipped: false
    });
    renderInventory();
    queueSave();
    $("#item-dialog").close();
  });
  $("#inventory-list").addEventListener("change", (event) => {
    const input = event.target.closest("[data-item-quantity]");
    if (!input) return;
    const item = sheet.inventory[Number(input.dataset.itemQuantity)];
    if (!item) return;
    item.quantity = Math.max(1, Math.min(999, Number(input.value) || 1));
    renderInventory();
    queueSave();
  });
  $("#inventory-list").addEventListener("change", (event) => {
    const input = event.target.closest("[data-item-equipped]");
    if (!input) return;
    const item = sheet.inventory[Number(input.dataset.itemEquipped)];
    if (!item) return;
    item.equipped = input.checked;
    queueSave();
  });
  $("#inventory-list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-remove-item]");
    if (!button) return;
    sheet.inventory.splice(Number(button.dataset.removeItem), 1);
    renderInventory();
    queueSave();
  });
  $("#spell-form").addEventListener("submit", (event) => {
    if (event.submitter?.id !== "save-spell") return;
    event.preventDefault();
    const name = $("#spell-name").value.trim();
    if (!name) return;
    sheet.spells.push({ name, level: Number($("#spell-level").value), prepared: $("#spell-prepared").value === "true", notes: $("#spell-notes").value.trim() });
    renderSpells();
    queueSave();
    $("#spell-dialog").close();
  });
  $("#spell-list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-remove-spell]");
    if (!button) return;
    sheet.spells.splice(Number(button.dataset.removeSpell), 1);
    renderSpells();
    queueSave();
  });
  $("#level-up-choice").addEventListener("change", () => {
    const chooseFeat = $("#level-up-choice").value === "feat";
    $("#ability-choice-panel").hidden = chooseFeat;
    $("#feat-choice-panel").hidden = !chooseFeat;
  });
  $("#asi-mode").addEventListener("change", () => { $("#asi-second-field").hidden = $("#asi-mode").value !== "split"; });
  $("#feat-search").addEventListener("input", renderLevelFeatOptions);
  $("#level-up-dialog").addEventListener("cancel", (event) => event.preventDefault());
  $("#level-up-form").addEventListener("submit", (event) => {
    if (event.submitter?.id !== "apply-level-up") return;
    event.preventDefault();
    const levelNote = $("#level-feature-note").value.trim();
    const saveLevelNote = () => {
      if (!levelNote) return;
      const entry = `Level ${currentLevelFeature.level}: ${levelNote}`;
      sheet.features = [sheet.features, entry].filter(Boolean).join("\n");
    };
    if ($("#asi-panel").hidden) {
      saveLevelNote();
      $("#level-up-dialog").close();
      render();
      queueSave();
      advanceToNextLevel();
      return;
    }
    if ($("#level-up-choice").value === "feat") {
      const matches = JSON.parse($("#level-up-feat").dataset.matchList || "[]");
      const feat = matches[Number($("#level-up-feat").value)];
      if (!feat) {
        $("#level-up-warning").textContent = "Choose a feat to continue.";
        $("#level-up-warning").hidden = false;
        return;
      }
      sheet.feats.push({ ...feat, level: currentLevelFeature.level });
    } else {
      const first = $("#asi-first").value;
      const amount = $("#asi-mode").value === "split" ? 1 : 2;
      const second = $("#asi-second").value;
      if (amount === 1 && first === second) {
        $("#level-up-warning").textContent = "Choose two different abilities for a split improvement.";
        $("#level-up-warning").hidden = false;
        return;
      }
      sheet.scores[first] = Math.min(9999, Number(sheet.scores[first]) + amount);
      if (amount === 1) sheet.scores[second] = Math.min(9999, Number(sheet.scores[second]) + 1);
    }
    saveLevelNote();
    $("#level-up-dialog").close();
    render();
    queueSave();
    advanceToNextLevel();
  });
  $("#monster-source-select").addEventListener("change", (event) => {
    selectedMonster = null;
    if (event.target.value) loadMonsterSource(event.target.value);
  });
  $("#monster-select").addEventListener("change", (event) => {
    selectedMonster = event.target.value === "" ? null : currentMonsterEntries[Number(event.target.value)] || null;
    if (selectedMonster) {
      $("#monster-status").classList.remove("error");
      $("#monster-status").textContent = `Selected ${selectedMonster.name}. Apply it to set your ancestry and character stats.`;
    }
  });
  $("#monster-input").addEventListener("input", () => {
    selectedMonster = null;
    $("#monster-select").value = "";
  });
  $("#apply-monster").addEventListener("click", applyMonsterBase);
  $("#save-button").addEventListener("click", saveNow);
  $("#export-button").addEventListener("click", downloadSheet);
  $("#import-button").addEventListener("click", () => $("#import-file").click());
  $("#import-file").addEventListener("change", (event) => importSheet(event.target.files[0]));
  $("#print-button").addEventListener("click", () => window.print());
  $("#clear-sheet").addEventListener("click", () => {
    if (!window.confirm("Clear this character sheet and start over?")) return;
    sheet = normalizeSheet(defaultSheet);
    render();
    queueSave();
    showToast("Sheet cleared");
  });
  document.querySelectorAll("[data-view]").forEach((control) => control.addEventListener("click", (event) => {
    event.preventDefault();
    openView(control.dataset.view);
  }));
  $("a[href='#spellbook']").addEventListener("click", (event) => {
    event.preventDefault();
    openView("sheet");
    setTimeout(() => $("#spellbook").scrollIntoView({ behavior: "smooth" }), 30);
  });
  $("a[href='#references']").addEventListener("click", (event) => {
    event.preventDefault();
    openView("sheet");
    setTimeout(() => $("#references").scrollIntoView({ behavior: "smooth" }), 30);
  });
  for (const selector of ["#create-character-button", "#new-character-small"]) {
    $(selector).addEventListener("click", openCreateCharacter);
  }
  $("#creation-next").addEventListener("click", () => {
    for (const selector of ["#new-character-name", "#new-character-class", "#new-character-race"]) {
      const field = $(selector);
      if (!field.reportValidity()) return;
    }
    setCreationStep("abilities");
  });
  $("#creation-back").addEventListener("click", () => setCreationStep("identity"));
  for (const selector of ["#new-character-name", "#new-character-class", "#new-character-race"]) {
    $(selector).addEventListener("input", () => setCreationStep(creationStep));
    $(selector).addEventListener("change", () => setCreationStep(creationStep));
  }
  $("#open-settings-button").addEventListener("click", () => {
    applyTheme();
    $("#settings-dialog").showModal();
  });
  for (const selector of ["#settings-close", "#settings-done"]) {
    $(selector).addEventListener("click", () => $("#settings-dialog").close());
  }
  document.querySelectorAll("[data-theme-color]").forEach((input) => input.addEventListener("input", () => {
    if (!/^#[0-9a-f]{6}$/i.test(input.value)) return;
    themeColors[input.dataset.themeColor] = input.value;
    saveTheme();
  }));
  document.querySelectorAll("[data-theme-preset]").forEach((button) => button.addEventListener("click", () => {
    themeColors = { ...THEME_PRESETS[button.dataset.themePreset] };
    saveTheme();
  }));
  $("#theme-reset").addEventListener("click", () => {
    themeColors = { ...DEFAULT_THEME };
    saveTheme();
  });
  $("#source-import-file").addEventListener("change", (event) => importSourceData(event.target.files[0]));
  for (const selector of ["#open-library-button", "[data-open-library]"]) {
    document.querySelectorAll(selector).forEach((button) => button.addEventListener("click", () => openView("library")));
  }
  $("#character-list").addEventListener("click", (event) => {
    const openButton = event.target.closest("[data-open-character]");
    const deleteButton = event.target.closest("[data-delete-character]");
    if (openButton) {
      const record = characters.find((character) => character.id === openButton.dataset.openCharacter);
      if (!record) return;
      activeCharacterId = record.id;
      storeLocal(ACTIVE_CHARACTER_KEY, activeCharacterId);
      sheet = normalizeSheet(record.sheet);
      render();
      openView("sheet");
    } else if (deleteButton) {
      deleteCharacter(deleteButton.dataset.deleteCharacter);
    }
  });
  $("#character-form").addEventListener("submit", (event) => {
    if (event.submitter?.id !== "save-character") return;
    event.preventDefault();
    const className = $("#new-character-class").value;
    const classDetails = classes[className] || classes.Custom;
    const remoteClass = catalogData.classes.find((entry) => entry.name === className);
    const selectedSubclass = $("#new-character-subclass").value === ""
      ? null
      : catalogData.classProgression[className]?.subclasses?.[Number($("#new-character-subclass").value)];
    const scores = Object.fromEntries(abilities.map(([key]) => {
      const input = $("[data-create-score='" + key + "']");
      return [key, Math.max(1, Math.min(9999, Number(input.value) || 1))];
    }));
    const requestedLevel = Math.max(1, Math.min(20, Number($("#new-character-level").value) || 1));
    const level = 1;
    const hitDie = classDetails.die || (remoteClass?.hitDie ? `d${remoteClass.hitDie}` : "d8");
    const hitDieFaces = Number(hitDie.replace("d", "")) || 8;
    const maxHp = Math.max(1, hitDieFaces + modifier(scores.con) + (level - 1) * (Math.floor(hitDieFaces / 2) + 1 + modifier(scores.con)));
    sheet = {
      ...structuredClone(defaultSheet),
      name: $("#new-character-name").value.trim(),
      className,
      race: $("#new-character-race").value,
      subclass: selectedSubclass?.name || "",
      subclassSource: selectedSubclass?.source || "",
      level,
      scores,
      hitDie,
      maxHp,
      currentHp: maxHp,
      saveProficiencies: Object.fromEntries(abilities.map(([key]) => [key, classDetails.saves.includes(key)])),
      classFeatures: [],
      resourceName: classDetails.resource || ""
    };
    sheet.classFeatures = getClassFeaturesThroughLevel(className, level);
    activeCharacterId = createId();
    storeLocal(ACTIVE_CHARACTER_KEY, activeCharacterId);
    characters.push(makeCharacterRecord(activeCharacterId, sheet));
    render();
    renderCharacterArchive();
    persistSheet();
    $("#character-dialog").close();
    openView("sheet");
    if (requestedLevel > 1) requestLevelChange(requestedLevel);
  });
  $("#creation-scores").addEventListener("input", (event) => {
    const input = event.target.closest("[data-create-score]");
    if (!input) return;
    const score = Math.max(1, Math.min(9999, Number(input.value) || 1));
    $(`[data-create-mod='${input.dataset.createScore}']`).textContent = signed(modifier(score));
  });
  for (const selector of ["#new-homebrew-button", "#library-new-homebrew"]) {
    $(selector).addEventListener("click", () => {
      $("#homebrew-form").reset();
      $("#homebrew-error").textContent = "";
      $("#homebrew-dialog").showModal();
      $("#homebrew-name").focus();
    });
  }
  $("[data-open-catalog='spells']").addEventListener("click", () => openCatalog("spells"));
  $("[data-open-catalog='items']").addEventListener("click", () => openCatalog("items"));
  $("#library-search").addEventListener("input", renderLibraryList);
  document.querySelectorAll("[data-library-kind]").forEach((button) => button.addEventListener("click", () => {
    currentLibraryKind = button.dataset.libraryKind;
    document.querySelectorAll("[data-library-kind]").forEach((tab) => tab.classList.toggle("active", tab === button));
    renderLibraryList();
  }));
  $("#homebrew-form").addEventListener("submit", (event) => {
    if (event.submitter?.id !== "save-homebrew") return;
    event.preventDefault();
    saveHomebrewFile();
  });
  $("#homebrew-list").addEventListener("click", async (event) => {
    const button = event.target.closest("[data-delete-homebrew]");
    if (!button) return;
    const record = homebrewRecords.find((entry) => entry.id === button.dataset.deleteHomebrew);
    if (!record || !window.confirm(`Delete homebrew ${record.name}?`)) return;
    homebrewRecords = homebrewRecords.filter((entry) => entry.id !== record.id);
    storeLocal(HOMEBREW_INDEX_KEY, JSON.stringify(homebrewRecords));
    try { await fetch(`/api/homebrew/${record.kind}/${encodeURIComponent(record.id)}`, { method: "DELETE" }); } catch { /* Browser copy is already removed. */ }
    renderHomebrewList();
  });
}

render();
renderCreationScores();
bindEvents();
initializeApp();