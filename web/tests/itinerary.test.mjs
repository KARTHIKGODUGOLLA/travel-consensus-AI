import test from "node:test";
import assert from "node:assert/strict";
import {localDestination,initialPlaces} from "../dist/discovery.mjs";
import {createJourney,validJourney,journeyText,dayCount,seed,leg,moveStop,addPlace} from "../dist/itinerary.mjs";

test("a three-day itinerary can be reordered and moved between days without losing stops",()=>{
  const center=localDestination("Zurich");
  const t=createJourney("Zürich","2027-03-13",3,2,center);
  seed(t,initialPlaces(center));
  assert.equal(t.days.flat().length,6);
  const first=t.days[0][0];
  moveStop(t,0,first.id,0,1);
  assert.equal(t.days[0][1],first);
  assert.equal(first.time,"14:00");
  moveStop(t,0,first.id,1);
  assert.equal(first.time,"16:00");
  assert.equal(t.days[1][2],first);
  assert.equal(new Set(t.days.flat().map(s=>s.id)).size,6);
  assert.ok(validJourney(JSON.parse(JSON.stringify(t))));
  assert.match(journeyText(t),/Day 2 · 2027-03-14/);
  assert.equal(dayCount("2027-03-13","2027-03-15"),3);
});

test("previously saved trips without coordinates still open and export",()=>{
  const old={id:"a",destination:"Kyoto",start:"2027-01-01",people:1,days:[[{id:"b",time:"10:00",query:"matcha",name:"Tea"}]]};
  assert.ok(validJourney(old));
  assert.equal(leg(old.days[0][0],localDestination("Kyoto"),"walk"),null);
  assert.match(journeyText({...old,wishlist:[]}),/Tea/);
});

test("adding a wishlist place schedules the correct point and removes it from the list",()=>{
  const city=localDestination("Paris, France");
  const t=createJourney("Paris","2027-02-14",1,2,city);
  t.wishlist.push(...initialPlaces(city).slice(0,2));
  addPlace(t,0,t.wishlist[0]);
  addPlace(t,0,t.wishlist[0]);
  assert.equal(t.wishlist.length,0);
  assert.match(leg(...t.days[0],"drive"),/drive est/);
  assert.match(journeyText(t),/Eiffel Tower/);
  assert.equal(localDestination("New York City").name,"New York");
});
