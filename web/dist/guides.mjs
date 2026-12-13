import {PLACES} from "./catalog.mjs";

// Each pair is a starting suggestion for one day. Coordinates are approximate.
const guides = {
  Paris: [
    ["Eiffel Tower",48.8584,2.2945],["Champ de Mars",48.8556,2.2986,"Park"],
    ["Louvre Museum",48.8606,2.3376,"Museum"],["Tuileries Garden",48.8635,2.3275,"Park"],
    ["Notre-Dame de Paris",48.853,2.3499],["Sainte-Chapelle",48.8554,2.345],
    ["Musée d’Orsay",48.86,2.3266,"Museum"],["Luxembourg Gardens",48.8462,2.3372,"Park"],
    ["Café de Flore",48.8541,2.3325,"Café"],["Le Procope",48.8528,2.3386,"Restaurant"],
    ["Arc de Triomphe",48.8738,2.295],["Sacré-Cœur",48.8867,2.3431]
  ],
  Kyoto: [
    ["Kiyomizu-dera",34.9949,135.785],["Yasaka Shrine",35.0037,135.7785],
    ["Nijō Castle",35.0142,135.7482],["Nishiki Market",35.005,135.7648,"Market"],
    ["Fushimi Inari Taisha",34.9671,135.7727],["Tōfuku-ji",34.9767,135.7736],
    ["Arashiyama Bamboo Grove",35.017,135.6713,"Park"],["Tenryū-ji",35.0157,135.6738],
    ["Honke Owariya",35.0132,135.7586,"Restaurant"],["Kinkaku-ji",35.0394,135.7292]
  ],
  London: [
    ["Westminster Abbey",51.4993,-0.1273],["London Eye",51.5033,-0.1196],
    ["Tower of London",51.5081,-0.0759],["Tower Bridge",51.5055,-0.0754],
    ["British Museum",51.5194,-0.127,"Museum"],["Covent Garden",51.5117,-0.123,"Market"],
    ["Hyde Park",51.5073,-0.1657,"Park"],["Victoria and Albert Museum",51.4966,-0.1722,"Museum"],
    ["Borough Market",51.5055,-0.091,"Market"],["Dishoom Covent Garden",51.5125,-0.1273,"Restaurant"]
  ],
  "New York": [
    ["The Metropolitan Museum of Art",40.7794,-73.9631,"Museum"],["Central Park",40.7812,-73.9665,"Park"],
    ["Brooklyn Bridge",40.7061,-73.9969],["Brooklyn Bridge Park",40.7024,-73.9964,"Park"],
    ["Empire State Building",40.7484,-73.9857],["Bryant Park",40.7536,-73.9836,"Park"],
    ["Times Square",40.758,-73.9855],["The High Line",40.748,-74.0048,"Park"],
    ["Katz’s Delicatessen",40.7223,-73.9874,"Restaurant"],["Chelsea Market",40.7424,-74.0061,"Market"],
    ["Statue of Liberty",40.6892,-74.0445],["The Museum of Modern Art",40.7614,-73.9776,"Museum"]
  ],
  Tokyo: [
    ["Sensō-ji",35.7148,139.7967],["Tokyo Skytree",35.7101,139.8107],
    ["Meiji Shrine",35.6764,139.6993],["Shibuya Crossing",35.6595,139.7005],
    ["Ueno Park",35.7156,139.7745,"Park"],["Tokyo National Museum",35.7188,139.7765,"Museum"],
    ["Tsukiji Outer Market",35.6655,139.7707,"Market"],["Tokyo Tower",35.6586,139.7454],
    ["Shinjuku Gyoen",35.6852,139.71,"Park"],["Ichiran Shibuya",35.6614,139.7006,"Restaurant"]
  ],
  Zürich: [
    ["Lindenhof",47.373,8.5413,"Park"],["Grossmünster",47.3701,8.544],
    ["Swiss National Museum",47.3791,8.5405,"Museum"],["Kunsthaus Zürich",47.3701,8.548],
    ["Fraumünster",47.3698,8.5414],["Zürich Opera House",47.3651,8.5464],
    ["Zeughauskeller",47.3698,8.5395,"Restaurant"],["Bürkliplatz",47.3669,8.5413]
  ],
  Rome: [
    ["Colosseum",41.8902,12.4922],["Roman Forum",41.8925,12.4853],
    ["Pantheon",41.8986,12.4769],["Trevi Fountain",41.9009,12.4833],
    ["St. Peter’s Basilica",41.9022,12.4539],["Castel Sant’Angelo",41.9031,12.4663],
    ["Villa Borghese",41.9142,12.4923,"Park"],["Roscioli",41.8945,12.4743,"Restaurant"]
  ],
  Barcelona: [
    ["Sagrada Família",41.4036,2.1744],["Hospital de Sant Pau",41.412,2.1744],
    ["Casa Batlló",41.3916,2.1649],["La Pedrera",41.3954,2.1619],
    ["Park Güell",41.4145,2.1527,"Park"],["La Boqueria",41.3817,2.1716,"Market"],
    ["Picasso Museum",41.3851,2.1809,"Museum"],["El Xampanyet",41.3845,2.1815,"Restaurant"]
  ],
  "San Francisco": [
    ["Ferry Building",37.7955,-122.3937,"Market"],["Coit Tower",37.8024,-122.4058],
    ["Golden Gate Bridge",37.8199,-122.4783],["Palace of Fine Arts",37.8029,-122.4484],
    ["Japanese Tea Garden",37.77,-122.47,"Park"],["de Young Museum",37.7715,-122.4687,"Museum"],
    ["Tartine Bakery",37.7614,-122.4241,"Café"],["Dolores Park",37.7596,-122.427,"Park"]
  ],
  Boston: [
    ["Boston Common",42.3552,-71.0655,"Park"],["Boston Public Garden",42.3541,-71.0705,"Park"],
    ["Faneuil Hall",42.36,-71.0562],["Quincy Market",42.3602,-71.0545,"Market"],
    ["Museum of Fine Arts",42.3394,-71.0942,"Museum"],["Isabella Stewart Gardner Museum",42.3386,-71.0995,"Museum"],
    ["Union Oyster House",42.3612,-71.057,"Restaurant"],["Mike’s Pastry",42.3642,-71.0542,"Café"],
    ...PLACES.map(p=>[p.name,...p.coords,p.tags.includes("nature")?"Park":"Sight"])
  ],
  Dubai: [
    ["Burj Khalifa",25.1972,55.2744],["Dubai Mall",25.1975,55.2796,"Shopping"],
    ["Dubai Frame",25.2355,55.3003],["Zabeel Park",25.234,55.298,"Park"],
    ["Dubai Gold Souk",25.2702,55.2985,"Market"],["Al Fahidi Historical Neighbourhood",25.2636,55.2998],
    ["Arabian Tea House",25.2631,55.2994,"Restaurant"]
  ],
  Singapore: [
    ["Gardens by the Bay",1.2816,103.8636,"Park"],["ArtScience Museum",1.2863,103.8593,"Museum"],
    ["Merlion Park",1.2868,103.8545,"Park"],["National Gallery Singapore",1.29,103.8518,"Museum"],
    ["Singapore Botanic Gardens",1.3138,103.8159,"Park"],["Maxwell Food Centre",1.2804,103.8449,"Market"],
    ["Lau Pa Sat",1.2807,103.8505,"Market"]
  ],
  Amsterdam: [
    ["Rijksmuseum",52.36,4.8852,"Museum"],["Van Gogh Museum",52.3584,4.8811,"Museum"],
    ["Anne Frank House",52.3752,4.884],["Dam Square",52.3731,4.8936],
    ["Vondelpark",52.358,4.8686,"Park"],["Albert Cuyp Market",52.3559,4.8924,"Market"]
  ],
  Seattle: [
    ["Pike Place Market",47.6096,-122.3425,"Market"],["Seattle Aquarium",47.6074,-122.343],
    ["Space Needle",47.6205,-122.3493],["Chihuly Garden and Glass",47.6206,-122.3505,"Museum"],
    ["Museum of Pop Culture",47.6215,-122.3481,"Museum"],["Kerry Park",47.6295,-122.3599,"Park"]
  ],
  Bengaluru: [
    ["Cubbon Park",12.9763,77.5929,"Park"],["Vidhana Soudha",12.9797,77.5907],
    ["Lalbagh Botanical Garden",12.9507,77.5848,"Park"],["Mavalli Tiffin Rooms",12.9551,77.5855,"Restaurant"],
    ["Bangalore Palace",12.9988,77.5921],["National Gallery of Modern Art",12.9893,77.5885,"Museum"]
  ],
  Chennai: [
    ["Kapaleeshwarar Temple",13.0336,80.2699],["San Thome Basilica",13.0335,80.2786],
    ["Government Museum",13.0694,80.2575,"Museum"],["Marina Beach",13.05,80.2824,"Beach"],
    ["Fort St. George",13.0796,80.2874],["Semmozhi Poonga",13.0517,80.2518,"Park"]
  ],
  Hyderabad: [
    ["Charminar",17.3616,78.4747],["Chowmahalla Palace",17.3578,78.4717],
    ["Golconda Fort",17.3833,78.4011],["Qutb Shahi Tombs",17.395,78.3968],
    ["Salar Jung Museum",17.3714,78.4804,"Museum"],["Shadab Restaurant",17.3683,78.4751,"Restaurant"]
  ],
  Mumbai: [
    ["Gateway of India",18.922,72.8347],["Colaba Causeway",18.9154,72.8268,"Market"],
    ["Chhatrapati Shivaji Maharaj Terminus",18.94,72.8353],["Marine Drive",18.943,72.823],
    ["Elephanta Caves",18.9633,72.9315],["Leopold Cafe",18.9226,72.8317,"Café"]
  ],
  Delhi: [
    ["Red Fort",28.6562,77.241],["Chandni Chowk",28.6506,77.2303,"Market"],
    ["India Gate",28.6129,77.2295],["Humayun’s Tomb",28.5933,77.2507],
    ["Qutub Minar",28.5244,77.1855],["Lodhi Garden",28.5931,77.2197,"Park"]
  ],
  Bangkok: [
    ["Grand Palace",13.75,100.4913],["Wat Pho",13.7465,100.493],
    ["Wat Arun",13.7437,100.4889],["Pak Khlong Talat",13.7417,100.4966,"Market"],
    ["Lumphini Park",13.73,100.5418,"Park"],["Jim Thompson House",13.7494,100.5282,"Museum"]
  ]
};
guides["New Delhi"]=guides.Delhi;

export function cityGuide(location){
  const entries=guides[location?.name];
  if(!Array.isArray(entries))return [];
  // Don't associate guides with other towns of the same name.
  return entries.filter(([,lat,lng])=>Math.abs(lat-location.lat)<0.5&&Math.abs(lng-location.lng)<0.5)
    .map(([name,lat,lng,category="Sight"])=>({name,lat,lng,category}));
}
