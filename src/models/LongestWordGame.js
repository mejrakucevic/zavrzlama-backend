import mongoose from 'mongoose'

// Jedna partija Najduže reči: jedan korisnik, jedan dan
const longestWordGameSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true },
    startedAt: { type: Date, required: true },
    status: { type: String, enum: ['playing', 'finished'], default: 'playing' },
    word: { type: String, default: '' }, // predata reč
    timedOut: { type: Boolean, default: false },
    score: { type: Number, default: 0 },
    finishedAt: Date,
  },
  { timestamps: true, optimisticConcurrency: true },
)

longestWordGameSchema.index({ user: 1, date: 1 }, { unique: true })

const LongestWordGame = mongoose.model('LongestWordGame', longestWordGameSchema)

export default LongestWordGame
