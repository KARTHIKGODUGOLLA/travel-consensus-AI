# Triageable travel planner

Plan one to 30 days for up to 30 travelers at https://triageable.com. Search destinations, browse places, build a wishlist, organize daily stops alongside a map, save in the browser, and download an itinerary. Three illustrated Boston field guides also offer curated scheduling.

## Run locally

From this directory, serve the site with `python3 -m http.server 8000 --directory dist` and open `http://localhost:8000`. The frontend uses native JavaScript modules and includes its fonts and illustrations. Run `node --test tests/*.test.mjs` with Node 22 or later to check the scheduling and storage format.

## Automatic first itinerary

Submitting a route opens a draft in the same workspace as manual itineraries. The end date stays optional. The first day starts at 08:00 for road travel and 15:00 local destination time for flights and other scheduled modes unless the notes specify a time such as “leave at 7 am” or “arrive at 1 pm”. Scheduled travel uses an arrival window without assuming a specific train, flight, or connection. Day timing is illustrative and does not model traffic or time zone changes.

- The browser uses an example-based classifier for soft interests. When a compatible browser has an on-device language model ready, it also extracts a small list of allowed interest labels. There is no automatic model download. Explicit requirements and negations take priority. No external language model receives trip notes.
- For drives, OSRM provides the base geometry and duration. A bounded duration table compares travel through shortlisted stops with travel between the same two points on the route. Where unavailable, the planner uses distance to the line or an approximate guide corridor. The map shows the base route without diversions. Direct distance alone never qualifies a venue as an en-route stop.
- Overpass and Photon supply place candidates. Wikipedia and built-in guides supplement the list. Public services have limited capacity. Production scaling calls for dedicated providers. Regular hours support simple weekly ranges, split shifts and overnight hours. Unknowns and unplaced stops remain visible. No live ratings, traffic, reservations, holiday overrides or verified allergy guarantees are assumed.
- The planner filters for explicit access and dietary requirements before scoring timing, detour, listed amenities, dietary and cuisine match, interests and group needs. A bounded beam search compares combinations, reduces repetition and penalizes long transfers. Edit a trip to rebuild automatic stops while retaining manual additions, edits and swaps. Personalization uses the current trip only.

## How planning works

The map workspace uses Leaflet and OpenStreetMap tiles. Local autocomplete uses Natural Earth populated places (1:50m, public domain) plus additional destinations. Photon handles live geocoding. Nearby discoveries come from Wikipedia and OpenStreetMap Overpass, with Wikimedia photo credits linked from each thumbnail. A built-in set of city guides supplies suggestions even when searches are slow. Availability depends on the public services. No API keys are needed.

Map lines show stop order. Travel estimates use straight-line distance with a 1.25 detour factor and speeds of 4.5 km/h on foot and 28 km/h by car. Each estimate opens directions on Google Maps. Drag a stop onto another stop to reorder their time slots or onto a day to move it. The edit dialog offers controls for the same actions.

In the Boston collection, the browser schedules visits from the 25-place catalog in `dist/catalog.mjs`. It fits required stops around existing locks, then scores other options against each traveler's interests, earlier representation, travel distance, and the remaining budget. A review panel shows which interests were represented and flags unresolved must-sees, overlaps, transfer conflicts, and budget overruns.

Prices cover estimated adult admission and a lunch allowance. Transfer times use approximate coordinates and walking or transit estimates. Regular hours for selected venues come from the official visitor pages linked in the planner. Hours, holiday exceptions, prices, and ticket availability need checking before travel. Traveler food and access notes stay visible for manual confirmation.

Trips save to the current browser. Text export produces a readable itinerary. In the Boston collection, JSON export and import transfer an editable copy, including traveler notes, between devices. Map links open Google Maps when selected. The Boston guide scheduler runs locally.

Site artwork was generated for Triageable. Font license notices are included in `dist/assets/`.
