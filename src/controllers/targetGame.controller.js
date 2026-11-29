import mongoose from 'mongoose'
import { recordScore } from '../models/Score.js'
import TargetGame from '../models/TargetGame.js'
import TargetPuzzle from '../models/TargetPuzzle.js'
import { getDayNumber, getTodayKey } from '../utils/dates.js'
import { evaluateExpression, ExpressionError } from '../utils/expression.js'
import { createPuzzle } from '../utils/targetPuzzle.js'

const TIME_LIMIT_MS = 120_000
const GRACE_MS = 3_000

// Tačan pogodak 100 poena; promašaj od 1 → 76, i 4 poena manje za svaki broj razlike
export function getPoints(difference) {
  if (difference === 0) return 100
  return Math.max(0, 80 - difference * 4)
}

// Današnja zagonetka: napravi je pri prvom zahtevu i sačuvaj
async function getPuzzle(date) {
  const existing = await TargetPuzzle.findOne({ date }).lean()
  if (existing) return existing

  try {
    return (await TargetPuzzle.create({ date, ...createPuzzle(getDayNumber(date)) })).toObject()
  } catch (error) {
    if (error.code === 11000) return TargetPuzzle.findOne({ date }).lean() // napravio ju je drugi zahtev
    throw error
  }
}

const isTimeUp = (game) => Date.now() - game.startedAt.getTime() > TIME_LIMIT_MS + GRACE_MS

function finish(game, fields) {
  Object.assign(game, fields, { status: 'finished', finishedAt: new Date() })
}

// Igrač je otvorio igru i nije predao rešenje na vreme
async function expireIfNeeded(game) {
  if (game.status === 'playing' && isTimeUp(game)) {
    finish(game, { timedOut: true, score: 0 })
    await game.save()
    await recordScore({ userId: game.user, game: 'ciljni-broj', date: game.date, score: 0 })
  }
}

// Šta frontend sme da vidi. Brojevi i cilj tek kad igra počne, rešenje tek na kraju.
function toPublic(game, puzzle) {
  if (!game) return { status: 'not-started' }

  const base = { status: game.status, numbers: puzzle.numbers, target: puzzle.target }

  if (game.status === 'playing') {
    return { ...base, remainingMs: Math.max(0, TIME_LIMIT_MS - (Date.now() - game.startedAt.getTime())) }
  }

  return {
    ...base,
    expression: game.expression,
    result: game.result,
    difference: game.difference,
    timedOut: game.timedOut,
    score: game.score,
    solution: puzzle.solution,
  }
}

// GET /api/games/ciljni-broj/today
export async function getToday(req, res) {
  const date = getTodayKey()
  const game = await TargetGame.findOne({ user: req.user.id, date })
  if (game) await expireIfNeeded(game)

  res.json({
    date,
    timeLimitMs: TIME_LIMIT_MS,
    game: toPublic(game, game ? await getPuzzle(date) : null),
  })
}

// POST /api/games/ciljni-broj/start: prikaži brojeve i pokreni tajmer
export async function startGame(req, res) {
  const date = getTodayKey()
  const puzzle = await getPuzzle(date)
  let game = await TargetGame.findOne({ user: req.user.id, date })

  if (!game) {
    try {
      game = await TargetGame.create({ user: req.user.id, date, startedAt: new Date() })
    } catch (error) {
      if (error.code !== 11000) throw error
      game = await TargetGame.findOne({ user: req.user.id, date }) // dupli klik na "Počni"
    }
  }

  await expireIfNeeded(game)
  res.json({ game: toPublic(game, puzzle) })
}

// POST /api/games/ciljni-broj/submit   telo: { "expression": "(100 - 7) * 8 - 50" }
export async function submitExpression(req, res) {
  const date = getTodayKey()
  const expression = String(req.body?.expression ?? '').trim()
  const game = await TargetGame.findOne({ user: req.user.id, date })

  if (!game) return res.status(409).json({ message: 'Igra još nije počela.' })
  if (game.status === 'finished') {
    return res.status(409).json({ message: 'Današnja igra je završena. Nova zagonetka stiže sutra.' })
  }

  const puzzle = await getPuzzle(date)

  if (isTimeUp(game)) {
    finish(game, { timedOut: true, score: 0 })
  } else {
    let value
    try {
      value = evaluateExpression(expression, puzzle.numbers).value
    } catch (error) {
      // Neispravan izraz NE troši pokušaj: igrač može da ga ispravi dok traje vreme
      if (error instanceof ExpressionError) return res.status(400).json({ message: error.message })
      throw error
    }

    const difference = Math.abs(puzzle.target - value)
    finish(game, { expression, result: value, difference, score: getPoints(difference) })
  }

  try {
    await game.save()
  } catch (error) {
    if (error instanceof mongoose.Error.VersionError) return res.status(409).json({ message: 'Rešenje je već predato.' })
    throw error
  }

  await recordScore({ userId: req.user.id, game: 'ciljni-broj', date, score: game.score })
  res.json({ game: toPublic(game, puzzle) })
}
