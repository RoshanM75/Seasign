# SEASIGN

A local textile licensing and commissioning demo built with Next.js, React, TypeScript, SQLite, Sharp and React Three Fiber. Browse as a guest, try a design, and follow a test order from the first request to the maker’s ledger.

![SEASIGN cover with the Tide Study 03 worn and cloth views](docs/screenshots/cover.jpg)

[Phone](docs/screenshots/phone.jpg) · [Tablet](docs/screenshots/tablet.jpg) · [Explore](docs/screenshots/collection.jpg) · [Studio](docs/screenshots/studio.jpg) · [3D inspection](docs/screenshots/drape.jpg) · [Artist order review](docs/screenshots/order.jpg)

## Publish on GitHub Pages

[Open SEASIGN](https://roshanm75.github.io/Seasign/) · [Try a demo order](https://roshanm75.github.io/Seasign/guide/) · [Share test artwork](https://roshanm75.github.io/Seasign/workspace/upload/)

The `main` branch holds the source. The `pages` branch holds the interactive browser demo and includes `.nojekyll` so GitHub serves the Next.js files. If you see the README or an older preview, check the publishing source.

1. Open [Settings → Pages](https://github.com/RoshanM75/Seasign/settings/pages).
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Select **pages** and **/ (root)**, then **Save**.
4. When GitHub finishes deploying, use **Visit site**. The default project address is [roshanm75.github.io/Seasign/](https://roshanm75.github.io/Seasign/).

### Try both sides on GitHub Pages

1. In **Studio**, resize the Tide Study 03 scarf. Choose **Request**, enter the intended use and submit for approval. This opens the demo designer profile.
2. Use **Switch to artist** on the order. Review the design, request changes or approve it. **Switch to designer** to accept the terms, simulate payment and order a sample.
3. Approve the same sample in both roles before placing a test run. Check **Account → Artist workspace** as the artist to see the test earnings.
4. Try **Share my artwork** with an example image. Choose **Use Studio 03** or register a demo artist. Create a preview, add a story, set permissions and publish the result to Explore on this device.

GitHub Pages serves files. JavaScript and SQLite via WebAssembly run the demo in your browser. Profiles, saved work, watermarked previews, messages and orders persist in IndexedDB for that browser. Tabs have separate active profiles. Reload to see changes from another tab. **Account → Reset browser demo** restores the four fictional studies. Existing browser bookmarks and compatible saved projects from the earlier Pages preview are imported on first use.

Use fictional details and disposable images only. Anyone using the same browser can switch profiles. There is no connection to another visitor or a real payment, licence, payout or shipment. The original image stays on the device and only a resized watermarked preview enters the demo database. The export contains no local database or user uploads. For password sign-in, revocable links, private originals, authorised downloads and sessions shared across browsers, run the Node application below.

### Update the Pages branch

After committing source changes and pushing to `main`, run `npm ci` and `npm run publish:pages` with Node.js 24, Chromium and Git push access to `origin`. The command builds the static site, tests it at the repository subpath, and pushes the tested files to `pages` without switching branches or force-pushing. Subsequent updates to the selected Pages branch trigger GitHub’s deployment. Pushing source changes alone does not refresh the static site.

To build and verify without pushing, run `npm run build:pages` followed by `npm run test:pages`. The Pages browser test checks every exported route, the order and payment flows, sample approvals, earnings, local publishing and reset. It rejects API calls, missing assets and requests to outside hosts. The export is in `pages-site/out/`. Its base path is configured in `pages-site/next.config.ts` for this repository name.

## Run locally

Use Node.js 24 with npm. No accounts with outside services, keys, or separate database server are required.

```sh
npm ci
npm run dev
```

Visit `http://localhost:3000`. The first request creates the schema and seeds the fictional studios. Use this on a trusted local machine. The test accounts are shared by everyone with access to this instance. **Use disposable test images and information only.**

For a compiled local demo, stop the dev server and run the following on a POSIX shell.

```sh
npm run build
npm run demo
```

The demo script explicitly enables the simulator on loopback. Plain `npm start` uses a separate unseeded database and disables simulator login, mutations and media. It is a guard against publishing the demo. Real authentication, checkout and fulfilment still need integrations.

**Reset** the default demo by stopping the server and running `npm run reset`. This deletes local demo accounts, files, projects and orders in `.data/demo` and reseeds that directory. Clear the site's browser storage separately to remove local favourites and in-tab drafts. The reset command refuses custom storage paths.

## Walk through a commission on the Node server

1. Pull the cover seam or focus it and use arrow keys, Home or End. Select **Tide Study 03**, read the commercial terms and choose **Try in Studio**. Drag the print, change scale and check the locked colour control. Use **Sign in & save**. Reload the project or reopen it in **Saved**.
2. Choose **Request**. Enter an intended use, choose digital print and keep one garment sample plus 24 units. Submit. In a second browser profile, choose **Account → Studio 03**. Open the order, add feedback and select **Request changes**.
3. Refresh the designer tab. Choose **Revise in Studio**, adjust placement under **Advanced**, then **Revise** and resubmit. Refresh the artist tab, inspect the new preview and approve. The earlier revision remains in the order history. The two browser sessions share the server database. Refresh when switching between them.
4. As designer, accept the terms and **Simulate failure**. No licence or income appears. Accept again, simulate payment and replay the event. Studio 03 receives one SGD 90 pending entry from the SGD 100 test licence, after a SGD 10 fee. In **Artist workspace**, simulate the payout. The same entry becomes paid.
5. Accept the separate SGD 35 sample quote. Approve v1 as designer. As artist, enter feedback and request a sample change. Both roles must approve v2 before the test run is enabled. Order 24 units for SGD 444 including delivery. Advance the simulated stages. For a reorder, start a separate commission and split its allowance across two runs.
6. For a private upload, use **Account → Register artist**. Keep the generated artist ID for signing back in. Choose **Add artwork**, create the private preview, enter context and set terms. Unchecked rights stay off. Review the watermarked preview and affirm publication. Try filters in **Explore**, then unpublish from the workspace. **Evening Check** is a seeded view-only example. **Ember Lines** allows recolouring and a revocable preview link.

The Studio shows illustrative estimates. Its flat and worn plates share the saved artwork, placement, body, view, palette and scale. Three-dimensional inspection loads on demand. If WebGL 2 is unavailable, use the 2D views and numeric controls. Sample revisions are simulated with versioned notes and approval flags. There is no physical sample, financial transfer or shipment.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

The browser tests need Chromium. They check `CHROMIUM_PATH`, then `/usr/bin/chromium`, then Playwright’s installation. If needed, use `npx playwright install chromium`. The suite launches the compiled demo on port 3117 against a fresh isolated directory under `.data`. It checks the guest flow, direct denials, both roles, transaction replay, revised proofs, publishing, withdrawal, filters and the layout at 390, 768 and 1440 px with reduced motion and WebGL disabled. The server tests also cover stale decisions, a declined request, private originals, revocation, paid file access, fee accounting and reorder limits.

## Where the rules live

- `lib/model.ts` defines shared constraints, rights and saved looks. `lib/actions.ts` handles server sign-in. `lib/commands.ts` checks role and ownership, validates new versions and controls public sharing.
- `lib/store.ts`, `lib/migrations/001.sql` and `lib/seed.ts` define the shared SQLite store. `lib/db.ts` connects Node to it and `lib/browser.ts` connects the Pages edition to a separate browser database. The single-process demo uses local disk. `lib/orders.ts` stores revision snapshots and quotes. SQLite transactions and uniqueness constraints protect receipts, payment event IDs and earnings.
- `lib/media.ts` stores original bytes and the edited print privately. Public images of works are watermarked derivatives. The illustrative fashion and process images are separate demo assets. Only the owner can retrieve an uploaded original. A paid licence with download permission can issue a buyer-bound, one-use link lasting at most 60 seconds for the edited print. Watermarks cannot prevent screenshots.
- `app/[[...path]]/page.tsx` loads the current user's data. `components/Site.tsx` routes the public and account views. In the Node application, mutations use `/api` and files use `/media/[id]`. No artwork goes to an AI service.
- In the Node application, guest favourites use local storage. Studio drafts for guests and upload steps use session storage. Signed-in projects, decisions, samples and earnings persist on the server. Re-select the source file for further pixel edits after a reload.

### Simulator settings

| Variable | Default | Meaning |
| --- | --- | --- |
| SEASIGN_DATA | .data/demo | Dedicated private directory for the running demo |
| SEASIGN_CURRENCY | SGD | Three-letter code, two decimal places in this demo |
| SEASIGN_FEE_BPS | 1000 | Fee in basis points |
| SEASIGN_SAMPLE | 3500 | One sample in minor units |
| SEASIGN_UNIT | 1800 | Production price per unit in minor units |
| SEASIGN_DELIVERY | 1200 | Delivery per run in minor units |
| SEASIGN_PAYOUT_DAYS | 7 | Projected settlement delay |

Use a fresh data directory when changing currency. Changing the configuration does not convert existing artwork prices or rewrite accepted quotes. Keep data directories out of source control and outside any public folder.

See [asset credits and release checks](docs/assets.md) and [the phased roadmap](docs/roadmap.md).
