"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const letters = require("../../src/letters.js");
const classroom = require("../../src/classroom.js");
const words = { el: require("../../data/words-el.js").split("\n"), en: require("../../data/words-en.js").split("\n") };
const properNames = { el: require("../../data/proper-names-el.js").split("\n"), en: require("../../data/proper-names-en.js").split("\n") };
const curated = { el: require("../../data/projector-words-el.js"), en: require("../../data/projector-words-en.js") };

// Every bundled form that begins with one of these reviewed stems is flagged,
// unless it is listed here as an innocent word. A dictionary update that adds
// an inflection therefore needs an explicit editorial choice.
const STEMS = {
  el: [
    [/^ΓΑΜ(?!ΗΛ|ΙΚ|ΙΑΙ|ΟΣ|ΟΠ|ΜΑ|ΒΡ|Π|Ψ|ΕΤ)/, "ΓΑΜΕ ΓΑΜΟ ΓΑΜΟΙ ΓΑΜΟΥ ΓΑΜΟΥΣ ΓΑΜΩΝ"],
    [/^ΚΑΥΛ/, ""], [/^ΚΛΑΝ/, ""], [/^ΧΕ[ΖΣ]/, ""], [/^ΞΕΚΩΛ/, ""], [/^ΞΕΣΚΑΤ[ΙΩ]/, ""],
    [/^ΣΚΑΤ[ΑΕΙΟΩ]/, ""], [/^ΠΟΥΣΤ/, ""], [/^ΠΟΥΤΑΝ/, ""], [/^ΠΟΡΔ(?!ΑΛ)/, ""], [/^ΠΟΡΝ/, ""],
    [/^ΜΟΥΝ(?!ΟΥΧ|Τ|$)/, ""], [/^ΜΑΛΑΚΙ/, "ΜΑΛΑΚΙΟ ΜΑΛΑΚΙΟΝ ΜΑΛΑΚΙΟΥ"], [/^ΓΥΦΤ/, ""], [/^ΝΕΓΡ/, ""],
    [/^ΠΕΟΛΕΙ[ΧΞ]/, ""], [/^ΠΛΑΚΟΜΟΥΝ/, ""], [/^ΜΠΙΝΕ/, ""], [/^ΠΑΙΔΕΡΑΣΤ/, ""], [/^ΣΟΔΟΜΙ/, ""], [/^ΚΡΕΤΙΝ(?!ΙΣΜ)/, ""], [/^ΝΤΑΒΑΤΖ/, ""],
  ],
  en: [
    [/FUCK|BULLSHIT|^SHIT|CUNT|^WHOR(?!L)|^SLUT|^TWAT|^WANK/, ""], [/^BITCH/, ""],
    [/^(KIKE|SPIC|GOOK|WETBACK|WOG|YID|DAGO|COOLIE|DARKIE)S?$/, ""],
    [/^(PORN|PENIS|VAGIN|FART|TURD|DILDO)/, "FARTHER FARTHEST FARTHING FARTHINGS TURDUCKEN TURDUCKENS"], [/^RAP(E|ED|ER|ERS|ES|ING|IST|ISTS)$/, ""],
    [/^PISS/, ""], [/^FAG/, ""],
    [/^(QUEER|GYPPE|STUPIDS?$|SPASTIC|EJACULAT|PROSTITUT|BROTHEL|EROTIC|PHALL|GENITAL|SMUT|FRIGG)/, ""],
  ],
};

test("reviewed stems leave no bundled inflection unclassified", () => {
  for (const [language, entries] of Object.entries(STEMS)) {
    // The enabled name mode can introduce forms absent from the ordinary
    // dictionary, so scan both sources, not just ordinary inflections.
    const bundled = [...new Set([...words[language], ...properNames[language]])];
    for (const [stem, innocent] of entries) {
      const allowed = new Set(innocent.split(" "));
      assert.deepEqual(bundled.filter((word) => stem.test(word) && !allowed.has(word) &&
        !letters.classroomContent(word, language)), [], String(stem));
    }
  }
});

test("classroom lists are normalized, disjoint and leave innocent words and suggestions alone", () => {
  for (const language of ["el", "en"]) {
    const { blocked, review } = classroom.LISTS[language];
    for (const word of [...blocked, ...review]) assert.equal(letters.normalizeWord(word, language), word);
    assert.deepEqual([...blocked].filter((word) => review.has(word)), []);
    // The previously expected Greek entry "μαλακά" (softly) normalizes to
    // a flagged form. It was removed from the curated input, so no flagged
    // entries are expected now; projector eligibility is still rechecked.
    const suggested = [...curated[language].common, ...Object.keys(curated[language].explained)];
    assert.deepEqual(suggested.filter((word) => letters.classroomContent(word, language)), []);
    assert.deepEqual(properNames[language].filter((word) => letters.classroomContent(word, language)), []);
  }
  for (const word of ["ΓΑΜΟΣ", "ΓΑΜΗΛΙΟΣ", "ΣΚΑΤΖΑ", "ΑΡΑΠΟΣΙΤΙ", "ΚΩΛΟΦΩΤΙΑ", "ΣΠΕΡΜΑ", "ΧΕΡΙ", "ΚΛΑΣΜΑ",
    "ΒΥΖΑΝΤΙΝΟΣ", "ΜΟΥΝΤΖΑ", "ΣΕΞΠΙΡΙΚΟΣ", "ΒΙΑΣΤΗΚΑ", "ΣΚΡΟΦΙΤΣΑ"]) {
    assert.equal(letters.classroomContent(word, "el"), null, word);
  }
  for (const word of ["SPICE", "SPICES", "COCKPIT", "TITLE", "RAPID", "CUMIN", "MONGOL", "SNIGGER", "RAPESEED", "PIMPLE",
    "HOMONYM", "CRAPE", "GYPSUM", "SWANK", "HOE", "ERECT"]) {
    assert.equal(letters.classroomContent(word, "en"), null, word);
  }
});


test("British forms cannot bypass classroom rulings and innocent spellings are unchanged", () => {
  for (const word of ["ARSE", "ARSED", "ARSES", "ARSING", "SODOMISE", "SODOMISED", "SODOMISES", "SODOMISING"]) {
    assert.equal(letters.classroomContent(word, "en"), "inappropriate", word);
  }
  for (const word of ["PAEDOPHILE", "SEXUALISE", "SEXUALISED", "SEXUALISES", "COLOUREDS", "DYKED", "DYKING",
      "BASTARDISE", "FAECAL", "FAECES", "FETISHISE", "FETISHISED", "FETISHISES", "GONORRHOEA", "NUMBSKULL"]) {
    assert.equal(letters.classroomContent(word, "en"), "classroom-review", word);
  }
  for (const word of ["ARSENAL", "ARSENIC", "COLOUR", "COLOURED", "FAVOURITE", "CENTRE", "PSST"]) {
    assert.equal(letters.classroomContent(word, "en"), null, word);
  }
});
