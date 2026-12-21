/*
    mining_tables.js - single source of truth for per-mine loot tables.

    Kept as a JS global (not a .json file) so mines.html still works when opened
    straight from disk (fetch() of local JSON is blocked on file://).

    Each mine:
      id              unique key (used by the mine selector and saved JSON)
      targetMaterial  display name of the mined target
      biome           fantasy subtitle shown on the mine card
      isSelfHost      true when the target material is itself the host stone (e.g. Granite).
                      Then targetYieldPct must be 0 and the target must appear in hostStoneYields.
      hostStoneYields [{ material, pct }]
      targetYieldPct  % of rolls that produce the target material (0 for self-host mines)
      otherYields     [{ material, pct }]

    Rule (checked on page load by MiningRoller.validateAll()):
      sum(hostStoneYields) + targetYieldPct + sum(otherYields) === 100  (±0.01)
    and no material may appear more than once in a mine (no double-counting).

    Material names are matched to gp values in mine_data.js `minedOutput`
    ("Blue Spinel" -> blueSpinel, "Lapis Lazuli" -> "lapis lazuli").
*/
const MINING_TABLES = {
  mines: [
    {
      id: "granite",
      targetMaterial: "Granite",
      biome: "High peaks, ancient batholiths, dwarven strongholds",
      isSelfHost: true,
      hostStoneYields: [
        { material: "Granite", pct: 78 },
        { material: "Slate", pct: 7 },
        { material: "Limestone", pct: 4 }
      ],
      targetYieldPct: 0,
      otherYields: [
        { material: "Tin", pct: 4 },
        { material: "Aquamarine", pct: 2 },
        { material: "Topaz", pct: 2 },
        { material: "Garnet", pct: 1 },
        { material: "Opal", pct: 1 },
        { material: "Emerald", pct: 1 }
      ]
    },
    {
      id: "basalt",
      targetMaterial: "Basalt",
      biome: "Volcanic calderas, lava tubes, Underdark basalt columns",
      isSelfHost: true,
      hostStoneYields: [
        { material: "Basalt", pct: 76 },
        { material: "Sandstone", pct: 6 },
        { material: "Granite", pct: 4 }
      ],
      targetYieldPct: 0,
      otherYields: [
        { material: "Iron", pct: 5 },
        { material: "Copper", pct: 4 },
        { material: "Peridot", pct: 2 },
        { material: "Sapphire", pct: 1 },
        { material: "Diamond", pct: 1 },
        { material: "Adamantine", pct: 1 }
      ]
    },
    {
      id: "marble",
      targetMaterial: "Marble",
      biome: "Sun-bleached cliffs, sunken ruins, contact-metamorphosed caverns",
      isSelfHost: true,
      hostStoneYields: [
        { material: "Marble", pct: 70 },
        { material: "Limestone", pct: 15 }
      ],
      targetYieldPct: 0,
      otherYields: [
        { material: "Lead", pct: 4 },
        { material: "Zinc", pct: 4 },
        { material: "Silver", pct: 3 },
        { material: "Garnet", pct: 1 },
        { material: "Blue Spinel", pct: 1 },
        { material: "Red Spinel", pct: 1 },
        { material: "Ruby", pct: 1 }
      ]
    },
    {
      id: "lead",
      targetMaterial: "Lead",
      biome: "Damp carbonate caves, abandoned subterranean crypts",
      isSelfHost: false,
      hostStoneYields: [
        { material: "Limestone", pct: 35 },
        { material: "Marble", pct: 20 },
        { material: "Sandstone", pct: 15 },
        { material: "Shale", pct: 10 }
      ],
      targetYieldPct: 11,
      otherYields: [
        { material: "Zinc", pct: 4 },
        { material: "Silver", pct: 2 },
        { material: "Copper", pct: 2 },
        { material: "Iron", pct: 1 }
      ]
    },
    {
      id: "zinc",
      targetMaterial: "Zinc",
      biome: "Deep karst caves, oxidized gossan hills",
      isSelfHost: false,
      hostStoneYields: [
        { material: "Limestone", pct: 40 },
        { material: "Marble", pct: 20 },
        { material: "Shale", pct: 20 }
      ],
      targetYieldPct: 11,
      otherYields: [
        { material: "Lead", pct: 4 },
        { material: "Iron", pct: 2 },
        { material: "Copper", pct: 2 },
        { material: "Silver", pct: 1 }
      ]
    },
    {
      id: "iron",
      targetMaterial: "Iron",
      biome: "Red-stained crags, bog basins, meteor-scarred badlands",
      isSelfHost: false,
      hostStoneYields: [
        { material: "Basalt", pct: 25 },
        { material: "Limestone", pct: 20 },
        { material: "Sandstone", pct: 15 },
        { material: "Quartzite", pct: 10 }
      ],
      targetYieldPct: 20,
      otherYields: [
        { material: "Coal", pct: 4 },
        { material: "Copper", pct: 3 },
        { material: "Lead", pct: 1 },
        { material: "Zinc", pct: 1 },
        { material: "Adamantine", pct: 1 }
      ]
    },
    {
      id: "tin",
      targetMaterial: "Tin",
      biome: "Misty moorlands, weathered granite ridges, riverbeds",
      isSelfHost: false,
      hostStoneYields: [
        { material: "Granite", pct: 50 },
        { material: "Quartzite", pct: 20 },
        { material: "Slate", pct: 10 }
      ],
      targetYieldPct: 12,
      otherYields: [
        { material: "Topaz", pct: 3 },
        { material: "Aquamarine", pct: 2 },
        { material: "Silver", pct: 2 },
        { material: "Gold", pct: 1 }
      ]
    },
    {
      id: "copper",
      targetMaterial: "Copper",
      biome: "Mountain porphyries, badlands, arid canyonlands",
      isSelfHost: false,
      hostStoneYields: [
        { material: "Granite", pct: 25 },
        { material: "Basalt", pct: 25 },
        { material: "Sandstone", pct: 15 },
        { material: "Shale", pct: 10 }
      ],
      targetYieldPct: 15,
      otherYields: [
        { material: "Iron", pct: 4 },
        { material: "Zinc", pct: 2 },
        { material: "Lead", pct: 1 },
        { material: "Silver", pct: 1 },
        { material: "Gold", pct: 1 },
        { material: "Platinum", pct: 1 }
      ]
    },
    {
      id: "silver",
      targetMaterial: "Silver",
      biome: "Deep hydrothermal veins, moonlight-lit mountain fissures",
      isSelfHost: false,
      hostStoneYields: [
        { material: "Limestone", pct: 30 },
        { material: "Granite", pct: 25 },
        { material: "Slate", pct: 15 },
        { material: "Marble", pct: 10 }
      ],
      targetYieldPct: 9,
      otherYields: [
        { material: "Lead", pct: 4 },
        { material: "Zinc", pct: 3 },
        { material: "Copper", pct: 2 },
        { material: "Gold", pct: 1 },
        { material: "Tin", pct: 0.5 },
        { material: "Mithril", pct: 0.5 }
      ]
    },
    {
      id: "gold",
      targetMaterial: "Gold",
      biome: "Quartz-veined hills, raging riverbeds, volcanic springs",
      isSelfHost: false,
      hostStoneYields: [
        { material: "Quartzite", pct: 30 },
        { material: "Granite", pct: 25 },
        { material: "Slate", pct: 15 },
        { material: "Basalt", pct: 10 },
        { material: "Sandstone", pct: 5 }
      ],
      targetYieldPct: 7,
      otherYields: [
        { material: "Iron", pct: 3 },
        { material: "Copper", pct: 2 },
        { material: "Silver", pct: 1.5 },
        { material: "Tin", pct: 0.5 },
        { material: "Platinum", pct: 0.5 },
        { material: "Mithril", pct: 0.5 }
      ]
    },
    {
      id: "platinum",
      targetMaterial: "Platinum",
      biome: "Deep planetary cores, ultramafic rifts, rare river gravels",
      isSelfHost: false,
      hostStoneYields: [
        { material: "Basalt", pct: 45 },
        { material: "Granite", pct: 25 },
        { material: "Sandstone", pct: 15 }
      ],
      targetYieldPct: 5,
      otherYields: [
        { material: "Iron", pct: 4 },
        { material: "Copper", pct: 3 },
        { material: "Peridot", pct: 1 },
        { material: "Gold", pct: 1 },
        { material: "Diamond", pct: 0.5 },
        { material: "Adamantine", pct: 0.5 }
      ]
    },
    {
      id: "mithril",
      targetMaterial: "Mithril",
      biome: "Deepest dwarven delvings, ancient star-lit caverns",
      isSelfHost: false,
      hostStoneYields: [
        { material: "Granite", pct: 45 },
        { material: "Quartzite", pct: 25 },
        { material: "Marble", pct: 15 }
      ],
      targetYieldPct: 4,
      otherYields: [
        { material: "Silver", pct: 4 },
        { material: "Gold", pct: 3 },
        { material: "Aquamarine", pct: 2 },
        { material: "Sapphire", pct: 1 },
        { material: "Platinum", pct: 1 }
      ]
    },
    {
      id: "adamantine",
      targetMaterial: "Adamantine",
      biome: "Abyssal mantle vents, fallen star craters, elemental earth rifts",
      isSelfHost: false,
      hostStoneYields: [
        { material: "Basalt", pct: 50 },
        { material: "Granite", pct: 20 },
        { material: "Quartzite", pct: 15 }
      ],
      targetYieldPct: 3,
      otherYields: [
        { material: "Iron", pct: 5 },
        { material: "Garnet", pct: 3 },
        { material: "Peridot", pct: 2 },
        { material: "Platinum", pct: 1 },
        { material: "Diamond", pct: 1 }
      ]
    },
    {
      id: "coal",
      targetMaterial: "Coal",
      biome: "Ancient petrified swamps, dark forest strata, soot-choked valleys",
      isSelfHost: false,
      hostStoneYields: [
        { material: "Shale", pct: 45 },
        { material: "Sandstone", pct: 25 }
      ],
      targetYieldPct: 21,
      otherYields: [
        { material: "Iron", pct: 4 },
        { material: "Petroleum", pct: 2 },
        { material: "Lead", pct: 1 },
        { material: "Zinc", pct: 1 },
        { material: "Opal", pct: 1 }
      ]
    },
    {
      id: "petroleum",
      targetMaterial: "Petroleum",
      biome: "Tar pits, coastal basins, subterranean pressurized pockets",
      isSelfHost: false,
      hostStoneYields: [
        { material: "Sandstone", pct: 40 },
        { material: "Limestone", pct: 25 },
        { material: "Shale", pct: 20 }
      ],
      targetYieldPct: 10,
      otherYields: [
        { material: "Coal", pct: 3 },
        { material: "Opal", pct: 1 },
        { material: "Peridot", pct: 1 }
      ]
    },
    {
      id: "aquamarine",
      targetMaterial: "Aquamarine",
      biome: "Crystal-lined mountain pockets, glacial melt streams",
      isSelfHost: false,
      hostStoneYields: [
        { material: "Granite", pct: 60 },
        { material: "Quartzite", pct: 25 }
      ],
      targetYieldPct: 5,
      otherYields: [
        { material: "Tin", pct: 4 },
        { material: "Topaz", pct: 2 },
        { material: "Garnet", pct: 2 },
        { material: "Emerald", pct: 1 },
        { material: "Mithril", pct: 1 }
      ]
    },
    {
      id: "blue-spinel",
      targetMaterial: "Blue Spinel",
      biome: "Flooded marble quarries, jungle river gravels",
      isSelfHost: false,
      hostStoneYields: [
        { material: "Marble", pct: 45 },
        { material: "Limestone", pct: 30 },
        { material: "Sandstone", pct: 15 }
      ],
      targetYieldPct: 3,
      otherYields: [
        { material: "Garnet", pct: 3 },
        { material: "Red Spinel", pct: 2 },
        { material: "Sapphire", pct: 1 },
        { material: "Ruby", pct: 1 }
      ]
    },
    {
      id: "peridot",
      targetMaterial: "Peridot",
      biome: "Black-sand beaches, cinder cones, volcanic islands",
      isSelfHost: false,
      hostStoneYields: [
        { material: "Basalt", pct: 60 },
        { material: "Sandstone", pct: 25 }
      ],
      targetYieldPct: 6,
      otherYields: [
        { material: "Iron", pct: 5 },
        { material: "Platinum", pct: 1.5 },
        { material: "Diamond", pct: 1.5 },
        { material: "Adamantine", pct: 1 }
      ]
    },
    {
      id: "topaz",
      targetMaterial: "Topaz",
      biome: "Rhyolite cliffs, hollowed-out volcanic gas pockets",
      isSelfHost: false,
      hostStoneYields: [
        { material: "Granite", pct: 55 },
        { material: "Obsidian", pct: 15 },
        { material: "Pumice", pct: 15 }
      ],
      targetYieldPct: 6,
      otherYields: [
        { material: "Tin", pct: 4 },
        { material: "Aquamarine", pct: 2 },
        { material: "Garnet", pct: 1.5 },
        { material: "Jacinth", pct: 1 },
        { material: "Emerald", pct: 0.5 }
      ]
    },
    {
      id: "garnet",
      targetMaterial: "Garnet",
      biome: "Twisted metamorphic mountains, blood-red schist ledges",
      isSelfHost: false,
      hostStoneYields: [
        { material: "Slate", pct: 30 },
        { material: "Marble", pct: 25 },
        { material: "Granite", pct: 20 },
        { material: "Soapstone", pct: 10 }
      ],
      targetYieldPct: 7,
      otherYields: [
        { material: "Jacinth", pct: 2 },
        { material: "Emerald", pct: 2 },
        { material: "Sapphire", pct: 1.5 },
        { material: "Ruby", pct: 1.5 },
        { material: "Diamond", pct: 1 }
      ]
    },
    {
      id: "jacinth",
      targetMaterial: "Jacinth",
      biome: "Alluvial sandbars, ancient dry riverbeds",
      isSelfHost: false,
      hostStoneYields: [
        { material: "Granite", pct: 35 },
        { material: "Basalt", pct: 25 },
        { material: "Sandstone", pct: 25 }
      ],
      targetYieldPct: 6,
      otherYields: [
        { material: "Garnet", pct: 3 },
        { material: "Gold", pct: 2 },
        { material: "Topaz", pct: 2 },
        { material: "Sapphire", pct: 1 },
        { material: "Ruby", pct: 0.5 },
        { material: "Diamond", pct: 0.5 }
      ]
    },
    {
      id: "opal",
      targetMaterial: "Opal",
      biome: "Arid badlands, fossilized bone beds, shallow sandstone seams",
      isSelfHost: false,
      hostStoneYields: [
        { material: "Sandstone", pct: 40 },
        { material: "Shale", pct: 25 },
        { material: "Basalt", pct: 15 },
        { material: "Pumice", pct: 10 }
      ],
      targetYieldPct: 5,
      otherYields: [
        { material: "Coal", pct: 2 },
        { material: "Petroleum", pct: 1 },
        { material: "Topaz", pct: 1 },
        { material: "Granite", pct: 1 }
      ]
    },
    {
      id: "red-spinel",
      targetMaterial: "Red Spinel",
      biome: "Sacred temple mountains, tropical karst hills",
      isSelfHost: false,
      hostStoneYields: [
        { material: "Marble", pct: 45 },
        { material: "Limestone", pct: 30 },
        { material: "Sandstone", pct: 15 }
      ],
      targetYieldPct: 3,
      otherYields: [
        { material: "Garnet", pct: 3 },
        { material: "Blue Spinel", pct: 2 },
        { material: "Ruby", pct: 1 },
        { material: "Sapphire", pct: 1 }
      ]
    },
    {
      id: "sapphire",
      targetMaterial: "Sapphire",
      biome: "Volcanic plateaus, monsoon river washes",
      isSelfHost: false,
      hostStoneYields: [
        { material: "Basalt", pct: 35 },
        { material: "Marble", pct: 25 },
        { material: "Granite", pct: 15 },
        { material: "Sandstone", pct: 10 }
      ],
      targetYieldPct: 5,
      otherYields: [
        { material: "Garnet", pct: 3 },
        { material: "Blue Spinel", pct: 2 },
        { material: "Red Spinel", pct: 2 },
        { material: "Jacinth", pct: 1 },
        { material: "Ruby", pct: 1 },
        { material: "Diamond", pct: 0.5 },
        { material: "Mithril", pct: 0.5 }
      ]
    },
    {
      id: "emerald",
      targetMaterial: "Emerald",
      biome: "Lush misty jungles, deep emerald fault lines",
      isSelfHost: false,
      hostStoneYields: [
        { material: "Shale", pct: 30 },
        { material: "Limestone", pct: 25 },
        { material: "Slate", pct: 20 },
        { material: "Granite", pct: 10 }
      ],
      targetYieldPct: 5,
      otherYields: [
        { material: "Iron", pct: 4 },
        { material: "Aquamarine", pct: 2 },
        { material: "Topaz", pct: 2 },
        { material: "Garnet", pct: 1.5 },
        { material: "Marble", pct: 0.5 }
      ]
    },
    {
      id: "ruby",
      targetMaterial: "Ruby",
      biome: "Searing volcanic borders, marble-capped peaks",
      isSelfHost: false,
      hostStoneYields: [
        { material: "Marble", pct: 35 },
        { material: "Basalt", pct: 25 },
        { material: "Slate", pct: 15 },
        { material: "Soapstone", pct: 10 }
      ],
      targetYieldPct: 5,
      otherYields: [
        { material: "Garnet", pct: 3 },
        { material: "Red Spinel", pct: 2.5 },
        { material: "Blue Spinel", pct: 2 },
        { material: "Sapphire", pct: 1.5 },
        { material: "Jacinth", pct: 1 }
      ]
    },
    {
      id: "diamond",
      targetMaterial: "Diamond",
      biome: "Ancient vertical volcanic pipes, coastal graveyards of giants",
      isSelfHost: false,
      hostStoneYields: [
        { material: "Basalt", pct: 50 },
        { material: "Sandstone", pct: 25 },
        { material: "Quartzite", pct: 15 }
      ],
      targetYieldPct: 2,
      otherYields: [
        { material: "Peridot", pct: 3 },
        { material: "Garnet", pct: 2 },
        { material: "Jacinth", pct: 1 },
        { material: "Platinum", pct: 1 },
        { material: "Sapphire", pct: 0.5 },
        { material: "Adamantine", pct: 0.5 }
      ]
    }
  ]
};
