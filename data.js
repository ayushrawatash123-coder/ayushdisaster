/**
 * DisasterWatch - Static Data Store (data.js)
 * Contains all static content: Disaster Guidance, Emergency Kit,
 * First-Aid Medical Procedures, Emergency Helplines, and Offline Fallbacks.
 *
 * Designed for Disaster Management coursework and viva explanation.
 */

/**
 * Optional pre-configured AQI API Keys.
 * Users can also enter & save keys directly in the Air Quality UI (stored in localStorage).
 */
const AQI_API_CONFIG = {
  waqiToken: "",      // Free token: https://aqicn.org/data-platform/token/
  openWeatherKey: ""  // Free API key: https://openweathermap.org/api
};

/**
 * OneSignal Web Push Configuration (Public Client Settings Only).
 * IMPORTANT: Never place a OneSignal REST API Key or secret in frontend files.
 * Paste your public OneSignal App ID below (or save it in Notification Settings UI).
 */
const ONESIGNAL_CONFIG = {
  appId: "",                  // e.g. "12345678-1234-1234-1234-1234567890ab"
  safariWebId: "",            // Optional: Apple Safari Web Push ID from OneSignal Dashboard
  serverDispatchEndpoint: "", // Optional future backend endpoint (never call OneSignal REST API directly from browser)
  enableFutureAutoQueue: false
};

/**
 * Standardized Disaster Notification Templates for Manual Dashboard & Future API Integration.
 */
const DISASTER_NOTIFICATION_TEMPLATES = {
  earthquake: {
    label: "Earthquake Alerts",
    icon: "🌋",
    titlePrefix: "Earthquake Alert",
    defaultMessage: "Seismic activity detected. Drop, Cover, and Hold On. Inspect structures for cracks after shaking stops.",
    targetUrl: "#alerts"
  },
  flood: {
    label: "Flood Alerts",
    icon: "🌊",
    titlePrefix: "Flood Warning",
    defaultMessage: "Rising water levels or flash flood risk reported. Move to higher ground and avoid crossing flooded roads.",
    targetUrl: "#alerts"
  },
  landslide: {
    label: "Landslide Alerts",
    icon: "⛰️",
    titlePrefix: "Landslide Alert",
    defaultMessage: "Slope instability or debris flow risk detected. Evacuate steep slopes and valley channels immediately.",
    targetUrl: "#guidance"
  },
  forest_fire: {
    label: "Forest Fire Alerts",
    icon: "🔥",
    titlePrefix: "Wildfire / Forest Fire Alert",
    defaultMessage: "Active wildfire or thermal hotspot reported nearby. Prepare emergency kit and follow evacuation advisories.",
    targetUrl: "#alerts"
  },
  cyclone: {
    label: "Cyclone Alerts",
    icon: "🌀",
    titlePrefix: "Cyclone / Storm Warning",
    defaultMessage: "Severe cyclonic winds and storm surge expected. Stay indoors away from windows and secure loose items.",
    targetUrl: "#weather"
  },
  weather: {
    label: "Weather Warnings",
    icon: "⛈️",
    titlePrefix: "Severe Weather Warning",
    defaultMessage: "Extreme rainfall, thunderstorm, heatwave, or high-wind advisory issued for your monitored area.",
    targetUrl: "#weather"
  },
  announcement: {
    label: "General Emergency Announcements",
    icon: "📢",
    titlePrefix: "Emergency Advisory",
    defaultMessage: "Important civil defense and community preparedness update from DisasterWatch.",
    targetUrl: "#helplines"
  }
};

// ==========================================
// 1. PRE- & POST-DISASTER GUIDANCE (9 DISASTERS)
// ==========================================
const DISASTER_GUIDES = [
  {
    id: "earthquake",
    name: "Earthquake",
    icon: "🌋",
    summary: "Sudden shaking of the Earth's surface caused by seismic waves. Earthquakes strike without warning and can trigger landslides, building collapses, and tsunamis.",
    video: {
      title: "Earthquake Safety & Drop, Cover, Hold On Drill",
      // Leave empty or paste a verified YouTube video ID (e.g. "GZd_04k4S_w")
      youtubeId: ""
    },
    before: [
      "Identify safe spots in every room: under sturdy desks, heavy tables, or against interior walls away from glass.",
      "Fasten heavy furniture, water heaters, bookcases, and large appliances securely to wall studs.",
      "Store breakable items, heavy artwork, and mirrors away from beds, couches, and exit pathways.",
      "Inspect house foundation, roof, and chimneys for structural cracks; repair retrofits where necessary.",
      "Keep an emergency grab-and-go kit near the main exit with copies of essential identification documents.",
      "Conduct regular family earthquake drills teaching everyone the universal 'Drop, Cover, and Hold On' protocol.",
      "Learn how to shut off main gas, water, and electricity valves and keep necessary shut-off tools handy."
    ],
    during: [
      "DROP down onto your hands and knees immediately to protect yourself from being knocked down.",
      "COVER your head and neck under a sturdy table or desk; if no shelter is nearby, cover your head with your arms against an interior wall.",
      "HOLD ON to your shelter until shaking stops. Be prepared to move with your shelter if it shifts.",
      "Stay indoors until shaking stops completely. Do NOT rush outdoors where falling debris and glass are lethal.",
      "If outdoors, move to an open area away from power lines, buildings, overpasses, and trees, then drop and cover.",
      "If driving, pull over to a clear location, avoid bridges, overpasses, and power poles, and stay inside with seatbelt on.",
      "If trapped in debris, cover mouth with cloth, avoid shouting (to prevent inhaling dust), and tap on pipes or walls to signal rescuers."
    ],
    after: [
      "Check yourself and nearby people for injuries; administer basic first aid before assisting others.",
      "Inspect for gas leaks: if you smell gas or hear hissing, turn off main valve, open windows, and evacuate immediately.",
      "Never turn on electrical switches or light candles if a gas leak is suspected.",
      "Expect secondary aftershocks, which can cause weakened structures to collapse.",
      "Listen to battery-powered or hand-crank radios for official civil protection advisories.",
      "Inspect sewage lines, water pipes, and electrical wiring before resuming regular household utility use.",
      "Wear sturdy work boots, heavy gloves, and long sleeves to protect against broken glass and debris during cleanup."
    ]
  },
  {
    id: "flood",
    name: "Flood",
    icon: "🌊",
    summary: "Submersion of normally dry land caused by prolonged heavy rainfall, dam failures, or storm surges. Floodwaters carry hazardous contaminants and powerful currents.",
    video: {
      title: "Flood Preparedness & Flash Flood Survival Guide",
      youtubeId: ""
    },
    before: [
      "Find out if your home or business is situated in a designated flood-hazard zone or low-lying drainage basin.",
      "Elevate electrical panel boards, sockets, water heaters, and furnace systems above expected base flood levels.",
      "Install non-return check valves in sewer pipes to prevent floodwaters from backing up into indoor drains.",
      "Stockpile sandbags, plastic sheeting, and sealants to construct temporary perimeter barriers.",
      "Prepare a predetermined evacuation route to higher ground and agree on family meeting spots.",
      "Keep battery-operated emergency lights, mobile power banks, and clean bottled water readily accessible.",
      "Move valuable furniture, electronics, and vital legal papers to the top floor or raised platforms."
    ],
    during: [
      "Evacuate immediately if instructed by local authorities or if rising water threatens your safety.",
      "Remember: 'Turn Around, Don't Drown!' Never walk, swim, or drive through moving floodwaters.",
      "Be aware that just 15 cm (6 inches) of fast-moving water can knock an adult down, and 30 cm (12 inches) can float a car.",
      "Avoid bridges over fast-rushing water, as sub-surface erosion can cause sudden bridge collapse.",
      "Disconnect main electrical switches and gas cylinders before water enters the premises if safe to do so.",
      "If trapped inside a flooded building, move to the highest level or roof. Do NOT climb into a closed attic without an exit."
    ],
    after: [
      "Return home only after authorities declare the area safe and structurally sound.",
      "Avoid contact with stagnant floodwaters, which are frequently contaminated with raw sewage, oil, and chemicals.",
      "Discard all food items, medicines, and drinking water that came into contact with floodwaters.",
      "Disinfect all flooded surfaces, walls, and floors to prevent hazardous black mold growth.",
      "Photograph all property and structural damage thoroughly before beginning cleanup for insurance and relief claims.",
      "Watch out for displaced wildlife, including venomous snakes and rodents seeking shelter in flooded buildings."
    ]
  },
  {
    id: "cyclone",
    name: "Cyclone / Hurricane",
    icon: "🌀",
    summary: "Intense low-pressure weather system characterized by destructive gale-force winds, torrential rainfall, and coastal storm surges.",
    video: {
      title: "Tropical Cyclone Early Warning & Coastal Safety Procedures",
      youtubeId: ""
    },
    before: [
      "Trim dead tree branches, secure loose corrugated roofing sheets, and remove potential airborne projectile hazards.",
      "Board up or tape glass window panes, or install protective storm shutters on exposed sides.",
      "Keep sufficient non-perishable food, water purification tablets, and baby supplies for at least 7 days.",
      "Charge all communication devices, emergency battery banks, solar torches, and portable radios.",
      "Identify the nearest certified cyclone shelter and prepare safe evacuation transport.",
      "Fishermen must anchor boats securely with double mooring lines and heed all marine coastal warnings."
    ],
    during: [
      "Remain indoors inside the strongest, windowless room, hallway, or under a reinforced staircase.",
      "Keep doors and windows firmly bolted; wind pressure imbalances can lift roofs if openings are breached.",
      "Do NOT be fooled by the 'Eye of the Cyclone' — the sudden calm is temporary and followed by violent reverse winds.",
      "Disconnect all electrical equipment and turn off main breakers to avoid surges and short-circuit fires.",
      "If an evacuation order is issued, lock your premises, take emergency bags, and follow designated evacuation corridors."
    ],
    after: [
      "Remain inside until civil defense officially announces that the cyclone has completely passed.",
      "Do not touch fallen electric wires, sagging power poles, or water puddles near downed lines.",
      "Report gas leaks, downed high-tension lines, and blocked arterial roads to the district emergency control room.",
      "Drink only boiled, chlorinated, or sealed bottled water to prevent cholera, typhoid, and waterborne epidemics.",
      "Drive only if strictly necessary, avoiding debris-strewn roads, weakened culverts, and low-lying bypasses."
    ]
  },
  {
    id: "landslide",
    name: "Landslide",
    icon: "⛰️",
    summary: "Downslope movement of rock, earth, or debris triggered by intense rainfall, earthquakes, slope saturation, or unauthorized slope cutting.",
    video: {
      title: "Landslide Early Warning Signs & Slope Disaster Mitigation",
      youtubeId: ""
    },
    before: [
      "Avoid building on or directly below steep slopes, drainage channels, or natural valley bottoms.",
      "Observe surrounding slopes for warning signs: tilting trees, new cracks in soil, or sudden water seeps.",
      "Install flexible drainage pipes and retaining walls to divert surface runoff away from vulnerable slopes.",
      "Plant deep-rooted native vegetation and trees on slopes to naturally stabilize topsoil matrices.",
      "Develop a community evacuation plan and establish warning communication systems in hilly terrain."
    ],
    during: [
      "If an impending landslide or debris flow is suspected, evacuate immediately away from the slide path.",
      "Listen for unusual sounds such as cracking trees, rumbling boulders, or sudden surges in muddy stream flow.",
      "If evacuation is impossible, curl into a tight ball, cover your head, and seek shelter under heavy interior furniture.",
      "Avoid river valleys, ravines, and low bridges during heavy mountain rainfall as debris flows move with extreme speed."
    ],
    after: [
      "Stay clear of the slide zone; secondary collapses and dam-break floods frequently follow initial landslides.",
      "Check for trapped or injured persons near the slide perimeter without entering the active slide zone.",
      "Inspect surrounding foundations, retaining walls, and roadways for tension cracks or shifting earth.",
      "Report damaged pipelines, broken water lines, and electrical conduits to disaster response authorities.",
      "Re-plant damaged slopes immediately to reduce the risk of secondary erosion during subsequent rains."
    ]
  },
  {
    id: "wildfire",
    name: "Wildfire / Forest Fire",
    icon: "🔥",
    summary: "Uncontrolled fires in forests, grasslands, or rural-urban interfaces fueled by dry vegetation, high heat, low humidity, and strong gusty winds.",
    video: {
      title: "Wildfire Survival: Defensible Space & Evacuation Planning",
      youtubeId: ""
    },
    before: [
      "Create a 30-meter (100-foot) 'defensible space' around your home by clearing dry leaves, brush, and tall dead grass.",
      "Prune tree branches at least 3 meters away from roofs, chimneys, and outdoor fuel tanks.",
      "Install mesh screens (3 mm or finer) over exterior vents to block windblown sparks and embers.",
      "Keep garden hoses, long ladders, rakes, shovels, and filled water buckets accessible.",
      "Formulate two alternate vehicular escape routes out of your neighborhood."
    ],
    during: [
      "Evacuate as early as possible before smoke impairs highway visibility and roads become congested.",
      "Dress in 100% cotton or wool long sleeves, denim trousers, sturdy boots, and an N95/dust respirator mask.",
      "Close all home windows, pet doors, and blinds; remove flammable window curtains.",
      "Turn on exterior and interior house lights so your home remains visible through dense smoke.",
      "If trapped by wildfire, seek shelter in a cleared area, plowed field, or body of water; lie face down and breathe close to ground."
    ],
    after: [
      "Do not return to burned properties until fire officials declare the sector safe from smoldering root fires.",
      "Inspect roof and attic spaces for hidden sparks, burning embers, or smoldering thermal hotspots.",
      "Wear particulate respirator masks (N95 or P100) when sifting through fire ash to avoid inhaling toxic particulates.",
      "Discard food exposed to smoke, heat, or fire-retardant chemicals.",
      "Be alert to post-fire flash floods and debris flows, as burned soil cannot absorb rainfall."
    ]
  },
  {
    id: "heatwave",
    name: "Heatwave",
    icon: "☀️",
    summary: "Periods of abnormally high temperatures, often accompanied by high humidity, posing extreme risks of heat exhaustion and fatal heat stroke.",
    video: {
      title: "Heatwave Survival & Treatment of Heat Exhaustion / Heat Stroke",
      youtubeId: ""
    },
    before: [
      "Install window reflectors, thermal blinds, or curtains to block incoming solar radiation during peak hours.",
      "Check weather forecasts and IMD heatwave color codes (Yellow/Orange/Red) daily during summer.",
      "Stock oral rehydration salts (ORS), lemons, glucose, and coconut water at home.",
      "Check on elderly relatives, infants, bedridden neighbors, and outdoor pets who are highly vulnerable to heat stress.",
      "Organize daily chores and manual labor for early morning or late evening hours."
    ],
    during: [
      "Stay indoors during peak sunlight hours (11:00 AM to 4:00 PM).",
      "Drink water frequently, even if you do not feel thirsty. Avoid alcohol, caffeine, and carbonated sugary drinks.",
      "Wear loose, lightweight, light-colored cotton clothing, wide-brimmed hats, and UV-blocking sunglasses.",
      "Never leave children, infants, or pets inside a parked vehicle, even with windows cracked open.",
      "Use damp towels on the neck, take cool showers, and use fans or air conditioning to reduce body temperature.",
      "If someone exhibits hot, red, dry skin, confusion, or loss of consciousness, call an ambulance immediately (Heat Stroke emergency)."
    ],
    after: [
      "Continue rehydrating with electrolyte-balanced fluids for 24 to 48 hours following severe heat exposure.",
      "Monitor for signs of heat cramps or delayed heat exhaustion (dizziness, nausea, headache).",
      "Ensure proper ventilation and check that refrigeration appliances did not spoil perishable food during high loads."
    ]
  },
  {
    id: "tsunami",
    name: "Tsunami",
    icon: "🌊",
    summary: "A series of ocean waves generated by sudden undersea earthquakes, landslides, or volcanic eruptions, traveling at jet-engine speeds across oceans.",
    video: {
      title: "Tsunami Early Warning & Coastal Evacuation Science",
      youtubeId: ""
    },
    before: [
      "Know your coastal elevation above sea level and the distance of your residence from the shoreline.",
      "Identify official tsunami evacuation routes and designated vertical evacuation high-ground locations.",
      "Recognize natural warning signs: severe ground shaking near the coast, sudden loud ocean roar, or abnormal receding of ocean water."
    ],
    during: [
      "If you feel an earthquake near the coast or see the sea dramatically pull back, run immediately inland to high ground!",
      "Do NOT wait for official sirens or notifications; natural warning signs require immediate evacuation.",
      "Move at least 2 km inland or reach an elevation of at least 30 meters (100 feet) above sea level.",
      "Never go down to the beach to watch the receding tide or incoming waves. If you see the wave, it is already too late to outrun it.",
      "Remember that a tsunami is a series of waves; the first wave is rarely the largest, and dangerous surges can last for hours."
    ],
    after: [
      "Stay away from coastal zones until local disaster authorities sound the 'All Clear'.",
      "Do not enter damaged coastal buildings; secondary surges can destabilize marine structures.",
      "Avoid harbor channels and coastal bridges where debris currents remain hazardous.",
      "Use text messages rather than voice calls to preserve limited emergency cell bandwidth for rescue teams."
    ]
  },
  {
    id: "fire_building",
    name: "Building / Urban Fire",
    icon: "🏢",
    summary: "Rapidly spreading combustion in residential or commercial complexes caused by electrical faults, gas leaks, or combustible materials.",
    video: {
      title: "Building Fire Evacuation, Smoke Survival & PASS Extinguisher Guide",
      youtubeId: ""
    },
    before: [
      "Install smoke alarms on every level of the house and test batteries on the first of every month.",
      "Place certified ABC-type fire extinguishers in kitchens, workshops, and near exit corridors; learn the PASS technique (Pull, Aim, Squeeze, Sweep).",
      "Keep all emergency escape stairwells, exits, and balconies clear of clutter, bicycles, and storage boxes.",
      "Never overload electrical wall outlets or run power extension cords under carpets.",
      "Formulate a family fire escape plan with two distinct ways out of every bedroom."
    ],
    during: [
      "If you discover a fire, shout 'Fire!' loudly to alert occupants and trigger the nearest fire alarm pull station.",
      "Crawl low under smoke; cleaner, cooler air remains 30 to 60 cm (1 to 2 feet) above the floor.",
      "Feel door handles with the back of your hand before opening: if hot, do NOT open; find an alternate exit.",
      "NEVER use elevators during a building fire; always use enclosed fire-rated emergency exit stairs.",
      "If your clothing catches fire: STOP, DROP to the ground, and ROLL back and forth to smother the flames.",
      "If trapped inside a smoke-filled room, seal door cracks with wet towels or bedding, open a window slightly, and wave a bright cloth."
    ],
    after: [
      "Once outside, stay outside! NEVER re-enter a burning or smoldering building for pets or personal possessions.",
      "Assemble at the designated outdoor assembly point and conduct an immediate headcount.",
      "Inform arriving firefighters immediately if anyone is unaccounted for or suspected trapped.",
      "Seek medical treatment for smoke inhalation, even if no visible burns or breathing difficulty are immediately apparent."
    ]
  },
  {
    id: "drought",
    name: "Drought",
    icon: "🌾",
    summary: "Extended deficiency in precipitation leading to acute water shortages, agricultural failure, soil degradation, and ecosystem stress.",
    video: {
      title: "Drought Mitigation, Rainwater Harvesting & Community Water Resilience",
      youtubeId: ""
    },
    before: [
      "Implement rooftop rainwater harvesting systems and ground recharge wells to store monsoon precipitation.",
      "Transition agricultural practices toward drought-resilient crops (millets, pulses, sorghum) and drip irrigation.",
      "Install aerators and low-flow fixtures on domestic water taps and showerheads.",
      "Repair all leaking domestic taps, toilet flushes, and water pipelines promptly (a slow drip wastes 20+ liters daily).",
      "Mulch garden and farm soil with organic biomass to preserve soil moisture and reduce evaporative loss."
    ],
    during: [
      "Strictly prioritize water usage: drinking, essential cooking, and personal hygiene.",
      "Recycle household greywater from vegetable rinsing and clothes washing for toilet flushing and plant sub-surface watering.",
      "Refrain from using municipal tap water for washing vehicles, hosing down driveways, or ornamental gardening.",
      "Store potable drinking water in clean, covered containers and treat with boiling or chlorine tablets if quality deteriorates."
    ],
    after: [
      "Participate in community watershed management, desilting of village ponds, and percolation tank restoration.",
      "Advocate for municipal treated-wastewater recycling for industrial and landscaping purposes.",
      "Monitor groundwater table levels regularly through local piezometer data."
    ]
  }
];

// ==========================================
// 2. EMERGENCY KIT ESSENTIALS CHECKLIST
// ==========================================
const EMERGENCY_KIT_ITEMS = [
  { id: "kit_water", text: "Drinking Water (at least 3 liters per person per day for 3 days)", category: "Basic Survival" },
  { id: "kit_food", text: "Non-perishable food (canned foods, energy bars, dry fruits, biscuits)", category: "Basic Survival" },
  { id: "kit_firstaid", text: "Comprehensive First-Aid Kit with sterile bandages, antiseptic, burn cream", category: "Medical" },
  { id: "kit_meds", text: "Personal prescription medications (7-day supply) and essential medical devices", category: "Medical" },
  { id: "kit_flashlight", text: "Battery-powered or hand-crank LED Flashlight with spare batteries", category: "Tools & Light" },
  { id: "kit_radio", text: "Portable AM/FM or NOAA weather radio (battery or crank-operated)", category: "Communication" },
  { id: "kit_powerbank", text: "Fully charged high-capacity mobile phone power bank & charging cables", category: "Communication" },
  { id: "kit_whistle", text: "Emergency safety whistle (to signal search and rescue teams if trapped)", category: "Tools & Light" },
  { id: "kit_mask", text: "N95 / surgical dust masks to filter contaminated air and particulate smoke", category: "Safety" },
  { id: "kit_sanitation", text: "Moist towelettes, hand sanitizer, garbage bags, and plastic ties for personal sanitation", category: "Sanitation" },
  { id: "kit_tool", text: "Multi-tool or wrench/pliers to safely turn off leaking gas or water valves", category: "Tools & Light" },
  { id: "kit_docs", text: "Copies of vital documents (ID proofs, insurance policies, bank records) in waterproof pouch", category: "Documents" },
  { id: "kit_cash", text: "Emergency cash in small currency denominations and coins (ATMs fail during outages)", category: "Basic Survival" },
  { id: "kit_blanket", text: "Emergency thermal foil blanket (Mylar space blanket) or warm sleeping bag", category: "Safety" },
  { id: "kit_clothing", text: "One sturdy change of clothing, durable work gloves, and sturdy closed-toe shoes", category: "Safety" }
];

// ==========================================
// 3. COMMON MEDICAL / FIRST-AID PROCEDURES (12 PROCEDURES)
// ==========================================
const FIRST_AID_PROCEDURES = [
  {
    id: "cpr",
    name: "CPR (Cardiopulmonary Resuscitation)",
    icon: "🫀",
    urgency: "CRITICAL",
    summary: "Lifesaving emergency procedure performed when someone's heart has stopped beating (cardiac arrest).",
    video: {
      title: "Hands-Only CPR Technique & AED Usage",
      youtubeId: ""
    },
    steps: [
      "Check scene safety: ensure you and the victim are not in danger from traffic, fire, or falling debris.",
      "Check responsiveness: tap the victim's shoulders firmly and shout loudly: 'Are you OK?'.",
      "Call for help: immediately dial 112 (or 108) and instruct a bystander to bring an Automated External Defibrillator (AED) if available.",
      "Check breathing: look at the victim's chest for no more than 10 seconds for normal breathing or gasping.",
      "Hand placement: place the heel of one hand in the center of the victim's chest (lower half of sternum), and interlock your other hand on top.",
      "Perform high-quality compressions: push hard and fast at a rate of 100 to 120 compressions per minute (to the beat of 'Stayin' Alive'), at least 5 cm (2 inches) deep.",
      "Allow full chest recoil: let the chest rise completely between each compression without lifting your hands off.",
      "Continue uninterrupted compressions until emergency medical personnel arrive, an AED is ready, or the victim shows signs of life."
    ],
    dos: [
      "DO push hard and fast in the center of the chest.",
      "DO switch rescuers every 2 minutes if tired to maintain effective compression depth.",
      "DO use an AED immediately if one is accessible."
    ],
    donts: [
      "DON'T interrupt compressions for more than 10 seconds.",
      "DON'T lean continuously on the chest; allow complete chest recoil.",
      "DON'T perform CPR on a conscious person who is breathing normally."
    ]
  },
  {
    id: "choking",
    name: "Choking (Heimlich Maneuver)",
    icon: "🗣️",
    urgency: "CRITICAL",
    summary: "Acute obstruction of the airway by a foreign body, preventing oxygen from reaching the lungs.",
    video: {
      title: "Choking Rescue: Abdominal Thrusts & Back Blows Guide",
      youtubeId: ""
    },
    steps: [
      "Identify severe airway obstruction: victim cannot speak, cough forcefully, or breathe, and may clutch their throat with both hands (universal sign).",
      "Stand behind the victim and wrap your arms around their waist.",
      "Make a fist with one hand and place the thumb side just above the person's navel, well below the breastbone.",
      "Grasp your fist with your other hand.",
      "Deliver quick, upward and inward abdominal thrusts into the abdomen.",
      "Repeat thrusts until the lodged object is expelled or the person becomes unresponsive.",
      "If the victim becomes unconscious, lower them gently to the floor, call 112, and start CPR compressions. Inspect the mouth for the object before rescue breaths."
    ],
    dos: [
      "DO encourage coughing if the person can still speak or cough weakly.",
      "DO deliver distinct, forceful upward thrusts.",
      "DO adapt for pregnant women or obese persons by giving chest thrusts on the center of the breastbone."
    ],
    donts: [
      "DON'T perform blind finger sweeps in the mouth (you might push the object deeper).",
      "DON'T deliver abdominal thrusts to infants under 1 year (use 5 back blows and 5 chest thrusts instead).",
      "DON'T slap a person on the back while they are standing upright, as gravity can lodge the object deeper."
    ]
  },
  {
    id: "bleeding",
    name: "Severe Bleeding & Hemorrhage",
    icon: "🩸",
    urgency: "CRITICAL",
    summary: "Rapid uncontrolled blood loss from damaged arteries or veins, which can cause hypovolemic shock within minutes.",
    video: {
      title: "Stop the Bleed: Direct Pressure, Wound Packing & Tourniquets",
      youtubeId: ""
    },
    steps: [
      "Ensure personal safety: put on disposable nitrile/latex gloves if available.",
      "Expose the wound: cut or remove clothing to inspect the exact origin of bleeding.",
      "Apply direct pressure: place sterile gauze or a clean cloth directly over the bleeding site and press firmly with both hands.",
      "Maintain continuous pressure: press relentlessly without lifting the dressing to check the wound.",
      "Apply pressure bandage: wrap an elastic or roller bandage snugly over the dressing to maintain pressure.",
      "Elevate if possible: if there is no suspected fracture, elevate the injured limb above heart level.",
      "Use a tourniquet for severe limb bleeding: if blood is spurting and direct pressure fails, apply a commercial or improvised tourniquet 5–7 cm above the wound (never over a joint). Tighten until bleeding stops, and mark the exact application time on the patient's forehead."
    ],
    dos: [
      "DO keep continuous firm pressure for at least 10–15 minutes.",
      "DO add more gauze layers on top if blood soaks through; never remove the bottom clot-forming layer.",
      "DO keep the patient calm, lying down, and covered with a blanket to treat for shock."
    ],
    donts: [
      "DON'T loosen or remove a tourniquet once applied; only hospital surgeons should remove it.",
      "DON'T remove deeply embedded objects (such as glass, knives, or rebar); stabilize them in place with donut bandages.",
      "DON'T use thin wire, string, or shoelaces as improvised tourniquets as they slice tissue."
    ]
  },
  {
    id: "burns",
    name: "Burns (Thermal & Chemical)",
    icon: "🩹",
    urgency: "URGENT",
    summary: "Tissue damage caused by heat, radiation, electricity, or chemicals. Proper cooling prevents deeper tissue necrosis.",
    video: {
      title: "Burn First Aid: Cooling, Assessment & Safe Dressing",
      youtubeId: ""
    },
    steps: [
      "Remove source of burn: extinguish flames or safely disconnect the electrical source.",
      "Cool immediately with cool running water (NOT ice) for at least 10 to 20 minutes.",
      "Remove restrictive items: gently remove rings, bracelets, watches, and tight clothing near the burned area before swelling starts.",
      "Protect the burn: cover loosely with a sterile, non-adherent dressing or clean plastic cling wrap.",
      "Keep patient warm: cooling large body surface areas can cause hypothermia; cover uninjured areas with a warm blanket.",
      "For chemical burns: brush off dry powder chemicals first, then flush continuously with copious amounts of water for 20+ minutes.",
      "Seek emergency hospital treatment immediately for burns larger than the patient's palm, on the face, hands, joints, or groin, or burns that appear white/charred (3rd degree)."
    ],
    dos: [
      "DO use clean, cool tap or bottled water (15–25°C) to cool the burn.",
      "DO cover the burn loosely with clean plastic wrap or non-stick sterile gauze.",
      "DO elevate burned limbs above heart level to minimize edema/swelling."
    ],
    donts: [
      "DON'T apply ice or ice-cold water, which damages microcirculation and worsens tissue death.",
      "DON'T apply butter, toothpaste, oil, turmeric, or flour (they trap heat and introduce severe infections).",
      "DON'T pop blisters; intact skin is the body's sterile barrier against bacterial infection.",
      "DON'T peel away clothing that has melted and stuck to burned flesh."
    ]
  },
  {
    id: "fracture",
    name: "Fractures & Dislocated Bones",
    icon: "🦴",
    urgency: "URGENT",
    summary: "Breaks or cracks in bone structures caused by impact, falls, or structural collapse during natural disasters.",
    video: {
      title: "Emergency Splinting & Immobilization of Fractures",
      youtubeId: ""
    },
    steps: [
      "Immobilize the injured area immediately: keep the patient still and support the limb in the position found.",
      "Control any open bleeding first: for open (compound) fractures, dress the wound with sterile gauze without pressing directly on the protruding bone.",
      "Check circulation: check for pulse, warmth, and sensation below the injury site before and after splinting.",
      "Apply a rigid splint: use a cardboard piece, rolled magazines, wooden planks, or SAM splint extending past the joints both above and below the fracture.",
      "Secure the splint with cloth strips or triangular bandages snug enough to immobilize, but not tight enough to cut off circulation.",
      "Apply cold packs wrapped in a towel for 15-20 minutes at a time to reduce swelling.",
      "Transport the patient safely to an orthopedic or trauma medical center."
    ],
    dos: [
      "DO immobilize the joint above and the joint below the fractured bone.",
      "DO pad rigid splints with soft cloth to prevent pressure sores.",
      "DO monitor distal fingers/toes regularly for warmth, capillary refill, and pulse."
    ],
    donts: [
      "DON'T attempt to push protruding bone fragments back into the skin.",
      "DON'T try to straighten, realign, or manipulate a deformed limb.",
      "DON'T allow the injured person to walk or bear weight on an injured leg or pelvis."
    ]
  },
  {
    id: "snake_bite",
    name: "Snake Bite",
    icon: "🐍",
    urgency: "CRITICAL",
    summary: "Envenomation from venomous snake species (e.g., Russell's Viper, Cobra, Krait) prevalent in disaster-affected flood and debris areas.",
    video: {
      title: "Snakebite First Aid: Modern Protocols & Anti-Venom Realities",
      youtubeId: ""
    },
    steps: [
      "Move safely away from the snake: do not attempt to capture or kill it, but note its color and head shape if safely visible.",
      "Reassure the victim: keep them completely calm and physically still. Rapid heartbeat accelerates venom circulation through lymphatics.",
      "Immobilize the bitten limb: keep the limb at or slightly below the level of the heart.",
      "Remove jewelry and constrictive clothing: take off rings, anklets, bracelets, and shoes immediately before severe edema develops.",
      "Clean the bite area gently with water and cover with a sterile, loose dressing.",
      "Transport to the nearest hospital equipped with Polyvalent Anti-Snake Venom (ASV) without delay."
    ],
    dos: [
      "DO immobilize the limb with a splint, keeping the victim lying down.",
      "DO arrange immediate motorized transport to an ASV-stocked hospital.",
      "DO monitor breathing; prepare to deliver rescue breaths if respiratory paralysis occurs."
    ],
    donts: [
      "DON'T cut the wound or attempt to suck out the venom with your mouth or suction devices.",
      "DON'T apply an arterial tourniquet (this causes localized tissue gangrene and limb amputation).",
      "DON'T apply ice, potassium permanganate, electric shocks, or herbal pastes.",
      "DON'T give the victim alcohol, sedatives, aspirin, or caffeinated beverages."
    ]
  },
  {
    id: "heat_stroke",
    name: "Heat Stroke & Heat Exhaustion",
    icon: "🥵",
    urgency: "CRITICAL",
    summary: "Life-threatening failure of the body's thermoregulatory system where core temperature exceeds 40°C (104°F).",
    video: {
      title: "Treating Heat Stroke vs Heat Exhaustion First Aid",
      youtubeId: ""
    },
    steps: [
      "Differentiate: Heat exhaustion involves heavy sweating and pale clammy skin; Heat stroke features high core temperature, confusion, hot/dry/flushed skin, and potential coma.",
      "Move the victim immediately to a cool, shaded, or air-conditioned environment.",
      "Call emergency medical services (112 / 108) immediately for suspected heat stroke.",
      "Cool aggressively: immerse the patient up to the neck in cool water if possible, or spray with cold water and fan vigorously.",
      "Apply ice packs or cold wet towels to areas with high blood flow: armpits, groin, neck, and behind the knees.",
      "Elevate feet slightly if conscious and experiencing heat exhaustion.",
      "Provide sips of cool water or electrolyte drink ONLY if the person is fully alert and not vomiting."
    ],
    dos: [
      "DO initiate aggressive rapid cooling immediately; minutes matter to protect brain tissue.",
      "DO remove heavy or restrictive outer clothing.",
      "DO place an unconscious victim in the recovery position while awaiting the ambulance."
    ],
    donts: [
      "DON'T give oral fluids to an unconscious, disoriented, or seizing patient (risk of aspiration).",
      "DON'T administer paracetamol or aspirin (they do not lower environmental heat stroke temperature and can harm the liver).",
      "DON'T leave the patient unattended while cooling."
    ]
  },
  {
    id: "hypothermia",
    name: "Hypothermia & Cold Shock",
    icon: "🥶",
    urgency: "URGENT",
    summary: "Dangerous drop in core body temperature below 35°C (95°F) caused by prolonged exposure to cold weather or cold water immersion.",
    video: {
      title: "Hypothermia Recognition & Safe Gradual Rewarming",
      youtubeId: ""
    },
    steps: [
      "Move the person out of the cold, wind, and rain into a warm shelter.",
      "Gently remove wet clothing and pat the skin dry.",
      "Protect against ground cold: place blankets, sleeping pads, or cardboard beneath the person.",
      "Rewarm gradually: wrap the person in multiple layers of dry blankets, sleeping bags, or thermal space blankets, covering the head and leaving only the face exposed.",
      "Apply warm, dry compresses to the center of the body (chest, neck, groin); never directly to arms or legs.",
      "If the victim is fully alert and can swallow, provide warm, sweetened, non-caffeinated liquids (warm broth, sweet tea).",
      "Monitor vital signs and be prepared to initiate CPR if pulse or breathing stops."
    ],
    dos: [
      "DO handle the victim extremely gently; rough movements can trigger fatal cardiac ventricular fibrillation.",
      "DO warm the core first (trunk, neck, groin) before the extremities.",
      "DO insulate the patient thoroughly from cold ground surfaces."
    ],
    donts: [
      "DON'T apply direct intense heat (radiators, boiling water bottles, or hot baths) as this causes severe skin burns and shock.",
      "DON'T rub or massage the victim's frozen hands, feet, or limbs.",
      "DON'T give alcoholic drinks or tobacco (alcohol dilates blood vessels and accelerates core heat loss)."
    ]
  },
  {
    id: "drowning",
    name: "Drowning & Submersion Rescue",
    icon: "🏊",
    urgency: "CRITICAL",
    summary: "Respiratory impairment resulting from submersion or immersion in liquid, commonly encountered in flood events.",
    video: {
      title: "Water Rescue First Aid: Drowning Resuscitation Protocol",
      youtubeId: ""
    },
    steps: [
      "Rescue safely: remember 'Reach, Throw, Row, Go'. Do not enter deep water unless trained; use a pole, rope, or flotation ring.",
      "Get the victim onto dry ground or a stable boat deck as quickly as possible.",
      "Check responsiveness and breathing: place the victim on their back on a flat surface.",
      "If not breathing normally, start rescue breathing immediately: open airway, pinch nose, and deliver 2 to 5 initial rescue breaths.",
      "If the person remains unresponsive and without normal breathing, begin cycles of 30 chest compressions followed by 2 rescue breaths.",
      "If the person vomits water, turn them onto their side (recovery position) to clear airway, then resume CPR.",
      "Even if revived quickly, transport all drowning victims to hospital due to the lethal risk of delayed secondary drowning (pulmonary edema)."
    ],
    dos: [
      "DO prioritize rescue breaths early in drowning victims since hypoxia is the primary cause of cardiac arrest.",
      "DO remove wet clothes and keep the person warm to prevent hypothermia.",
      "DO have all near-drowning victims medically evaluated, even if they appear recovered."
    ],
    donts: [
      "DON'T attempt the Heimlich maneuver to 'drain water from lungs' (this delays CPR and increases vomiting aspiration).",
      "DON'T put yourself in danger in turbulent flood currents without personal flotation gear."
    ]
  },
  {
    id: "electric_shock",
    name: "Electric Shock & Lightning Strike",
    icon: "⚡",
    urgency: "CRITICAL",
    summary: "Injuries caused by contact with electrical currents from severed flood lines, damaged home circuits, or lightning discharges.",
    video: {
      title: "Electrical Injury First Aid & High-Voltage Scene Safety",
      youtubeId: ""
    },
    steps: [
      "DO NOT touch the victim while they are still in contact with the electrical current.",
      "Turn off power supply immediately at the main fuse box or breaker switch.",
      "If power cannot be shut off, use a dry, non-conductive object (dry wooden broom handle, dry PVC pipe, dry rope) to push the wire away.",
      "Stand on a dry insulating surface (rubber mat, dry cardboard, thick dry phonebook) during rescue.",
      "Check responsiveness and breathing once contact is broken; begin CPR immediately if in cardiac arrest.",
      "Check for two burn wounds: electrical entry point and exit point (where current passed to ground).",
      "Cover burns with sterile dry dressings and treat for shock."
    ],
    dos: [
      "DO ensure the source is completely powered off before physically touching the victim.",
      "DO call emergency medical services immediately for all electrical shocks.",
      "DO assume high-voltage lines (over 1000V) have an energized radius of at least 10 meters."
    ],
    donts: [
      "DON'T approach a downed outdoor power line; keep at least 10 meters (33 feet) away.",
      "DON'T use anything damp or metallic to separate the victim from the live conductor.",
      "DON'T ignore electrical injuries even if skin burns seem minimal (internal organ damage may exist)."
    ]
  },
  {
    id: "fainting",
    name: "Fainting (Syncope)",
    icon: "😵",
    urgency: "PRIORITY",
    summary: "Temporary loss of consciousness caused by a momentary drop in blood flow to the brain, triggered by dehydration, heat, or stress.",
    video: {
      title: "Fainting First Aid: Recognition, Recovery Position & Causes",
      youtubeId: ""
    },
    steps: [
      "If someone feels dizzy or faint, have them sit down and place their head between their knees, or lie down immediately.",
      "If the person has already fainted, lay them flat on their back.",
      "Elevate their legs approximately 30 cm (12 inches) above heart level to assist venous return blood flow to the brain.",
      "Loosen restrictive clothing around the neck, collar, chest, and waist.",
      "Ensure adequate fresh air ventilation; ask crowds of bystanders to step back.",
      "Check breathing and pulse; consciousness should return within 1 to 2 minutes.",
      "Place in the recovery position (on their side) if breathing normally but not waking quickly, or if vomiting."
    ],
    dos: [
      "DO elevate the feet 30 cm to restore cerebral blood perfusion.",
      "DO keep the person lying down for at least 10–15 minutes after regaining consciousness.",
      "DO call 112 if the person doesn't wake within 2 minutes, hit their head during the fall, or has chest pain."
    ],
    donts: [
      "DON'T allow the person to get up too quickly, which will trigger immediate relapse fainting.",
      "DON'T splash water on their face or slap their cheeks.",
      "DON'T give smelling salts or force oral liquids until fully alert."
    ]
  },
  {
    id: "wound_dressing",
    name: "Wound Dressing & Bandaging",
    icon: "🩹",
    urgency: "PRIORITY",
    summary: "Proper cleansing, disinfection, and dressing of lacerations, punctures, and abrasions to prevent systemic tetanus and sepsis.",
    video: {
      title: "Wound Care in Emergencies: Cleaning, Tetanus Awareness & Dressing",
      youtubeId: ""
    },
    steps: [
      "Wash your hands thoroughly with soap and clean water or use an alcohol hand rub; wear clean gloves.",
      "Stop any minor active bleeding by pressing gently with a clean cloth or sterile gauze pad.",
      "Irrigate the wound thoroughly with clean running water or normal saline for 5 minutes to flush out soil, gravel, and bacteria.",
      "Clean skin around the wound with mild soap and water (avoid pouring harsh hydrogen peroxide or iodine directly into deep wounds).",
      "Apply a thin layer of antibacterial ointment or petroleum jelly to keep the wound moist and aid healing.",
      "Cover with a sterile gauze pad or adhesive bandage, securing edges with medical paper tape or roller wrap.",
      "Change dressings daily or whenever wet or dirty, and verify tetanus vaccination status (booster recommended within 48 hours for dirty wounds)."
    ],
    dos: [
      "DO irrigate copiously with clean drinking water or sterile saline to remove particulate debris.",
      "DO change dressings regularly and watch for signs of infection (redness, throbbing, warmth, yellow pus).",
      "DO consult a doctor if the wound is deeper than 6 mm, gaping, caused by rusted metal or animal bites."
    ],
    donts: [
      "DON'T blow air on the wound (human saliva contains millions of virulent oral bacteria).",
      "DON'T rub raw cotton wool directly into an open wound (fibers adhere and breed infection).",
      "DON'T neglect a tetanus toxoid booster if more than 5-10 years have elapsed since your last dose."
    ]
  }
];

// ==========================================
// 4. EMERGENCY HELPLINES (INDIA)
// ==========================================
const EMERGENCY_HELPLINES = [
  {
    title: "National Emergency Number",
    number: "112",
    dialNumber: "112",
    badge: "All-in-One 24x7",
    category: "Unified Emergency",
    description: "Single unified emergency number across all Indian States and Union Territories for Police, Fire, and Ambulance (ERSS)."
  },
  {
    title: "Police Control Room",
    number: "100",
    dialNumber: "100",
    badge: "Law & Order",
    category: "Police",
    description: "Immediate police assistance for law enforcement, crime prevention, and community crowd safety."
  },
  {
    title: "Fire & Rescue Service",
    number: "101",
    dialNumber: "101",
    badge: "Fire & Collapse",
    category: "Fire",
    description: "Emergency fire response, building collapse search & rescue, gas leak mitigation, and hazardous containment."
  },
  {
    title: "Emergency Medical & Ambulance",
    number: "108 / 102",
    dialNumber: "108",
    badge: "Life Support",
    category: "Medical",
    description: "Toll-free 24x7 ambulance dispatch for critical trauma, cardiac arrest, accidents, and maternal emergency transport (102)."
  },
  {
    title: "State Disaster Management (SDMA)",
    number: "1070",
    dialNumber: "1070",
    badge: "State Level",
    category: "Disaster Control",
    description: "State Emergency Operation Centre (SEOC) for district disaster alerts, relief coordination, and flood/cyclone warnings."
  },
  {
    title: "District Disaster Control Room",
    number: "1077",
    dialNumber: "1077",
    badge: "District DDMA",
    category: "Disaster Control",
    description: "District Collectorate emergency cell for local evacuation centers, waterlogging relief, and local rescue operations."
  },
  {
    title: "National Disaster Management (NDMA)",
    number: "1078",
    dialNumber: "1078",
    badge: "National NDMA",
    category: "Disaster Control",
    description: "National emergency helpline and apex body guidance for major disasters, alerts, and civil response directives."
  },
  {
    title: "NDRF HQ Control Room",
    number: "011-24363260",
    dialNumber: "+911124363260",
    badge: "Rescue Task Force",
    category: "Specialized Rescue",
    description: "National Disaster Response Force round-the-clock operations center for multi-hazard disaster rescue deployment."
  },
  {
    title: "Women's Emergency Helpline",
    number: "1091",
    dialNumber: "1091",
    badge: "Women Safety",
    category: "Social Safety",
    description: "Dedicated helpline for women in distress, harassment situations, and shelter emergencies during displacement."
  },
  {
    title: "Childline Emergency Helpline",
    number: "1098",
    dialNumber: "1098",
    badge: "Child Protection",
    category: "Child Safety",
    description: "Nationwide 24x7 free emergency phone service for children in need of aid, tracing lost minors, and protection."
  }
];

// ==========================================
// 5. OFFICIAL DISASTER MANAGEMENT PORTALS
// ==========================================
const OFFICIAL_PORTALS = [
  {
    name: "NDMA SACHET",
    agency: "National Disaster Management Authority (India)",
    url: "https://sachet.ndma.gov.in/",
    description: "Official Integrated Early Warning Alert Portal of India"
  },
  {
    name: "IMD Mausam",
    agency: "India Meteorological Department (Govt of India)",
    url: "https://mausam.imd.gov.in/",
    description: "Official Weather, Cyclone, Rain & Heatwave Warnings"
  },
  {
    name: "USGS Earthquakes",
    agency: "United States Geological Survey",
    url: "https://earthquake.usgs.gov/",
    description: "Global Real-Time Seismic Activity and Earthquake Catalog"
  },
  {
    name: "GDACS Alerts",
    agency: "UN & European Commission",
    url: "https://www.gdacs.org/",
    description: "Global Disaster Alert & Coordination System Multi-Hazard Warnings"
  },
  {
    name: "NASA EONET",
    agency: "NASA Earth Observatory",
    url: "https://eonet.gsfc.nasa.gov/",
    description: "Earth Observatory Natural Event Tracker"
  }
];

// ==========================================
// 6. REALISTIC OFFLINE / CACHE SAMPLE DATA
// Ensures website renders perfectly even without an active internet connection.
// ==========================================
const OFFLINE_SAMPLE_DATA = {
  weather: {
    latitude: 28.61,
    longitude: 77.20,
    city: "New Delhi (Offline Fallback)",
    district: "New Delhi",
    state: "Delhi",
    current: {
      temperature_2m: 29.4,
      relative_humidity_2m: 54,
      apparent_temperature: 30.8,
      precipitation: 0.0,
      weather_code: 1, // Mainly Clear
      wind_speed_10m: 14.2
    },
    daily: {
      time: ["Day 1", "Day 2", "Day 3", "Day 4", "Day 5", "Day 6", "Day 7"],
      weather_code: [1, 2, 61, 95, 63, 2, 0],
      temperature_2m_max: [33, 31, 27, 25, 28, 32, 34],
      temperature_2m_min: [22, 21, 19, 18, 20, 22, 23],
      precipitation_sum: [0.0, 1.2, 24.5, 58.0, 12.0, 0.0, 0.0],
      precipitation_probability_max: [10, 35, 80, 95, 60, 15, 5],
      wind_speed_10m_max: [16, 22, 38, 54, 30, 18, 14]
    }
  },
  alerts: [
    {
      id: "usgs_sample_1",
      title: "M 4.5 Earthquake - 62 km NE of Joshimath, Uttarakhand",
      type: "earthquake",
      category: "Seismic",
      severity: "orange",
      source: "USGS Earthquakes",
      time: "2 hours ago",
      timestamp: Date.now() - 2 * 3600 * 1000,
      lat: 30.75,
      lon: 79.95,
      distanceKm: 285,
      description: "Moderate tectonic tremor registered at 10.0 km focal depth. Tremors felt across higher Garhwal belt.",
      url: "https://earthquake.usgs.gov/"
    },
    {
      id: "nasa_sample_2",
      title: "Severe Tropical Depression - Bay of Bengal Basin",
      type: "storm",
      category: "Severe Weather",
      severity: "red",
      source: "NASA EONET v3",
      time: "5 hours ago",
      timestamp: Date.now() - 5 * 3600 * 1000,
      lat: 18.2,
      lon: 86.4,
      distanceKm: 890,
      description: "Intensifying cyclonic storm producing heavy coastal swells, sustained winds at 85 km/h, and torrential rainfall bands.",
      url: "https://eonet.gsfc.nasa.gov/"
    },
    {
      id: "weather_sample_3",
      title: "Severe Weather Warning: Flash Flood & Heavy Thunderstorms (>50mm)",
      type: "flood",
      category: "Hydro-Meteorological",
      severity: "red",
      source: "Open-Meteo Weather Warning",
      time: "Computed Forecast",
      timestamp: Date.now() - 30 * 60 * 1000,
      lat: 28.61,
      lon: 77.20,
      distanceKm: 0,
      description: "Forecast model indicates intense convective thunderstorms producing over 50mm accumulated precipitation and localized waterlogging.",
      url: "https://open-meteo.com/"
    },
    {
      id: "gdacs_sample_4",
      title: "Drought & Water Stress Alert - Semi-Arid Deccan Plateau",
      type: "drought",
      category: "Climatological",
      severity: "yellow",
      source: "GDACS Global System",
      time: "1 day ago",
      timestamp: Date.now() - 24 * 3600 * 1000,
      lat: 16.5,
      lon: 76.8,
      distanceKm: 1120,
      description: "Prolonged rainfall deficit resulting in reduced reservoir storage and significant soil moisture degradation.",
      url: "https://www.gdacs.org/"
    },
    {
      id: "nasa_sample_5",
      title: "Similipal Forest Fire Cluster - Mayurbhanj",
      type: "fire",
      category: "Wildfire",
      severity: "orange",
      source: "NASA EONET v3",
      time: "1 day ago",
      timestamp: Date.now() - 26 * 3600 * 1000,
      lat: 21.8,
      lon: 86.3,
      distanceKm: 980,
      description: "Thermal anomaly detected by MODIS/VIIRS satellite imagery across deciduous forest fringe.",
      url: "https://eonet.gsfc.nasa.gov/"
    }
  ],
  aqi: {
    consensusAqi: 138,
    dominantPol: "PM2.5",
    agreementText: "Offline Sample Data (No live AQI feed)",
    pollutants: {
      pm2_5: 50.4,
      pm10: 92.0,
      o3: 44.0,
      no2: 36.2,
      so2: 11.5,
      co: 680.0
    },
    sources: [
      {
        id: "openmeteo",
        name: "Open-Meteo CAMS",
        status: "offline",
        aqi: 138,
        detail: "Offline sample fallback"
      }
    ]
  }
};
