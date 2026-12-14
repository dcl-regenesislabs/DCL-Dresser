# DCL Dresser

**An in-world avatar creator for Decentraland.** Browse Marketplace wearables, try them on your own avatar, mix outfits, copy other players' looks, and jump to the Marketplace to buy.

![Avatar Creator: try on anything](assets/images/thumbnail.jpeg)

Built with Decentraland SDK7. The layout takes its cue from Roblox's *Catalog Avatar Creator*: your avatar in a frame on the left, a large tabbed item browser on the right.

## Features

- **Live Marketplace catalog** with three groups (Clothing, Accessories, Head) and their subcategories
- **Try on instantly** on your real avatar. Click an item to wear it, click it again to take it off
- **Search and filters:** text search, sort by Newest, Cheapest or Trending, and an "On sale only" toggle
- **Mirror camera:** turn your avatar, or switch between full body and face close-up
- **Body tab:** body shape, plus skin, hair and eye colors
- **Emotes tab:** pose your avatar while you dress it
- **Outfits tab:** save up to 6 looks and switch between them
- **Players tab:** see what others in the scene are wearing and copy a look
- **Buy:** worn items that are on sale get a button that opens their Marketplace page
- **Reset** returns you to your profile outfit at any time

## How try-on works

The scene uses [Scene Wearables](https://docs.decentraland.org/creator/scenes-sdk7/interactivity/avatars/scene-wearables): it writes an `AvatarShape` onto the player's own entity.

- The outfit **only shows inside this scene**. Your profile and Backpack are never changed.
- Scene Wearables are documented as **desktop client only**.
- Each client applies outfits locally, so every player publishes their look with `syncEntity` and the others apply it to that player's avatar.

## Getting started

You need **Node.js 22.12 or newer** (the repo includes an `.nvmrc`).

```bash
git clone https://github.com/dcl-regenesislabs/DCL-Dresser.git
```

```bash
cd DCL-Dresser
```

```bash
nvm use
```

```bash
npm install
```

```bash
npm run start
```

`npm run start` launches a local preview in the Decentraland desktop client. Once in the scene, press **Open Avatar Creator** at the bottom of the screen. Walking and jumping are disabled while the editor is open, so the camera stays on you.

## Deploying

The scene covers **32×32 parcels** (`scene.json`). Before deploying your own copy, change `worldConfiguration.name` to a Decentraland NAME you own, or remove it and set your own LAND parcels. Then:

```bash
npm run deploy
```

## Project structure

```
src/
├── index.ts            # Entry point
├── outfit.ts           # The local player's look: wear, remove, recolor, save, reset
├── sharedLooks.ts      # Syncs looks between players
├── catalog.ts          # Categories, filters, search and paging state
├── marketplaceApi.ts   # Marketplace catalog, thumbnails, wearable details
├── mirrorCamera.ts     # VirtualCamera that frames the avatar
├── types.ts
├── ui.tsx              # UI root, tabs, movement lock
└── ui/
    ├── AvatarColumn.tsx    # Avatar frame, camera controls, worn items
    ├── CatalogTab.tsx      # Item grid, search, sorting, Buy
    ├── BodyTab.tsx
    ├── EmotesTab.tsx
    ├── SavedTab.tsx
    ├── PlayersTab.tsx
    └── theme.tsx           # Colors, layout and shared components
```

The UI is React-ECS, designed on a 1920×1080 virtual canvas.

## Customizing

| What | Where |
|------|-------|
| Categories shown | `CATEGORY_GROUPS` in `src/catalog.ts` |
| Items per page | `PAGE_SIZE` in `src/catalog.ts` |
| Skin, hair and eye swatches | `src/ui/BodyTab.tsx` |
| Emote buttons | `src/ui/EmotesTab.tsx` |
| Colors and layout | `src/ui/theme.tsx` |
| Scene title, parcels, spawn, permissions | `scene.json` |

## APIs used

- `https://marketplace-api.decentraland.org/v2/catalog` for listings, prices, search and sorting
- `https://peer.decentraland.org/lambdas/collections` for thumbnails and wearable names

## Known limitations

- Saved outfits last only for your visit. Keeping them longer needs a server.
- Items made for only one body shape are dimmed and can't be worn on the other.
- At least one wearable always stays on, because an empty list means "use the profile outfit".
- Trying an item on does not mean you own it. It is a preview inside this scene.
