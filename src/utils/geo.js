// Geometrija na sferi: udaljenost i smer između dve tačke na Zemlji
// (u igri Pogodi državu: između središta dve države).
// Zemlja je (približno) lopta, pa Pitagorina teorema na lat/lon koordinatama daje pogrešne
// rezultate, naročito na severu, gde su meridijani bliži jedan drugom.

const EARTH_RADIUS_KM = 6371
const toRadians = (degrees) => (degrees * Math.PI) / 180
const toDegrees = (radians) => (radians * 180) / Math.PI

// Haversinova formula: najkraća udaljenost po površini lopte (kao let aviona)
export function distanceKm(from, to) {
  const dLat = toRadians(to.lat - from.lat)
  const dLon = toRadians(to.lon - from.lon)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(from.lat)) * Math.cos(toRadians(to.lat)) * Math.sin(dLon / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a))
}

// Početni azimut: u kom smeru (0° = sever, 90° = istok...) treba krenuti od "from" ka "to"
export function bearingDegrees(from, to) {
  const lat1 = toRadians(from.lat)
  const lat2 = toRadians(to.lat)
  const dLon = toRadians(to.lon - from.lon)
  const y = Math.sin(dLon) * Math.cos(lat2)
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon)
  return (toDegrees(Math.atan2(y, x)) + 360) % 360
}

// Ugao → jedan od 8 smerova. Svaki smer pokriva 45°, centriran na svom uglu.
const DIRECTIONS = ['S', 'SI', 'I', 'JI', 'J', 'JZ', 'Z', 'SZ'] // sever, severoistok, istok...
export function compassDirection(degrees) {
  return DIRECTIONS[Math.round(degrees / 45) % 8]
}
