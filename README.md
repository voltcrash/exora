# Exora

Search indexing, AI crawler access and post-deployment verification are covered in
[Search and AI discovery](docs/search-discovery.md).

## Purpose

Exora turns catalogued astronomy into a place you can stand in. It reads confirmed exoplanets from the NASA Exoplanet Archive and stars from SIMBAD, derives a deterministic visual recipe from each object's measured properties, and renders that recipe as a real-time Three.js world you can orbit on a desktop or place on a table in phone AR.

Every world is a reading of a catalog row, never observed imagery. Exora keeps the three tiers apart at the type level and in the interface: **measured** values are printed verbatim from the archive, **derived** values come from established physics applied to those measurements, and **inferred** appearance is a cautious probabilistic read carrying its own confidence. A field the catalog never reported stays `null` rather than being backfilled with a plausible number.

The system diorama is where that discipline is most visible, because a picture of a whole system cannot be drawn without compressing it: the orbits are measured, the mapping onto a room is derived, the appearance is inferred, and the view prints the two compressions and the clock rate rather than letting the layout imply it is linear.

## Features

- **Confirmed-planet catalog:** Search, browse, and switch worlds across a weekly snapshot of the NASA Exoplanet Archive, answered in the browser once loaded and backed by live archive queries for newer planets, with twelve curated discovery collections from `earth-like` and `ocean-candidates` through `lava-worlds` and `record-breakers`.
- **System diorama:** A whole host system as a place to stand inside — the star at the centre, every confirmed world on the orbit the archive measured for it, turning at its own measured period. Orbit radii span decades within one host and bodies are four orders of magnitude smaller again, so both scales are compressed logarithmically and the interface prints exactly what it did; an orbit whose shape or plane was never solved for is drawn circular and coplanar and says so, and a world the archive places nowhere is named rather than given an orbit.
- **The signal each world was found in:** A Signal tab reads the transit depth, duration and chord, the star's velocity wobble, reflex orbit and astrometric shift, the odds the orbit transits at all, and the dip one atmospheric scale height would add. It draws them as the limb-darkened light curve and velocity curve an instrument records, with the floor pinned to the archive's measured depth.
- **Next transit:** From the archive's ephemeris, the next crossing in the reader's own time zone, converted from barycentric time to an Earth clock, with an error that grows by the period uncertainty every orbit. A prediction whose error rivals the transit itself is flagged.
- **Composition:** The implied iron-core fraction from Zeng et al. (2016) over the 1–8 Earth-mass range the fit covers, the Earth Similarity Index as the comparison it is, and a mass–radius diagram against the Solar System's planets and the rocky composition curves. Minimum masses carry an arrow and estimated radii are drawn hollow.
- **Exoplanet atlas:** Every confirmed planet on the period–radius and period–mass planes, with the radius valley and the Solar System marked, and discoveries stacked by year and method. Estimated values stay off their axis unless asked for, hovering identifies a world and clicking travels there.
- **Where to look:** The constellation from the IAU boundaries (Roman 1987), the season it crosses the meridian at midnight, the latitudes that never see it rise or set, the instrument its magnitude needs, and how long Voyager 1 would take to get there.
- **Hertzsprung–Russell diagram:** Each star placed from its own measured temperature, magnitude and distance among the naked-eye stars Exora already ships for its sky.
- **Diorama clock and sonification:** Hold, reverse or speed up a system's orbits, and listen to them. Each world plucks a note pitched to its orbital frequency as it crosses Earth's line of sight, so a resonant chain like TRAPPIST-1's is heard as rhythm, and each neighbouring pair's period ratio is named.
- **One interface for every destination, lit by its star:** A world, a star, a black hole, a diorama and a region all use the same layout: actions across the top, the destination's name and the places it leads to at the lower left, and four headline readings in a compact inspector on the right. Explanations and detailed readings open with Show details. On a phone the name and readings share one bottom sheet that rests at a peek and is dragged, flicked or tapped open. Expanded sheets scroll, and a fully opened sheet pauses the scene until closed. The interface's single accent colour is the blackbody colour of the star lighting the destination, so a red dwarf's world reads warm and Sirius reads cold.
- **Go anywhere:** The search field in the top bar, ⌘K, Ctrl+K or `/` opens a palette ranking every bundled world, moon, region, black hole and tour instantly, with planets, host systems and stars from the archives merged in as you type. Planet search matches names whatever separates their parts.
- **Guided tours:** Narrated journeys through real destinations, each step an ordinary shareable URL, started from Explore or the palette.
- **Offline:** A service worker keeps the shell, hashed assets (including the planet catalog snapshot, so planet search and browse keep working), textures and sky catalogue after the first visit, and serves the last good archive answer only when the network fails.
- **Stellar catalog:** Resolve stars by exact identifier through SIMBAD's keyless TAP service, with twelve stellar collections spanning nearby stars, solar analogs, blue giants, binaries, variables, and stellar remnants.
- **Deterministic world recipes:** A shared, versioned `worldgen` package maps an object's physical properties to a visual class, palette family, terrain, cloud, and ring recipe. The same catalog row always produces the same world, and `WORLDGEN_VERSION` invalidates persisted recipes when the rules change.
- **Physically motivated renderers:** Procedural gas-giant bands and storms, methane-hazed ice giants with ring systems, and displaced rocky terrain with oceans, ice caps, and lava driven by inferred chemistry.
- **Walking on worlds** lets you cross an impact basin, follow a volcanic fissure or pass under a sandstone arch. Local landscapes are seeded interpretations of each world's geology. On mapped moons, the parent planet's apparent size follows its mean orbital distance. Its position in the landing sky is illustrative. On a touchscreen, hold to walk, drag to look and pinch inward to return to orbit.
- **Stellar surfaces** combine animated photospheric convection, plage, starspots, limb darkening, a corona and seeded prominence arcs.
- **World Forge:** A seeded, reproducible builder for procedural planets, custom stars, and black holes, using the same recipe engines as the catalogs.
- **Persistent immersive session:** The engine, scene, camera, and WebXR session outlive the active destination, so entering and leaving AR does not rebuild the viewing context.
- **iPhone and Android AR:** The immersive control selects native `immersive-ar` on a phone that supports it and uses Variant Launch's App Clip handoff on iPhone. AR presents the existing Three.js world at tabletop scale over camera passthrough, with hit-tested placement, drag repositioning, and pinch scaling — no GLB or USDZ export path.
- **Adaptive rendering** varies the sphere and terrain resolution, stellar point count, ray steps and render scale with the device.
- **Graceful degradation:** A committed planet catalog snapshot, bundled into the API and loaded by the browser, answers planet search, browse and exact-name reads without reaching NASA, and the browser uses the API until it has loaded. A twelve-hour star cache and a bundled local profile keep the experience alive when SIMBAD or the API is unreachable.

![Walking views of the Martian sandstone window, Europa’s ice ridge, Io’s lava channel and an alpine lake on Earth](docs/images/landing-sites.webp)

## Expeditions

Pick Mars, Earth, Europa, Io or Jupiter from the orbit view. Choose **Land** on rocky worlds or **Dive into clouds** on giants. Board a six-wheel rover or a cloud glider, travel 40 metres from the landing point and follow the map home. On touchscreens, hold the drive controls and drag to steer. Enable sound for a destination score and a motor that responds to speed and camera position.

Each landing site is a bounded, procedurally generated interpretation of a world. The local map shows the simulated relief around the vehicle. It does not represent surveyed terrain.

## Keyboard

| Key                   | Does                                           |
| --------------------- | ---------------------------------------------- |
| ⌘K, Ctrl+K or `/`     | Go anywhere by name                            |
| Backspace             | Open or close Explore                          |
| H                     | Hide or show the interface                     |
| Esc                   | Close whatever is open                         |
| Drag, scroll, W A S D | Orbit, zoom or land, and walk on a surface     |
| V                     | Board or leave the vehicle                     |
| C                     | Switch between cockpit and chase views         |
| W / S, A / D          | Drive forward or reverse and steer             |
| Tab                   | Move between controls; it is never intercepted |

## Stack

- **Toolchain and monorepo:** Vite+ (`vp`), pnpm workspaces with a version catalog, TypeScript
- **Web:** React 19 with React DOM, Vite, Three.js (WebGL2 + WebXR)
- **API:** Hono on Cloudflare Workers; Node 26 for local development
- **Data sources:** NASA Exoplanet Archive TAP, SIMBAD TAP (CDS, Strasbourg), and NASA/JPL APIs
- **Hosting:** One Cloudflare Worker with static assets at `exora.voltcrash.com`

## Development

Install the workspace and run the static checks and tests with Vite+:

```sh
vp install
vp check
vp test
```

The website and API are separate workspace applications with their own commands, so they run through Vite Task:

```sh
vp run dev          # website and API together
vp run dev:web      # website only
vp run dev:api      # API only
vp run ready        # check, test, and build every workspace
```

Pull requests and pushes to `main` run formatting, linting, type checking, unit tests, asset
provenance checks, production builds (including the JavaScript performance budget), production
dependency auditing, and the desktop Chromium journey smoke suite. Install Chromium once, then run
the browser suites locally with:

```sh
vp exec --filter website -- playwright install chromium
vp run website#test:browser:desktop
vp run website#test:browser:full
```

The full command adds the mobile Chromium configuration. Nightly and manual GitHub Actions runs also
execute both Lighthouse profiles. See [Performance quality gates](docs/performance-quality.md) for
the local Lighthouse command and manual workflow instructions.

The site serves on <http://localhost:5173> and the API on <http://localhost:8787>:

```text
GET /api/health
GET /api/planets?q=kepler&limit=12
GET /api/planets?category=ocean-candidates&limit=12
GET /api/planets?host=GJ%20674
GET /api/planets/featured
GET /api/planets/population
GET /api/planets/:name
GET /api/stars?q=sirius&limit=12
GET /api/stars?category=nearby-stars&limit=12
GET /api/stars/featured
GET /api/stars/:name
```

`vp dev` and `vp build` always invoke Vite's built-in commands. Use `vp run dev` in this repository so both applications start.

Local development uses the website's Vite server and its `/api` proxy and needs no Cloudflare
tooling. The API build emits the Node server and the Worker, and checks that the Worker loads no
Node.js built-in and fits the Workers Free size limit:

```sh
vp run @exora/api#build
vp run deploy:check  # bundle the Worker and static assets with wrangler, without publishing
```

### Immersive mode

WebXR requires a secure context. Localhost works for desktop development, but testing from a phone on the local network needs HTTPS or a deployed origin.

Follow the [iPhone AR deployment and smoke-test guide](docs/iphone-ar.md) for Variant Launch configuration and real-device testing.

## Workspace

```text
apps/api                 Hono API with NASA, SIMBAD, and JPL adapters
apps/website             React interface and the Three.js scene host
packages/contracts       Shared API, exoplanet, and star types
packages/planet-catalog  Committed NASA catalog snapshot and the planet search code both apps share
packages/worldgen        Deterministic data-to-world recipe engine
```

Inside `apps/website/src`, the interface is built from a small set of parts:

```text
styles/tokens.css          Colour, type scale, spacing, radii and motion; nothing else defines them
star-light.ts              The local star's light, which every destination sets as the accent
readable.ts                Sentence case for readings still produced in capitals
components/ui              Button, Icon, TabBar, Segmented, Kbd, Spinner
components/shell           The chrome every destination shares: top bar, sheet, loading, hints
components/catalog         Search, collection rail and result cards shared by every catalog
```

A destination describes itself to `DestinationShell` through an identity and a `DestinationPanelModel`
and never lays out chrome of its own; Explore's catalogs are assembled from `components/catalog`.

`packages/worldgen` is the only place a catalog row becomes an appearance, so the API and browser renderer describe an object the same way. The Blender source scripts and provenance for the artwork are recorded in [THIRD_PARTY_ASSETS.md](THIRD_PARTY_ASSETS.md).

## Current deployment architecture

Production is one Cloudflare Worker with static assets at <https://exora.voltcrash.com>,
described by `wrangler.jsonc`. The Production deployment workflow follows Onyx's release
process: successful main-push Quality checks authorize the exact commit, then the workflow
builds, dry-runs and deploys only if that snapshot is still current. Missing credentials
fail the release rather than silently skipping it.

Configure `CLOUDFLARE_API_TOKEN` as a `Production` environment secret,
`CLOUDFLARE_ACCOUNT_ID` as an Actions variable, and the optional public
`VITE_VARIANT_LAUNCH_KEY` as a build-time variable. See [Cloudflare Workers deployment](docs/deployment.md)
for account permissions, hostname cutover, local Worker preview and manual release retries.
Wrangler is a catalog development dependency installed through Vite+; `pnpm-lock.yaml`
fixes its version and integrity for validation and deployment:

```sh
vp run -r build
vp run preview       # run the production Worker and assets locally
vp run deploy:check  # validate without publishing
vp run deploy        # manual build and deployment with Cloudflare credentials
```

The website builds to static files that Cloudflare serves directly. Only `/api/*` starts the
Worker, so pages, bundles, textures and the sky catalogue are static-asset requests, which
Cloudflare does not bill as Worker invocations and which never use Worker CPU. Response headers
and cache rules for those files live in `apps/website/public/_headers`, the `/favicon.svg` alias in
`_redirects`, and an unknown path answers 404 with `404.html`.

Inside the Worker, Hono routes every `/api/*` path. Successful reads are kept in the data centre's
Workers Cache API for as long as their `CDN-Cache-Control` allows, so a repeated read is one cache
lookup rather than an application run or an archive query. The Worker needs no Node.js
compatibility layer, decodes the bundled planet catalog while the isolate starts, and is about
660 KB gzipped, well inside the Workers Free limit.

The Node API server supports local development; production traffic is served by Workers.

The API answers planet search, browse, and exact-name reads from a committed snapshot of the NASA Exoplanet Archive and queries the live archive for everything else. Stars resolve through SIMBAD, which needs no registration or key; Solar System dated positions are derived locally from bundled orbital states, with no ephemeris network request (see [method and accuracy](docs/local-solar-positions.md)).

Planet search, browse pages, and exact-name lookups read `packages/planet-catalog/data/pscomppars.json`, a snapshot of the confirmed NASA catalog that a weekly workflow regenerates and proposes as a pull request. The API bundles it, so no instance downloads the catalog. The website loads it as a hashed asset in a module worker after the first scene, or when search opens, and then answers those reads off the main thread with the same matching, ranking, pagination, and nullable measurements. Until it loads, or if it fails, the website uses the API. Names and searches the snapshot lacks fall back to cached live TAP queries. Discovery collections and host-system queries keep their live-query caches. Stars use a twelve-hour cache, and all upstream requests have timeouts. Responses also carry `CDN-Cache-Control`, which the Worker's edge cache honours, so repeated reads never reach the archives.

The in-process caches and request budgets are intentionally per-instance safeguards, not global
quotas. See [API rate limiting and caching](docs/api-rate-limiting-and-caching.md) for the trust
boundary, shared-cache behavior, operational tradeoffs, and the evidence threshold for adding a
globally enforced control.

The browser holds one Three.js renderer for the lifetime of the page. Worlds are built into and removed from that single scene, which is what lets travel between destinations reuse one engine and XR session.

```mermaid
flowchart TB
    subgraph Clients
        Desktop["Desktop browser<br/>orbit controls"]
        Phone["iPhone / Android<br/>WebXR AR session"]
    end

    subgraph Browser["Browser runtime"]
        UI["React interface<br/>catalogs + World Forge"]
        Host["Scene host<br/>one Three.js renderer + XR session"]
        Worldgen["@exora/worldgen<br/>deterministic recipes"]
    end

    subgraph Cloudflare["Cloudflare"]
        Static["Static assets<br/>apps/website/dist"]
        Fn["API Worker<br/>Hono, /api/*"]
        Edge["Workers Cache API<br/>per data centre"]
    end

    subgraph Archives["Archives"]
        NASA["NASA Exoplanet Archive<br/>TAP"]
        SIMBAD["SIMBAD<br/>TAP, keyless"]
    end

    Desktop --> Static
    Phone --> Static
    Static --> UI
    UI --> Host
    Host --> Worldgen

    UI -->|/api/planets, /api/stars| Fn
    Host -->|dated positions| Orbits["Bundled states + local Kepler solver"]
    Fn <-->|repeated reads| Edge

    Fn --> NASA
    Fn --> SIMBAD
```
