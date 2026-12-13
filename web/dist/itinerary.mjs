import {dayAt,newId} from "./planner.mjs";
import {distance,located,normalize} from "./discovery.mjs";

export const transportModes={
  car:"Own car",rental:"Rental car",flight:"Flight",train:"Train",bus:"Bus",transit:"Public transit",
  taxi:"Taxi or rideshare",motorcycle:"Motorcycle",bike:"Bicycle",walk:"Walking",ferry:"Ferry",
  mixed:"Multiple modes",other:"Other"
};

export const maxDays=30;
export function dayCount(start,end){
  if(!end)return 1;
  return Math.round((Date.parse(end)-Date.parse(start))/86400000)+1;
}
export function validJourney(t){
  const validStop=s=>s&&["id","name","time"].every(k=>typeof s[k]==="string")&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s.time);
  return Boolean(t&&typeof t.id==="string"&&typeof t.destination==="string"&&t.destination.trim()&&
    /^\d{4}-\d{2}-\d{2}$/.test(t.start)&&Number.isFinite(Date.parse(t.start))&&
    Number.isInteger(t.people)&&t.people>=1&&t.people<=30&&Array.isArray(t.days)&&t.days.length>0&&t.days.length<=maxDays&&
    t.days.every(d=>Array.isArray(d)&&d.every(validStop))&&(!t.wishlist||Array.isArray(t.wishlist)));
}
export function createJourney(destination,start,days,people,center){
  return {id:newId(),destination,start,people,center,days:Array.from({length:days},()=>[]),wishlist:[],mode:"walk",budget:"",interests:[]};
}
export function samePlace(a,b){
  return normalize(a.name)===normalize(b.name)&&(!located(a)||!located(b)||distance(a,b)<1);
}
export function nextTime(stops){
  if(!stops.length)return "09:00";
  const [hours,minutes]=stops.at(-1).time.split(":").map(Number);
  return hours>=22?"23:59":String(hours+2).padStart(2,"0")+":"+String(minutes).padStart(2,"0");
}
export function addPlace(t,day,place,time=nextTime(t.days[day])){
  const stop={name:place.name,query:place.name,category:place.category,lat:place.lat,lng:place.lng,time,id:newId()};
  t.days[day].push(stop);
  t.days[day].sort((a,b)=>a.time.localeCompare(b.time));
  t.wishlist=t.wishlist.filter(p=>!samePlace(p,stop));
  return stop;
}
export function seed(t,places){
  const choices=places.slice();
  for(let i=0;i<t.days.length&&choices.length;i++){
    if(t.days[i].length)continue;
    const first=choices.shift();
    addPlace(t,i,first,"10:00");
    if(!choices.length)break;
    const index=choices.findIndex(p=>distance(first,p)<5);
    if(index!==-1)addPlace(t,i,choices.splice(index,1)[0],"14:00");
  }
}
// Reuse the day's time slots when reordering, so moving a stop changes its visit time.
export function moveStop(t,from,id,to,position){
  const source=t.days[from],target=t.days[to];
  const index=source?.findIndex(s=>s.id===id);
  if(!target||!(index>=0))return false;
  if(source===target&&index===position)return false;
  const times=target.map(s=>s.time);
  const [stop]=source.splice(index,1);
  if(source!==target)times.push(nextTime(target));
  target.splice(position??target.length,0,stop);
  target.forEach((s,i)=>{s.time=times[i];});
  return true;
}
export function supportsEstimates(t){
  return !t.transport||["car","rental","taxi","walk"].includes(t.transport);
}
export function leg(a,b,mode){
  if(!located(a)||!located(b))return null;
  const km=distance(a,b)*1.25;
  const minutes=Math.max(1,Math.round(km/(mode==="drive"?28:4.5)*60));
  const duration=minutes<60?`${minutes} min`:`${Math.floor(minutes/60)} h ${minutes%60} min`;
  return `${km.toFixed(1)} km · ${duration} ${mode==="drive"?"drive":"walk"} est.`;
}
export function mapLink(p,t){
  const query=p.pick&&p.query?(p.pick.region||p.pick.unplaced?p.query:p.query+" near "+p.lat+","+p.lng):located(p)?`${p.lat},${p.lng}`:t.origin?(p.query||p.name):`${p.query||p.name}, ${t.destination}`;
  return "https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(query);
}
export function directions(a,b,mode){
  const params=new URLSearchParams({api:1,origin:`${a.lat},${a.lng}`,destination:`${b.lat},${b.lng}`,travelmode:mode==="drive"?"driving":"walking"});
  return "https://www.google.com/maps/dir/?"+params;
}
export function routeTitle(t){
  if(!t.origin)return t.destination;
  if(t.origin===t.destination)return (t.originLabel||t.origin)+" to "+(t.destinationLabel||t.destination);
  return t.origin+" to "+t.destination;
}
export function routeLink(t){
  const mode=({car:"driving",rental:"driving",taxi:"driving",bike:"bicycling",walk:"walking",train:"transit",bus:"transit",transit:"transit"})[t.transport];
  if(!mode)return "";
  const point=(p,name)=>located(p)?[p.lat,p.lng].join(","):name;
  const params=new URLSearchParams({api:1,origin:point(t.fromPoint,t.originLabel),destination:point(t.center,t.destinationLabel),travelmode:mode});
  return "https://www.google.com/maps/dir/?"+params;
}
export function journeyText(t){
  const lines=[routeTitle(t)+" itinerary",`${t.people} traveler${t.people===1?"":"s"}`];
  if(t.origin){
    lines.push("From "+t.originLabel,"To "+t.destinationLabel,"Travel by "+transportModes[t.transport]);
    lines.push("Start "+t.start,t.openEnded?"End date open":"End "+dayAt(t.start,t.days.length-1));
    if(routeLink(t))lines.push(routeLink(t));
    if(t.plan)lines.push("Draft times only. Confirm the route, hours and availability before travel.");
  }
  if(t.budget)lines.push("Trip budget: USD "+t.budget);
  t.days.forEach((stops,i)=>{
    lines.push("",`Day ${i+1} · ${dayAt(t.start,i)}`);
    stops.forEach((s,j)=>{
      if(j&&!s.pick&&!stops[j-1].pick&&supportsEstimates(t)&&leg(stops[j-1],s,t.mode))lines.push("  "+leg(stops[j-1],s,t.mode));
      lines.push(`${s.time}  ${s.name}`,mapLink(s,t));
      if(s.pick)lines.push(s.pick.unplaced?"Choose a location · tentative":s.pick.kind+" · allow "+s.pick.duration+" min · confirm hours");
      if(s.notes)lines.push(s.notes);
    });
  });
  if(t.wishlist.length)lines.push("","Wishlist",...t.wishlist.map(p=>p.name));
  return lines.join("\n");
}
