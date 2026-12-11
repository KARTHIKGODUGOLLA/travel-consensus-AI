# Triageable Boston trip planner

A responsive Boston trip planner for one to six travelers and one to five days. Start with dates or an illustrated itinerary, enter individual interests and must-see stops, then edit, lock, and replan the schedule.

## Run locally

From this directory, serve the site with `python3 -m http.server 8000 --directory dist` and open `http://localhost:8000`. The frontend uses native JavaScript modules and includes its fonts and illustrations. Run `node --test tests/planner.test.mjs` with Node 22 or later to check the scheduling and storage format.

## How planning works

The browser schedules visits from the 25-place catalog in `dist/catalog.mjs`. It fits required stops around existing locks, then scores other options against each traveler's interests, earlier representation, travel distance, and the remaining budget. A review panel shows which interests were represented and flags unresolved must-sees, overlaps, transfer conflicts, and budget overruns.

Prices cover estimated adult admission and a lunch allowance. Transfer times use approximate coordinates and walking or transit estimates. Regular hours for selected venues come from the official visitor pages linked in the planner. Hours, holiday exceptions, prices, and ticket availability need checking before travel. Traveler food and access notes stay visible for manual confirmation.

Trips save to the current browser. Text export produces a readable itinerary. JSON export and import transfer an editable copy, including traveler notes, between devices. Map links open Google Maps when selected. Generating an itinerary makes no model or external API calls.

Site artwork was generated for Triageable. Font license notices are included in `dist/assets/`.
