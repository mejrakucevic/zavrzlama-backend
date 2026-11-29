import mongoose from 'mongoose'

// Zagonetka za Ciljni broj za jedan dan. Pravi se pri prvom zahtevu tog dana i čuva,
// pa ostaje ista čak i ako kasnije promenimo algoritam za pravljenje zagonetki.
const targetPuzzleSchema = new mongoose.Schema(
  {
    date: { type: String, required: true, unique: true },
    numbers: { type: [Number], required: true },
    target: { type: Number, required: true },
    solution: { type: String, required: true }, // jedno tačno rešenje, prikazuje se posle igre
  },
  { timestamps: true },
)

const TargetPuzzle = mongoose.model('TargetPuzzle', targetPuzzleSchema)

export default TargetPuzzle
