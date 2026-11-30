import { Router } from 'express'
import { getCountries, getToday, submitGuess } from '../controllers/countryGame.controller.js'
import { requireAuth } from '../middleware/auth.js'

// Rute za igru Pogodi državu. U app.js su "zakačene" na /api/games/pogodi-drzavu
const router = Router()

router.use(requireAuth)

router.get('/countries', getCountries)
router.get('/today', getToday)
router.post('/guess', submitGuess)

export default router
