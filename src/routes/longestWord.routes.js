import { Router } from 'express'
import { getToday, startGame, submitWord } from '../controllers/longestWord.controller.js'
import { requireAuth } from '../middleware/auth.js'

// Rute za igru Najduža reč. U app.js su "zakačene" na /api/games/najduza-rec
const router = Router()

router.use(requireAuth)

router.get('/today', getToday)
router.post('/start', startGame)
router.post('/submit', submitWord)

export default router
