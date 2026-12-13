import {AREAS, BY_ID, INTERESTS, PLACES, THEMES, hours} from "./catalog.mjs";

export const PACES = {slow:"Unhurried",balanced:"Balanced",full:"Full days"};
export const MODES = {walk:"Walking",transit:"Walk + transit"};
const COUNTS = {slow:2,balanced:3,full:4};
const START = 540, END = 1080;
export const newId = () => crypto.randomUUID();
const validDate = s => typeof s==="string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s+"T12:00:00Z")) && new Date(s+"T12:00:00Z").toISOString().slice(0,10)===s;
const integer = (n,min,max) => Number.isInteger(n) && n>=min && n<=max;
const text = (v,max) => typeof v==="string" && v.length<=max;
const owns = (o,k) => typeof k==="string" && Object.hasOwn(o,k);
const ceil5 = minutes => Math.ceil(minutes/5)*5;
export const dayAt = (date,n) => { const d=new Date(date+"T12:00:00Z"); d.setUTCDate(d.getUTCDate()+n); return d.toISOString().slice(0,10); };
export function nextSaturday(now=new Date()) {
  const local = new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
  const v=Object.fromEntries(local.map(x=>[x.type,x.value]));
  const date=[v.year,v.month,v.day].join("-");
  return dayAt(date,(6-new Date(date+"T12:00:00Z").getUTCDay()+7)%7);
}
export function newTraveler(number, interests=[]) { return {id:newId(),name:"Traveler "+number,interests:[...interests],must:"",notes:""}; }
export function defaultBrief(themeId="") {
  const theme=THEMES.find(t=>t.id===themeId);
  return {title:theme?.name || "My Boston getaway",start:nextSaturday(),days:theme?.days || 3,
    area:theme?.area || "downtown",mode:"transit",pace:theme?.pace || "balanced",budget:150,theme:theme?.id || "",
    travelers:[newTraveler(1,theme?.interests || []),newTraveler(2,theme?.interests || [])]};
}
export function checkBrief(b) {
  if (!b || !text(b.title,80) || !b.title.trim() || !validDate(b.start) || !integer(b.days,1,5)
      || !owns(AREAS,b.area) || !owns(MODES,b.mode) || !owns(PACES,b.pace)
      || !integer(b.budget,0,10000) || !Array.isArray(b.travelers) || !integer(b.travelers.length,1,6))
    throw new Error("Check the trip name, dates, budget, and group size.");
  if (new Set(b.travelers.map(m=>m.id)).size!==b.travelers.length) throw new Error("Each traveler needs a separate profile.");
  for(const m of b.travelers) {
    if(!m || !text(m.id,80) || !m.id || !text(m.name,40) || !m.name.trim() || !text(m.notes,350)
      || !Array.isArray(m.interests) || m.interests.length>6 || m.interests.some(t=>!owns(INTERESTS,t))
      || (m.must!=="" && !owns(BY_ID,m.must))) throw new Error("Check each traveler’s name and preferences.");
  }
}
export function goodTrip(t) {
  try {
    if(!t || t.version!==1 || !text(t.id,100) || !/^[a-zA-Z0-9-]+$/.test(t.id)) return false;
    checkBrief(t.brief);
    if(!Array.isArray(t.days) || t.days.length!==t.brief.days) return false;
    const ids=new Set();
    return t.days.every((d,i)=>d && d.date===dayAt(t.brief.start,i) && Array.isArray(d.stops) && d.stops.length<=64 && d.stops.every(s=>{
      if(!s || !text(s.id,100) || !/^[a-zA-Z0-9-]+$/.test(s.id) || ids.has(s.id) || typeof s.locked!=="boolean"
          || !["visit","meal","custom"].includes(s.kind) || !text(s.name,100) || !s.name.trim()
          || !owns(AREAS,s.area) || !integer(s.start,0,1439) || !integer(s.duration,5,720)
          || typeof s.cost!=="number" || !Number.isFinite(s.cost) || s.cost<0 || s.cost>10000) return false;
      ids.add(s.id);
      return s.kind==="visit" ? owns(BY_ID,s.place) : s.place==="";
    }));
  } catch { return false; }
}
export const sorted = stops => [...stops].sort((a,b)=>a.start-b.start);
export const coords = stop => BY_ID[stop.place]?.coords || AREAS[stop.area].coords;
export function kilometers(a,b) {
  const r=Math.PI/180, dlat=(b[0]-a[0])*r, dlon=(b[1]-a[1])*r;
  const h=Math.sin(dlat/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin(dlon/2)**2;
  return 6371*2*Math.asin(Math.min(1,Math.sqrt(h)));
}
export function transfer(a,b,mode) {
  const km=kilometers(a,b)*1.35;
  const walking=km/4.4*60;
  return ceil5(Math.max(5,mode==="walk"?walking:Math.min(walking,14+km/15*60)));
}
export function stopFromPlace(id) {
  const p=BY_ID[id];
  return {id:newId(),kind:"visit",place:p.id,name:p.name,area:p.area,start:600,duration:p.duration,cost:p.cost,locked:false};
}
function fit(day, stop, b, earliest=START, latest=END) {
  const window=hours(stop.place,day.date);
  if(window && !window.length) return null;
  const lower=Math.max(earliest,window?.[0] ?? START);
  const upper=Math.min(latest,window?.[1] ?? END);
  let origin=AREAS[b.area].coords, end=START;
  const dest=coords(stop);
  for(const next of [...sorted(day.stops),null]) {
    const begin=ceil5(Math.max(lower,end+transfer(origin,dest,b.mode)));
    const deadline=Math.min(upper,next?next.start-transfer(dest,coords(next),b.mode):END);
    if(begin+stop.duration<=deadline) return {start:begin,distance:kilometers(origin,dest)};
    if(next) { origin=coords(next); end=Math.max(end,next.start+next.duration); }
  }
  return null;
}
const matchCount = (p,m) => m.interests.filter(tag=>p.tags.includes(tag)).length;
export const total = stops => Math.round(stops.reduce((s,v)=>s+v.cost,0)*100)/100;
export const allStops = trip => trip.days.flatMap(d=>d.stops);
export function groupFit(trip) {
  const visits=allStops(trip).map(s=>BY_ID[s.place]).filter(Boolean);
  return trip.brief.travelers.map(m=>({member:m,
    matched:m.interests.filter(tag=>visits.some(p=>p.tags.includes(tag))),
    missing:m.interests.filter(tag=>!visits.some(p=>p.tags.includes(tag))),
    mustMet:!m.must || visits.some(p=>p.id===m.must)}));
}
export function generate(b, previous=null) {
  checkBrief(b);
  const brief=structuredClone(b);
  const days=Array.from({length:b.days},(_,i)=>({date:dayAt(b.start,i),stops:[]}));
  const fixed=previous?.days.flatMap(d=>d.stops.filter(s=>s.locked).map(s=>({date:d.date,stop:structuredClone(s)}))) || [];
  for(const {date,stop} of fixed) {
    const target=days.find(d=>d.date===date);
    if(!target) throw new Error("These dates would remove a locked stop. Extend the dates or unlock that stop first.");
    target.stops.push(stop);
  }
  const booked=fixed.map(f=>f.stop);
  const used=new Set(booked.map(s=>s.place).filter(Boolean));
  const available=Math.max(0,b.budget-total(booked));
  const required=new Set(b.travelers.map(m=>m.must).filter(Boolean));
  const theme=THEMES.find(t=>t.id===b.theme);
  let remaining=available;
  function candidates(day) {
    const plannedPlaces=days.flatMap(d=>d.stops).map(s=>BY_ID[s.place]).filter(Boolean);
    return PLACES.filter(p=>!used.has(p.id) && p.cost<=remaining).map(p=>{
      const stop=stopFromPlace(p.id), slot=fit(day,stop,b);
      if(!slot) return null;
      let fitScore=0;
      for(const m of b.travelers) {
        const matches=matchCount(p,m);
        if(matches) {
          const served=plannedPlaces.filter(q=>matchCount(q,m)>0).length;
          const novel=m.interests.filter(tag=>p.tags.includes(tag) && !plannedPlaces.some(q=>q.tags.includes(tag))).length;
          fitScore+=(matches+2*novel)/(1+served*.45);
        }
      }
      const themeIndex=theme?.picks.indexOf(p.id) ?? -1;
      const score=(required.has(p.id)?500:0)+(themeIndex>=0?15-themeIndex:0)
        + 6*fitScore/b.travelers.length - slot.distance*1.8 - (slot.start-START)/110;
      return {stop:{...stop,start:slot.start},score};
    }).filter(Boolean).sort((a,c)=>c.score-a.score);
  }
  // Give every required stop the first opportunity at a feasible date, then fill the days.
  for(const id of required) {
    if(used.has(id) || BY_ID[id].cost>remaining) continue;
    const options=days.map(day=>({day,choice:candidates(day).find(x=>x.stop.place===id)})).filter(x=>x.choice)
      .sort((a,c)=>(a.day.stops.length-c.day.stops.length) || c.choice.score-a.choice.score);
    if(options.length){const {day,choice}=options[0];day.stops.push(choice.stop);used.add(id);remaining-=choice.stop.cost;}
  }
  const lunchDays=days.filter(d=>!d.stops.some(s=>s.kind==="meal")).length;
  const lunchAllowance=Math.min(18,Math.floor(remaining/Math.max(1,lunchDays)*0.35));
  for(const day of days) {
    if(day.stops.some(s=>s.kind==="meal")) continue;
    const area=day.stops[0]?.area || b.area;
    const lunch={id:newId(),kind:"meal",place:"",name:lunchAllowance?"Lunch break":"Packed lunch break",area,start:720,duration:b.pace==="slow"?65:50,cost:lunchAllowance,locked:false};
    const slot=fit(day,lunch,b,720,870);
    if(slot){lunch.start=slot.start;day.stops.push(lunch);remaining-=lunch.cost;}
  }
  for(const day of days) {
    let count=day.stops.filter(s=>s.kind!=="meal").length;
    while(count<COUNTS[b.pace]) {
      const choice=candidates(day)[0]; if(!choice) break;
      day.stops.push(choice.stop);used.add(choice.stop.place);remaining-=choice.stop.cost;++count;
    }
    day.stops=sorted(day.stops);
  }
  return {version:1,id:previous?.id || newId(),brief,days};
}
export function issues(trip) {
  const result=[], b=trip.brief, cost=total(allStops(trip));
  if(cost>b.budget) result.push(`The estimate exceeds your per-person budget by $${(cost-b.budget).toFixed(2).replace(/\.00$/,"")}.`);
  for(const {member,mustMet} of groupFit(trip)) if(!mustMet) result.push(`${member.name}’s must-see, ${BY_ID[member.must].name}, did not fit the dates, timing, or budget.`);
  trip.days.forEach((day,index)=>{
    let finish=0, last=null;
    for(const s of sorted(day.stops)) {
      const prefix=`Day ${index+1} · `;
      if(s.start+s.duration>1440) result.push(prefix+s.name+" runs past midnight.");
      const h=hours(s.place,day.date);
      if(h && (!h.length || s.start<h[0] || s.start+s.duration>h[1])) result.push(prefix+s.name+" falls outside its regular visiting hours.");
      if(last) {
        const gap=s.start-finish, needed=transfer(coords(last),coords(s),b.mode);
        if(gap<0) result.push(prefix+last.name+" overlaps "+s.name+".");
        else if(gap<needed) result.push(prefix+`Allow about ${needed} minutes from ${last.name} to ${s.name}. You have ${gap}.`);
      }
      if(s.start+s.duration>=finish){finish=s.start+s.duration;last=s;}
    }
  });
  return result;
}
export function directions(day) {
  const stops=sorted(day.stops).filter(s=>s.kind!=="meal");
  if(!stops.length) return "";
  const query=s=>s.kind==="visit"?coords(s).join(","):s.name+", "+AREAS[s.area].name+", Boston, MA";
  if(stops.length===1) return "https://www.google.com/maps/search/?"+new URLSearchParams({api:"1",query:query(stops[0])});
  const args={api:"1",origin:query(stops[0]),destination:query(stops.at(-1)),travelmode:"walking"};
  if(stops.length>2) args.waypoints=stops.slice(1,-1).map(query).join("|");
  return "https://www.google.com/maps/dir/?"+new URLSearchParams(args);
}
export const clock = n => `${Math.floor(n/60)%12 || 12}:${String(n%60).padStart(2,"0")} ${Math.floor(n/60)%24>=12?"PM":"AM"}`;
export const dateLabel = (d,options={month:"short",day:"numeric"}) => new Intl.DateTimeFormat("en-US",{...options,timeZone:"UTC"}).format(new Date(d+"T12:00:00Z"));
export const dateRange = b => b.days===1?dateLabel(b.start):dateLabel(b.start)+" – "+dateLabel(dayAt(b.start,b.days-1));
export const dollars = n => new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:Number.isInteger(n)?0:2}).format(n);
export function tripText(trip) {
  const b=trip.brief, lines=[b.title,"Boston, MA · "+dateLabel(b.start,{month:"long",day:"numeric",year:"numeric"})+" · "+b.days+" days",`Activities and lunch: ${dollars(total(allStops(trip)))} estimated per person (${dollars(b.budget)} budget).`,""];
  for(const [i,day] of trip.days.entries()) {
    lines.push(`Day ${i+1} · ${dateLabel(day.date,{weekday:"long",month:"long",day:"numeric"})}`);
    for(const s of sorted(day.stops)) {
      lines.push(`${clock(s.start)}–${clock(s.start+s.duration)}  ${s.name}${s.locked?" [fixed]":""} · ${AREAS[s.area].name} · ${dollars(s.cost)} pp`);
      if(BY_ID[s.place]) lines.push("  "+BY_ID[s.place].url);
    }
    lines.push("");
  }
  const warnings=issues(trip);
  if(warnings.length) lines.push("Planning notes",...warnings.map(w=>"• "+w),"");
  lines.push("Estimates cover activities and lunch. Check venue information and travel times before setting out.","Planned with Triageable");
  return lines.join("\n");
}
