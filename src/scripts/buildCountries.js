// Pravi src/data/countries.js iz srpskih naziva (data/countryNames.js) i podataka
// o granicama država (paket world-atlas, Natural Earth, javno vlasništvo).
// Pokretanje: npm.cmd run build:countries   (potrebno samo kad se menja spisak država)
//
// Za svaku državu računa:
//  - središte (lat/lon) NAJVEĆEG dela teritorije, da npr. Francuskoj ne bi
//    "povukla" središte Francuska Gvajana u Južnoj Americi
//  - površinu u km², da male države ne bi bile tajna država
import { geoArea, geoCentroid } from 'd3-geo'
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { feature } from 'topojson-client'
import { COUNTRY_NAMES } from '../data/countryNames.js'

const EARTH_RADIUS_KM = 6371
const MIN_ANSWER_AREA_KM2 = 5000

const require = createRequire(import.meta.url)
const topology = JSON.parse(readFileSync(require.resolve('world-atlas/countries-50m.json'), 'utf8'))
const shapes = feature(topology, topology.objects.countries).features

const areaKm2 = (geometry) => geoArea(geometry) * EARTH_RADIUS_KM ** 2

// Najveći deo teritorije (MultiPolygon se sastoji iz više poligona: kopno, ostrva...)
function largestPart(geometry) {
  if (geometry.type === 'Polygon') return geometry
  return geometry.coordinates
    .map((coordinates) => ({ type: 'Polygon', coordinates }))
    .reduce((best, part) => (areaKm2(part) > areaKm2(best) ? part : best))
}

const countries = Object.entries(COUNTRY_NAMES).map(([iso, [name, ...aliases]]) => {
  // Neki kodovi se javljaju više puta (Australija + sitna ostrva): uzmi najveći oblik
  const matches = shapes.filter((shape) => shape.id === iso)
  if (matches.length === 0) throw new Error(`Nema granica za ${iso} (${name})`)
  const shape = matches.reduce((best, s) => (areaKm2(s) > areaKm2(best) ? s : best))

  const [lon, lat] = geoCentroid(largestPart(shape.geometry))
  const area = Math.round(areaKm2(shape))

  return {
    name,
    iso,
    ...(aliases.length > 0 && { aliases }),
    lat: Math.round(lat * 100) / 100,
    lon: Math.round(lon * 100) / 100,
    areaKm2: area,
    ...(area < MIN_ANSWER_AREA_KM2 && { isAnswer: false }),
  }
})

countries.sort((a, b) => a.name.localeCompare(b.name, 'sr'))

const output = `// GENERISANO skriptom src/scripts/buildCountries.js. Ne menjati ručno!
// Nazivi: data/countryNames.js. Granice: world-atlas (Natural Earth, javno vlasništvo).
// lat/lon = središte najvećeg dela teritorije; isAnswer: false = premala za tajnu državu.
export const COUNTRIES = ${JSON.stringify(countries, null, 2)}
`

writeFileSync(new URL('../data/countries.js', import.meta.url), output)
console.log(
  `Država: ${countries.length}, od toga mogu biti tajne: ${countries.filter((c) => c.isAnswer !== false).length}`,
)
