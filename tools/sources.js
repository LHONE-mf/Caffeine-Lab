// Reviewed factual values only. Keep citations and rights notes off the watch.
function source(market,url,kind,reason,license='Copyright retained. Numeric label facts only. No logo, images or original copy. Commercial clearance pending.') {
  return {market,url,kind,reason,license,checked:'2026-12-14'};
}
export const sources={
  efsa:source('EU','https://www.efsa.europa.eu/en/topics/topic/caffeine','reference',
    'EFSA approximate servings for Europe. Preparation and country vary.',
    '© EFSA. Attribution here for individual facts. No reproduction of the graphic.'),
  rb:source('GB','https://www.redbull.com/gb-en/energydrink/products/red-bull-energy-drink',
    'manufacturer','Original UK can only. Excludes other formulations.'),
  coke:source('US','https://www.coca-cola.com/us/en/about-us/faq/what-is-caffeine',
    'manufacturer','US original Coke and Diet Coke reported separately per US can.'),
  gu:source('US','https://guenergy.com/products/energy-gel','manufacturer',
    'US Original Energy Gel, Jet Blackberry only. Other flavors have different amounts.')
};
