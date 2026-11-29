import mongoose from 'mongoose'

// Jedna partija Ciljnog broja: jedan korisnik, jedan dan
const targetGameSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true },
    startedAt: { type: Date, required: true }, // kad je igrač video brojeve (meri server)
    status: { type: String, enum: ['playing', 'finished'], default: 'playing' },
    expression: { type: String, default: '' }, // predat izraz
    result: { type: Number, default: null }, // vrednost izraza
    difference: { type: Number, default: null }, // koliko je daleko od cilja
    timedOut: { type: Boolean, default: false },
    score: { type: Number, default: 0 },
    finishedAt: Date,
  },
  { timestamps: true, optimisticConcurrency: true },
)

targetGameSchema.index({ user: 1, date: 1 }, { unique: true })

const TargetGame = mongoose.model('TargetGame', targetGameSchema)

export default TargetGame
