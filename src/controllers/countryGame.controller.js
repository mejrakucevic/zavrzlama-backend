import mongoose from 'mongoose'
import { COUNTRIES } from '../data/countries.js'
import CountryGame from '../models/CountryGame.js'
import { recordScore } from '../models/Score.js'
import { findAnswerIndex } from '../utils/answerMatching.js'
import { getDayNumber, getTodayKey } from '../utils/dates.js'
import { bearingDegrees, compassDirection, distanceKm } from '../utils/geo.js'
import { seededRandom } from '../utils/targetPuzzle.js'

const MAX_ATTEMPTS = 6
const SCORES = [100, 80, 60, 40, 30, 20] // isto kao Pogodi reč

// Najveća udaljenost između dve države u listi: na toj udaljenosti blizina je 0 %
const MAX_DISTANCE_KM = Math.max(...COUNTRIES.flatMap((a) => COUNTRIES.map((b) => distanceKm(a, b))))

// Redosled tajnih država: jednom promešan (uvek istim semenom), pa se ide redom dan po dan.
// Tako se nijedna država ne ponavlja dok ne prođu sve.
const ANSWER_ORDER = (() => {
  const names = COUNTRIES.filter((country) => country.isAnswer !== false).map((country) => country.name)
  const random = seededRandom(2026)
  for (let i = names.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[names[i], names[j]] = [names[j], names[i]]
  }
  return names
})()

const findCountry = (name) => COUNTRIES.find((country) => country.name === name)

function getDailyCountry(date) {
  return ANSWER_ORDER[getDayNumber(date) % ANSWER_ORDER.length]
}

function toPublicGame(game) {
  const isFinished = game.status !== 'playing'
  return {
    guesses: game.guesses,
    status: game.status,
    score: game.score,
    answer: isFinished ? game.answer : undefined,
    capital: isFinished ? findCountry(game.answer)?.capital : undefined,
  }
}

async function findOrCreateGame(userId, date) {
  const existing = await CountryGame.findOne({ user: userId, date }).select('+answer')
  if (existing) return existing

  try {
    return await CountryGame.create({ user: userId, date, answer: getDailyCountry(date) })
  } catch (error) {
    if (error.code === 11000) return CountryGame.findOne({ user: userId, date }).select('+answer')
    throw error
  }
}

// GET /api/games/pogodi-drzavu/countries: imena (za predloge pri kucanju),
// ISO kodovi i koordinate glavnih gradova (za mapu). Ništa od ovoga ne otkriva rešenje.
export function getCountries(_req, res) {
  res.json({
    countries: COUNTRIES.map(({ name, iso, capital, lat, lon }) => ({ name, iso, capital, lat, lon })),
  })
}

// GET /api/games/pogodi-drzavu/today
export async function getToday(req, res) {
  const date = getTodayKey()
  const game = await CountryGame.findOne({ user: req.user.id, date }).select('+answer')

  res.json({
    date,
    maxAttempts: MAX_ATTEMPTS,
    game: game ? toPublicGame(game) : { guesses: [], status: 'playing', score: 0 },
  })
}

// POST /api/games/pogodi-drzavu/guess   telo: { "country": "Mađarska" }
export async function submitGuess(req, res) {
  const input = String(req.body?.country ?? '').trim().slice(0, 60)

  // Prepoznaj državu: "madjarska", "BiH", "Nizozemska"... (ista logika kao u REĐE!)
  const index = findAnswerIndex(
    COUNTRIES.map((country) => ({ text: country.name, aliases: country.aliases })),
    input,
  )
  if (index === -1) {
    return res.status(400).json({ message: `„${input}“ nije evropska država sa spiska.` })
  }

  const guessed = COUNTRIES[index]
  const game = await findOrCreateGame(req.user.id, getTodayKey())

  if (game.status !== 'playing') {
    return res.status(409).json({ message: 'Današnja igra je završena. Nova država stiže sutra.' })
  }
  if (game.guesses.some((guess) => guess.country === guessed.name)) {
    return res.status(400).json({ message: `${guessed.name} je već pokušana.` })
  }

  const answer = findCountry(game.answer)
  const isCorrect = guessed.name === answer.name
  const distance = distanceKm(guessed, answer)

  game.guesses.push({
    country: guessed.name,
    distanceKm: Math.round(distance),
    direction: isCorrect ? null : compassDirection(bearingDegrees(guessed, answer)),
    proximity: Math.round(100 * (1 - distance / MAX_DISTANCE_KM)),
  })

  if (isCorrect) {
    game.status = 'won'
    game.score = SCORES[game.guesses.length - 1]
    game.finishedAt = new Date()
  } else if (game.guesses.length >= MAX_ATTEMPTS) {
    game.status = 'lost'
    game.finishedAt = new Date()
  }

  try {
    await game.save()
  } catch (error) {
    if (error instanceof mongoose.Error.VersionError) {
      return res.status(409).json({ message: 'Pokušaj je već poslat. Osveži stranicu.' })
    }
    throw error
  }

  if (game.status !== 'playing') {
    await recordScore({ userId: req.user.id, game: 'pogodi-drzavu', date: game.date, score: game.score })
  }

  res.json({ game: toPublicGame(game) })
}
