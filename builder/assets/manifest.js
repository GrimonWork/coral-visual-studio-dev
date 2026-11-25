/* Sources in Rich components (V3SQr95zVacd3GSCGmwfFG), read on 2026-11-25. */
(() => {
  function file(name, width, height, node) {
    return { src: `assets/${name}`, width, height, node };
  }

  // E6 media frames at 1344 × 432 (panorama) and 794 × 408 (split).
  // Each E6 mobile instance uses Fit on a 351 × 218 colored surface.
  const framing = {
    "para": {background:"#a9aeae", panorama: {x:346, y:-38, width:1000}},
    "artichoke": {background:"#213327", panorama: {x:424, y:-21, width:934}},
    "collagen-duo": {background:"#e5d9cc", splitY: 52},
    "omega": {background:"#e6d9c5", panorama: {x:216, y:-113, width:1144}},
    "skin": {background:"#c8bf9e", panorama: {x:218, y:-116, width:1134}},
    "assimilator": {background:"#bdac91", panorama: {x:328, y:-77, width:1020}},
    "chlorella": {background:"#c5cc95", splitY: 90},
    "advanced": {background:"#dfded2", splitY: 45},
    "peptides": {background:"#d1c8bb", splitY: 45}
  };

  function photo(key, label, alt, width, height, node) {
    return { ...file(`${key}.png`, width, height, node), label, alt, framing: framing[key], sourceKind: 'image-fill', ready: false };
  }

  // These files are raster examples of actual storefront offers from the Figma
  // catalogue. The bottom row with the source carousel dots is cropped once.
  // All wording, captions and product imagery in the remaining frame are original.
  function storefront(key, label, locale, market, alt, node, mobileNode) {
    const mobile = file(`${key}-mobile.jpg`, 780, 690, mobileNode);
    return {
      ...file(`${key}.jpg`, 2880, 1728, node),
      label, locale, market, alt, ready: true, embeddedCTA: true,
      embeddedAd: false, embeddedWarning: false,
      sourceKind: 'storefront-reference',
      sourceNote: 'Растровый пример витрины из справочника Figma. Нижняя строка пагинации исключена из файла.',
      variants: { mobile, mobileCover: mobile, mobileSplit: mobile }
    };
  }

  const mineSplit = file('mine.jpg', 960, 960, '10907:22803');
  const pureDesktop = file('pure-desktop.png', 848, 408, '10771:20726');
  const pureTablet = file('pure-tablet.png', 378, 336, '10771:20750');
  const pureMobile = file('pure.png', 351, 218, '10771:20738');

  // Original December nodes, verified byte-for-byte against the nine E6 source files.
  window.PROMO_DECEMBER = Object.freeze({
    omega:"10850:14263", chlorella:"10850:14264", peptides:"10850:14265",
    artichoke:"10850:14266", assimilator:"10850:14267", advanced:"10850:14268",
    skin:"10850:14269", "collagen-duo":"10850:14270", para:"10850:14271"
  });

  window.PROMO_ASSETS = {
    mine: {
      ...mineSplit, label: 'Coral‑Mine Silver', ready: false, sourceKind: 'image-fill',
      alt: 'Упаковка Coral‑Mine Silver у стакана воды. Рука опускает саше в стакан.',
      variants: {
        desktopCover: file('mine-wide.png', 2172, 724, '10907:22867'),
        mobileCover: file('mine-tall.jpg', 720, 1279, '10907:22899'),
        mobileSplit: { ...mineSplit, node: '10907:22832' }
      }
    },
    pure: {
      ...pureDesktop, label: 'Pure‑C 500 мг', ready: false, sourceKind: 'figma-photo-component',
      alt: 'Белый флакон Pure‑C 500 мг с жёлтой этикеткой на зелёном фоне.',
      variants: { desktopCover: pureDesktop, tablet: pureTablet, mobile: pureMobile, mobileSplit: pureMobile, mobileCover: pureMobile }
    },
    para: photo('para', 'Parashield K+', 'Мужчина с жёлтой упаковкой Parashield K+.', 1770, 1080, '10914:22994'),
    artichoke: photo('artichoke', 'Корал Артишок', 'Женщина держит флакон Корал Артишок на фоне зелени.', 1630, 1080, '10914:23000'),
    'collagen-duo': photo('collagen-duo', 'Promarine Collagen Tripeptides + Advanced Collagen', 'Флакон и розовая упаковка коллагена у раковины.', 1920, 1080, '10914:23004'),
    omega: photo('omega', 'Omega 3 Oranges', 'Оранжевая упаковка Omega 3 Oranges на деревянном столе.', 1920, 1080, '10914:23010'),
    skin: photo('skin', 'Skin Harmony', 'Фиолетовая упаковка Skin Harmony в солнечном свете.', 1920, 1080, '10914:23016'),
    assimilator: photo('assimilator', 'Assimilator', 'Флакон Assimilator и две капсулы на деревянном столе.', 1920, 1080, '10914:23022'),
    chlorella: photo('chlorella', 'Chlorella Tablets', 'Банка и таблетки Chlorella на зелёном фоне.', 1920, 1080, '10914:23026'),
    advanced: photo('advanced', 'Advanced Collagen', 'Розовая упаковка Advanced Collagen рядом с цветами.', 1920, 1080, '10914:23030'),
    peptides: photo('peptides', 'Promarine Collagen Peptides', 'Женщина держит небольшой флакон Promarine Collagen Peptides.', 4096, 2487, '10914:23034'),
    'ready-offer': storefront('ready-offer', 'Забота о красоте · скидка 15%', 'ru', 'KZ', 'Забота о красоте изнутри и снаружи. Скидка 15%. Акция действует до 15.11.', '9249:8170', '9249:8173'),
    'ready-new': storefront('ready-new', 'Гармоничный дуэт · новинка', 'ru', 'KZ', 'Гармоничный дуэт для комфортного пищеварения. Новинка. Купить сейчас.', '9249:8197', '9249:8200'),
    'ready-event': storefront('ready-event', 'Coral Vibe · Bratislava', 'sk', 'SK', 'Registrujte sa – počet miest je obmedzený! 17. októbra, Bratislava. Coral Vibe, Autumn Edition – užite si dopoludnie s nami.', '9249:8239', '9249:8242'),
    'ready-service': storefront('ready-service', 'Доставка товаров из Германии', 'lv', 'LV', 'Latvijas mājas lapā neatradāt produktu? Pasūtiet to ar piegādi no Vācijas.', '9249:8254', '9249:8257')
  };
})();
