export const INTERESTS = {
  history: "History", art: "Art & design", nature: "Green spaces",
  food: "Food & markets", architecture: "Architecture", water: "Waterfront"
};
export const AREAS = {
  downtown: { name: "Downtown", coords: [42.3555, -71.0603] },
  backbay: { name: "Back Bay", coords: [42.3498, -71.0780] },
  northend: { name: "North End", coords: [42.3636, -71.0536] },
  seaport: { name: "Seaport", coords: [42.3507, -71.0448] },
  fenway: { name: "Fenway", coords: [42.3443, -71.0958] },
  charlestown: { name: "Charlestown", coords: [42.3733, -71.0578] }
};
const parks = "https://friendsofthepublicgarden.org/our-parks/visit/hours-and-directions/";
const greenway = "https://www.rosekennedygreenway.org/map/";
const waterfront = "https://www.bostonharbornow.org/what-we-do/explore/harborwalk/";
const historic = "https://www.nps.gov/bost/planyourvisit/placestogo.htm";
const cityParks = "https://www.boston.gov/departments/parks-and-recreation/playgrounds-and-parks-boston";
const rows = [
  ["common","Boston Common","downtown",42.3552,-71.0655,60,0,["nature","history"],"Start near the Common’s paths and monuments, with plenty of room to pause.",parks],
  ["garden","Boston Public Garden","backbay",42.3541,-71.0705,55,0,["nature","water"],"Walk around the lagoon and find a bench beneath the trees.",parks],
  ["blackheritage","Beacon Hill heritage walk","downtown",42.3580,-71.0650,75,0,["history","architecture"],"Follow part of the Black Heritage Trail through Boston’s historic Black neighborhood.","https://www.nps.gov/boaf/planyourvisit/index.htm"],
  ["esplanade","Charles River Esplanade","backbay",42.3574,-71.0757,65,0,["water","nature"],"Follow a stretch of the Charles River paths with views across to Cambridge.","https://esplanade.org/know-before-you-go/"],
  ["mall","Commonwealth Avenue Mall","backbay",42.3511,-71.0774,45,0,["nature","architecture"],"Take an unhurried walk along the tree-lined avenue past Back Bay brownstones.","https://friendsofthepublicgarden.org/our-parks/the-mall/"],
  ["copley","Copley Square","backbay",42.3499,-71.0765,40,0,["architecture","history"],"Look up at the contrasting stone façades around Copley Square.",cityParks],
  ["library","Boston Public Library","backbay",42.3494,-71.0783,75,0,["architecture","art","history"],"Explore the Central Library at Copley Square and its McKim building.","https://www.bpl.org/locations/central/"],
  ["womenswalk","Back Bay women’s history walk","backbay",42.3521,-71.0732,65,0,["history","architecture"],"Explore a section of the Women’s Heritage Trail through Back Bay East.","https://www.bwht.org/explore/back-bay/east/"],
  ["publicmarket","Boston Public Market","northend",42.3610,-71.0578,50,0,["food"],"Browse New England producers inside the market. Purchases are optional.","https://bostonpublicmarket.org/visit/"],
  ["revere","Paul Revere House","northend",42.3637,-71.0537,50,6,["history","architecture"],"Visit the wooden house on North Square and its exhibits about the Revere family.","https://www.paulreverehouse.org/hours-prices/"],
  ["northpark","North End Parks","northend",42.3617,-71.0555,40,0,["nature","architecture"],"Find a quiet corner of the Greenway between the North End and downtown.",greenway],
  ["quincy","Quincy Market","downtown",42.3602,-71.0545,50,0,["food","architecture"],"Browse the market hall and its food stalls. Admission excludes anything you buy.","https://faneuilhallmarketplace.com/"],
  ["oldnorth","Old North Church exterior","northend",42.3663,-71.0545,30,0,["history","architecture"],"See the steeple and the streets around Old North. This stop stays outside.",historic],
  ["longwharf","Long Wharf Harborwalk","downtown",42.3600,-71.0493,50,0,["water","history"],"Walk the waterfront at Long Wharf and watch the boats in the harbor.",waterfront],
  ["columbus","Christopher Columbus Park","northend",42.3614,-71.0529,40,0,["nature","water"],"Take the harbor-side path and pause below the park’s long trellis.",cityParks],
  ["greenway","Dewey Square & the Greenway","downtown",42.3524,-71.0553,40,0,["art","nature"],"Look for public art along this downtown stretch of the Greenway.",greenway],
  ["chinatown","Chinatown Park","downtown",42.3510,-71.0590,40,0,["nature","architecture"],"Walk through the Greenway’s Chinatown Park beside the neighborhood gate.",greenway],
  ["fanpier","Fan Pier Harborwalk","seaport",42.3531,-71.0441,60,0,["water","architecture"],"Trace the harbor’s edge for a clear view back toward the downtown skyline.",waterfront],
  ["ica","Institute of Contemporary Art","seaport",42.3529,-71.0423,90,20,["art","water","architecture"],"Pair contemporary art galleries with a view across Boston Harbor.","https://www.icaboston.org/visit/"],
  ["channel","Fort Point Channel walk","seaport",42.3516,-71.0501,45,0,["water","history"],"See the bridges and brick waterfront buildings from the channel-side paths.",waterfront],
  ["mfa","Museum of Fine Arts","fenway",42.3394,-71.0942,110,30,["art","history"],"Choose a few galleries at the MFA and leave time for the works that catch your eye.","https://www.mfa.org/visit"],
  ["gardner","Isabella Stewart Gardner Museum","fenway",42.3386,-71.0995,95,25,["art","architecture","nature"],"Visit the courtyard and the galleries that surround it. Check timed ticket availability.","https://www.gardnermuseum.org/visit"],
  ["fens","Back Bay Fens","fenway",42.3427,-71.0955,60,0,["nature","water"],"Follow part of the Emerald Necklace around the Fens waterways.","https://www.emeraldnecklace.org/parks/back-bay-fens"],
  ["navyyard","Charlestown Navy Yard grounds","charlestown",42.3736,-71.0547,60,0,["history","water"],"Explore the shipyard waterfront outdoors. Ship tours have separate entry rules.",historic],
  ["bunker","Bunker Hill Monument grounds","charlestown",42.3763,-71.0612,45,0,["history","nature"],"Walk the monument grounds on Breed’s Hill. This stop excludes the tower climb.",historic]
];
export const PLACES = rows.map(([id,name,area,lat,lon,duration,cost,tags,description,url]) =>
  ({id,name,area,coords:[lat,lon],duration,cost,tags,description,url}));
export const BY_ID = Object.fromEntries(PLACES.map(place => [place.id, place]));
export const THEMES = [
  {id:"classic",name:"The Boston classic",image:"beacon-hill",alt:"Illustrated brick townhouses on a leafy Beacon Hill lane",days:3,pace:"balanced",area:"downtown",interests:["history","architecture","food"],picks:["blackheritage","revere","publicmarket","library","common"],desc:"Brick lanes, neighborhood markets, and a little history.",meta:"History & neighborhoods"},
  {id:"harbor",name:"Along the harbor",image:"harbor-walk",alt:"A sailboat on Boston Harbor beside the waterfront promenade",days:2,pace:"slow",area:"seaport",interests:["water","nature"],picks:["fanpier","longwharf","columbus","esplanade"],desc:"Waterfront walks and time to watch the boats go by.",meta:"Waterfront & parks"},
  {id:"art",name:"Art in the afternoon",image:"garden-courtyard",alt:"An illustrated sunlit courtyard with Venetian arches and ferns",days:2,pace:"balanced",area:"fenway",interests:["art","architecture","nature"],picks:["gardner","mfa","fens","library","ica"],desc:"Courtyard gardens, grand reading rooms, and galleries.",meta:"Art & architecture"}
];
const localNoon = value => new Date(value + "T12:00:00Z");
const observed = (date, month, week, wd) => date.getUTCMonth()+1===month && Math.floor((date.getUTCDate()-1)/7)+1===week && date.getUTCDay()===wd;

// Bounds cover the published regular daytime schedule. Other venues have no verified window.
export function hours(id, iso) {
  const date=localNoon(iso), weekday=date.getUTCDay(), month=date.getUTCMonth()+1;
  const md=iso.slice(5), thanksgiving=observed(date,11,4,4);
  const holiday=["01-01","12-25"].includes(md) || thanksgiving;
  if (["mfa","gardner","ica","revere","library"].includes(id) && holiday) return [];
  if (id==="mfa") return weekday===2 || md==="07-04" || observed(date,4,3,1) ? [] : [600,[4,5].includes(weekday)?1320:1020];
  if (id==="gardner") return weekday===2 || md==="07-04" || observed(date,4,3,1) ? [] : [[0,6].includes(weekday)?600:660,weekday===4?1260:1020];
  if (id==="ica") return weekday===1 ? [] : [600,weekday===4?1260:1020];
  if (id==="revere") return (weekday===1 && month<=3) || md==="12-24" ? [] : [600,md>="04-15" && md<="10-31"?1035:975];
  if (id==="library") return [weekday===0?660:540,[1,2,3,4].includes(weekday)?1200:1020];
  if (id==="publicmarket") return [480,[0,1,2].includes(weekday)?1080:1200];
  return null;
}
