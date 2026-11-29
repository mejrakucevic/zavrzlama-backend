import mongoose from 'mongoose'
import LongestWordGame from '../models/LongestWordGame.js'
import LongestWordPuzzle from '../models/LongestWordPuzzle.js'
import { recordScore } from '../models/Score.js'
import { getDayNumber, getTodayKey } from '../utils/dates.js'
import { isDictionaryWord } from '../utils/dictionary.js'
import { canBuild, countLetters, createLongestWordPuzzle } from '../utils/longestWordPuzzle.js'

const TIME_LIMIT_MS = 90_000
const GRACE_MS = 3_000
const MIN_WORD_LENGTH = 3

// Poeni srazmerni dužini: najduža moguća reč = 100, upola kraća = 50
export function getPoints(length, maxLength) {
  return Math.round((100 * length) / maxLength)
}

async function getPuzzle(date) {
  const existing = await LongestWordPuzzle.findOne({ date }).lean()
  if (existing) return existing

  try {
    return (await LongestWordPuzzle.create({ date, ...createLongestWordPuzzle(getDayNumber(date)) })).toObject()
  } catch (error) {
    if (error.code === 11000) return LongestWordPuzzle.findOne({ date }).lean()
    throw error
  }
}

const isTimeUp = (game) => Date.now() - game.startedAt.getTime() > TIME_LIMIT_MS + GRACE_MS

function finish(game, fields) {
  Object.assign(game, fields, { status: 'finished', finishedAt: new Date() })
}

async function expireIfNeeded(game) {
  if (game.status === 'playing' && isTimeUp(game)) {
    finish(game, { timedOut: true, score: 0 })
    await game.save()
    await recordScore({ userId: game.user, game: 'najduza-rec', date: game.date, score: 0 })
  }
}

// Slova tek kad igra počne, najduže reči tek na kraju
function toPublic(game, puzzle) {
  if (!game) return { status: 'not-started' }

  const base = { status: game.status, letters: puzzle.letters }

  if (game.status === 'playing') {
    return { ...base, remainingMs: Math.max(0, TIME_LIMIT_MS - (Date.now() - game.startedAt.getTime())) }
  }

  return {
    ...base,
    word: game.word,
    timedOut: game.timedOut,
    score: game.score,
    maxLength: puzzle.maxLength,
    bestWords: puzzle.bestWords,
  }
}

// GET /api/games/najduza-rec/today
export async function getToday(req, res) {
  const date = getTodayKey()
  const game = await LongestWordGame.findOne({ user: req.user.id, date })
  if (game) await expireIfNeeded(game)

  res.json({
    date,
    timeLimitMs: TIME_LIMIT_MS,
    game: toPublic(game, game ? await getPuzzle(date) : null),
  })
}

// POST /api/games/najduza-rec/start
export async function startGame(req, res) {
  const date = getTodayKey()
  const puzzle = await getPuzzle(date)
  let game = await LongestWordGame.findOne({ user: req.user.id, date })

  if (!game) {
    try {
      game = await LongestWordGame.create({ user: req.user.id, date, startedAt: new Date() })
    } catch (error) {
      if (error.code !== 11000) throw error
      game = await LongestWordGame.findOne({ user: req.user.id, date })
    }
  }

  await expireIfNeeded(game)
  res.json({ game: toPublic(game, puzzle) })
}

// POST /api/games/najduza-rec/submit   telo: { "word": "prijatelj" }
export async function submitWord(req, res) {
  const date = getTodayKey()
  const word = String(req.body?.word ?? '').trim().toLowerCase()
  const game = await LongestWordGame.findOne({ user: req.user.id, date })

  if (!game) return res.status(409).json({ message: 'Igra još nije počela.' })
  if (game.status === 'finished') {
    return res.status(409).json({ message: 'Današnja igra je završena. Nova slova stižu sutra.' })
  }

  const puzzle = await getPuzzle(date)

  if (isTimeUp(game)) {
    finish(game, { timedOut: true, score: 0 })
  } else {
    // Neispravna reč NE troši pokušaj: igrač može da pokuša drugu dok traje vreme
    if (word.length < MIN_WORD_LENGTH) {
      return res.status(400).json({ message: `Reč mora imati bar ${MIN_WORD_LENGTH} slova.` })
    }
    if (!canBuild(word, countLetters(puzzle.letters))) {
      return res.status(400).json({ message: 'Ta reč ne može da se složi od ponuđenih slova.' })
    }
    if (!isDictionaryWord(word)) {
      return res.status(400).json({ message: `„${word.toUpperCase()}“ nije u rečniku (samo osnovni oblici reči).` })
    }

    finish(game, { word, score: getPoints(word.length, puzzle.maxLength) })
  }

  try {
    await game.save()
  } catch (error) {
    if (error instanceof mongoose.Error.VersionError) return res.status(409).json({ message: 'Reč je već predata.' })
    throw error
  }

  await recordScore({ userId: req.user.id, game: 'najduza-rec', date, score: game.score })
  res.json({ game: toPublic(game, puzzle) })
}
