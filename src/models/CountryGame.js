import mongoose from 'mongoose'

// Jedan pokušaj: država i tragovi koje je server izračunao
const countryGuessSchema = new mongoose.Schema(
  {
    country: { type: String, required: true },
    distanceKm: { type: Number, required: true },
    direction: { type: String, default: null }, // 'S', 'SI', ... ; null = pogodak
    proximity: { type: Number, required: true }, // 0–100 %
  },
  { _id: false },
)

// Jedna partija Pogodi državu: jedan korisnik, jedan dan
const countryGameSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true },
    answer: { type: String, required: true, select: false }, // tražena država
    guesses: [countryGuessSchema],
    status: { type: String, enum: ['playing', 'won', 'lost'], default: 'playing' },
    score: { type: Number, default: 0 },
    finishedAt: Date,
  },
  { timestamps: true, optimisticConcurrency: true },
)

countryGameSchema.index({ user: 1, date: 1 }, { unique: true })

const CountryGame = mongoose.model('CountryGame', countryGameSchema)

export default CountryGame
