import test from "node:test";
import assert from "node:assert/strict";
import {BY_ID} from "../dist/catalog.mjs";
import {allStops,defaultBrief,generate,goodTrip,groupFit,issues,newTraveler,total,tripText} from "../dist/planner.mjs";

function weekend() {
  const b=defaultBrief();b.start="2026-12-12";return b;
}
test("all trip lengths and paces produce feasible schedules within a finite budget",()=>{
  for(const days of [1,2,3,4,5]) for(const pace of ["slow","balanced","full"]) for(const budget of [0,35,150]){
    const b={...weekend(),days,pace,budget};
    b.travelers=Array.from({length:6},(_,i)=>newTraveler(i+1,[["art","nature","history","water","food","architecture"][i]]));
    const trip=generate(b), stops=allStops(trip);
    assert.equal(goodTrip(trip),true);assert.ok(total(stops)<=budget);assert.deepEqual(issues(trip),[]);
    assert.equal(trip.days.length,days);assert.ok(trip.days.every(d=>d.stops.some(s=>s.kind==="visit")));
    const venues=stops.filter(s=>s.place).map(s=>s.place);assert.equal(new Set(venues).size,venues.length);
  }
});
test("an affordable must-see precedes optional lunch spending and regular closures are respected",()=>{
  const b=weekend();b.days=1;b.budget=30;b.travelers[0].must="mfa";
  let trip=generate(b);assert.ok(allStops(trip).some(s=>s.place==="mfa"));assert.equal(total(allStops(trip)),30);
  b.start="2026-12-15";trip=generate(b);
  assert.ok(!allStops(trip).some(s=>s.place==="mfa"));assert.match(issues(trip).join(" "),/must-see/);
});
test("locked items keep their identity, date, and time during replanning",()=>{
  const b=weekend(),trip=generate(b), original=trip.days[1].stops[1];original.locked=true;
  const replanned=generate({...b,mode:"walk",pace:"slow"},trip);
  assert.deepEqual(replanned.days[1].stops.find(s=>s.id===original.id),original);
  assert.deepEqual(issues(replanned),[]);assert.throws(()=>generate({...b,days:1},trip),/locked stop/);
});
test("manual conflicts surface and expensive existing bookings are retained",()=>{
  const b=weekend(),trip=generate(b),[first,second]=trip.days[0].stops;
  first.locked=true;first.cost=b.budget+30;second.start=first.start;
  assert.match(issues(trip).join(" "),/overlaps/);assert.match(issues(trip).join(" "),/budget/);
  const next=generate(b,trip);assert.ok(allStops(next).some(s=>s.id===first.id));
  assert.ok(allStops(next).filter(s=>s.id!==first.id).every(s=>s.cost===0));
});
test("per-person explanations and text exports agree with the actual stops",()=>{
  const b=weekend();b.travelers[0].interests=["water"];b.travelers[1].interests=["art"];b.travelers[1].must="gardner";
  const trip=generate(b),fit=groupFit(trip);assert.equal(fit[1].mustMet,true);
  assert.deepEqual(fit[0].matched,["water"]);assert.deepEqual(fit[1].matched,["art"]);
  const output=tripText(trip);assert.match(output,/Day 3/);assert.ok(output.includes(BY_ID.gardner.url));
  assert.ok(goodTrip(JSON.parse(JSON.stringify(trip))));
});
test("import rejects malformed dates, reused identifiers, unknown venues, or out-of-range costs",()=>{
  const t=generate(weekend());
  for(const mutate of [v=>v.brief.start="2026-02-31",v=>v.days[0].stops[1].id=v.days[0].stops[0].id,v=>v.days[0].stops[0].place="constructor",v=>v.days[0].stops[0].cost=-1]){
    const copy=structuredClone(t);mutate(copy);assert.equal(goodTrip(copy),false);
  }
});
