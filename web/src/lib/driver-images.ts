/** F1.com's 2026 driver portraits, by driver code (the same images the standings podium uses). */
const CDN = 'https://media.formula1.com/image/upload/c_fill,w_720/q_auto/d_common:f1:2026:fallback:driver:2026fallbackdriverright.webp/v1740000000/common/f1/2026'

export const DRIVER_IMAGES: Record<string, string> = {
  ALB: `${CDN}/williams/alealb01/2026williamsalealb01right.webp`,
  ALO: `${CDN}/astonmartin/feralo01/2026astonmartinferalo01right.webp`,
  ANT: `${CDN}/mercedes/andant01/2026mercedesandant01right.webp`,
  BEA: `${CDN}/haasf1team/olibea01/2026haasf1teamolibea01right.webp`,
  BOT: `${CDN}/cadillac/valbot01/2026cadillacvalbot01right.webp`,
  COL: `${CDN}/alpine/fracol01/2026alpinefracol01right.webp`,
  GAS: `${CDN}/alpine/piegas01/2026alpinepiegas01right.webp`,
  HAD: `${CDN}/redbullracing/isahad01/2026redbullracingisahad01right.webp`,
  HAM: `${CDN}/ferrari/lewham01/2026ferrarilewham01right.webp`,
  HUL: `${CDN}/audi/nichul01/2026audinichul01right.webp`,
  LAW: `${CDN}/racingbulls/lialaw01/2026racingbullslialaw01right.webp`,
  LEC: `${CDN}/ferrari/chalec01/2026ferrarichalec01right.webp`,
  LIN: `${CDN}/racingbulls/arvlin01/2026racingbullsarvlin01right.webp`,
  NOR: `${CDN}/mclaren/lannor01/2026mclarenlannor01right.webp`,
  OCO: `${CDN}/haasf1team/estoco01/2026haasf1teamestoco01right.webp`,
  PER: `${CDN}/cadillac/serper01/2026cadillacserper01right.webp`,
  PIA: `${CDN}/mclaren/oscpia01/2026mclarenoscpia01right.webp`,
  RUS: `${CDN}/mercedes/georus01/2026mercedesgeorus01right.webp`,
  SAI: `${CDN}/williams/carsai01/2026williamscarsai01right.webp`,
  STR: `${CDN}/astonmartin/lanstr01/2026astonmartinlanstr01right.webp`,
  TSU: `${CDN}/racingbulls/yuktsu01/2026racingbullsyuktsu01right.webp`,
  VER: `${CDN}/redbullracing/maxver01/2026redbullracingmaxver01right.webp`,
  BOR: `${CDN}/audi/gabbor01/2026audigabbor01right.webp`,
}

/** A driver's portrait, or null for a driver F1.com has no 2026 portrait for. */
export const driverImage = (code: string): string | null => DRIVER_IMAGES[code] ?? null
