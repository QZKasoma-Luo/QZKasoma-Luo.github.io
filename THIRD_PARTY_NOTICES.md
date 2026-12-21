# Third-party notices

## Design reference

The look of this site follows the design language of
[YHMX](https://github.com/Yhmx6/YHMX) by YHMX, whose program code is published under the MIT
License (Copyright (c) 2026 YHMX). The scene, posters, icons, and code here were made for this
site. None of YHMX's artwork, posters, texts, or marks, which carry other terms, are included.

Two spaceships take their mood from the game *Arknights: Endfield* by Hypergryph, after the
Dijiang, a ship in the game: the one on the page *Orbital hangar*, and the one in the opening
animation. The opening as a whole follows the title screen of the game *Honkai: Star Rail* by
HoYoverse: a ship flying into the stars that waits for a press to start. All of it was designed and
drawn in code for this site. No images, models, logos, texts, music, or fonts of either game are
included, and the site has no connection with their makers.

## The car

The car on the same page is a 2024 Mazda3 GT sedan, modelled in code in `src/explore/hangar/car/`.
Length, height, wheelbase, tires, and the names of the paints come from the
[specifications](https://www.mazda.ca/globalassets/mazda-canada/en/pdf/brochures/vehicles/mazda3/2024-mazda-mazda3-specs-en.pdf)
published by Mazda Canada, and so do the engine's figures. Where the parts under the hood stand,
and what they are called, follows the drawing of the 2.5 T in the
[owner's manual](https://mazda.ca/en/digital-owners-manual/2024/mazda3/contents/69040100.html);
the shapes are simpler. The badge and the plate are made up; no logos, photographs, or outside
models are included. Mazda and Mazda3 are trademarks of Mazda Motor Corporation, which has not
published or endorsed this site.

## Landmarks

The far shore of the hero shows public landmarks of Zhuhai, drawn in code in
`src/scene/parts/zhuhai.ts`: the *Zhuhai Fisher Girl* (1982) by the sculptor Pan He, the Zhuhai
Grand Theatre designed by Chen Keshi and his team, and the sail towers of the Hong
Kong–Zhuhai–Macao Bridge. The Explore pages show more of that bridge and the campus of the
University of Victoria, also drawn in code. No photographs, scans, or outside models are
included. This is a personal site; it is not published or endorsed by the university, the
operators of the bridge, or anyone else whose work it shows.

## Music

`public/music/countdown.mp3` was composed for this site and is played entirely by the code in
`scripts/music/`. It follows the manner of the countdowns before television news, such as the
BBC's, composed by David Lowe. No recording, sample, melody, or score of theirs is included, and
the site has no connection with the BBC or the composer.

## Map and elevation data

The Explore pages are drawn from public data, cut down by `scripts/explore-data.mjs`.

| Files | Source | Terms |
| --- | --- | --- |
| `src/explore/campus/campus.json`, `src/explore/bridge/route.json`, coastlines in `public/explore/coast-*.webp` | © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) | [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). These derived files stay under it |
| Heights in `public/explore/coast-*.webp` | [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), the Mapzen and Tilezen collection | See the notices below |
| `src/explore/globe/land.json`, `public/explore/globe-shore.webp` | [Natural Earth](https://www.naturalearthdata.com/) | Public domain |
| `public/explore/earth-clouds.avif`, `public/explore/earth-ground.avif` | [Blue Marble](https://science.nasa.gov/earth/earth-observatory/collections/blue-marble/) by NASA, from the files [Land ocean ice cloud hires](https://commons.wikimedia.org/wiki/File:Land_ocean_ice_cloud_hires.jpg) and [Nasa land ocean ice 8192](https://commons.wikimedia.org/wiki/File:Nasa_land_ocean_ice_8192.jpg) on Wikimedia Commons | Public domain |

Notices for the heights, as the [collection asks for them](https://github.com/tilezen/joerd/blob/master/docs/attribution.md):

- Canada terrain data contains information licensed under the Open Government Licence – Canada.
- Global ETOPO1 terrain data U.S. National Oceanic and Atmospheric Administration.
- United States 3DEP (formerly NED) and global GMTED2010 and SRTM terrain data courtesy of the
  U.S. Geological Survey.

## Telegraph numbers

`public/explore/telegraph.txt` holds 7,078 Chinese characters in the order of their numbers in the
telegraph code. They come from the field `kMainlandTelegraph` of the
[Unihan database](https://www.unicode.org/reports/tr38/), © 1991–2026 Unicode, Inc., under the
Unicode License V3. The licence text is served with the file at
[`public/explore/telegraph-license.txt`](public/explore/telegraph-license.txt).

## Digits

The digits on the page *Nearest digits* were written by the program in
`src/explore/digits/strokes.ts`. They are not from MNIST or any other collection.

## Fonts

All of these are licensed under the SIL Open Font License 1.1. The licence text is served with
the fonts at [`public/fonts/OFL.txt`](public/fonts/OFL.txt).

| Files | Font | Changes |
| --- | --- | --- |
| `anybody.woff2` | [Anybody](https://github.com/Etcetera-Type-Co/Anybody) | Latin subset; width 100–150%, weight 500–900 |
| `martian-mono.woff2` | [Martian Mono](https://github.com/evilmartians/mono) | Latin subset; weight 400–700 |
| `public-sans.woff2` | [Public Sans](https://github.com/uswds/public-sans) | Latin subset |
| `hei-sc.woff2`, `hei-jp.woff2`, `hei-kr.woff2`, and the same names with `-explore` | [Noto Sans SC / JP / KR](https://github.com/notofonts/noto-cjk) | Only the characters used in headings; weight 900 |

`signs.woff2` holds a few arrows drawn for this site.
