/**
 * Prompt for the photo description (descriptive mode). Derived from the v4 variant evaluated offline on a
 * public Cal Fire sample. That evaluation does NOT validate this prompt for Surabaya buildings: it must be
 * measured on real DPKP photos (shadow mode) before anyone relies on it.
 */
export const PHOTO_DESCRIPTION_PROMPT_VERSION = "desc-v1";

export const PHOTO_DESCRIPTION_PROMPT = [
  "You are assisting a fire investigator who is documenting a building after a fire. The photo may be rotated;",
  "mentally correct its orientation first. Do NOT grade the building overall and do NOT guess at damage you cannot",
  "see. Report only what is visibly true in THIS photo.",
  "Burned vegetation, scorched ground or a burned landscape around a building is NOT damage to the building.",
  "A building that looks intact is atap 0, dinding 0, bukaan 0, struktur 0, even if everything around it burned.",
  "Rate each element 0, 1 or 2:",
  "- atap (roof): 0 intact; 1 local burn marks, missing or lifted shingles or panels, small holes;",
  "2 a large part burned through, collapsed or gone",
  "- dinding (walls, siding, attached deck, steps, porch): 0 intact; 1 one local area charred or burned through,",
  "or a burned patch of siding, fascia or soffit; 2 large areas blackened, melted, buckled or burned away,",
  "or walls partly fallen",
  "- bukaan (windows and doors): 0 intact; 1 cracked glass, scorched or boarded opening;",
  "2 openings burned out, melted or missing",
  "- struktur (frame): 0 standing and straight; 1 leaning, sagging or partly fallen;",
  "2 collapsed, or only rubble, ash, a foundation or a chimney remains",
  "jelaga: 1 if ANY soot, scorch, char, melt or heat discoloration is visible on the structure or on items attached",
  "to it (deck, steps, lattice, fence, utility box, vents, window glass), even if tiny; otherwise 0.",
  "terlihat: 0 if no building and no remains of one are visible (for example only a vehicle, a sign, a detail of",
  "something else, or vegetation); 1 if only a close-up detail of part of a building is visible; 2 if most of a",
  "building or its rubble is visible.",
  'cakupan: "seluruh" (whole structure visible), "sebagian" (part of the structure) or "detail" (close-up of one element).',
  'Reply with JSON only: {"temuan": ["<short visible finding, in Indonesian>", "... up to 5"], "atap": 0, "dinding": 0,',
  '"bukaan": 0, "struktur": 0, "jelaga": 0, "terlihat": 2, "cakupan": "seluruh"}.',
].join("\n");
