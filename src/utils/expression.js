// Parser i računanje izraza za igru Ciljni broj, npr. "(100 - 7) * 8 - 50".
//
// Zašto ne eval()? eval izvršava BILO KAKAV JavaScript kod. Igrač bi umesto izraza
// mogao da pošalje kod koji briše bazu ili čita lozinke sa servera. Zato pišemo
// sopstveni parser koji razume SAMO brojeve, + - * / i zagrade.
//
// Gramatika (pravila jezika izraza):
//   izraz   = član   { ("+" | "-") član }
//   član    = faktor { ("*" | "/") faktor }
//   faktor  = BROJ | "(" izraz ")"
// Pošto "član" obrađuje * i /, a "izraz" + i -, množenje se automatski računa pre sabiranja.

export class ExpressionError extends Error {}

const MAX_LENGTH = 120

// 1. Tokenizacija: tekst → niz "reči" (tokena): brojevi, operatori, zagrade
export function tokenize(text) {
  const normalized = String(text)
    .replace(/[×xX]/g, '*')
    .replace(/[÷:]/g, '/')
    .replace(/[−–]/g, '-')

  const tokens = []
  let i = 0

  while (i < normalized.length) {
    const char = normalized[i]

    if (char === ' ') {
      i++
    } else if (/[0-9]/.test(char)) {
      let number = ''
      while (i < normalized.length && /[0-9]/.test(normalized[i])) number += normalized[i++]
      tokens.push({ type: 'number', value: Number(number) })
    } else if ('+-*/()'.includes(char)) {
      tokens.push({ type: char })
      i++
    } else {
      throw new ExpressionError(`Nedozvoljen znak: „${char}“.`)
    }
  }

  return tokens
}

// 2. Parsiranje i računanje u jednom prolazu ("rekurzivni spust")
export function evaluateExpression(text, availableNumbers) {
  if (String(text).length > MAX_LENGTH) throw new ExpressionError('Izraz je predugačak.')

  const tokens = tokenize(text)
  if (tokens.length === 0) throw new ExpressionError('Upiši izraz.')

  const remaining = [...availableNumbers] // brojevi koji još nisu iskorišćeni
  const usedNumbers = []
  let position = 0

  const peek = () => tokens[position]
  const next = () => tokens[position++]
  const describe = (token) => (token.type === 'number' ? token.value : token.type)

  // Svaki međurezultat mora biti pozitivan ceo broj
  function apply(left, operator, right) {
    let value
    if (operator === '+') value = left + right
    if (operator === '-') value = left - right
    if (operator === '*') value = left * right
    if (operator === '/') {
      if (left % right !== 0) throw new ExpressionError(`${left} / ${right} nije ceo broj. Deljenje mora biti bez ostatka.`)
      value = left / right
    }
    if (value <= 0) throw new ExpressionError(`${left} ${operator} ${right} nije pozitivan broj.`)
    return value
  }

  function parseExpression() {
    let value = parseTerm()
    while (peek()?.type === '+' || peek()?.type === '-') {
      const operator = next().type
      value = apply(value, operator, parseTerm())
    }
    return value
  }

  function parseTerm() {
    let value = parseFactor()
    while (peek()?.type === '*' || peek()?.type === '/') {
      const operator = next().type
      value = apply(value, operator, parseFactor())
    }
    return value
  }

  function parseFactor() {
    const token = next()

    if (!token) throw new ExpressionError('Izraz je nedovršen.')

    if (token.type === 'number') {
      const index = remaining.indexOf(token.value)
      if (index === -1) {
        throw new ExpressionError(
          availableNumbers.includes(token.value)
            ? `Broj ${token.value} je iskorišćen više puta nego što je ponuđen.`
            : `Broj ${token.value} nije među ponuđenim brojevima.`,
        )
      }
      remaining.splice(index, 1) // "potroši" broj
      usedNumbers.push(token.value)
      return token.value
    }

    if (token.type === '(') {
      const value = parseExpression()
      if (next()?.type !== ')') throw new ExpressionError('Nedostaje zatvorena zagrada „)“.')
      return value
    }

    throw new ExpressionError(`Neočekivano „${describe(token)}“.`)
  }

  const value = parseExpression()
  if (position < tokens.length) {
    throw new ExpressionError(`Neočekivano „${describe(peek())}“. Da li fali znak između brojeva?`)
  }

  return { value, usedNumbers }
}
