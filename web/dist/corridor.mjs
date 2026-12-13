import {distance,located,unique,request} from "./discovery.mjs";

// Generalized corridors keep common trips useful if the routing service is down.
// Coordinates are approximate. Name and town are used when opening a venue.
const corridors=[
  [[42.33,-71.07],[42.29,-71.51],[42.21,-71.82],[42.11,-72.09],[41.76,-72.68],[41.31,-72.92],[41.18,-73.19],[41.05,-73.54],[40.72,-74]],
  [[42.33,-71.07],[42.29,-71.51],[42.21,-71.82],[42.11,-72.09],[42.17,-72.6],[42.28,-73.3],[42.65,-73.8],[43.1,-75.23],[43.05,-76.15],[43.04,-77.61],[43.17,-77.62]],
  [[13.09,80.28],[12.96,79.94],[12.92,79.4],[12.93,79.14],[12.91,78.96],[12.72,78.66],[12.54,78.22],[12.74,77.83],[12.97,77.56]]
];
const starterPlaces=[
  ["Sturbridge Coffee House","Sturbridge, MA",42.111,-72.093,"Café",{breakfast:true,hours:"Mo-Fr 06:30-14:00; Sa-Su 07:00-14:00",source:"https://www.sturbridgecoffeehouse.com/locations"}],
  ["Annie’s Country Kitchen","Sturbridge, MA",42.094,-72.068,"Restaurant",{breakfast:true,cuisine:"american",hours:"Mo-Fr 07:00-14:00; Sa-Su 07:00-12:00",source:"https://experiencesturbridge.com/listings/annies-country-kitchen/"}],
  ["Bushnell Park","Hartford, CT",41.7633,-72.6769,"Park",{source:"https://bushnellpark.org/information"}],
  ["Fire by Forge","Hartford, CT",41.76,-72.69,"Restaurant",{breakfast:true,cuisine:"pan american",parking:true,hours:"Tu 16:30-20:00; We-Fr 09:00-15:00,16:30-21:00; Sa 10:00-15:00,16:30-21:00; Su 10:00-15:00",source:"https://www.firebyforge.com/location/fire-by-forge/"}],
  ["Claire’s Corner Copia","New Haven, CT",41.3075,-72.9289,"Restaurant",{breakfast:true,vegetarian:true,vegan:true,hours:"Tu-Fr 08:00-19:30; Sa-Su 08:30-19:30",source:"https://www.clairescornercopia.com/"}],
  ["East Rock Park","New Haven, CT",41.33,-72.91,"Park",{source:"https://www.newhavenct.gov/home/components/facilitydirectory/facilitydirectory/10/664"}],
  ["Washington Park","Albany, NY",42.656,-73.773,"Park"],
  ["Erie Canal Museum","Syracuse, NY",43.051,-76.149,"Museum"],
  ["Vellore Fort","Vellore, India",12.92,79.13,"Sight"],
  ["Saisangeet Vegetarian Restaurant","Chengilkuppam, India",12.71945,78.66247,"Restaurant",{breakfast:true,vegetarian:true,cuisine:"south indian",hours:"06:00-22:30"}],
  ["Hotel Aryaas Pure Veg","Veppangal, India",12.907,78.962,"Restaurant",{vegetarian:true,cuisine:"south indian"}]
].map(([name,region,lat,lng,category,extra])=>({name,region,lat,lng,category,curated:true,...extra}));
export const roadTrip=t=>["car","rental","motorcycle","taxi"].includes(t.transport);
const point=([lat,lng])=>({lat,lng});
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
function routeData(points,minutes,source,km){
  let length=0;
  const path=points.map((p,i)=>{
    if(i)length+=distance(points[i-1],p);
    return {...p,dist:length};
  });
  return {path,length,minutes:Math.round(minutes||length*.85),km:Math.round(km||length),source};
}
export function offlineRoute(t){
  const a=t.fromPoint,b=t.center;
  if(!located(a)||!located(b))return null;
  if(roadTrip(t)){
    for(const coords of corridors){
      const way=coords.map(point);
      const i=way.findIndex(p=>distance(a,p)<16),j=way.findIndex(p=>distance(b,p)<16);
      if(i<0||j<0||i===j)continue;
      const via=way.slice(Math.min(i,j)+1,Math.max(i,j));
      return routeData([a,...(i<j?via:via.reverse()),b],0,"guide");
    }
  }
  const km=distance(a,b);
  const speed=t.transport==="walk"?4:t.transport==="bike"?14:km<30?26:72;
  return routeData([a,b],km*1.22/speed*60,"direct",km*1.22);
}
let lastRequest=0;
const routes=new Map();
export async function getRoute(t){
  const fallback=offlineRoute(t);
  if(!fallback||!roadTrip(t)||fallback.length<2||fallback.length>3500)return fallback;
  const pair=[t.fromPoint,t.center].map(p=>p.lng.toFixed(4)+","+p.lat.toFixed(4)).join(";");
  if(routes.has(pair))return routes.get(pair);
  if(Date.now()-lastRequest<1100)return fallback;
  lastRequest=Date.now();
  try{
    const url="https://router.project-osrm.org/route/v1/driving/"+pair+"?overview=simplified&geometries=geojson&steps=false";
    const data=await request(url,3200),r=data.routes?.[0];
    if(!r?.duration||r.distance>fallback.length*3200||data.waypoints?.some(w=>w.distance>4000))return fallback;
    const path=r.geometry.coordinates.map(([lng,lat])=>({lat,lng}));
    if(path.length<2||!path.every(located))return fallback;
    const result=routeData(path,r.duration/60,"road",r.distance/1000);
    routes.set(pair,result);
    return result;
  }catch{return fallback;}
}

export function along(route,fraction){
  const goal=route.length*clamp(fraction,0,1);
  const i=Math.max(1,route.path.findIndex(p=>p.dist>=goal));
  const a=route.path[i-1],b=route.path[i],r=(goal-a.dist)/(b.dist-a.dist||1);
  return {lat:a.lat+(b.lat-a.lat)*r,lng:a.lng+(b.lng-a.lng)*r};
}
// Distance from the route polyline is a proximity measure, not driving time.
export function project(route,p){
  const k=Math.cos(p.lat*Math.PI/180);
  let best={gap:Infinity};
  for(let i=1;i<route.path.length;i++){
    const a=route.path[i-1],b=route.path[i];
    const x=(b.lng-a.lng)*k,y=b.lat-a.lat,dx=(p.lng-a.lng)*k,dy=p.lat-a.lat;
    const r=clamp((dx*x+dy*y)/(x*x+y*y||1),0,1);
    const gap=Math.hypot(dx-x*r,dy-y*r)*111.2;
    if(gap<best.gap)best={gap,progress:(a.dist+(b.dist-a.dist)*r)/(route.length||1)};
  }
  return best;
}
const typeMap={restaurant:"Restaurant",fast_food:"Fast food",cafe:"Café",bakery:"Bakery",food_court:"Food court",park:"Park",garden:"Garden",dog_park:"Dog park",viewpoint:"Viewpoint",museum:"Museum",attraction:"Sight",gallery:"Gallery",rest_area:"Rest area",services:"Service area",fuel:"Fuel",playground:"Playground",picnic_site:"Picnic area"};
const yes=v=>["yes","only","designated"].includes(v);
export function osmPlace(item){
  const pos=item.center||item,t=item.tags||{};
  const category=typeMap[t.amenity]||typeMap[t.shop]||typeMap[t.tourism]||typeMap[t.leisure]||typeMap[t.highway];
  if(!category||["private","no","customers_only"].includes(t.access)||t.disused==="yes"||t.construction==="yes")return null;
  return {name:t["name:en"]||t.name,region:t["addr:city"]||"",category,
    lat:pos.lat,lng:pos.lon,cuisine:(t.cuisine||"").replace(/[_;]/g," "),hours:t.opening_hours,
    vegetarian:yes(t["diet:vegetarian"])||yes(t["diet:vegan"]),vegan:yes(t["diet:vegan"]),
    halal:yes(t["diet:halal"]),kosher:yes(t["diet:kosher"]),wheelchair:t.wheelchair,
    breakfast:yes(t.breakfast),parking:Boolean(t.parking&&t.parking!=="no"),toilets:yes(t.toilets),
    dogs:t.dog||t.dogs,source:`https://www.openstreetmap.org/${item.type}/${item.id}`};
}

// One bounded request split into small areas, so a dense city cannot exhaust
// the result limit before the remote parts of a journey have been searched.
export async function routePlaces(centers){
  if(!centers.length)return [];
  const chunks=centers.slice(0,6).map(({lat,lng,radius=2200})=>{
    const around=`(around:${radius},${lat.toFixed(3)},${lng.toFixed(3)})`;
    return [`node${around}[amenity~"^(cafe|restaurant|food_court|fast_food|fuel)$"][name];out center 35;`,
      `(node${around}[highway~"^(rest_area|services)$"][name];nwr${around}[leisure~"^(park|garden|dog_park|playground)$"][name];nwr${around}[tourism~"^(museum|gallery|viewpoint|attraction|picnic_site)$"][name];node${around}[shop=bakery][name];);out center 26;`].join("");
  });
  const url=new URL("https://overpass-api.de/api/interpreter");
  url.searchParams.set("data","[out:json][timeout:9];"+chunks.join(""));
  const data=await request(url,4600);
  return unique(data.elements.map(osmPlace).filter(Boolean));
}
export function curated(route,center){
  return starterPlaces.filter(p=>located(center)&&distance(p,center)<10||
    route&&route.source!=="direct"&&project(route,p).gap<6);
}

// Bound supplemental searches to three small areas. No free-text notes or
// personal requirements go to a search provider.
async function closeBy(center){
  const url=new URL("https://photon.komoot.io/reverse");
  url.search=new URLSearchParams({lat:center.lat.toFixed(3),lon:center.lng.toFixed(3),radius:4,lang:"en",limit:22});
  const tags=({Breakfast:["amenity:cafe","shop:bakery"],Break:["leisure:park","highway:services","highway:rest_area","tourism:picnic_site","amenity:fuel"],
    Lunch:["amenity:restaurant","amenity:fast_food"],Dinner:["amenity:restaurant"]})[center.kind]||
    ["amenity:restaurant","amenity:cafe","tourism:museum","leisure:park","tourism:attraction"];
  for(const tag of tags)url.searchParams.append("osm_tag",tag);
  const result=await request(url,2500);
  return unique(result.features.map(({geometry,properties:p})=>{
    const [lng,lat]=geometry.coordinates;
    const entity=({N:"node",R:"relation",W:"way"})[p.osm_type];
    return {lat,lng,name:p.name,category:typeMap[p.osm_value],region:p.city||p.county||"",limited:true,
      source:entity?"https://www.openstreetmap.org/"+entity+"/"+p.osm_id:undefined};
  }).filter(p=>p.category));
}

export async function discoveryForDraft(areas,known,active){
  const primary=routePlaces(areas).catch(()=>[]);
  const fast=await Promise.race([primary,new Promise(r=>setTimeout(()=>r([]),1150))]);
  if(!active())return [];
  const queries=areas.filter(a=>{
    const found=[...known,...fast].filter(p=>distance(p,a)<4);
    return a.kind?found.length<2:found.length<4;
  }).slice(0,3);
  const supplemental=queries.map(async(a,i)=>{
    if(i)await new Promise(r=>setTimeout(r,400*i));
    return active()?closeBy(a).catch(()=>[]):[];
  });
  const [main,...extra]=await Promise.all([primary,...supplemental]);
  return unique([...main,...extra.flat()]);
}

// Compare each approach and re-entry with the drive between the same two
// route points. A place visible across a motorway may require a long U-turn.
export function extraMinutes(matrix,start,via,end){
  const times=[matrix[start]?.[via],matrix[via]?.[end],matrix[start]?.[end]];
  if(!times.every(Number.isFinite))return null;
  return Math.max(0,Math.ceil((times[0]+times[1]-times[2])/60));
}
export async function estimateDetours(route,groups){
  if(!groups.length||Date.now()-lastRequest<1050||route.source!=="road")return new Map();
  const points=[],checks=[];
  for(const places of groups.slice(0,3)){
    const positions=places.map(p=>project(route,p).progress);
    const pad=Math.min(.14,14/route.minutes);
    const start=points.length;
    points.push(along(route,Math.min(...positions)-pad),along(route,Math.max(...positions)+pad));
    for(const p of places){
      checks.push({p,start,via:points.length});
      points.push(p);
    }
  }
  const coords=points.map(p=>p.lng.toFixed(5)+","+p.lat.toFixed(5)).join(";");
  lastRequest=Date.now();
  try{
    const {durations,sources}=await request("https://router.project-osrm.org/table/v1/driving/"+coords+"?annotations=duration",2400);
    if(!durations)return new Map();
    const results=new Map();
    for(const {p,start,via} of checks){
      if(sources?.[via]?.distance>300)continue;
      results.set(p,extraMinutes(durations,start,via,start+1));
    }
    return results;
  }catch{return new Map();}
}
