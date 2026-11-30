import { getAllWords } from './dictionary.js'
import { seededRandom } from './targetPuzzle.js'

export const LETTER_COUNT = 12
const SEED_WORD_LENGTH = 9

// Koliko se često koje slovo javlja u srpskom (približno). Česta slova češće dodajemo.
const LETTER_WEIGHTS = {
  a: 115, i: 98, o: 91, e: 85, n: 66, j: 46, r: 50, s: 50, t: 45, u: 43, d: 37, k: 36, v: 35,
  m: 33, l: 30, p: 29, z: 19, g: 16, b: 15, c: 10, č: 10, š: 9, ć: 8, ž: 7, h: 6, f: 3, đ: 2,
}

function weightedLetter(random) {
  const entries = Object.entries(LETTER_WEIGHTS)
  let roll = random() * entries.reduce((sum, [, weight]) => sum + weight, 0)
  for (const [letter, weight] of entries) {
    roll -= weight
    if (roll <= 0) return letter
  }
  return 'a'
}

// Koliko puta se koje slovo javlja: "baba" → { b: 2, a: 2 }
export function countLetters(letters) {
  const counts = {}
  for (const letter of letters) counts[letter] = (counts[letter] ?? 0) + 1
  return counts
}

// Da li se reč može složiti od datih slova (svako slovo najviše onoliko puta koliko ga ima)
export function canBuild(word, letterCounts) {
  const used = {}
  for (const letter of word) {
    used[letter] = (used[letter] ?? 0) + 1
    if (used[letter] > (letterCounts[letter] ?? 0)) return false
  }
  return true
}

// Najduže reči iz rečnika koje se mogu složiti od datih slova
export function findLongestWords(letters, limit = 5) {
  const counts = countLetters(letters)
  const buildable = getAllWords().filter((word) => word.length <= letters.length && canBuild(word, counts))
  const maxLength = Math.max(0, ...buildable.map((word) => word.length))
  const best = buildable.filter((word) => word.length === maxLength).slice(0, limit)
  return { maxLength, best }
}

// Dnevna zagonetka: uzmi jednu reč od 9 slova (tako sigurno postoji duga reč),
// dodaj 3 nasumična slova i promešaj
export function createLongestWordPuzzle(dayNumber) {
  const random = seededRandom(dayNumber * 104_729 + 3)
  const candidates = getAllWords().filter((word) => word.length === SEED_WORD_LENGTH)
  const seedWord = candidates[Math.floor(random() * candidates.length)]

  const letters = [...seedWord]
  while (letters.length < LETTER_COUNT) letters.push(weightedLetter(random))

  // Mešanje (Fisher–Yates): svaki raspored je jednako verovatan
  for (let i = letters.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[letters[i], letters[j]] = [letters[j], letters[i]]
  }

  const { maxLength, best } = findLongestWords(letters)
  return { letters, maxLength, bestWords: best }
}
