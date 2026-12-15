# DCL Dresser

**An in-world avatar creator for Decentraland.** Browse Marketplace wearables, try them on your own avatar, mix outfits, copy other players' looks, and jump to the Marketplace to buy.

![Avatar Creator: try on anything](assets/images/thumbnail.jpeg)

Built with Decentraland SDK7. Your avatar stands in a frame on the left, with a tabbed item browser on the right.

## Features

- **Home screen:** a rotating trending spotlight, round category shortcuts, and shelves of most bought wearables, popular emotes and top creators
- **Featured:** trending items, this month's most bought wearables and emotes, the collections behind them, and just listed collections
- **Item details and favorites:** click an item to favorite it or jump to its collection or creator
- **Paste a link:** a Marketplace item link or URN in the search box finds that item
- **Collections:** browse the newest, search by name and open one to try its items
- **Creator stores:** this week's top creators, search by profile name, Decentraland NAME or wallet address (collection searches show matching creators too), and a page per creator with their Marketplace store cover and description, collections and items
- **Find any creator:** every creator who has published a collection (about 1,200), searchable by profile name, Decentraland NAME or wallet address, shown in a grid with sorts (sales, collections, newest listing, A to Z) and filters
- **Prices in MANA and Credits:** each price shows both icons; Credits (1 Credit = 1 MANA) only appear where they work, on primary sales
- **Emote bar:** the last emotes you played stay on screen after you close the editor, so you can replay them
- **Photo mode and sharing:** hide the editor to take a picture with the Explorer's camera, and open a prefilled X post about your outfit
- **Copy any player's look, even offline:** search a wallet address, NAME or creator name in the Players tab (or press Their look on a creator page) to read their public profile and try their outfit on
- **Outfit tools:** undo and redo, a Before/After switch, a Random look built from popular items that fit your body, the outfit's total price in MANA and Credits, and a Buy list
- **Pinned emotes:** pin emotes so they stay on the quick bar
- **In-world HUD:** with the editor closed, the top of the screen has quick tools (Random, Undo, Redo, Before/After, Photo, Share), one-click outfit slots for your saved looks, the emote bar, and a rotating trending pick to try on
- **Welcome tips** card when you enter the scene
- **Live Marketplace catalog** with wearables (Clothing, Accessories, Head) and emotes, with subcategories
- **Try on instantly** on your real avatar. Click an item to wear it, click it again to take it off
- **Search and filters:** text search, sort by Newest, Cheapest, Trending or Just listed, filter by rarity and price, or show only items on sale
- **Mirror camera:** turn your avatar, or switch between full body and face close-up
- **Body tab:** body shape, plus skin, hair and eye colors
- **Emotes tab:** play Marketplace emotes and the built-in ones on your avatar
- **Outfits tab:** save up to 6 looks and switch between them
- **Players tab:** see what others in the scene are wearing and copy a look
- **Buy:** worn items and playing emotes that are for sale get a button that opens their Marketplace page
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
├── emotes.ts           # Plays and stops emotes
├── shop.ts             # Which shop page is open and what it loaded
├── featured.ts         # Hand-picked collections
├── picks.ts            # Selected item and favorites
├── paged.ts            # Lists that load page by page
├── nav.ts              # Which tab is showing
├── catalog.ts          # Categories, filters, search and paging state
├── marketplaceApi.ts   # Marketplace catalog, thumbnails, wearable details
├── mirrorCamera.ts     # VirtualCamera that frames the avatar
├── types.ts
├── ui.tsx              # UI root, tabs, movement lock
└── ui/
    ├── AvatarColumn.tsx    # Avatar frame, camera controls, worn items
    ├── HomeTab.tsx         # Spotlight, shortcuts and shelves
    ├── CatalogTab.tsx      # Categories, sorting, filters
    ├── ShopTab.tsx         # Featured, collections, creator stores
    ├── ItemGrid.tsx        # Item cards, Buy
    ├── DetailsBar.tsx      # Selected item: favorite, collection, creator, Buy
    ├── SearchBox.tsx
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
| Picked collections on the Featured page | `src/featured.ts` |
| Categories shown | `CATEGORY_GROUPS` in `src/catalog.ts` |
| Items per page | `PAGE_SIZE` in `src/catalog.ts` |
| Skin, hair and eye swatches | `src/ui/BodyTab.tsx` |
| Built-in emote buttons | `src/ui/EmotesTab.tsx` |
| Colors and layout | `src/ui/theme.tsx` |
| Scene title, parcels, spawn, permissions | `scene.json` |

## APIs used

- `https://marketplace-api.decentraland.org` for listings, collections, trending items and creator rankings
- `https://peer.decentraland.org` for thumbnails, wearable and profile names, and creator store settings

## Known limitations

- Playing Marketplace emotes by ID is not in the SDK docs. It relies on how the desktop client behaves.
- Creators are searched by their Decentraland NAME, so those without one are only reachable through their collections or the top list.
- Favorites and saved outfits last only for your visit. Keeping them longer needs a server.
- Items made for only one body shape are dimmed and can't be worn on the other.
- At least one wearable always stays on, because an empty list means "use the profile outfit".
- Trying an item on does not mean you own it. It is a preview inside this scene.
