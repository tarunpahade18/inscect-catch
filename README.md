# Insect Catch

Pokémon Go, but for insects. 🪲

A React Native + Expo game where nearby insects spawn on a stylised map, you
time a net throw to catch them, and every catch becomes a collectible card in
your BugDex. The v1 catalog is 16 insects you can genuinely find in India —
from the weaver ant and blue pansy to the legendary golden birdwing.

This is the native migration of the original web prototype. No login, no real
location permission: v1 spawns are simulated so the core loop can be played
anywhere, including on the sofa at 2am.

## Run it

You need Node.js 20+ and the **Expo Go** app on your phone
([iOS](https://apps.apple.com/app/expo-go/id982107779) /
[Android](https://play.google.com/store/apps/details?id=host.exp.exponent)).

```bash
npm install
npx expo start
```

Then scan the QR code with Expo Go (Android) or the Camera app (iOS). Your
phone and computer need to be on the same Wi-Fi network; if the QR code does
not connect, try `npx expo start --tunnel`.

Useful scripts:

```bash
npm run typecheck   # TypeScript, no emit
npm run ios         # start and open in the iOS simulator (macOS + Xcode)
npm run android     # start and open in an Android emulator
```

## How it plays

- **Explore** — 7 insects spawn nearby on the map, each with a distance and a
  rarity ring (common / rare / epic / legendary). Uncaught species get a NEW
  badge. Tap a marker or a list row to approach it. **Scan** rerolls spawns.
- **Catch** — a needle sweeps a timing bar. Throw the net when it crosses the
  gold zone for a PERFECT throw. Rarer insects shrink every zone, sweep
  faster, break free more often, and flee more readily — a flee resets your
  streak.
- **Collect** — a catch becomes a card with rarity, speed / camouflage /
  beauty stats, habitat and a fun fact, and lands in the **BugDex** (16
  species, silhouettes until caught, tap a caught one for its card).
- **Progress** — XP by rarity + throw quality + streak + new-species bonus.
  Level *n* spans `100 × n` XP. XP, level, streak, best streak and the whole
  collection persist on device with AsyncStorage between visits.

## Project structure

```
App.tsx                     App shell: header/XP bar, tabs, catch-result modal
index.ts                    Expo entry point (registerRootComponent)
app.json                    Expo config (name, slug, bundle IDs)
src/
  types.ts                  Insect, Spawn, PlayerState, CatchResult, ...
  theme.ts                  Colours and rarity colours/labels
  game.ts                   Spawn generation, timing zones, catch/flee odds,
                            XP and levelling, applyCatch/applyFlee
  storage.ts                AsyncStorage load/save of player state
  data/insects.ts           The 16-species Indian catalog
  components/
    InsectArt.tsx           Stylised SVG illustration per insect kind,
                            tinted per species (no stock photos, no emoji)
    ui.tsx                  RarityBadge, StatBar, CollectibleCard
  screens/
    ExploreScreen.tsx       Stylised map, spawn markers, nearby list, Scan
    CatchScreen.tsx         Animated insect + timing-bar net throw
    BugDexScreen.tsx        Collection grid, silhouettes, card detail modal
```

Navigation is deliberately a simple state machine in `App.tsx` for v1 — no
navigation library to fight while the game loop is still changing.

## Roadmap

1. **Real-photo catches (next)** — photograph a real insect, AI identifies the
   species, and the photo becomes the collectible card. This is the
   differentiator: every catch is a real find worth sharing.
2. **Real map + GPS spawns** — spawns anchored to parks, ponds and green
   spaces near the player, with habitat-aware species (dragonflies near
   water, fireflies after dark).
3. **Social** — friends, rarest-catch leaderboards, and trading duplicate
   cards.
4. **Seasons and events** — monsoon-season species, migration weekends,
   legendary spawn events.
5. **Store builds** — EAS Build for TestFlight / Play Store internal testing,
   app icon and splash artwork, then public release.

## Notes

- Rarity is a game value, not a conservation status.
- Bundle IDs (`ai.bytestock.insectcatch`) are placeholders — change them in
  `app.json` before any store submission.
- Player state lives under the AsyncStorage key `insect-catch/player-v1`;
  bump the version suffix if the saved shape changes incompatibly.
