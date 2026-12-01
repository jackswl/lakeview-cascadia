// Bounds locate the outer pixel edges in the estate's [east, south] metre frame.
// The raster's top left corner is north-west. One image pixel covers 10 m × 10 m.
const GROUND_IMAGERY = {
  url: 'scenery/ground.webp',
  bounds: [-1845, -1864, 2155, 2136],
  resolutionMetres: 10,
  source: 'Copernicus Sentinel-2C Level-2A true colour',
  date: '2026-03-25',
  scene: 'S2C_48NUG_20260325_0_L2A',
  attribution: 'Contains modified Copernicus Sentinel data 2026',
  sourceUrl: 'https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_48NUG_20260325_0_L2A',
  licenceUrl: 'https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice'
};
