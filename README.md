# k-naka94.github.io

Kyle Nelson's website. `python3 build.py` makes the pages in `docs/`, which GitHub Pages serves.

- `content/` holds the blog posts, the photos and the details of the Darkslide download.
- `src/` holds the look and the Darkslide page.
- `tools/copy_substack.py` copies new Substack posts into `content/`.
- `tools/add_photos.py FOLDER` puts the JPGs of a folder on the photo page, without location or camera data.
- `tools/set_banner.py PHOTO` sets the wide photo at the top of the home page.
- `content/featured.json` picks the three posts on the home page, each with an icon from `src/icons/`.
- `tools/draw_art.py` draws the picture each post has on the blog page. Run it after copying new posts.
- The order in `content/photos.json` is the order on the photo page.
- The glass and soft reflections are only in `src/glass/`. `python3 build.py --no-glass` builds the site without them.
- `src/gimme/` is Gimme, the golf app, live at `/gimme/`. The build copies it as is. It is not in the menu or the sitemap yet.
