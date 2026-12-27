export type CropStage = {
  name: string;
  fromDay: number | null;
  toDay: number | null;
  focus: string;
  checks: string[];
};

export type CropIssue = {
  name: string;
  visibleSigns: string;
  fieldCheck: string;
  prevention: string;
};

export type CropProfile = {
  id: string;
  name: string;
  scientificName: string;
  category: "Field crop" | "Vegetable" | "Orchard";
  pakistanSeason: string;
  globalSeason: string;
  duration: string;
  description: string;
  climate: string;
  soil: string;
  water: string;
  nutrition: string;
  criticalWindow: string;
  stages: CropStage[];
  scouting: string[];
  issues: CropIssue[];
  harvest: string[];
  postHarvest: string[];
};

export const cropKnowledgeSources = [
  {
    label: "Punjab Agriculture Department · crop production",
    url: "https://agripunjab.gov.pk/crop-production",
    note: "Official Punjab crop-production and extension material."
  },
  {
    label: "Punjab Agriculture Department · crop categories",
    url: "https://agripunjab.gov.pk/crs-crop-details",
    note: "Official crop reporting list for Punjab's field crops, vegetables and fruits."
  },
  {
    label: "FAO · crop water needs",
    url: "https://www.fao.org/4/s2022e/s2022e07.htm",
    note: "Explains how crop type, climate and growth stage affect crop water needs."
  },
  {
    label: "IWMI · Indus Basin crop coefficients",
    url: "https://www.ofwm.agripunjab.gov.pk/system/files/Spatial%20Distribution%20of%20Reference%20ET%20in%20the%20Indus%20Basin%20-%20IMWI%20WP-24.pdf",
    note: "Pakistan-focused research on reference evapotranspiration and crop coefficients."
  }
] as const;

export const cropProfiles: CropProfile[] = [
  {
    id: "wheat",
    name: "Wheat",
    scientificName: "Triticum aestivum",
    category: "Field crop",
    pakistanSeason: "Rabi",
    globalSeason: "Cool-season cereal; calendar depends on latitude and local climate.",
    duration: "Often around 120–150 days; variety and temperature change the cycle.",
    description: "A cool-season cereal where establishment, tillering, stem development and grain filling all need different field checks.",
    climate: "Generally performs best in cool conditions during vegetative growth. Heat near flowering and grain filling can shorten grain development and affect grain weight.",
    soil: "Well-drained loam to clay-loam soils are commonly suitable. Check field drainage, salinity and soil-test results rather than assuming every field is alike.",
    water: "Avoid both prolonged waterlogging and moisture stress. Crop demand changes through the season; critical stages are more important than using one fixed irrigation schedule.",
    nutrition: "Use a current soil test and locally recommended balanced nutrition. Nitrogen timing, phosphorus availability and micronutrient needs depend on soil, variety and previous crop.",
    criticalWindow: "Crown-root development, stem elongation, heading, flowering and grain filling.",
    stages: [
      { name: "Establishment", fromDay: 0, toDay: 20, focus: "Uniform emergence and a healthy plant stand.", checks: ["Check emergence across headlands and the centre of the field.", "Look for gaps, crusting, standing water and uneven seed placement."] },
      { name: "Tillering", fromDay: 21, toDay: 45, focus: "Plant population and productive tiller development.", checks: ["Compare plant density in several representative areas.", "Record weed patches and uneven crop colour."] },
      { name: "Stem development", fromDay: 46, toDay: 75, focus: "Stem elongation and canopy development.", checks: ["Inspect lower and upper leaves for rust-like symptoms.", "Check for lodging risk and uneven growth."] },
      { name: "Booting and heading", fromDay: 76, toDay: 100, focus: "The developing head emerges; crop stress can affect later grain formation.", checks: ["Inspect head emergence and crop uniformity.", "Watch weather forecasts and check for moisture stress."] },
      { name: "Flowering and grain filling", fromDay: 101, toDay: 130, focus: "Pollination and grain development.", checks: ["Check for heat stress, premature drying and disease symptoms.", "Compare grain development in more than one field zone."] },
      { name: "Ripening and harvest", fromDay: 131, toDay: 160, focus: "Grain maturation and harvest readiness.", checks: ["Check grain maturity and field uniformity.", "Plan harvest and dry, clean storage before the crop is ready."] }
    ],
    scouting: ["Walk a repeatable W-shaped route and inspect several plants at each stop.", "Compare field edges, low spots and the main crop area separately.", "Record weed patches, leaf symptoms, plant density and lodging.", "Photograph the same marked locations during each visit."],
    issues: [
      { name: "Wheat rusts", visibleSigns: "Orange, yellow or dark powdery pustules may appear on leaves or stems, depending on the rust type.", fieldCheck: "Inspect several leaves from different parts of the field and note which leaf levels are affected.", prevention: "Use locally recommended resistant varieties where available, monitor official disease advisories and avoid moving unverified plant material between fields." },
      { name: "Aphids", visibleSigns: "Small insects may cluster on leaves, stems or developing heads; sticky honeydew can sometimes be present.", fieldCheck: "Check the underside of leaves and developing heads and note whether natural predators are also present.", prevention: "Scout regularly, conserve beneficial insects and use local extension guidance before choosing any intervention." },
      { name: "Weed competition", visibleSigns: "Unwanted plants appear within crop rows or in patches and compete for light, water and nutrients.", fieldCheck: "Map the main weed patches and identify the plants before deciding what they are.", prevention: "Use clean seed, field hygiene, crop rotation and locally appropriate integrated weed management." }
    ],
    harvest: ["Use grain maturity and moisture checks rather than a calendar date alone.", "Check for uneven maturity across the field before harvest.", "Avoid unnecessary delay once the crop is ready and weather risk is increasing."],
    postHarvest: ["Dry grain to a safe storage moisture level using local standards.", "Clean storage areas and protect grain from moisture, insects and rodents.", "Keep lots labelled by variety, field and harvest date."]
  },
  {
    id: "rice",
    name: "Rice",
    scientificName: "Oryza sativa",
    category: "Field crop",
    pakistanSeason: "Usually Kharif in Punjab; local planting systems and varieties differ.",
    globalSeason: "Warm-season cereal; timing depends on water availability and local climate.",
    duration: "Often around 110–150 days after establishment; variety and transplanting method matter.",
    description: "Rice management depends strongly on establishment method, water control, variety and the timing of reproductive development.",
    climate: "Warm conditions support growth, but high temperatures around flowering can affect pollination. Humidity and leaf wetness can influence disease pressure.",
    soil: "Suitable soils depend on the production system. Level fields and reliable water control are important; check salinity and drainage history.",
    water: "Water management must match the local rice system. Field levelling and carefully managed irrigation can improve water control; avoid treating one water regime as suitable for every farm.",
    nutrition: "Balance nutrient management with soil testing and local recommendations. Timing and placement matter, particularly where transplanting and fertiliser operations need coordination.",
    criticalWindow: "Tillering, panicle initiation, booting, flowering and early grain filling.",
    stages: [
      { name: "Establishment", fromDay: 0, toDay: 20, focus: "Uniform crop establishment after direct seeding or transplanting.", checks: ["Record whether the date refers to sowing or transplanting.", "Check stand gaps, seedling condition and field levelling."] },
      { name: "Tillering", fromDay: 21, toDay: 50, focus: "Canopy and productive tiller development.", checks: ["Compare tiller numbers across field zones.", "Check weeds, water distribution and leaf symptoms."] },
      { name: "Panicle initiation", fromDay: 51, toDay: 75, focus: "The developing panicle begins forming inside the stem.", checks: ["Confirm the stage by inspecting representative plants.", "Review water and nutrient management with local guidance."] },
      { name: "Booting and flowering", fromDay: 76, toDay: 100, focus: "Panicle emergence, flowering and pollination.", checks: ["Check flowering uniformity and weather conditions.", "Look for empty or poorly filled spikelets later in development."] },
      { name: "Grain filling and maturity", fromDay: 101, toDay: 145, focus: "Grain filling, ripening and harvest preparation.", checks: ["Check grain maturity in several parts of the field.", "Review drainage and harvest access."] }
    ],
    scouting: ["Check water depth and distribution at multiple points, not only near the inlet.", "Inspect leaves, stems and panicles for symptoms and insect activity.", "Record weed patches and areas with poor establishment.", "Compare field observations with the variety and establishment method."],
    issues: [
      { name: "Rice blast", visibleSigns: "Spindle-shaped leaf lesions may develop; neck or panicle infection can affect grain formation.", fieldCheck: "Photograph lesions and inspect multiple plants; do not identify disease from one mark alone.", prevention: "Use locally recommended varieties, balanced crop nutrition and field sanitation; follow official disease alerts." },
      { name: "Bacterial leaf blight", visibleSigns: "Water-soaked leaf-edge streaks may turn yellow or straw-coloured and extend along the leaf.", fieldCheck: "Check whether symptoms follow field patterns and compare with other possible leaf damage.", prevention: "Use clean seed and locally recommended varieties; avoid moving suspect plant material between fields." },
      { name: "Stem borers", visibleSigns: "Dead central shoots or white, unfilled panicles can be warning signs, depending on crop stage.", fieldCheck: "Inspect affected tillers and record the proportion of plants showing symptoms.", prevention: "Use regular scouting, crop-residue management and local integrated pest-management guidance." }
    ],
    harvest: ["Use grain maturity and moisture observations to choose harvest timing.", "Check that field access and drying arrangements are ready.", "Avoid mixing immature and mature areas without assessing quality."],
    postHarvest: ["Dry grain promptly and evenly to the locally recommended storage moisture.", "Keep paddy clean and protected from rain and re-wetting.", "Store lots separately and record variety and harvest date."]
  },
  {
    id: "cotton",
    name: "Cotton",
    scientificName: "Gossypium hirsutum",
    category: "Field crop",
    pakistanSeason: "Kharif",
    globalSeason: "Warm-season fibre crop; local planting windows vary substantially.",
    duration: "Often around 150–180 days, with repeated flowering and picking.",
    description: "Cotton is a long-season crop. Farm decisions should follow the balance between vegetative growth, fruiting, boll development and picking quality.",
    climate: "Warm conditions support growth. Extreme heat, moisture stress and humid weather can affect flowering, boll retention and fibre development.",
    soil: "Well-drained soils are important. Check salinity, compaction and drainage, and use a field soil test to guide nutrient decisions.",
    water: "Avoid severe moisture swings, especially during flowering and boll development. Irrigation timing depends on soil texture, rainfall, rooting depth and local system.",
    nutrition: "Balanced nutrition should be based on soil testing and crop condition. Excessive vegetative growth can be counterproductive; follow local extension recommendations.",
    criticalWindow: "Squaring, flowering, boll setting and boll filling.",
    stages: [
      { name: "Emergence", fromDay: 0, toDay: 20, focus: "A uniform stand and healthy seedlings.", checks: ["Check gaps and seedling vigour.", "Look for crusting, waterlogging and early insect damage."] },
      { name: "Vegetative growth", fromDay: 21, toDay: 45, focus: "Root, stem and leaf development.", checks: ["Compare plant growth across field zones.", "Check weeds and leaf condition."] },
      { name: "Squaring", fromDay: 46, toDay: 70, focus: "The plant begins forming flower buds.", checks: ["Inspect squares and record shedding.", "Scout the underside of leaves and growing points."] },
      { name: "Flowering and boll set", fromDay: 71, toDay: 110, focus: "Flowering and young boll retention.", checks: ["Record flowering and boll-set uniformity.", "Watch heat and moisture conditions."] },
      { name: "Boll development", fromDay: 111, toDay: 150, focus: "Bolls develop and fibre matures.", checks: ["Inspect bolls for damage and abnormal development.", "Check canopy condition and water availability."] },
      { name: "Opening and picking", fromDay: 151, toDay: 190, focus: "Open bolls and repeated harvests.", checks: ["Check boll opening and field cleanliness.", "Plan picking around dry conditions and fibre quality."] }
    ],
    scouting: ["Inspect growing tips, leaf undersides, squares, flowers and bolls.", "Check multiple field zones and record pest counts or symptoms consistently.", "Note beneficial insects as well as pests.", "Keep picking records and avoid mixing wet or contaminated cotton."],
    issues: [
      { name: "Cotton leaf curl disease", visibleSigns: "Leaf curling, thickened veins or leaf-like growths may be visible, but other stresses can look similar.", fieldCheck: "Photograph young and mature leaves and compare symptoms across plants.", prevention: "Use locally recommended varieties and clean planting material; follow district advisories." },
      { name: "Whiteflies", visibleSigns: "Small white insects may fly from disturbed plants; immature stages can occur on leaf undersides.", fieldCheck: "Inspect leaf undersides at several field points and note beneficial insects.", prevention: "Use regular scouting, conserve natural enemies and follow integrated pest-management advice." },
      { name: "Pink bollworm", visibleSigns: "Rosette flowers or damaged bolls can be warning signs; internal damage requires careful inspection.", fieldCheck: "Inspect flowers and opened bolls from representative plants and record the pattern.", prevention: "Use timely crop monitoring, field sanitation and official local advisory guidance." }
    ],
    harvest: ["Pick only when bolls are adequately open and the crop is dry.", "Keep cotton free of leaves, soil, plastic and other contamination.", "Record each picking separately to track field performance."],
    postHarvest: ["Keep picked cotton dry, clean and ventilated.", "Separate contaminated or damp lots.", "Store away from moisture and sources of contamination."]
  },
  {
    id: "maize",
    name: "Maize",
    scientificName: "Zea mays",
    category: "Field crop",
    pakistanSeason: "Spring or Kharif depending on region and planting window.",
    globalSeason: "Warm-season cereal; spring and main-season systems are common.",
    duration: "Often around 90–130 days for grain maize; hybrid and season change maturity.",
    description: "Maize has a particularly important reproductive window around tasseling, silking and pollination.",
    climate: "Warm conditions support growth. Heat and moisture stress around tasseling and silking can reduce pollination and kernel set.",
    soil: "Deep, well-drained loam soils are often suitable. Check compaction, drainage and soil pH with a representative soil test.",
    water: "Water demand rises as canopy size increases. Avoid moisture stress around tasseling, silking and early grain filling; field-specific scheduling needs soil and irrigation information.",
    nutrition: "Maize is responsive to balanced nutrition. Base nutrient planning on soil tests, expected yield, previous crop and local recommendations rather than generic rates.",
    criticalWindow: "Rapid vegetative growth, tasseling, silking and early grain filling.",
    stages: [
      { name: "Emergence", fromDay: 0, toDay: 14, focus: "Uniform emergence and early stand establishment.", checks: ["Check plant spacing and gaps.", "Look for crusting, seedling damage and uneven emergence."] },
      { name: "Vegetative growth", fromDay: 15, toDay: 40, focus: "Leaf area, stem and root development.", checks: ["Inspect leaves and growing points.", "Check weeds and crop uniformity."] },
      { name: "Tasseling and silking", fromDay: 41, toDay: 65, focus: "Pollen shed and silk emergence; pollination is critical.", checks: ["Compare tassel and silk timing across the field.", "Watch heat and moisture stress closely."] },
      { name: "Grain filling", fromDay: 66, toDay: 100, focus: "Kernel set and grain accumulation.", checks: ["Inspect ears for uniform kernel development.", "Check for lodging and leaf disease symptoms."] },
      { name: "Maturity", fromDay: 101, toDay: 135, focus: "Grain dry-down and harvest preparation.", checks: ["Check maturity and grain moisture.", "Prepare drying and storage arrangements."] }
    ],
    scouting: ["Inspect whorls, leaf surfaces, stems, ears and roots.", "Check for uneven emergence and lodging.", "Record tasseling and silking dates in different field zones.", "Keep a repeatable scouting route and photo record."],
    issues: [
      { name: "Fall armyworm", visibleSigns: "Window-pane feeding, ragged leaf edges and frass in the whorl can be warning signs.", fieldCheck: "Open a sample of whorls and record how many plants show fresh damage.", prevention: "Scout early, maintain field hygiene and use local integrated pest-management guidance." },
      { name: "Leaf blights", visibleSigns: "Elongated or irregular leaf lesions may expand and merge under favourable conditions.", fieldCheck: "Photograph lesions and check whether older or younger leaves are affected first.", prevention: "Use locally recommended hybrids, rotation and residue management where appropriate." },
      { name: "Stalk or ear damage", visibleSigns: "Entry holes, frass, broken stems or damaged ears can indicate insect or mechanical injury.", fieldCheck: "Inspect affected plants and compare with undamaged plants nearby.", prevention: "Use regular field scouting and locally recommended cultural management." }
    ],
    harvest: ["Check grain maturity and moisture before combining or shelling.", "Avoid unnecessary delay after maturity when weather or ear damage risk rises.", "Keep grain lots separate by field and hybrid where practical."],
    postHarvest: ["Dry grain before storage and prevent re-wetting.", "Clean storage areas and monitor for insects and rodents.", "Keep records of moisture, harvest date and field identity."]
  },
  {
    id: "sugarcane",
    name: "Sugarcane",
    scientificName: "Saccharum officinarum hybrids",
    category: "Field crop",
    pakistanSeason: "Spring and autumn planting systems are used in Pakistan; district guidance matters.",
    globalSeason: "Long-duration tropical and subtropical crop.",
    duration: "Often around 10–14 months for plant cane; ratoon cycles differ.",
    description: "Sugarcane is a long-duration crop where establishment, tillering, grand growth and maturity need different monitoring.",
    climate: "Warm, sunny conditions support growth. Cold periods can slow development, while heat and dry weather increase water demand.",
    soil: "Deep, fertile, well-drained soils support rooting. Check salinity, compaction and drainage before planting or ratooning.",
    water: "Seasonal water demand is high and varies with climate, crop duration and growth stage. Irrigation planning should use local crop coefficients, effective rainfall and field measurements.",
    nutrition: "Use soil testing and local recommendations for balanced nutrition. Nutrient planning differs between plant cane and ratoon crops.",
    criticalWindow: "Establishment, tillering and rapid grand growth; maturity management depends on planting date and variety.",
    stages: [
      { name: "Establishment", fromDay: 0, toDay: 45, focus: "Bud sprouting, root development and stand establishment.", checks: ["Check gaps and bud sprouting along rows.", "Inspect moisture and drainage at the furrow level."] },
      { name: "Tillering", fromDay: 46, toDay: 120, focus: "New shoots form and the crop stand develops.", checks: ["Compare shoot density between field zones.", "Check weeds and uneven growth."] },
      { name: "Grand growth", fromDay: 121, toDay: 270, focus: "Rapid stalk elongation and biomass accumulation.", checks: ["Inspect stalk growth, lodging and leaf condition.", "Review water distribution and field access."] },
      { name: "Maturation", fromDay: 271, toDay: 420, focus: "Stalks mature and sugar accumulation changes.", checks: ["Use local maturity assessment and mill guidance.", "Plan harvest logistics and avoid relying on age alone."] }
    ],
    scouting: ["Inspect gaps, shoot density, stalk condition and lodging.", "Check for borer symptoms and disease signs at several field points.", "Compare plant cane and ratoon blocks separately.", "Record irrigation events and any waterlogging."],
    issues: [
      { name: "Sugarcane borers", visibleSigns: "Dead hearts, holes, frass or tunnelling in stalks can be warning signs.", fieldCheck: "Split a small number of representative affected stalks and record the pattern.", prevention: "Use clean planting material, field sanitation and local integrated pest-management guidance." },
      { name: "Red rot", visibleSigns: "Yellowing or drying leaves and internal stalk discolouration may occur; confirmation needs proper inspection.", fieldCheck: "Check affected stalks and seek local diagnostic confirmation before making a management decision.", prevention: "Use healthy seed cane and locally recommended varieties; remove suspect planting material from propagation." },
      { name: "Ratoon stand decline", visibleSigns: "Uneven regrowth, missing stools or weak shoots after harvest.", fieldCheck: "Map gaps and compare regrowth in different parts of the block.", prevention: "Assess ratoon viability, harvest damage, drainage and field history with local extension support." }
    ],
    harvest: ["Use local maturity assessment and variety-specific guidance.", "Coordinate harvest with mill schedules and transport availability.", "Avoid damaging stools if the block will be retained for ratoon."],
    postHarvest: ["Deliver harvested cane promptly according to mill requirements.", "Keep harvested cane clean and free of soil and trash.", "Record block, variety, harvest date and ratoon status."]
  },
  {
    id: "potato",
    name: "Potato",
    scientificName: "Solanum tuberosum",
    category: "Field crop",
    pakistanSeason: "Mainly Rabi in many Punjab production areas; local systems vary.",
    globalSeason: "Cool-season tuber crop; planting windows depend on climate and altitude.",
    duration: "Often around 90–120 days, depending on variety and planting conditions.",
    description: "Potato management centres on healthy emergence, canopy development, tuber initiation and tuber bulking.",
    climate: "Cool conditions favour tuber development. Heat can reduce tuber formation and quality; prolonged leaf wetness can increase disease pressure.",
    soil: "Loose, well-drained soils support tuber expansion and harvest quality. Soil structure, stones, compaction and pH all matter.",
    water: "Keep soil moisture reasonably even during tuber initiation and bulking. Both water stress and waterlogging can reduce quality.",
    nutrition: "Base nutrient planning on soil tests and local recommendations. Potassium, nitrogen and other nutrients should be balanced for the variety and production goal.",
    criticalWindow: "Tuber initiation and tuber bulking.",
    stages: [
      { name: "Emergence", fromDay: 0, toDay: 20, focus: "Uniform sprout emergence and stand establishment.", checks: ["Check emergence and missing hills.", "Inspect seed-piece decay and waterlogged spots."] },
      { name: "Canopy development", fromDay: 21, toDay: 45, focus: "Leaf and stem growth.", checks: ["Check canopy uniformity and leaf health.", "Scout for early blight-like or late blight-like symptoms."] },
      { name: "Tuber initiation", fromDay: 46, toDay: 65, focus: "Stolons begin forming tubers.", checks: ["Check soil moisture consistency.", "Avoid disturbing roots and developing tubers unnecessarily."] },
      { name: "Tuber bulking", fromDay: 66, toDay: 100, focus: "Tuber size and dry matter increase.", checks: ["Inspect plant health and soil moisture.", "Check for uneven growth and tuber exposure."] },
      { name: "Maturity", fromDay: 101, toDay: 130, focus: "Skin set and harvest preparation.", checks: ["Assess crop maturity and skin set.", "Plan harvest when soil conditions are suitable."] }
    ],
    scouting: ["Inspect lower leaves first for early disease symptoms.", "Check stems and the base of plants for damage.", "Sample tubers from representative areas when assessing development.", "Record wet spots, drainage issues and areas with poor emergence."],
    issues: [
      { name: "Late blight", visibleSigns: "Water-soaked leaf lesions can enlarge rapidly in cool, humid conditions; white growth may appear at lesion edges.", fieldCheck: "Inspect leaves after humid weather and seek local diagnostic confirmation quickly.", prevention: "Use healthy seed, monitor official disease warnings and avoid prolonged leaf wetness where practical." },
      { name: "Early blight", visibleSigns: "Older leaves may show brown lesions with concentric rings, often beginning on lower foliage.", fieldCheck: "Check lower leaves and compare lesions with nutrient or physical damage.", prevention: "Use healthy seed, rotation and balanced crop management." },
      { name: "Aphids", visibleSigns: "Small soft-bodied insects may cluster on young growth or leaf undersides.", fieldCheck: "Inspect leaf undersides and note whether beneficial insects are present.", prevention: "Scout consistently and conserve beneficial insects; follow local extension advice." }
    ],
    harvest: ["Assess skin set and maturity before digging.", "Avoid harvesting in very wet soil where tuber damage and soil adhesion increase.", "Separate damaged, diseased and healthy tubers."],
    postHarvest: ["Cure and store potatoes under conditions suited to the intended market or use.", "Protect tubers from light, excess heat, moisture and physical injury.", "Keep seed potatoes separate from ware potatoes."]
  },
  {
    id: "tomato",
    name: "Tomato",
    scientificName: "Solanum lycopersicum",
    category: "Vegetable",
    pakistanSeason: "Rabi and Kharif production systems exist; season depends on district and protected cultivation.",
    globalSeason: "Warm-season vegetable; production may be open-field or protected.",
    duration: "Often 90–150 days from transplanting, with repeated harvests.",
    description: "Tomato needs close monitoring from transplant establishment through flowering, fruit set and repeated picking.",
    climate: "Very high or low temperatures can interfere with flowering and fruit set. Humidity and leaf wetness influence several common diseases.",
    soil: "Well-drained soil with good structure is important. Check pH, salinity and soil-borne disease history.",
    water: "Avoid large swings between very dry and very wet soil. Consistent moisture is important during flowering and fruit development; irrigation method changes the best approach.",
    nutrition: "Use soil tests and balanced crop nutrition. Nutrient imbalance can affect canopy growth, flowering and fruit quality; avoid diagnosing deficiency from leaf colour alone.",
    criticalWindow: "Flowering, fruit set, fruit expansion and repeated harvest.",
    stages: [
      { name: "Transplant establishment", fromDay: 0, toDay: 20, focus: "Root recovery and new leaf growth after transplanting.", checks: ["Check transplant survival and wilting.", "Look for stem injury and uneven establishment."] },
      { name: "Vegetative growth", fromDay: 21, toDay: 45, focus: "Canopy and root development.", checks: ["Inspect leaf colour and plant structure.", "Check support, spacing and weeds."] },
      { name: "Flowering", fromDay: 46, toDay: 65, focus: "Flower production and pollination.", checks: ["Record flower drop and fruit set.", "Watch temperature and moisture conditions."] },
      { name: "Fruit set and development", fromDay: 66, toDay: 105, focus: "Fruit sizing and quality development.", checks: ["Check fruit uniformity and cracking.", "Inspect leaves and fruit for lesions or insect damage."] },
      { name: "Harvest period", fromDay: 106, toDay: 150, focus: "Repeated picking and maintaining plant health.", checks: ["Pick according to market maturity requirements.", "Remove damaged fruit from the field and record harvests."] }
    ],
    scouting: ["Inspect new growth, lower leaves, flowers and fruit.", "Check both sides of leaves for insects and symptoms.", "Record blossom drop, fruit cracking and uneven ripening.", "Scout after humid or rainy periods."],
    issues: [
      { name: "Tomato leaf curl complex", visibleSigns: "Leaf curling, yellowing and stunted new growth may occur; several stresses can look similar.", fieldCheck: "Inspect young growth and nearby plants; note whether symptoms are spreading.", prevention: "Use healthy transplants, remove volunteer host plants where appropriate and follow local extension guidance." },
      { name: "Early or late blight", visibleSigns: "Brown or dark leaf lesions may appear; patterns and weather conditions help distinguish possible causes.", fieldCheck: "Photograph affected leaves and inspect the lower canopy after wet weather.", prevention: "Use healthy transplants, rotation, good airflow and field sanitation." },
      { name: "Fruit borer damage", visibleSigns: "Small holes, frass or internal feeding may be visible on fruit.", fieldCheck: "Inspect a sample of fruit and record the proportion affected.", prevention: "Use regular scouting, remove damaged fruit and follow integrated pest-management guidance." }
    ],
    harvest: ["Harvest at the maturity stage required by the market and transport distance.", "Handle fruit gently to reduce bruising and cracking.", "Keep damaged and healthy fruit separate."],
    postHarvest: ["Keep fruit shaded and ventilated after picking.", "Sort by maturity, size and visible damage.", "Use clean crates and avoid overfilling containers."]
  },
  {
    id: "citrus",
    name: "Citrus",
    scientificName: "Citrus spp. (including kinnow)",
    category: "Orchard",
    pakistanSeason: "Kinnow and other citrus are important in Punjab; flowering and harvest timing vary by cultivar and district.",
    globalSeason: "Perennial orchard crop with cultivar-specific flowering and harvest cycles.",
    duration: "Perennial; the annual cycle is more useful than days after planting.",
    description: "Citrus is a perennial orchard crop. FarmMind should follow flushes, flowering, fruit set and fruit development rather than guessing a stage from the orchard's planting date.",
    climate: "Temperature, humidity, wind and seasonal conditions influence flowering, fruit set and fruit quality. Heat and dry spells can increase stress.",
    soil: "Deep, well-drained soil is important. Check salinity, drainage, root health and irrigation-water quality.",
    water: "Water needs vary with canopy size, season, soil and rootstock. Avoid prolonged waterlogging and large moisture swings; use local orchard advice and field checks.",
    nutrition: "Use soil and, where available, leaf analysis. Nutrient needs depend on tree age, rootstock, crop load and previous management.",
    criticalWindow: "New flush, flowering, fruit set, fruit enlargement and pre-harvest quality development.",
    stages: [
      { name: "Vegetative flush", fromDay: null, toDay: null, focus: "New leaves and shoots develop.", checks: ["Compare new flush colour and growth across trees.", "Inspect young shoots for insects and leaf symptoms."] },
      { name: "Flowering", fromDay: null, toDay: null, focus: "Flower development and bloom.", checks: ["Record flowering intensity and uniformity.", "Observe weather during bloom and pollinator activity."] },
      { name: "Fruit set", fromDay: null, toDay: null, focus: "Young fruitlets develop and natural fruit drop may occur.", checks: ["Compare fruit set between representative trees.", "Check moisture consistency and visible stress."] },
      { name: "Fruit development", fromDay: null, toDay: null, focus: "Fruit size and quality develop.", checks: ["Inspect fruit for blemishes, pests and uneven sizing.", "Check canopy health and orchard irrigation distribution."] },
      { name: "Maturity and harvest", fromDay: null, toDay: null, focus: "Fruit reaches cultivar- and market-specific maturity.", checks: ["Use local maturity indices, not colour alone.", "Plan picking and handling to reduce fruit injury."] },
      { name: "Post-harvest and recovery", fromDay: null, toDay: null, focus: "Tree recovery, pruning decisions and preparation for the next flush.", checks: ["Record yield and tree condition.", "Review soil, leaf analysis and orchard sanitation."] }
    ],
    scouting: ["Inspect several trees across the orchard, including edge and interior rows.", "Check new flush, leaf undersides, branches, trunk and fruit.", "Record tree age, rootstock, variety and crop load if known.", "Map trees with recurring symptoms instead of treating the orchard as uniform."],
    issues: [
      { name: "Citrus canker-like symptoms", visibleSigns: "Raised, corky lesions may appear on leaves, twigs or fruit, sometimes with a yellow halo.", fieldCheck: "Photograph lesions on more than one plant part and seek local diagnostic confirmation.", prevention: "Use clean nursery stock, avoid moving suspect plant material and follow official orchard-health guidance." },
      { name: "Citrus greening (HLB) concern", visibleSigns: "Blotchy, asymmetric leaf yellowing and misshapen or unevenly coloured fruit can be warning signs, but are not confirmation.", fieldCheck: "Compare leaf patterns on both sides of the midrib and ask an extension specialist to assess suspect trees.", prevention: "Use certified planting material and monitor official regional citrus-health alerts." },
      { name: "Fruit drop or poor fruit set", visibleSigns: "Young fruitlets drop or fruit numbers vary between trees.", fieldCheck: "Record timing, weather, tree age, flowering intensity and irrigation history.", prevention: "Maintain consistent orchard care and investigate stress causes before making input changes." }
    ],
    harvest: ["Use cultivar-specific maturity checks such as internal quality and local market standards.", "Do not use peel colour alone as a maturity test.", "Use clean picking tools and avoid damaging the rind."],
    postHarvest: ["Keep fruit shaded and handle carefully.", "Sort by size, maturity and visible damage.", "Maintain traceability by orchard block and picking date."]
  },
  {
    id: "mango",
    name: "Mango",
    scientificName: "Mangifera indica",
    category: "Orchard",
    pakistanSeason: "Major summer fruit in Punjab and Sindh; cultivar and district shift the calendar.",
    globalSeason: "Tropical and subtropical perennial orchard crop.",
    duration: "Perennial; annual flush, flowering, fruit development and harvest stages are used.",
    description: "Mango management follows tree flushes, flowering, fruit set, fruit development and harvest. Tree age and cultivar are essential context.",
    climate: "Temperature and humidity influence flowering and fruit set. Rain, humidity and canopy conditions can affect several fruit and flower diseases.",
    soil: "Deep, well-drained soils support orchard development. Check drainage, salinity and root-zone condition, especially in older orchards.",
    water: "Water planning depends on tree age, canopy, soil, rainfall and the current phenological stage. Avoid waterlogging and do not infer irrigation need from reference ET alone.",
    nutrition: "Base nutrient planning on soil and leaf analysis, tree age, crop load and local orchard recommendations.",
    criticalWindow: "Flowering, fruit set, early fruit development and pre-harvest maturity.",
    stages: [
      { name: "Post-harvest flush", fromDay: null, toDay: null, focus: "The tree restores canopy and develops new shoots after harvest.", checks: ["Record flush uniformity and tree vigour.", "Inspect new leaves and shoots for pests or symptoms."] },
      { name: "Flower initiation and panicle development", fromDay: null, toDay: null, focus: "Flower panicles develop before bloom.", checks: ["Record panicle development across representative trees.", "Review local weather and orchard health advisories."] },
      { name: "Flowering", fromDay: null, toDay: null, focus: "Flowers open and pollination takes place.", checks: ["Observe flowering intensity and weather conditions.", "Look for flower damage and disease symptoms."] },
      { name: "Fruit set and early development", fromDay: null, toDay: null, focus: "Young fruit develop and natural drop may occur.", checks: ["Record fruit set and drop by tree.", "Check moisture consistency and visible stress."] },
      { name: "Fruit enlargement and maturity", fromDay: null, toDay: null, focus: "Fruit size, quality and maturity develop.", checks: ["Inspect fruit for blemishes and insect damage.", "Use cultivar-specific maturity indicators."] },
      { name: "Harvest and recovery", fromDay: null, toDay: null, focus: "Harvest fruit carefully and prepare the tree for recovery.", checks: ["Record picking dates and fruit quality.", "Review post-harvest tree health and orchard sanitation."] }
    ],
    scouting: ["Inspect panicles, young leaves, fruitlets, mature fruit and branches.", "Sample trees from different orchard blocks and ages.", "Record flowering intensity, fruit set, fruit drop and damage.", "Keep a block-level record of cultivar, tree age and previous harvest."],
    issues: [
      { name: "Powdery mildew", visibleSigns: "White powder-like growth may appear on flowers, panicles or young tissues.", fieldCheck: "Inspect panicles during flowering and photograph affected clusters.", prevention: "Maintain orchard monitoring and follow local disease advisories during susceptible periods." },
      { name: "Anthracnose-like symptoms", visibleSigns: "Dark lesions may occur on leaves, flowers or fruit, especially in humid conditions.", fieldCheck: "Check multiple plant parts and note recent rain, humidity and canopy density.", prevention: "Use orchard sanitation, suitable canopy management and local extension guidance." },
      { name: "Mango hopper", visibleSigns: "Small insects may be present on panicles; sticky honeydew or sooty growth can also occur.", fieldCheck: "Inspect panicles and tender shoots and record insect presence across trees.", prevention: "Scout early, conserve beneficial organisms and follow integrated pest-management guidance." }
    ],
    harvest: ["Use cultivar-specific maturity indicators and local market requirements.", "Harvest carefully to reduce latex staining and impact damage.", "Keep fruit shaded and avoid rough handling."],
    postHarvest: ["Sort fruit by maturity, size and visible defects.", "Use clean, ventilated crates and appropriate ripening practices.", "Record orchard block, cultivar and picking date for traceability."]
  }
];

export function getCropProfile(crop: string): CropProfile | null {
  const normalised = crop.trim().toLowerCase();
  return cropProfiles.find((profile) =>
    profile.id === normalised || profile.name.toLowerCase() === normalised
  ) ?? null;
}

export type CropStageEstimate = {
  stage: CropStage | null;
  daysAfterPlanting: number | null;
  status: "estimated" | "needs-date" | "future-date" | "perennial";
  note: string;
};

export function estimateCropStage(
  profile: CropProfile,
  plantingDate: string | null,
  now = new Date()
): CropStageEstimate {
  if (profile.category === "Orchard") {
    return {
      stage: null,
      daysAfterPlanting: null,
      status: "perennial",
      note: "This is a perennial crop. Confirm the current annual growth stage from field observations rather than estimating it from the tree planting date."
    };
  }

  if (!plantingDate) {
    return {
      stage: null,
      daysAfterPlanting: null,
      status: "needs-date",
      note: "Add the sowing or transplanting date to estimate a broad growth window. The estimate still needs field confirmation."
    };
  }

  const start = new Date(plantingDate + "T00:00:00Z");
  if (!Number.isFinite(start.getTime())) {
    return {
      stage: null,
      daysAfterPlanting: null,
      status: "needs-date",
      note: "The planting date could not be read. Check the date and try again."
    };
  }

  const days = Math.floor((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - start.getTime()) / 86_400_000);
  if (days < 0) {
    return {
      stage: null,
      daysAfterPlanting: days,
      status: "future-date",
      note: "The entered planting date is in the future. The stage estimate will become available after planting."
    };
  }

  const timedStages = profile.stages.filter((stage) => stage.fromDay !== null && stage.toDay !== null);
  const stage = timedStages.find((item) => days >= (item.fromDay ?? 0) && days <= (item.toDay ?? 0)) ?? null;

  return {
    stage: stage ?? null,
    daysAfterPlanting: days,
    status: "estimated",
    note: stage ? "Broad days-after-planting window only. Variety, temperature, establishment method and local management can shift development; confirm the stage in the field." : "Outside the typical date-based growing window. Confirm the actual stage in the field."
  };
}

export type CropWeatherContext = {
  temperatureMaxNext7dC: number | null;
  rainNext7dMm: number | null;
  referenceEt0Next7dMm: number | null;
  soilRoot: number | null;
};

export type CropSoilContext = {
  ph: { value: number | null; unit: string } | null;
  nitrogen: { value: number | null; unit: string } | null;
};

export type CropFieldInsight = {
  title: string;
  detail: string;
  level: "watch" | "context" | "action";
};

export function buildCropFieldInsights(args: {
  profile: CropProfile;
  plantingDate: string | null;
  region: string;
  weather: CropWeatherContext;
  soil: CropSoilContext;
  vegetationTrend: "rising" | "steady" | "falling" | "unknown";
  variety?: string | null;
  soilTexture?: string | null;
  irrigationMethod?: string | null;
  confirmedStage?: string;
}): CropFieldInsight[] {
  const { profile, weather, soil, vegetationTrend } = args;
  const estimate = estimateCropStage(profile, args.plantingDate);
  const activeStage = args.confirmedStage
    ? profile.stages.find((stage) => stage.name === args.confirmedStage) ?? estimate.stage
    : estimate.stage;
  const insights: CropFieldInsight[] = [];

  if (activeStage) {
    insights.push({
      title: args.confirmedStage ? "Farmer-confirmed stage" : "Estimated stage focus",
      detail: activeStage.focus + (args.variety ? " The recorded variety is " + args.variety + "; development timing can differ by variety." : "") + " Check: " + activeStage.checks[0],
      level: "action"
    });
  } else if (profile.category === "Orchard") {
    insights.push({
      title: "Confirm the orchard stage",
      detail: "Select the stage you can observe in the field. Flowering, fruit set and fruit development have different monitoring priorities.",
      level: "context"
    });
  } else {
    insights.push({
      title: "Add a planting date",
      detail: "A sowing or transplanting date helps FarmMind estimate the crop's broad development window.",
      level: "context"
    });
  }

  if (weather.temperatureMaxNext7dC !== null && weather.temperatureMaxNext7dC >= 35) {
    insights.push({
      title: "High-temperature forecast",
      detail: "The forecast maximum reaches " + weather.temperatureMaxNext7dC.toFixed(1) + " °C. " + profile.criticalWindow + " " + profile.climate + " Check crop response in the field; a forecast is not a measurement inside the canopy.",
      level: "watch"
    });
  }

  if (weather.rainNext7dMm !== null && weather.rainNext7dMm >= 35) {
    insights.push({
      title: "Rainfall and drainage watch",
      detail: "The seven-day forecast totals " + weather.rainNext7dMm.toFixed(1) + " mm. Check field drainage and access after rain, especially in low-lying areas.",
      level: "watch"
    });
  }

  if (weather.soilRoot !== null) {
    insights.push({
      title: "Modelled root-zone moisture",
      detail: "The model reports " + weather.soilRoot.toFixed(3) + " m³/m³ at 9–27 cm. " + profile.water + (args.soilTexture ? " Recorded soil texture: " + args.soilTexture + "." : "") + " Verify with a field observation or suitable soil-moisture measurement before changing irrigation.",
      level: "context"
    });
  }

  if (vegetationTrend === "falling") {
    insights.push({
      title: "Vegetation index is falling",
      detail: "The latest available MODIS composites show a downward trend. Walk the field, compare representative crop zones and check for non-crop causes such as harvest, bare soil or mixed pixels before interpreting it as crop stress.",
      level: "watch"
    });
  }

  if (soil.ph?.value === null || soil.ph === null || soil.nitrogen?.value === null || soil.nitrogen === null) {
    insights.push({
      title: "Soil chemistry needs confirmation",
      detail: "A mapped soil value is missing. Use a representative laboratory soil test before making pH or nutrient corrections.",
      level: "context"
    });
  } else {
    insights.push({
      title: "Mapped soil values",
      detail: "Soil pH: " + soil.ph.value + " " + soil.ph.unit + "; nitrogen: " + soil.nitrogen.value + " " + soil.nitrogen.unit + ". These are gridded estimates, not a sample from this field. " + profile.nutrition,
      level: "context"
    });
  }

  if (weather.referenceEt0Next7dMm !== null) {
    insights.push({
      title: "Reference evapotranspiration context",
      detail: "Seven-day reference ET₀ is " + weather.referenceEt0Next7dMm.toFixed(1) + " mm. ET₀ describes reference grass, not this crop's water use. Crop coefficient, growth stage, effective rainfall, soil and irrigation method are also needed for a crop-water estimate." + (args.irrigationMethod ? " Recorded irrigation method: " + args.irrigationMethod + "." : ""),
      level: "context"
    });
  }

  if (insights.length < 3) {
    insights.push({
      title: "Routine crop scouting",
      detail: "Use the crop checklist below and record observations from several representative areas. Do not infer pest presence or disease from satellite greenness alone.",
      level: "action"
    });
  }

  if (args.region.toLowerCase().includes("pakistan")) {
    insights.push({
      title: "Pakistan seasonal context",
      detail: profile.pakistanSeason + " Local sowing and harvest windows vary by district, variety, water availability and current Agriculture Department advisories.",
      level: "context"
    });
  }

  return insights.slice(0, 7);
}
