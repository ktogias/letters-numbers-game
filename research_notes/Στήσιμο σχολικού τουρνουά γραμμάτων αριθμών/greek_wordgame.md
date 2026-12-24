# Greek word-game conventions, letter distributions, word lists and licensing for a children's letters round

> Historical design research (November 2026), not the implemented rule contract. For current defaults, decisions and presenter instructions see [canonical knowledge](../../knowledge/index.md) and [classroom guide](../../docs/classroom.md). Alternatives and estimates below are not mandatory app behavior.

Scope: Greek-language conventions only (accents, word validity, dictionaries, letter frequencies, word lists, licensing). Researched 26 Nov 2026.

Note on "local analysis": several findings below come from my own analysis of the Hunspell el_GR 0.9 word list installed on this machine (`/usr/share/hunspell/el_GR.dic`, Fedora package hunspell-el 0.9-21.fc45, source: [Fedora hunspell-el](https://src.fedoraproject.org/rpms/hunspell-el)) and of the Greek FrequencyWords 50k list ([hermitdave/FrequencyWords el_50k.txt](https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/el/el_50k.txt)). Normalisation used: Unicode NFD, remove all combining marks (tonos, dialytika), uppercase, ς→Σ. Proper nouns were taken to be entries that start with a capital letter. Simulations drew 9 letters without replacement from a fresh vowel bag and a fresh consonant bag, 800–1,500 draws for each setting. They found the longest word whose letters are a sub-multiset of the draw. The procedure is described, but the original FrequencyWords URL was not pinned and its input bytes/checksum were not retained, so exact reproduction is not established. These results were not peer reviewed. Expect about ±1–2 percentage points of sampling noise.

## 1. Greek Scrabble and other Greek word games: accents, final sigma, valid word forms, reference dictionaries, official word list

### Takeaway
Greek competitive Scrabble uses 24 plain uppercase tiles, with no tonos, no dialytika and no separate final-sigma tile. A word is valid if it is a lowercase Modern Greek lemma, or a grammatically regular inflected form of one, found in at least one listed dictionary (Τριανταφυλλίδη, Μπαμπινιώτης editions, Ακαδημία Αθηνών). Proper nouns, acronyms, abbreviations and words with apostrophes are rejected. Single-word foreign indeclinables are accepted. There is a federation "Πίνακας Αποδεκτών Λέξεων" and an online checker, but I found no downloadable, openly licensed official word list.

### Cited Findings
**Bodies and status**
- The national body is the Πανελλήνια Ένωση Σκραμπλ (Π.Ε.Σ.), founded 2018. It has about 250 active members (as of the article's date, which I did not see; post-2018) in local clubs (Kastoria, Ptolemaida, Thessaloniki, Athens–Piraeus, Veria, Rhodes–Dodecanese, Milos, and the competitive club "ΛΕΞΙΣ" in Attica). Its president was Lena Didaskalou. It was founded to set "ενιαίους κανόνες" (unified rules). It runs a Panhellenic Championship and a summer meeting, and Greek players cannot play foreign players "λόγω γλώσσας" — [iefimerida.gr](https://www.iefimerida.gr/ellada/i-elliniki-koinotita-skrampl)
- The Panhellenic Scrabble Championship (ΠΠΣ) has run since 2005. The Όμιλος Σκραμπλ Καστοριάς organised the first four, and the federation organised later ones — [el.wikipedia Scrabble](https://el.wikipedia.org/wiki/Scrabble)
- Federation website: greekscrabble.gr — [iefimerida.gr](https://www.iefimerida.gr/ellada/i-elliniki-koinotita-skrampl). The site refused connections when I tried it (ECONNREFUSED), so I could not read its rules directly.
- In 2019 the Κέντρο Ελληνικής Γλώσσας (ΚΕΓ) agreed to advise the federation on "ζητήματα ορθογραφικής παγίωσης για τη συμπλήρωση του «Πίνακα Αποδεκτών Λέξεων»". The two also agreed to use Scrabble as a teaching tool in diaspora schools, starting with Russia — [greek-language.gr ΚΕΓ blog, 7 May 2019](https://www.greek-language.gr/greekLang/portal/blog/archive/2019/05/07/8998.html)
- Scrabble in Greece is a Mattel trademark, distributed by Mattel ΑΕΒΕ — [greekscrabble.com](https://www.greekscrabble.com)

**Accepted reference dictionaries (Thessaloniki club, "Όροι αποδοχής λέξεων")** — all from [scrabblethes.gr Όροι αποδοχής λέξεων](https://www.scrabblethes.gr/index.php/agonistiko-scrabble/oroi-apodoxis-lekseon)
- Only Modern Greek words are accepted, and each must be supported by at least one listed aid: "Για να γίνει αποδεκτή λέξη, θα πρέπει να υποστηρίζεται τουλάχιστον από ένα από τα παραπάνω βοηθήματα."
- The listed aids are:
  1. Ίδρυμα Τριανταφυλλίδη, *Λεξικό της Κοινής Νεοελληνικής*.
  2. Μπαμπινιώτης, *Λεξικό της Νέας Ελληνικής Γλώσσας*: 2nd ed. (1998/2005), 4th ed. (2012) and 5th ed. (2019). Only bold-type forms count.
  3. Όμιλος Σκραμπλ Καστοριάς, "2γράμματες και 3γράμματες λέξεις Νέων Ελληνικών" (2006), plus their inflected forms.
  4. Ακαδημία Αθηνών, *Χρηστικό Λεξικό της Νεοελληνικής Γλώσσας* (2014).
  5. Μπαμπινιώτης, *Λεξικό για το Σχολείο & το Γραφείο* (3rd ed., 2012).
  6. www.greekscrabble.com.
- For inflection the grammar references are Τριανταφυλλίδη's *Νεοελληνική Γραμματική της Δημοτικής* (1996/2002) and Μπαμπινιώτης's *Σύγχρονη Σχολική Γραμματική* (2017). Οικονόμου's ancient grammar is used only for lemmas that decline in the ancient way.
- Words found only in etymology notes, in brackets or as older spellings are not accepted.

**What is accepted or rejected** — same source ([scrabblethes.gr](https://www.scrabblethes.gr/index.php/agonistiko-scrabble/oroi-apodoxis-lekseon))
- Rejected:
  - any lemma written with an initial capital in the dictionaries, which includes proper nouns;
  - ancient numerals (ΙΓ, ΚΔ);
  - acronyms, abbreviations, words with apostrophes, and hyphenated words that cannot be split;
  - foreign lemmas of more than one word (ΕΡ ΚΟΝΤΙΣΙΟΝ);
  - nationality adjectives, unless they exist as lowercase lemmas;
  - single-letter words.
- Accepted:
  - all single-word foreign indeclinables (ΠΙΚΝΙΚ; ΖΑΠΙΓΚ/ΖΑΠΙΝΓΚ);
  - homophonous, synonymous double spellings, carried through all derived forms (ΑΥΓΟ/ΑΒΓΟ, ΑΗΤΟΣ/ΑΪΤΟΣ);
  - colloquial, slang and dialect words, but only if they appear in the references;
  - archaic or katharevousa forms, but only where the references list them specifically;
  - diminutives and augmentatives, but only as they appear in the dictionaries.
- Inflected forms are accepted under detailed grammatical rules:
  - both -ομε and -ουμε (ΕΧΟΜΕ/ΕΧΟΥΜΕ);
  - an optional unstressed augment (ΔΡΟΣΙΣΑ/ΕΔΡΟΣΙΣΑ);
  - the euphonic -ε (ΔΕΝΟΥΝ/ΔΕΝΟΥΝΕ);
  - participles in -οντας/-ώντας. Other participles are accepted only if listed;
  - passive aorists in -θηκα only if listed;
  - comparatives and superlatives, except for adjectives of material or colour.
- Some forms are blocked:
  - diminutives in -άκι have no genitive;
  - augmentatives in -άρα/-άκας/-αρος and diminutives in -ούλα/-ίτσα/-άκα have no genitive plural.
- The rules write every example in capitals without tonos (ΣΥΧΝΟΤΕΡΟΣ, ΑΥΓΟ). The dialytika appears only in ΑΪΤΟΣ, to tell that spelling apart from ΑΗΤΟΣ.

**Tiles, accents, final sigma**
- The Greek set has 104 tiles: 2 blanks plus the 24 uppercase letters only — [el.wikipedia Scrabble](https://el.wikipedia.org/wiki/Scrabble); [en.wikipedia Scrabble letter distributions](https://en.wikipedia.org/wiki/Scrabble_letter_distributions). Neither page mentions tonos, dialytika or final sigma. The English Wikipedia note that diacritics are ignored is in the English section, not the Greek one ([en.wikipedia](https://en.wikipedia.org/wiki/Scrabble_letter_distributions)).
- In the French "Des chiffres et des lettres" letters round, "Diacritics are not shown on the letters, but may be added as needed" (for example, *épeler* from E P E L E R) — [en.wikipedia Des chiffres et des lettres](https://en.wikipedia.org/wiki/Des_chiffres_et_des_lettres)

**Official word list and tools**
- greekscrabble.com ("Greek Scrabble Anagrammer") checks words online ("ΑΠΟΔΕΚΤΗ ΛΕΞΗ"/"ΜΗ ΑΠΟΔΕΚΤΗ ΛΕΞΗ"). It finds anagrams of up to 15 letters with one wildcard. It states "Οι λέξεις ακολουθούν τους επίσημους όρους αποδοχής λέξεων" of Π.Ε.Σ. It offers no download and states no data licence — [greekscrabble.com](https://www.greekscrabble.com)
- The club "Βοηθήματα" page offers these downloads:
  - the Kastoria 2- and 3-letter word list (2nd ed., Oct 2021);
  - "Κρυμμένες λέξεις" (a 59-page referee aid listing words hidden inside other dictionary entries, 15th ed., 2019);
  - alphagrams of 7–8-letter words, with counts taken from the greekscrabble.com database.
  None of these states a licence — [scrabblethes.gr Βοηθήματα](https://www.scrabblethes.gr/index.php/agonistiko-scrabble/voithimata)
- A reference list of Greek 7-letter words: Χρ. Τζήμας, "7γράμματες λέξεις Νέων Ελληνικών" (2006) — [el.wikipedia Scrabble](https://el.wikipedia.org/wiki/Scrabble)

**Challenge procedure in Greek Scrabble** — [scrabblethes.gr Κανονισμοί](https://www.scrabblethes.gr/index.php/agonistiko-scrabble/kanonismoi)
- A player challenges only by saying "ένσταση", within 15 seconds.
- The challenged words are written on a slip. The referee (έφορος) marks each one "λέξη αποδεκτή" or "λέξη μη αποδεκτή".
- Up to 3 invalid challenges per game carry no penalty. Each one after that costs 10 points.

### Inferences
- Evidence-based: Greek word games treat tonos and dialytika as spelling marks that are not on the tiles. A tile string such as ΠΟΤΕ stands for either πότε or ποτέ, and ΚΟΡΟΙΔΟ stands for κοροΐδο. The checker should therefore compare words after removing accents.
- Evidence-based: final sigma is not a separate letter. Every σ/ς is the single Σ tile (the Greek set has only Σ).
- Recommendation: copy the Scrabble validity model, since it is the only codified Greek convention.
  - Accept any inflected form of a lowercase dictionary lemma, including plurals, every case and verb forms.
  - Accept dual spellings.
  - Accept single-word foreign loanwords that are in the dictionary.
  - Reject proper nouns, acronyms and abbreviations.
  - Accept katharevousa, ancient or dialect forms only if the dictionary lists them.
- Recommendation: "the longest word" should be counted in letters (tiles). Digraphs (ΟΥ, ΑΙ, ΕΙ, ΜΠ, ΝΤ, ΓΚ, ΤΣ, ΤΖ) count as two letters. Mention this to children, who may think in sounds.

### Gaps
- I could not read the federation's own rulebook or the "Πίνακας Αποδεκτών Λέξεων" (greekscrabble.gr refused connection). The Thessaloniki club's terms say they follow the competitive rules, but I could not confirm that they match the federation's text word for word.
- I found no explicit written rule such as "οι τόνοι αγνοούνται". The accent convention is inferred from the tile set, the capitals used in the rules and the French precedent.
- I found no Mattel Greek rulebook text online. I found no source on "Λεξικόν" or other commercial Greek word games.
- I found no evidence that an official Greek Scrabble word list exists as a downloadable or openly licensed file.

## 2. Greek Scrabble tile distribution, Greek letter frequencies, recommended vowel and consonant bags, and minimum vowels for 9 letters

### Takeaway
Greek Scrabble has 104 tiles: 51 vowels, 51 consonants and 2 blanks. In both the dictionary and running text, about half of all letters are vowels. In simulations with the el_GR list, 4 or 5 vowels out of 9 give the longest best words (mean about 7.4–7.5 letters). Results get worse with 3 or fewer vowels and with 6 or more. I recommend Scrabble-proportioned bags and a rule of at least 3 vowels and at least 3 consonants. For children, the default could be 4–5 vowels.

### Cited Findings
- Greek Scrabble tile distribution — [el.wikipedia Scrabble](https://el.wikipedia.org/wiki/Scrabble); identical in [en.wikipedia Scrabble letter distributions](https://en.wikipedia.org/wiki/Scrabble_letter_distributions):

  | Points | Letters (count) |
  |---|---|
  | 0 | 2 blanks |
  | 1 | Α 12, Ο 9, Ε 8, Ι 8, Τ 8, Η 7, Σ 7, Ν 6 |
  | 2 | Ρ 5, Κ 4, Π 4, Υ 4 |
  | 3 | Λ 3, Μ 3, Ω 3 |
  | 4 | Γ 2, Δ 2 |
  | 8 | Β 1, Φ 1, Χ 1 |
  | 10 | Ζ 1, Θ 1, Ξ 1, Ψ 1 |

  Totals: vowels 51 (Α12 Ε8 Η7 Ι8 Ο9 Υ4 Ω3), consonants 51, blanks 2, 104 tiles in all.
- Running-text letter frequencies come from one mixed-genre literary text of 235,614 words, with accented letters listed separately. Examples: Α 10.81% plus Ά 2.44%, Τ 7.99%, Ο 7.23% plus Ό 2.45%, Ε 7.18% plus Έ 2.22%, Σ 7.00%, Ι 6.64% plus Ί 2.60%, Ν 6.19%. Rare letters: Ψ 0.15%, Ζ 0.33%, Ξ 0.44%, Β 0.67%. Adding the accented forms gives a vowel share of 52.31%. The page says reuse requires attribution to sttmedia.com and prior consent from Stefan Trost — [sttmedia.com](https://www.sttmedia.com/characterfrequency-greek)
- An academic study of letter frequency in the ILSP Hellenic National Corpus (about 33M words) exists: Mikros, Hatzigeorgiou & Carayannis — [core.ac.uk PDF](https://core.ac.uk/download/357350416.pdf). The PDF returned HTTP 403 and only the search abstract was seen, so its numbers are not included here.
- Local analysis of letter frequencies by dictionary type (el_GR 0.9, lowercase entries, normalised, distinct forms of ≤9 letters, 210,573 forms; [Fedora hunspell-el](https://src.fedoraproject.org/rpms/hunspell-el)):
  - Α 11.65, Ε 10.15, Ι 8.25, Σ 8.03, Ο 7.90, Ν 6.06, Τ 5.74, Υ 4.99, Ρ 4.89, Κ 3.76, Ω 3.75, Μ 3.65, Λ 3.42, Π 3.18, Η 3.09, Γ 1.84, Δ 1.83, Θ 1.45, Φ 1.44, Χ 1.36, Β 1.02, Ζ 1.00, Ξ 0.95, Ψ 0.60 (%).
  - Vowel share is 49.8%.
  - Mean vowels per word: 2.52 in 5-letter words, 3.01 in 6-letter, 3.48 in 7-letter, 3.99 in 8-letter and 4.46 in 9-letter words.
  - Words with 2 or fewer vowels are rare at 7 or more letters (1,021 of 36,915 seven-letter forms).
- Comparison of letter shares within each bag. Columns: Scrabble bag share ([el.wikipedia](https://el.wikipedia.org/wiki/Scrabble)), dictionary-type share (local analysis), running-text share ([sttmedia](https://www.sttmedia.com/characterfrequency-greek), accented forms merged):

  | Vowel | Scrabble tiles | % Scrabble bag | % dictionary | % running text |
  |---|---|---|---|---|
  | Α | 12 | 23.5 | 23.4 | 25.3 |
  | Ο | 9 | 17.6 | 15.9 | 18.5 |
  | Ε | 8 | 15.7 | 20.4 | 18.0 |
  | Ι | 8 | 15.7 | 16.6 | 17.7 |
  | Η | 7 | 13.7 | 6.2 | 9.2 |
  | Υ | 4 | 7.8 | 10.0 | 7.9 |
  | Ω | 3 | 5.9 | 7.5 | 3.5 |

  | Consonant | Scrabble tiles | % Scrabble bag | % dictionary | % running text |
  |---|---|---|---|---|
  | Τ | 8 | 15.7 | 11.4 | 16.8 |
  | Σ | 7 | 13.7 | 16.0 | 14.7 |
  | Ν | 6 | 11.8 | 12.1 | 13.0 |
  | Ρ | 5 | 9.8 | 9.7 | 9.1 |
  | Κ | 4 | 7.8 | 7.5 | 7.9 |
  | Π | 4 | 7.8 | 6.3 | 8.7 |
  | Λ | 3 | 5.9 | 6.8 | 5.6 |
  | Μ | 3 | 5.9 | 7.3 | 7.2 |
  | Γ | 2 | 3.9 | 3.7 | 3.6 |
  | Δ | 2 | 3.9 | 3.6 | 3.4 |
  | Β | 1 | 2.0 | 2.0 | 1.4 |
  | Φ | 1 | 2.0 | 2.9 | 1.6 |
  | Χ | 1 | 2.0 | 2.7 | 2.7 |
  | Ζ | 1 | 2.0 | 2.0 | 0.7 |
  | Θ | 1 | 2.0 | 2.9 | 2.6 |
  | Ξ | 1 | 2.0 | 1.9 | 0.9 |
  | Ψ | 1 | 2.0 | 1.2 | 0.3 |

- Local simulation (Scrabble-proportioned bags, 1,500 draws for each setting, proper nouns excluded). For each number of vowels in the 9 letters, the table gives the mean length of the best word in el_GR and the share of draws with a best word of at least N letters ([Fedora hunspell-el](https://src.fedoraproject.org/rpms/hunspell-el)):

  | Vowels/9 | Mean best length | ≥6 | ≥7 | ≥8 | =9 |
  |---|---|---|---|---|---|
  | 2 | 5.93 | 74.5% | 22.3% | 0.7% | 0.0% |
  | 3 | 6.98 | 95.1% | 74.6% | 26.9% | 1.6% |
  | 4 | 7.46 | 96.5% | 86.0% | 52.5% | 10.9% |
  | 5 | 7.45 | 97.1% | 84.5% | 51.5% | 12.7% |
  | 6 | 6.97 | 93.6% | 69.7% | 31.0% | 3.9% |

  Sample draws with 4 vowels: ΟΑΙΕΤΤΚΚΤ→ΕΚΤΑΚΤΟΙ (8), ΟΑΕΗΣΛΤΛΝ→ΝΤΕΛΑΛΗΣ (8), ΟΟΑΟΜΡΤΣΤ→ΑΤΡΟΜΟΣ (7).
- Local simulation of a tuned bag, 1,000 draws for each setting:
  - Tuned vowels: Α12 Ε10 Ι9 Ο9 Η6 Υ5 Ω3. Tuned consonants: Σ8 Τ7 Ν7 Ρ5 Κ5 Π4 Μ4 Λ4 Γ2 Δ2 Θ2 Χ2 Φ1 Β1 Ζ1 Ξ1 Ψ1.
  - With 4 vowels the tuned bag scored a mean best of 7.45 against 7.39 for the Scrabble bag. For best words found in the common list (the 50k frequency list intersected with el_GR), the share of draws with a 7-letter or longer word was 53.6% against 50.1%. These differences are about as large as the sampling noise.

### Inferences
- Recommendation: use two bags in Scrabble proportions. Vowels: Α12 Ε8 Η7 Ι8 Ο9 Υ4 Ω3. Consonants: Τ8 Σ7 Ν6 Ρ5 Κ4 Π4 Λ3 Μ3 Γ2 Δ2 Β1 Φ1 Χ1 Ζ1 Θ1 Ξ1 Ψ1. The distribution is published, recognised and close to the running-text frequencies. If the team wants letters closer to dictionary frequencies, the tuned bag above (a little more Ε and Υ, a little less Η and Τ) works slightly better, but the difference is marginal.
- Recommendation: draw from a finite bag without replacement for each round, as in the simulation, or with weighted draws. Do not draw letters uniformly. Uniform draws make Ξ, Ψ and Ζ about 6% each of the consonants, against about 2% in the Scrabble bag, which would hurt.
- Recommendation: the minimum is 3 vowels and 3 consonants, which allows 3–6 vowels. With 2 vowels the mean best word drops by about 1 letter and only 22% of draws allow 7 or more letters. With 6 vowels, 7+ letter words drop to about 70% of draws. For ages 9–12, a softer rule of "at least 4 vowels and at least 4 consonants" (so 4 or 5 vowels) gives the most playable draws. Kids rarely reach 9-letter words in 30 seconds, so the main gain is easier 5–7-letter words.
- Note: Greek Scrabble point values are not needed for a Countdown-style round, which scores by length. They are useful only as a hint of how rare each letter is.

### Gaps
- I could not see the corpus-based letter frequencies (Mikros et al., Hellenic National Corpus, PDF returned 403). The running-text figures here come from one literary text ([sttmedia](https://www.sttmedia.com/characterfrequency-greek)), which has reuse restrictions.
- The simulations measure the best word the computer can find. They do not measure what children find in 30 seconds. No sources tested this for Greek children.

## 3. The Greek TV version "Γράμματα και Αριθμοί" (ERT) and its letter handling

### Takeaway
The Greek version of "Des chiffres et des lettres" ran on ERT1 from 1976 to 1981, and Mega revived it in 1989–90. A former ERT contestant recalled alternating vowel/consonant choices and the use of the Dimitrakos dictionary; see the [companion format notes](format_rules.md). Accent handling is not established.

### Cited Findings
- "Γράμματα και Αριθμοί" ran on ERT1 from 13 February 1976 to 28 December 1981, hosted by Christos Oikonomou. The Mega Channel version ran from 20 November 1989 to 19 February 1990 (RetroDB gives 1 February; see the format notes), hosted by Kostas Papadonopoulos (spelled "Papandonopoulos" elsewhere in the same article) — [en.wikipedia Des chiffres et des lettres](https://en.wikipedia.org/wiki/Des_chiffres_et_des_lettres)
- The [Greek-show testimony and corroborating accounts](format_rules.md) are retrospective, not an official rulebook. They cover vowel/consonant choice and the dictionary, but not accents.
- In the French original (current format):
  - the contestant chooses how many vowels go into a 10-letter selection;
  - letters are drawn unseen from all vowels or all consonants, and repeats are possible;
  - there are 30 seconds to find the longest word;
  - "Diacritics are not shown on the letters, but may be added as needed."
  — [en.wikipedia Des chiffres et des lettres](https://en.wikipedia.org/wiki/Des_chiffres_et_des_lettres)
- ERT's online archive is at archive.ert.gr. A search for the show's title restricted to that site returned no catalogued episode. This is weak negative evidence, since the site was not searched directly — [ERT archive](https://archive.ert.gr)

### Inferences
- The Greek show was a licensed adaptation of the French format. The French rule (accents not on tiles, added freely) is the closest documented precedent for ignoring tonos and dialytika in the Greek game. This is inference: the Greek testimony does not establish how accents were handled.

### Gaps
- No official Greek rules or evidence about Greek accent handling were found. The companion notes retain testimony on letter choice, dictionary and examples of word validity. Possible next steps: archive.ert.gr episode search, the ΡΑΔΙΟΤΗΛΕΟΡΑΣΗ magazine archives of 1976–81, or interviews with former contestants.

## 4. Children's dictionaries and frequency lists for Greek primary school, and a freely licensed "common words" list

### Takeaway
Good child-oriented Greek resources exist: the ΚΕΓ/ΟΕΔΒ school dictionaries for grades Α'–Γ' and Δ'–ΣΤ', the HelexKids textbook frequency database and SUBTLEX-GR. None of them clearly carries an open licence that allows redistribution. The only clearly open Greek frequency list I found is FrequencyWords (OpenSubtitles, CC BY-SA 4.0). It can be used to rank "kid-friendly" best words, but it contains vulgar words high in its ranking and needs a blocklist.

### Cited Findings
- **ΚΕΓ/ΟΕΔΒ school dictionaries** — [greek-language.gr Λεξικό της Νεοελληνικής γλώσσας](https://www.greek-language.gr/digitalResources/modern_greek/education/lex_first_grade/index.html)
  - Online "Λεξικό Α'-Γ' Δημοτικού" (authors Α. Ευθυμίου, Η. Δήμος, Μ. Μητσάκη, Ι. Αντύπα; ΟΕΔΒ).
  - "Το Λεξικό μας. Ορθογραφικό – Ερμηνευτικό Λεξικό Δ', Ε', Στ' Δημοτικού" (Γ. Καψάλης, Α. Πασχάλης, Σ. Τσιάλος, Δ. Γουλής; ΟΕΔΒ).
  - Copyright: "© 2012 Κέντρο Ελληνικής Γλώσσας, Με την επιφύλαξη κάθε δικαιώματος". No open licence.
- The online Τριανταφυλλίδη dictionary (Λεξικό της Κοινής Νεοελληνικής) is free to consult at greek-language.gr. The Thessaloniki Scrabble club lists it as an aid — [scrabblethes.gr Βοηθήματα](https://www.scrabblethes.gr/index.php/agonistiko-scrabble/voithimata); [greek-language.gr Τριανταφυλλίδης](https://www.greek-language.gr/greekLang/modern_greek/tools/lexica/triantafyllides/)
- **HelexKids** (Terzopoulos, Duncan, Wilson, Niolaki, Masterson, *Behavior Research Methods* 2017) — [Springer](https://link.springer.com/article/10.3758/s13428-015-0698-5); [PMC5352803](https://pmc.ncbi.nlm.nih.gov/articles/PMC5352803)
  - Word frequencies from 116 primary textbooks used in Greece and Cyprus: 68,692 unlemmatised word types, organised by grade (1–6) and cumulatively.
  - Measures include Zipf, frequency per million, dispersion, contextual diversity and lemma frequency.
  - It can be searched free at www.helexkids.org. It was developed partly to help "educators in selecting age-appropriate items for teaching".
  - The helexkids.org page returned no readable content, so its download and licence terms remain unknown.
- **SUBTLEX-GR** (Dimitropoulou et al. 2010): subtitle-based frequencies from more than 27M Greek words, hosted by BCBL at bcbl.eu/databases/subtlex-gr/ — [Frontiers in Psychology](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2010.00218/full). I did not verify the licence.
- **FrequencyWords** (Hermit Dave) — [github.com/hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords): built from OpenSubtitles2016/2018. "MIT License for code" and "CC-by-sa-4.0 for content".
- **Local analysis of FrequencyWords el_50k against el_GR 0.9** ([el_50k.txt](https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/el/el_50k.txt))
  - Coverage: of 50,000 entries, 46,630 are purely Greek-script. After normalisation, 35,301 distinct forms are also lowercase entries in el_GR.
  - Top-3,000 entries missing from el_GR's lowercase list: 148. They are mostly:
    - foreign first names (τζακ, μάικλ);
    - fragments and abbreviations (κε, δρ, στ);
    - words el_GR has only with a capital (χριστούγεννα, παρίσι, λονδίνο, αμερική);
    - non-standard spellings (πάρτυ; el_GR has πάρτι).
  - Vulgar words rank high: σκατά #479, μαλάκα #1500, μαλάκας #1692, γαμώ #1787, αρχίδια #3046, πουτάνα #3714.
- **Local simulation, full el_GR against common words only** (common = 50k list intersected with el_GR; Scrabble bags, 800 draws):
  - With 4 vowels, the mean best word is 7.50 letters in the full list and 6.53 when only common words are allowed.
  - The two best words were the same length in 30% of draws, 1 letter apart in 47%, 2 letters apart in 19% and 3–4 letters apart in 4%.
  - Examples: ΙΙΟΟΨΣΤΚΝ gives full-list best ΙΟΝΤΙΚΟΣ and common best ΚΟΙΝΟΙ. ΑΑΙΥΓΤΜΡΚ gives full-list best ΑΓΥΡΤΙΚΑ and common best ΤΡΑΓΙΚΑ.

### Inferences
- Recommendation: accept any valid el_GR word, but when showing "best possible word", show two lines: "Καλύτερη λέξη" (from the full list) and a "Γνωστή λέξη" example (the longest word that is also in a common-words list). The common word is often only 1 letter shorter, and children can recognise it.
- Recommendation: the most child-appropriate ranking source is HelexKids (textbook vocabulary by grade). Use it only if its terms allow redistribution, or if the ranking is computed offline and only a derived flag (for example "common: yes/no") is shipped. That approach needs legal confirmation. Otherwise use FrequencyWords el_50k under CC BY-SA 4.0. Keep it as a separate data file with attribution and a ShareAlike notice, and filter it with a profanity blocklist.
- Recommendation: whatever source is used, never display a blocklisted word as the computer's "best word". Do still accept it if a child plays it, or decide that policy in advance.

### Gaps
- HelexKids and SUBTLEX-GR download and licence terms are unverified (the helexkids.org page was empty, and the PMC page was behind a captcha).
- I found no IEP (Ινστιτούτο Εκπαιδευτικής Πολιτικής) word list for primary school, and no openly licensed Greek children's word list.
- I did not verify the licence or contents of Wiktionary-derived Greek lists, the Android LatinIME el_wordlist, or the "GSoC 2019 Greek morphological dictionary" mentioned in search results.

## 5. Practical judging rules for the host

### Takeaway
No Greek source sets rules for children's word games. The Greek Scrabble terms and challenge procedure give a defensible template: accept inflected forms, reject proper nouns, acronyms and abbreviations, let the dictionary decide, and settle challenges fast with a referee. Because the game uses accent-free capitals, a spelling mistake makes a different letter string, which the dictionary rejects. For children, strict validity with an educational correction is the cleanest approach.

### Cited Findings
- Greek Scrabble rules on validity:
  - inflected forms are valid under detailed grammar rules;
  - capitalised lemmas (proper nouns), acronyms, abbreviations, apostrophes and single letters are invalid;
  - single-word foreign indeclinables and dual spellings are valid;
  - a word is accepted if at least one listed reference supports it.
  — [scrabblethes.gr Όροι αποδοχής λέξεων](https://www.scrabblethes.gr/index.php/agonistiko-scrabble/oroi-apodoxis-lekseon)
- Challenges: the word "ένσταση" within 15 s, written slip, referee decides, penalty only after 3 failed challenges — [scrabblethes.gr Κανονισμοί](https://www.scrabblethes.gr/index.php/agonistiko-scrabble/kanonismoi)
- el_GR 0.9 contents relevant to judging (local analysis; [Fedora hunspell-el](https://src.fedoraproject.org/rpms/hunspell-el)):
  - **Size.** 828,806 entries in a flat list. The .dic file uses no affix flags and is encoded in ISO-8859-7 (`SET ISO8859-7` in the .aff).
  - **Proper nouns and acronyms.**
    - 20,138 entries (2.4%) start with a capital (for example Άαχεν, Άβδηρα).
    - 55 entries are all-capital acronyms (ΔΕΗ, ΕΑΜ, ΑΕΙ).
    - Some common words appear only with a capital (Χριστούγεννα, Παρίσι).
  - **Lowercase abbreviations and single letters.**
    - Vowel-less abbreviations without dots: δρχ, κλπ, κτλ, πμ, πρβλ, πχ, τς, χλμ, χμ.
    - 46 single-letter entries (Α–Ω, α–ω, ή, ύ).
  - **Two-letter entries** include άι, ία, ίο, αν, απ, γα, ιέ, ιό, μυ, ξι, πι, ψι, ωά, ωό, among others.
  - **Spelling variants.** αυγό and αβγό are both present, as are αετός, αητός and αϊτός. πάρτι is present and πάρτυ is not. 6,582 entries contain dialytika.
  - **Vulgar words** are present: μαλάκας, γαμώ, γαμιέσαι, σκατά, πουτάνα, πούστης, κώλος, χέστης, αρχίδια.
  - **Accent collisions.** After normalisation there are 794,707 distinct lowercase-based forms. 13,522 of them come from two or more accent variants (άβαθες/αβαθές).
  - **Word lengths.** 210,573 distinct normalised forms have ≤9 letters: 9 letters 83,549; 8 letters 59,587; 7 letters 36,915; 6 letters 19,597; 5 letters 8,045; 4 letters 2,425; 3 letters 365; 2 letters 67; 1 letter 23.

### Inferences
Recommendations for the host's rule sheet:
- **Normalisation.** Ignore tonos and dialytika and treat ς as Σ, comparing in capitals. Announce this before the game.
- **Inflected forms.** Accept them all: plurals, all cases, all verb persons and tenses, and comparatives, as long as the laptop's dictionary has them. This matches Greek Scrabble practice and el_GR, which lists inflected forms in full.
- **Reject.**
  - Proper nouns. Drop all el_GR entries that begin with a capital. A word that also exists in lowercase stays valid.
  - Acronyms and abbreviations. Drop all-capital entries and the vowel-less lowercase abbreviations listed above.
  - Single letters: the historical suggestion was three letters for a longest-word-only variant; the shipped game supports listed two-letter words, which can score in both scoring modes.
- **Foreign words.** Accept them only if they are in the dictionary in Greek script (for example πάρτι, πικνίκ). Reject Latin-script words.
- **Spelling (ι/η/υ/ει/οι, ο/ω, single or double consonants).**
  - Use strict validity for points: the word must exist as spelled with the drawn letters. Any error produces a string the dictionary does not know.
  - Make it educational: the host or laptop shows the correct spelling (for example "ΤΡΕΝΟ, όχι ΤΡΕΝΩ"), and the team scores 0 for that word.
  - A lenient option, if organisers want one, is to award points for a correctly spelled shorter word the team wrote down as a backup. Encourage teams to write one.
  - Avoid "near-miss" partial credit. It needs judgement calls on stage.
- **Dispute protocol, adapted from Greek Scrabble.** For the shipped offline game use the bundled dictionary or prepare a reference copy before the event; a live Internet lookup is not required.
  1. The laptop list is the first and default arbiter.
  2. If a team believes a rejected word is valid, it says "ένσταση" immediately.
  3. One adult judge (the έφορος) checks the reference copy prepared before the event (or, where Internet access exists, the online Τριανταφυλλίδη dictionary at greek-language.gr) within about 30 s. If the word or its lemma is there and the form is regular, it is accepted.
  4. The judge's decision is final. Add the word to an "accepted additions" list so the same decision is applied consistently later in the tournament.
- **Display.** Never show a blocklisted (vulgar) word as the computer's best word. Decide in advance whether a child who plays such a word, which is valid in the dictionary, gets points. Suggestion: yes, quietly, with no on-screen display.

### Gaps
- I found no Greek source on judging conventions in children's word games, and no research on strict versus lenient spelling marking in Greek word games for ages 9–12. These recommendations are my own design choices, based on the Scrabble template.

## 6. Licensing: redistributing a derived, normalised Hunspell el_GR word list in an open-source web app, and alternative open lists

### Takeaway
el_GR 0.9 (14 Mar 2015) is tri-licensed MPL 1.1 / GPL 2.0+ / LGPL 2.1+, and recipients may pick any one. A normalised derived list can be redistributed in an open-source web app. The simplest compliant path is to keep it as a separate data file under MPL 1.1. Ship the MPL 1.1 text and the original notice, document the modifications with dates, credit the original authors, and publish the original plus the normalisation script as source. I found no alternative open Greek word list with a clearer licence and comparable coverage.

### Cited Findings
- **The el_GR 0.9 README.**
  - Text: "Name: el_GR 0.9 version of the greek dictionary, dd/mm/yyyy: 14/03/2015, License: MPL 1.1/GPL 2.0/LGPL 2.1, contact: Steve Stavropoulos, URL: http://elspell.math.upatras.gr". It says about 240,259 new words were added in that release. It also credits the ispell-based work of Evripidis Papakostas, Panayotis Vryonis and Voula Sanida, based on "older work of Mitalas and Seraskeris". The tri-license boilerplate says: "a recipient may use your version of this file under the terms of any one of the MPL, the GPL or the LGPL", and someone redistributing may delete the MPL option to restrict the file to GPL/LGPL — local file `/usr/share/doc/hunspell-el/README_el_GR.txt`; mirrored at [Chromium hunspell_dictionaries README_el_GR](https://chromium.googlesource.com/chromium/deps/hunspell_dictionaries/+/master/README_el_GR.txt)
  - Older releases (v.003, 0.6) were "GNU GPL" only. Use 0.9, or 0.7 or later — [Debian myspell-el-gr 0.7 README](https://sources.debian.org/src/myspell-el-gr/0.7-1/README_el_GR.txt/); the local README includes the v.003 history.
- **Licence as packaged downstream.**
  - Fedora: "GPL-2.0-or-later OR LGPL-2.1-or-later OR MPL-1.1" (local `rpm -qi hunspell-el`); [Fedora spec](https://src.fedoraproject.org/rpms/hunspell-el).
  - Arch: "GPL, LGPL, MPL" — [archlinux.org](https://archlinux.org/packages/extra/any/hunspell-el/).
  - npm hunspell-dict-el-gr: "(GPL-2.0 OR LGPL-2.1 OR MPL-1.1)" — [npm](https://www.npmjs.com/package/hunspell-dict-el-gr).
- **The .aff file header** still says "GPL" (an ispell-era comment, `/usr/share/hunspell/el_GR.aff`). The README's later tri-licence statement is the operative licence. Mild inconsistency: note it in the NOTICE file.
- **MPL 1.1 obligations** — [mozilla.org MPL 1.1](https://www.mozilla.org/en-US/MPL/1.1/)
  - §1.11 Source Code is "the preferred form of the Covered Code for making modifications to it". §1.5 Executable is "Covered Code in any form other than Source Code".
  - §3.1: Source Code may be distributed only under the MPL, and a copy of the licence must go with every copy.
  - §3.2: Modifications must be available in Source Code form. For electronic distribution, that source must remain available for at least 12 months.
  - §3.3: Changes must be documented with dates, together with a prominent statement that the work derives from the Initial Developer's Original Code, naming the Initial Developer.
  - §3.5: The Exhibit A notice must appear in each Source Code file.
  - §3.6: Executable distribution is allowed only if §§3.1–3.5 are met, and the distributor must state that the source is available.
  - §3.7: A "Larger Work" may combine Covered Code with code under other licences.
- **Alternatives**
  - cspell-dicts "el" ships `el_GR.trie`. The README's licence line says "MIT" plus "Some packages may have other licenses included". The source of the Greek word list is not stated — [cspell-dicts el](https://github.com/streetsidesoftware/cspell-dicts/tree/main/dictionaries/el)
  - FrequencyWords Greek lists: content CC BY-SA 4.0 — [github.com/hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords)
  - Greek Scrabble resources (greekscrabble.com, the club PDFs): no licence stated — [greekscrabble.com](https://www.greekscrabble.com); [scrabblethes.gr Βοηθήματα](https://www.scrabblethes.gr/index.php/agonistiko-scrabble/voithimata)
  - The ΚΕΓ school dictionaries are "Με την επιφύλαξη κάθε δικαιώματος" (all rights reserved) — [greek-language.gr](https://www.greek-language.gr/digitalResources/modern_greek/education/lex_first_grade/index.html)
  - Other Greek lists found in search: orthos-spell el_GR.wl (SourceForge), Android LatinIME `el_wordlist.combined.gz`, and the GSoC 2019 Greek morphological dictionary (about 900k entries). Their licences were not shown in the search results — [search summary: sourceforge orthos-spell](https://sourceforge.net/p/orthos-spell/code); [Android LatinIME](https://android.googlesource.com/platform/packages/inputmethods/LatinIME/+/e4db349db0bd546c166ebcee950734453107715c/dictionaries/el_wordlist.combined.gz); [zenodo record](https://zenodo.org/records/3860343)

### Inferences
These are not legal advice.
- **Serving the file is distribution.** Serving a derived word list to browsers counts as distributing it.
- **Choose MPL 1.1 (or LGPL 2.1+) for the data file.** Under MPL 1.1 the copyleft applies only to the file (§3.7 Larger Works), so the app code can keep its own licence (for example MIT). Choosing GPL 2.0+ would raise questions about whether the whole app becomes a GPL "work based on the Program". Avoid that unless the app is GPL anyway.
- **Compliance checklist (MPL 1.1 route):**
  - Keep the derived list as its own file, for example `data/el_words.txt` or a JSON, in a clearly separate directory.
  - Put `LICENSE-MPL-1.1.txt` (full MPL 1.1 text) next to it, with a NOTICE or README for the data that includes:
    - the original README header and tri-licence notice (the Exhibit A-style text);
    - "Derived from el_GR 0.9 Greek Hunspell dictionary (elspell, Steve Stavropoulos et al.; based on ispell work by E. Papakostas, P. Vryonis and others)";
    - the source URL (http://elspell.math.upatras.gr or www.elspell.gr);
    - a dated description of the modifications: re-encoded ISO-8859-7→UTF-8, removed capitalised entries and acronyms, removed vowel-less abbreviations, stripped tonos and dialytika, uppercased, ς→Σ, deduplicated, length-filtered. Unsuitable words stay in the list; the app filters them at check time (Decision 0012).
  - Commit the normalisation script and a pointer to (or copy of) the original `el_GR.dic`. Then the "preferred form for making modifications" is available for at least 12 months (§3.2), which happens automatically in a public repo.
  - Add a line on the app's About or credits screen naming the dictionary and its licence. MPL 1.1 does not strictly require this for Executables beyond §3.6, but it is good practice.
- **A blocklist file you author yourself** can be under the app's own licence. If it is distributed merged into the derived list, it falls under the data file's licence.
- **A common-words flag from FrequencyWords** (CC BY-SA 4.0) is a separate obligation. Attribute "Hermit Dave, FrequencyWords, OpenSubtitles2018" and release any adapted list under CC BY-SA 4.0. Keep it as a separate file so its licence does not mix with MPL or MIT.
- **No cleaner alternative found.** cspell's MIT label does not establish a clean provenance for its Greek data, which is probably Hunspell-derived. Do not use or redistribute it unless its source and licence are verified. This project does not use it.

### Gaps
- I could not fetch the GNU licence list (HTTP 429), so the FSF's position on MPL 1.1 and GPL compatibility is not cited here. The tri-licence makes it moot, because the GPL can be chosen directly.
- I did not directly verify the LibreOffice dictionaries repo's el_GR README. It is presumably the same elspell 0.9 tri-licensed data, but this is unconfirmed.
- I did not verify the licences of Wiktionary-derived Greek lists (Wiktionary text is generally CC BY-SA, but this was not checked in this session), of orthos-spell, of Android LatinIME el_wordlist, or of HelexKids.
- Whether a fully normalised, accent-stripped list counts as "Source Code" or "Executable" under MPL 1.1 is unclear. Publishing both the original and the script avoids the question.
