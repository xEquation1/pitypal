// Probabilities are fractions. The official table and inferred hazards are deliberately separate.
export const reviewed = '2026-12-28'
export const version = '7.3'
export const sources = {
  guarantees: ['HoYoverse · Pity and guarantees', 'https://support.hoyoverse.com/hc/en-us/articles/50333940684953-How-does-the-Wish-guarantee-system-work'],
  current: ['HoYoverse · 7.3 phase I and shared pity', 'https://genshin.hoyoverse.com/en/news/detail/168308'],
  rates: ['HoYoverse · Wish disclosures', 'https://sdk.hoyoverse.com/hk4e/announcement/index.html?announcement_version=2.48&auth_appid=announcement&bundle_id=hk4e_global&country=US&game=hk4e&game_biz=hk4e_global&lang=en&platform=cx&region=os_usa&sdk_presentation_style=fullscreen&sdk_screen_transparent=true'],
  weapons: ['HoYoverse · Weapon rates and equal split (archived)', 'https://webstatic-sea.hoyoverse.com/genshin/event/e20190909gacha/index.html?gacha_id=38aa9125d7f6a5c4cdaceff8ac720b22ad9236b3&lang=en&region=os_asia'],
  path: ['HoYoverse · Path resets (original announcement)', 'https://genshin.hoyoverse.com/en/news/detail/103985'],
  radiance: ['HoYoverse · Capturing Radiance and one Fate Point', 'https://genshin.hoyoverse.com/en/news/detail/125274'],
  cost: ['KQM · Currency and pity thresholds', 'https://keqingmains.com/misc/newbie-guide/'],
  characterCurve: ['KQM · Character probability curve', 'https://library.keqingmains.com/general-mechanics/gacha'],
  weaponCurve: ['SciExplore D0043 · Weapon curve, p. 5 (Chinese PDF)', 'https://sciexplore2024.colife.org.tw/work/2024/D0043/pdf#page=5'],
  alternate: ['Genshin Wishes · Alternative ramp to 77', 'https://www.hoyolab.com/article/497840/?lang=en-us'],
  counter: ['Community analysis · Unresolved Radiance counter', 'https://www.reddit.com/r/Genshin_Impact/comments/1hd1sqa/']
}
export const gemsPerWish = 160 // in-game exchange, corroborated by cost
export const official = {
  character: {
    hard:90, base:.006, consolidated:.016, promo:.5,
    radianceBase:.00018, consolidatedPromo:.55, forcedAfterLosses:3,
    refs:['guarantees','rates','radiance','current']
  },
  weapon: {
    hard:80, base:.007, consolidated:.0185, promo:.75, featuredCount:2, fateCap:1,
    refs:['guarantees','weapons','path','radiance','current']
  }
}
export const community = {
  character: {ramp:[{from:74, increment:.06}], refs:['characterCurve','cost','counter']},
  weapon: {ramp:[{from:63, increment:.07},{from:74, increment:.035}], refs:['weaponCurve','cost','alternate']}
}

// Piecewise increments apply to the numbered pull, not to pity already accumulated.
export function hazard(kind, pull) {
  const o=official[kind]
  if (!Number.isInteger(pull) || !(pull>=1 && pull<=o?.hard)) throw RangeError('Invalid pull number')
  if (pull===o.hard) return 1
  const {ramp}=community[kind]
  let p=o.base
  for (const [i,{from,increment}] of ramp.entries()) {
    const end=Math.min(pull,(ramp[i+1]?.from ?? o.hard)-1)
    p+=Math.max(0,end-from+1)*increment
  }
  return Math.min(1,p)
}
