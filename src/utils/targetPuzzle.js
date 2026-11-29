// Pravljenje dnevne zagonetke za Ciljni broj: 6 brojeva i cilj koji se SIGURNO može dostići.

// Generator "nasumičnih" brojeva sa semenom: isto seme uvek daje isti niz brojeva.
// Seme je redni broj dana, pa svi igrači dobijaju istu zagonetku. (algoritam mulberry32)
export function seededRandom(seed) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const SMALL_DECK = [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10]
const LARGE_DECK = [25, 50, 75, 100]
const MAX_VALUE = 100_000 // veće međurezultate ne pratimo (ne pomažu za cilj do 999)

function draw(deck, count, random) {
  const cards = [...deck]
  const drawn = []
  for (let i = 0; i < count; i++) drawn.push(cards.splice(Math.floor(random() * cards.length), 1)[0])
  return drawn
}

// Rešavač: za svaki podskup brojeva izračunaj SVE vrednosti koje se mogu dobiti.
// Podskup je zapisan kao "maska" od 6 bitova: 0b000101 = prvi i treći broj.
// Za svaku vrednost pamtimo jedan izraz koji je daje, da bismo mogli da pokažemo rešenje.
export function findAllResults(numbers) {
  const count = numbers.length
  const results = Array.from({ length: 1 << count }, () => new Map())

  numbers.forEach((number, i) => results[1 << i].set(number, String(number)))

  for (let mask = 1; mask < 1 << count; mask++) {
    if (results[mask].size > 0) continue // podskup sa jednim brojem

    // Podeli podskup na dva neprazna dela na sve moguće načine (svaki par samo jednom)
    for (let left = (mask - 1) & mask; left > 0; left = (left - 1) & mask) {
      const right = mask ^ left
      if (left < right) continue

      for (const [a, exprA] of results[left]) {
        for (const [b, exprB] of results[right]) {
          const add = (value, expr) => {
            if (value > 0 && value <= MAX_VALUE && !results[mask].has(value)) results[mask].set(value, expr)
          }
          const wrap = (expr) => (expr.includes(' ') ? `(${expr})` : expr)
          const A = wrap(exprA)
          const B = wrap(exprB)

          add(a + b, `${A} + ${B}`)
          if (a !== 1 && b !== 1) add(a * b, `${A} × ${B}`) // množenje sa 1 ništa ne menja
          add(a - b, `${A} − ${B}`)
          add(b - a, `${B} − ${A}`)
          if (b !== 1 && a % b === 0) add(a / b, `${A} ÷ ${B}`)
          if (a !== 1 && b % a === 0) add(b / a, `${B} ÷ ${A}`)
        }
      }
    }
  }

  // Spoji sve podskupove (ne mora se iskoristiti svaki broj)
  const all = new Map()
  for (const map of results) for (const [value, expr] of map) if (!all.has(value)) all.set(value, expr)
  return all
}

// Napravi zagonetku za dati dan
export function createPuzzle(dayNumber) {
  const random = seededRandom(dayNumber * 7919 + 17)
  const numbers = [...draw(SMALL_DECK, 4, random), ...draw(LARGE_DECK, 2, random)]

  const reachable = findAllResults(numbers)
  const wanted = 101 + Math.floor(random() * 899) // 101–999

  // Cilj: dostižan broj najbliži "željenom"
  for (let distance = 0; ; distance++) {
    for (const target of [wanted + distance, wanted - distance]) {
      if (target >= 101 && target <= 999 && reachable.has(target)) {
        return { numbers, target, solution: reachable.get(target) }
      }
    }
  }
}
