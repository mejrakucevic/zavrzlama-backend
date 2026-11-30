import mongoose from 'mongoose'

// Zagonetka za Najdužu reč za jedan dan: 12 slova i najduže moguće reči
const longestWordPuzzleSchema = new mongoose.Schema(
  {
    date: { type: String, required: true, unique: true },
    letters: { type: [String], required: true },
    maxLength: { type: Number, required: true }, // dužina najduže moguće reči
    bestWords: { type: [String], required: true }, // primeri najdužih reči, za prikaz posle igre
  },
  { timestamps: true },
)

const LongestWordPuzzle = mongoose.model('LongestWordPuzzle', longestWordPuzzleSchema)

export default LongestWordPuzzle
