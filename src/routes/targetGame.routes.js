import { Router } from 'express'
import { getToday, startGame, submitExpression } from '../controllers/targetGame.controller.js'
import { requireAuth } from '../middleware/auth.js'

// Rute za igru Ciljni broj. U app.js su "zakačene" na /api/games/ciljni-broj
const router = Router()

router.use(requireAuth)

router.get('/today', getToday)
router.post('/start', startGame)
router.post('/submit', submitExpression)

export default router
