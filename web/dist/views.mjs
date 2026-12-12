import {AREAS,BY_ID,PLACES,THEMES,INTERESTS,hours} from "./catalog.mjs";
import {PACES,MODES,allStops,clock,dayAt,dateLabel,dateRange,directions,dollars,groupFit,issues,sorted,total,transfer,coords} from "./planner.mjs";
import {e,icon,select,options,attr} from "./ui.mjs";

const areaNames=Object.fromEntries(Object.entries(AREAS).map(([k,v])=>[k,v.name]));
const dayChoices={1:"1 day",2:"2 days",3:"3 days",4:"4 days",5:"5 days"};
const personChoices={1:"1 traveler",2:"2 travelers",3:"3 travelers",4:"4 travelers",5:"5 travelers",6:"6 travelers"};
const plural=(n,s)=>n+" "+s+(n===1?"":"s");
const simpleDay=(iso)=>dateLabel(iso,{weekday:"short",month:"short",day:"numeric"});
function homeSelect(name,label,values,value,symbol) {
  return `<label class="trip-field"><span class="trip-label">${icon(symbol,16)} ${label}</span><span class="home-value select-wrap"><select name="${name}">${options(values,value)}</select>${icon("down",14)}</span></label>`;
}
export function home(b) {
  return `<div class="shell home">
    <section class="hero" aria-labelledby="page-title">
      <img class="hero-art" src="./assets/new-england-road.webp" alt="" fetchpriority="high" width="1536" height="1024">
      <div class="hero-veil"></div>
      <div class="hero-copy"><p class="eyebrow">${icon("compass",16)} GROUP TRAVEL PLANNER</p>
        <h1 id="page-title">Your trip,<br><em>day by day.</em></h1>
        <p>Find places you’ll love and see each day’s plans on the map.</p>
      </div>
    </section>
    <form id="quick-form" class="quick-form" aria-label="Start a trip">
      <div class="trip-field destination-field"><label class="trip-label" for="destination">${icon("pin",16)} Destination</label><input id="destination" class="home-value destination-input" role="combobox" aria-autocomplete="list" aria-controls="destinations" aria-expanded="false" name="destination" placeholder="Where to?" required maxlength="160" autocomplete="off"><div id="destinations" class="destinations" role="listbox" aria-label="Destination suggestions" hidden></div></div>
      <label class="trip-field"><span class="trip-label">${icon("calendar",16)} Start date</span><input class="home-value" name="start" type="date" required value="${e(b.start)}"></label>
      <label class="trip-field"><span class="trip-label">${icon("calendar",16)} End date</span><input class="home-value" name="end" type="date" required value="${dayAt(b.start,b.days-1)}"></label>
      ${homeSelect("people","Travelers",personChoices,b.travelers.length,"group")}
      <button class="primary hero-button" type="submit">Plan my trip</button>
    </form>
    <section class="collections" aria-labelledby="collections-title"><div class="section-head"><div>
      <h2 id="collections-title">Boston city guides</h2><p>Open a ready-made itinerary and make it yours.</p></div></div>
      <div class="card-grid">${THEMES.map(t=>`<button class="postcard" data-act="sample" data-id="${t.id}" aria-label="Open ${e(t.name)} itinerary">
        <div class="card-pic"><img src="./assets/${t.image}.webp" width="720" height="327" alt="${e(t.alt)}"><span class="days-pill">${icon("calendar",14)} ${t.days} days</span></div>
        <div class="card-bottom"><div><span class="card-meta">${e(t.meta)}</span><h3>${e(t.name)}</h3></div><span class="card-open">${icon("compass",21)}</span></div>
      </button>`).join("")}</div></section></div>`;
}
function peopleEditor(people) {
  return `<div class="people-list">${people.map((m,i)=>`<details class="person" data-person="${e(m.id)}"${i===0?" open":""}>
    <summary><span class="person-avatar tone-${i%4}">${icon("group",17)}</span><span class="person-title">${e(m.name)}</span><span class="person-hint">${m.interests.length?plural(m.interests.length,"interest"):"Add interests"}</span>${icon("down",16)}</summary>
    <div class="person-body"><label class="field"><span>Traveler name</span><input name="name-${e(m.id)}" maxlength="40" required value="${e(m.name)}"></label>
      <fieldset class="interests"><legend>What do they enjoy?</legend><div class="chips">${Object.entries(INTERESTS).map(([key,label])=>`<label class="chip"><input type="checkbox" name="tags-${e(m.id)}" value="${key}" ${m.interests.includes(key)?"checked":""}><span>${e(label)}</span></label>`).join("")}</div></fieldset>
      <div class="field-pair">${select("must-"+m.id,"One must-see",{"":"No must-see",...Object.fromEntries([...PLACES].sort((a,b)=>a.name.localeCompare(b.name)).map(p=>[p.id,p.name]))},m.must)}
      <label class="field"><span>Food or access notes <small>(optional)</small></span><input name="notes-${e(m.id)}" maxlength="350" placeholder="e.g. Check step-free entry" value="${e(m.notes)}"></label></div>
      ${people.length>1?`<button type="button" class="text-btn subtle" data-act="remove-person" data-id="${e(m.id)}">${icon("trash",15)} Remove traveler</button>`:""}
    </div></details>`).join("")}</div>`;
}
export function setup(b,editing) {
  return `<div class="shell inner-page"><div class="crumb"><a href="${editing?"#plan":"#home"}">${editing?"Itinerary":"Trip planner"}</a>${icon("chevron",14)}<span>Trip details</span></div>
    <div class="page-intro"><p class="eyebrow">${icon("pin",15)} BOSTON, MASSACHUSETTS</p><h1 id="page-title">Make it <em>your trip.</em></h1><p>A few details help us find stops that work for everyone.</p></div>
    <form id="setup-form" class="setup-grid"><div>
      <section class="panel setup-panel"><h2>Trip details</h2><label class="field"><span>Trip name</span><input name="title" required maxlength="80" value="${e(b.title)}"></label>
      <div class="field-pair"><label class="field"><span>Start date</span><input type="date" name="start" value="${e(b.start)}" required></label>${select("days","Trip length",dayChoices,b.days)}</div>
      <div class="field-pair">${select("area","Starting neighborhood each day",areaNames,b.area)}${select("mode","Getting around",MODES,b.mode)}</div>
      <div class="field-pair">${select("pace","Daily pace",{"slow":"Unhurried · 2 visits","balanced":"Balanced · 3 visits","full":"Full day · 4 visits"},b.pace)}
      <label class="field"><span>Trip budget per person ($)</span><input required type="number" name="budget" min="0" max="10000" step="1" value="${b.budget}"><small>Activities and lunch for all days.</small></label></div>
      </section>
      <section class="panel setup-panel"><div class="panel-heading"><h2>Your travelers</h2><span class="muted">${b.travelers.length} of 6</span></div>
      ${peopleEditor(b.travelers)}
      ${b.travelers.length<6?`<button type="button" class="secondary" data-act="add-person">${icon("plus",16)} Add traveler</button>`:""}</section>
      <div id="form-error" class="form-error" role="alert"></div><div class="form-actions"><a class="text-btn" href="${editing?"#plan":"#home"}">Go back</a><button class="primary" type="submit">${icon("route",19)} ${editing?"Update itinerary":"Build my itinerary"}</button></div>
    </div><aside class="panel guide-panel"><img src="./assets/${THEMES.find(t=>t.id===b.theme)?.image || "beacon-hill"}.webp" alt="" width="720" height="327"><div><span class="eyebrow">YOUR CITY GUIDE</span><h2>A few days in Boston</h2><p>Choose from 25 city stops. Each day includes time to get between places and a lunch break when the schedule allows.</p><p>Must-sees come first. Food and access notes stay on the itinerary for you to confirm with venues.</p></div></aside>
    </form></div>`;
}
function stopRow(s,j,day,b) {
  const p=BY_ID[s.place], before=j?day.stops[j-1]:null, known=hours(s.place,day.date), time=clock(s.start).split(" ");
  return `<li class="stop-row"><div class="stop-time"><b>${time[0]}</b><span>${time[1]}</span></div><div class="time-line"><i class="${s.kind==="meal"?"meal-dot":""}"></i></div>
    <div class="stop-copy">${before?`<div class="transfer">${icon("route",13)} Allow about ${transfer(coords(before),coords(s),b.mode)} min from the previous stop</div>`:""}
      <div class="stop-title"><h3>${e(s.name)}</h3>${s.locked?`<span class="locked">${icon("lock",12)} Locked</span>`:""}</div>
      <p class="stop-meta">${e(AREAS[s.area].name)} <span>·</span> ${s.duration} min <span>·</span> ${s.cost?dollars(s.cost)+" est. pp":s.kind==="meal"?"Packed lunch":"No admission cost"}</p>
      <details class="place-details"><summary>Details ${icon("down",13)}</summary><div>
      <p>${p?e(p.description):s.kind==="meal"?"Choose a nearby lunch spot or bring your own. The amount shown is a planning allowance.":"A stop added by your group."}</p>
      ${p?`<small>${known?.length?`Regular hours ${clock(known[0])}–${clock(known[1])}. Check date-specific exceptions.`:known?"Usually closed on this date.":"Check opening times before visiting."}</small><a href="${e(p.url)}" target="_blank" rel="noopener noreferrer">Official visitor information</a>`:""}</div></details>
    </div><button class="icon-btn row-action" data-act="stop-options" data-id="${e(s.id)}" aria-label="Options for ${e(s.name)}">${icon("menu",20)}</button>
  </li>`;
}
function fitPanel(trip) {
  return `<details class="side-details" open><summary>What fits your group ${icon("down",16)}</summary><div>${groupFit(trip).map(f=>`<div class="fit-person"><b>${e(f.member.name)}</b>
    <p>${f.member.interests.length?(f.matched.length?"Included: "+e(f.matched.map(k=>INTERESTS[k]).join(", "))+".":"No interest match yet."):"Open to any stops."}${f.missing.length?" Still missing: "+e(f.missing.map(t=>INTERESTS[t]).join(", "))+".":""}</p>
    ${f.member.must?`<p>Must-see: ${e(BY_ID[f.member.must].name)} · ${f.mustMet?"included":"to resolve"}</p>`:""}
    ${f.member.notes?`<p>To confirm: ${e(f.member.notes)}</p>`:""}</div>`).join("")}</div></details>`;
}
export function itinerary(trip,index,saved) {
  const b=trip.brief,d=trip.days[index],day={...d,stops:sorted(d.stops)},warnings=issues(trip); const route=directions(day);
  return `<div class="shell inner-page"><div class="crumb"><a href="#home">Trip planner</a>${icon("chevron",14)}<span>Itinerary</span></div>
    <div class="plan-head"><div><p class="eyebrow">${icon("pin",15)} BOSTON, MASSACHUSETTS</p><h1 id="page-title">${e(b.title)}</h1><div class="plan-meta"><span>${icon("calendar",16)} ${e(dateRange(b))}</span><span>${icon("group",16)} ${plural(b.travelers.length,"traveler")}</span><span>${icon("leaf",16)} ${e(PACES[b.pace])}</span></div></div>
    <div class="actions"><button class="secondary" data-act="map-copy">${icon("map",16)} Plan a copy on map</button><button class="secondary" data-act="export">${icon("share",16)} Export</button><button class="${saved?"secondary is-saved":"primary"}" data-act="save">${icon(saved?"check":"bookmark",16)} ${saved?"Saved":"Save trip"}</button></div></div>
    <div class="plan-grid"><section class="panel day-panel" aria-label="Daily itinerary">
      <div class="day-tabs" aria-label="Choose a day">${trip.days.map((d,i)=>`<button class="${i===index?"active":""}" data-act="day" data-i="${i}" aria-pressed="${i===index}"><b>Day ${i+1}</b><span>${e(dateLabel(d.date,{weekday:"short"})+" "+Number(d.date.slice(-2)))}</span></button>`).join("")}</div>
      <div class="day-body"><div class="panel-heading day-heading"><div><span class="eyebrow">DAY ${index+1}</span><h2>${e(simpleDay(d.date))}</h2></div>${route?`<a class="text-btn" href="${e(route)}" target="_blank" rel="noopener noreferrer">${icon("map",16)} Walking map</a>`:""}</div>
      ${day.stops.length?`<ol class="stops">${day.stops.map((s,j)=>stopRow(s,j,day,b)).join("")}</ol>`:'<p class="empty-day">Your day is open. Add a stop to get started.</p>'}
      <button class="secondary add-stop" data-act="add-stop">${icon("plus",16)} Add a stop</button></div>
    </section>
    <aside class="plan-sidebar"><section class="panel glance"><div class="glance-art"><img src="./assets/${THEMES.find(t=>t.id===b.theme)?.image || "harbor-walk"}.webp" width="720" height="327" alt=""></div><div class="glance-inner">
    <h2>Trip at a glance</h2><div class="price-line"><strong>${dollars(total(allStops(trip)))}</strong><span>est. per person</span></div><p class="muted">Activities and lunch · ${dollars(b.budget)} budget</p>
    <div class="meter"><i style="width:${Math.min(100,100*total(allStops(trip))/Math.max(1,b.budget))}%"></i></div>
    <dl class="stats"><div><dt>Start each day</dt><dd>${e(AREAS[b.area].name)}</dd></div><div><dt>Travel by</dt><dd>${e(MODES[b.mode])}</dd></div></dl>
    <button class="text-btn" data-act="edit-trip">${icon("edit",15)} Edit trip details</button></div></section>
    <section class="panel aside-info">${fitPanel(trip)}<button class="secondary replan" data-act="replan">${icon("undo",15)} Replan unlocked stops</button></section></aside></div>
    <section class="plan-notes ${warnings.length?"attention":""}"><div class="note-title">${icon("info",18)}<strong>${warnings.length?plural(warnings.length,"planning note"):"Before you go"}</strong></div>
    ${warnings.length?`<ul>${warnings.map(w=>`<li>${e(w)}</li>`).join("")}</ul>`:""}
    <p>Travel times and costs are estimates. Check official hours, holiday changes, tickets, and food or access requirements with the venue. Lodging, transport fares, and other meals are outside this budget.</p></section></div>`;
}
export function savedTrips(trips,worldRows="") {
  return `<div class="shell inner-page saved-page"><div class="page-intro"><p class="eyebrow">${icon("bookmark",15)} YOUR COLLECTION</p><h1 id="page-title">Saved <em>trips.</em></h1><p>Itineraries saved in this browser.</p></div>
    <div class="saved-action"><button class="secondary" data-act="import">${icon("download",16)} Import a trip</button><a href="#home" class="primary">${icon("plus",16)} Plan a trip</a></div>
    ${trips.length||worldRows?`<div class="saved-list">${worldRows}${trips.map(t=>{const b=t.brief;return `<div class="saved-item"><img src="./assets/${THEMES.find(t=>t.id===b.theme)?.image||"beacon-hill"}.webp" alt="" width="135" height="95"><div><span class="eyebrow">BOSTON</span><h2>${e(b.title)}</h2><p>${e(dateRange(b))} · ${plural(b.travelers.length,"traveler")}</p></div><div class="saved-buttons"><button class="secondary" data-act="open" data-id="${e(t.id)}">Open trip</button><button class="icon-btn" data-act="delete-trip" data-id="${e(t.id)}" aria-label="Delete ${e(b.title)}">${icon("trash",17)}</button></div></div>`;}).join("")}</div>`:`<div class="panel empty-list">${icon("bookmark",28)}<h2>Your saved itineraries</h2><p>Open an itinerary and choose <b>Save trip</b> to keep it here.</p><a class="secondary" href="#home">Start planning</a></div>`}</div>`;
}
export function stopForm(day,s=null,swap=false) {
  const kind=s?.kind || "visit", selected=swap?"":s?.place || "";
  const next=Math.min(22*60,(sorted(day.stops).at(-1)?.start || 540)+(sorted(day.stops).at(-1)?.duration || 30)+15);
  const start=s?.start ?? next;
  const clockInput=n=>String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");
  const places=[...PLACES].sort((a,b)=>a.name.localeCompare(b.name));
  return `<form id="stop-form" data-id="${e(s?.id||"")}" data-swap="${swap}"><p class="modal-intro">${e(simpleDay(day.date))} · Boston</p>
    <div class="form-stack">
      <label class="field"><span>Stop</span><span class="select-wrap"><select name="place" required>
        ${swap||!s?'<option value="" selected disabled>Choose a stop</option>':""}
        ${places.filter(p=>!swap || p.id!==s?.place).map(p=>`<option value="${p.id}"${attr(p.id===selected)}>${e(p.name)}</option>`).join("")}
        <option value="_custom"${attr(kind==="custom"&&!swap)}>My own stop</option>${kind==="meal"&&!swap?'<option value="_meal" selected>Lunch break</option>':""}
      </select>${icon("down",16)}</span></label>
      <div id="custom-fields" ${kind==="custom"&&!swap?"":"hidden"}><div class="field-pair"><label class="field"><span>Stop name</span><input name="custom-name" maxlength="100" value="${kind==="custom"?e(s.name):""}"></label>${select("area","Neighborhood",areaNames,s?.area||"downtown")}</div></div>
      <div class="field-pair"><label class="field"><span>Start time</span><input type="time" name="time" value="${clockInput(start)}" required></label><label class="field"><span>Duration (minutes)</span><input name="duration" type="number" min="5" max="720" step="1" value="${s?.duration || 60}" required></label></div>
      <label class="field"><span>Estimate per person ($)</span><input name="cost" type="number" min="0" max="10000" step=".01" value="${s?.cost || 0}" required></label>
      <label class="check-label"><input name="locked" type="checkbox" ${s?.locked?"checked":""}> Lock this stop’s date and time</label>
    </div><div class="dialog-actions"><button type="button" class="secondary" data-act="close-dialog">Cancel</button><button type="submit" class="primary">${s?"Save change":"Add stop"}</button></div></form>`;
}
