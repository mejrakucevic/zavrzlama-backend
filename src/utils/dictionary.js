import { readFileSync } from 'node:fs'

// Rečnik od ~138.000 srpskih reči (osnovni oblici), vidi data/DICTIONARY_LICENSE.md.
//
// Zašto u memoriji, a ne u bazi? Rečnik se nikad ne menja dok server radi, a proveravamo
// ga pri svakom pokušaju. Set u memoriji odgovara za mikrosekundu, bez puta do Atlasa.
// Cena je ~15 MB memorije, što je za server sasvim prihvatljivo.
let words = null

function load() {
  if (!words) {
    const file = new URL('../data/dictionary.txt', import.meta.url)
    words = readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean)
    words.set = new Set(words)
  }
  return words
}

// Da li je reč u rečniku? Prima i velika slova ("KUĆA").
export function isDictionaryWord(word) {
  return load().set.has(String(word).toLowerCase())
}

// Sve reči (niz), za pretragu najdužih reči
export function getAllWords() {
  return load()
}
