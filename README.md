# k-naka94.github.io

Kyle Nelson's website. `python3 build.py` makes the pages in `docs/`, which GitHub Pages serves.

- `content/` holds the blog posts, the photos and the details of the Darkslide download.
- `src/` holds the look and the app pages.
- `tools/copy_substack.py` copies new Substack posts into `content/`.
- `tools/add_photos.py FOLDER` puts the JPGs of a folder on the photo page, without location or camera data.
- `tools/set_banner.py PHOTO` sets the wide photo at the top of the home page. The header is placed around the trees of the current photo: a new one also needs new numbers in site.css (Home) and a new src/assets/trees.webp.
- `content/featured.json` picks the three posts on the home page, each with an icon from `src/icons/`.
- `tools/draw_art.py` draws the picture each post has on the blog page. Run it after copying new posts.
- The order in `content/photos.json` is the order on the photo page.
- The glass is only in `src/glass/`. `python3 build.py --no-glass` builds the site without it. `light.js` there draws every soft light and dark gradient, one value for each pixel of the screen, because browsers round dark CSS gradients until they show rings. So no wide glows or dark gradients in the CSS: add them to `LOOKS` in `light.js`.
- The menu is Blog, Photos and Apps. `APPS` in `build.py` lists what is under Apps.
- `src/tachyon.html` is the Tachyon page, and `content/tachyon.json` its downloads. A button says "Coming soon" until its address is filled in, and install steps between `<!--linux-->` marks show up with it. `src/assets/globe.js` is the app's own globe (`apps/linux/globe.frag` in its source).
- `src/good-lies.html` is the Good Lies page. `src/good-lies-app/` is the golf app itself, live for testing at `/gimme/beta/`. It keeps that address from when it was called Gimme so saved rounds and Home Screen icons keep working. `src/gimme-sw.js` does the same for icons saved from `/gimme/`, which now sends visitors to `/good-lies/`.
- `tests/good-lies/` checks the golf app's numbers: `node tests/good-lies/model.cjs` against published figures, and `node tests/good-lies/habits.cjs 500 20 1 ordinary` by playing invented golfers through the habit check.
- `GOOD-LIES.md` is the checklist for Good Lies: bugs, changes, and fixes for one phone or the other.
- Every page lists what it may load and run (`rules` in `build.py`). If a page needs a new outside service, add its address there, or browsers will block it. Buttons get their actions in the scripts, not with `onclick=""`.
- `src/robots.txt` asks AI and resale crawlers to stay away.
