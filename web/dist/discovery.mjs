import {cities} from "./cities.mjs";
import {e,icon} from "./ui.mjs";
import {cityGuide} from "./guides.mjs";

export function normalize(value){
  return value.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
}
const aliases=new Map([
  ["washington dc","washington d c"],["nyc","new york"],["new york city","new york"],["la","los angeles"],["sf","san francisco"],
  ["bangalore","bengaluru"],["bombay","mumbai"],["madras","chennai"],["paris france","paris"],
  ["tokio","tokyo"],["boston ma","boston"],["ny","new york"],["zuerich","zurich"]
]);
const extras=[
  ["Sturbridge","Massachusetts, USA",42.108,-72.084],["Worcester","Massachusetts, USA",42.263,-71.802],
  ["Albany","New York, USA",42.65,-73.76],["Hartford","Connecticut, USA",41.76,-72.68],
  ["Providence","Rhode Island, USA",41.824,-71.413],["New Haven","Connecticut, USA",41.308,-72.928],
  ["Vellore","India",12.92,79.14],["Portland","Maine, USA",43.66,-70.25],

  ["Interlaken","Switzerland",46.6863,7.8632],["Lucerne","Switzerland",47.0502,8.3093],
  ["Zermatt","Switzerland",46.0207,7.7491],["Grindelwald","Switzerland",46.6242,8.0414],
  ["Santorini","Greece",36.4162,25.4325],["Bali","Indonesia",-8.5069,115.2625],
  ["Goa","India",15.4989,73.8278],["Maui","Hawaii, USA",20.8893,-156.4729],
  ["Ooty","India",11.4102,76.695],["Mysuru","India",12.3052,76.6552],
  ["Banff","Canada",51.1784,-115.5708],["Lake Tahoe","USA",38.9399,-119.9772],
  ["Yosemite National Park","California, USA",37.7459,-119.5936],["Grand Canyon","Arizona, USA",36.059,-112.109],
  ["Amalfi","Italy",40.634,14.6027],["Lake Como","Italy",45.987,9.261],
  ["Ubud","Indonesia",-8.5069,115.2625],["Kochi","India",9.9312,76.2673],
  ["Munnar","India",10.0889,77.0595],["Puducherry","India",11.9139,79.8145],
  ["Key West","Florida, USA",24.5551,-81.78],["Sedona","Arizona, USA",34.8697,-111.761],
  ["Cape Cod","Massachusetts, USA",41.66,-70.29],["Niagara Falls","Canada",43.0896,-79.0849]
];
const destinations=[...cities,...extras].map(([name,region,lat,lng])=>({name,region,lat,lng}));
export const located=p=>Boolean(p&&Number.isFinite(p.lat)&&Math.abs(p.lat)<=90&&Number.isFinite(p.lng)&&Math.abs(p.lng)<=180);
export const label=p=>p.name+(p.region?", "+p.region:"");

export function distance(a,b){
  const rad=Math.PI/180;
  const h=Math.sin((a.lat-b.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((a.lng-b.lng)*rad/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.min(h,1)));
}
export function unique(items){
  const result=[];
  for(const p of items){
    if(!located(p)||!p.name||result.some(x=>normalize(p.name)===normalize(x.name)&&distance(x,p)<2))continue;
    result.push(p);
  }
  return result;
}
export function localSearch(input){
  const term=normalize(input);
  if(!term)return ["Paris","Tokyo","Boston","Zürich","Kyoto"].map(name=>destinations.find(p=>p.name===name));
  const query=aliases.get(term)||term;
  const exact=[],prefix=[],other=[];
  for(const p of destinations){
    const name=normalize(p.name),full=normalize(label(p));
    if(name===query||full===query)exact.push(p);
    else if(name.startsWith(query)||full.startsWith(query))prefix.push(p);
    else if(full.includes(" "+query))other.push(p);
  }
  return unique([...exact,...prefix,...other].slice(0,12)).slice(0,7);
}

const cache=new Map();
export async function request(url,ms=7000){
  const id=url.toString();
  if(cache.has(id))return cache.get(id);
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),ms);
  const promise=fetch(url,{signal:controller.signal}).then(response=>{
    if(!response.ok)throw Error("Search unavailable");
    return response.json();
  }).catch(err=>{cache.delete(id);throw err;}).finally(()=>clearTimeout(timeout));
  cache.set(id,promise);
  if(cache.size>80)cache.delete(cache.keys().next().value);
  return promise;
}

export async function search(input,center,localOnly=true){
  const url=new URL("https://photon.komoot.io/api/");
  url.search=new URLSearchParams({q:input,limit:12,lang:"en"});
  if(center){
    url.searchParams.set("lat",center.lat);
    url.searchParams.set("lon",center.lng);
    const spread=Math.min(4,0.65/Math.max(0.1,Math.cos(center.lat*Math.PI/180)));
    if(localOnly)url.searchParams.set("bbox",[Math.max(-180,center.lng-spread),Math.max(-90,center.lat-0.65),Math.min(180,center.lng+spread),Math.min(90,center.lat+0.65)].join(","));
  }
  const data=await request(url,5500);
  return unique(data.features.map(({properties:p,geometry})=>{
    const [lng,lat]=geometry.coordinates;
    const region=[...new Set([p.city,p.state,p.country].filter(x=>x&&x!==p.name))].join(", ");
    const address=[p.housenumber,p.street].filter(Boolean).join(" ");
    return {name:p.name||address,region,lat,lng,category:(p.osm_value||"Place").replaceAll("_"," ")};
  }));
}

export function setupDestination(input){
  const list=document.getElementById(input.getAttribute("aria-controls"));
  let results=[],active=-1,timer,requestId=0;
  function close(){
    clearTimeout(timer);
    requestId++;
    active=-1;
    list.hidden=true;
    input.setAttribute("aria-expanded","false");
    input.removeAttribute("aria-activedescendant");
  }
  function choose(p){
    input.value=label(p);
    input.setCustomValidity("");
    input.dataset.place=JSON.stringify(p);
    close();
  }
  function render(items,hint){
    results=items;
    active=-1;
    list.innerHTML=items.map((p,i)=>`<div role="option" aria-selected="false" id="${list.id}-${i}" data-index="${i}">${icon("pin",17)}<span>${e(p.name)}<small>${e(p.region)}</small></span></div>`).join("")||`<div class="dest-hint">${e(hint)}</div>`;
    input.removeAttribute("aria-activedescendant");
    list.hidden=false;
    input.setAttribute("aria-expanded","true");
  }
  function update(){
    close();
    const q=input.value.trim(),id=requestId,local=localSearch(q);
    render(local,q.length<2?"Keep typing to search":"Looking for destinations…");
    if(q.length<2||local.length>=6||local.some(p=>normalize(label(p))===normalize(q)))return;
    timer=setTimeout(async()=>{
      let remote=[];
      try{remote=await search(q);}catch{}
      if(id===requestId&&active===-1&&input.isConnected)render(unique([...local,...remote]).slice(0,7),"No matches. You can still plan by name.");
    },420);
  }
  input.addEventListener("focus",update);
  input.addEventListener("click",()=>{if(list.hidden)update();});
  input.addEventListener("input",()=>{delete input.dataset.place;update();});
  input.addEventListener("blur",close);
  list.addEventListener("mousedown",ev=>ev.preventDefault());
  list.addEventListener("click",ev=>{
    const row=ev.target.closest("[data-index]");
    if(row)choose(results[Number(row.dataset.index)]);
  });
  input.addEventListener("keydown",ev=>{
    if(ev.key==="Escape"){close();return;}
    if(list.hidden||!results.length)return;
    if(ev.key==="Enter"&&active>=0){ev.preventDefault();choose(results[active]);return;}
    if(!["ArrowDown","ArrowUp"].includes(ev.key))return;
    ev.preventDefault();
    active=ev.key==="ArrowDown"?(active+1)%results.length:(active<1?results.length:active)-1;
    [...list.children].forEach((el,i)=>el.setAttribute("aria-selected",i===active));
    input.setAttribute("aria-activedescendant",`${list.id}-${active}`);
    list.children[active].scrollIntoView({block:"nearest"});
  });
}

export function localDestination(input,near){
  const q=normalize(input);
  const matches=localSearch(input).filter(p=>normalize(p.name)===(aliases.get(q)||q)||normalize(label(p))===q);
  if(located(near))matches.sort((a,b)=>distance(a,near)-distance(b,near));
  return matches[0];
}

export function initialPlaces(center){
  return unique(cityGuide(center));
}
const osmCategories={
  restaurant:"Restaurant",cafe:"Café",food_court:"Food court",marketplace:"Market",museum:"Museum",
  attraction:"Sight",gallery:"Gallery",viewpoint:"Viewpoint",park:"Park",garden:"Garden",zoo:"Zoo",aquarium:"Aquarium"
};
export const isFood=p=>/restaurant|cafe|café|market|food|bakery|pub|bar\b/i.test(p.category);
export async function nearby(center,food=false){
  const around=`(around:${food?2200:4500},${center.lat},${center.lng})`;
  const tags=food?['amenity~"^(restaurant|cafe|food_court|marketplace)$"']:['tourism~"^(attraction|museum|gallery|viewpoint|zoo|aquarium)$"','leisure~"^(park|garden)$"'];
  const terms=tags.map(tag=>`nwr${around}[${tag}][name];`).join("");
  const query=`[out:json][timeout:10];(${terms});out tags center 45;`;
  const url=new URL("https://overpass-api.de/api/interpreter");
  url.searchParams.set("data",query);
  const result=await request(url,11000);
  return unique(result.elements.map(el=>{
    const pos=el.center||el,tags=el.tags;
    return {name:tags["name:en"]||tags.name,lat:pos.lat,lng:pos.lon,category:osmCategories[tags.tourism||tags.amenity||tags.leisure]||"Place"};
  })).sort((a,b)=>distance(a,center)-distance(b,center));
}
export async function wikiPlaces(center){
  const url=new URL("https://en.wikipedia.org/w/api.php");
  url.search=new URLSearchParams({origin:"*",format:"json",formatversion:2,action:"query",generator:"geosearch",ggscoord:`${center.lat}|${center.lng}`,ggsradius:6500,ggslimit:45,prop:"coordinates|pageimages",piprop:"thumbnail|name",pithumbsize:240,pilicense:"free"});
  const result=await request(url,8500);
  return unique((result.query?.pages||[]).map(page=>{
    const pos=page.coordinates?.[0];
    return {name:page.title,lat:pos?.lat,lng:pos?.lon,category:/park|beach|garden/i.test(page.title)?"Park":"Nearby",image:page.thumbnail?.source,file:page.pageimage};
  }).filter(p=>p.image&&/museum|garden|park|palace|castle|fountain|square|basilica|cathedral|temple|mosque|tower|opera|gallery|plaza|monument|beach|hall|church|bridge|market|theat|harbour|harbor|fort |shrine|memorial|zoo|abbey|observatory|chapel|library|avenue|street|place |aquarium|sculpture|statue|synagogue|monastery|piazza|pavilion|waterfall|arch |gate |lake |mount /i.test(p.name)&&!/station|election|attack|bombing|massacre|incident|shooting|crash|explosion/i.test(p.name)))
    .sort((a,b)=>distance(a,center)-distance(b,center));
}

export async function guidePhotos(places){
  const chosen=places.slice(0,16);
  const url=new URL("https://en.wikipedia.org/w/api.php");
  url.search=new URLSearchParams({origin:"*",format:"json",formatversion:2,action:"query",titles:chosen.map(p=>p.name).join("|"),prop:"coordinates|pageimages",piprop:"thumbnail|name",pithumbsize:240,pilicense:"free"});
  const result=await request(url,8500);
  const photos=[];
  for(const page of result.query?.pages||[]){
    const p=chosen.find(p=>p.name===page.title),pos=page.coordinates?.[0];
    if(!p||!page.thumbnail||!pos||distance(p,{lat:pos.lat,lng:pos.lon})>1)continue;
    photos.push({...p,image:page.thumbnail.source,file:page.pageimage});
  }
  return photos;
}
