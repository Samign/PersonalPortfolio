# Marble portfolio

Plain HTML, CSS and JavaScript. No framework and no build step.
To see it, double-click `public/index.html`.

## 1. Make it yours

Open **`public/projects.js`**. It has three parts:

- **SITE**: your name, about text, facts, email and links
- **SETTINGS**: which marble, speed, crack width, screws and gravity
- **PROJECTS**: one block per project. Copy a block to add one, delete a block to remove one

Then change the lines marked **EDIT** at the top of `public/index.html`.
They set the browser tab, the Google result and the preview when someone shares your link.

**Screenshots:** put the file in `public/images/` and write
`image: "images/my-project.png"` in the project, in place of its `demo` line.
Aim for under 500 KB each.

**Preview picture:** `public/share.jpg` (1200 x 630) is plain marble. Replace it if you like.

## 2. Check it

With [Node.js](https://nodejs.org) installed, run this in this folder:

    npm run check

It finds typos, missing images and leftover example text. To see the site
exactly as Cloudflare will serve it, run `npm start` and open the address it prints.

## 3. Put it on Cloudflare

Pick one way. A free Cloudflare account is enough to begin with.

### A. From your computer

    npm run deploy

The first time, it opens your browser so you can log in. After that you get an address
ending in `workers.dev`. Run the same command whenever you change something.
The project's name is set in `wrangler.jsonc`.

### B. From GitHub, updating by itself

1. Put this folder in a GitHub repository.
2. In the Cloudflare dashboard open **Workers & Pages**, create an application and connect the repository.
3. Use the same name as in `wrangler.jsonc`. Leave the build command empty and keep the deploy command `npx wrangler deploy`.
4. Save and deploy. Every push to your main branch now goes online.

### C. Drag and drop, no tools

1. In the dashboard open **Workers & Pages**, then **Create application**, **Get started**, **Drag and drop your files**.
2. Drop in the **`public`** folder, not the whole project.

This uses Cloudflare Pages, which still works, but Cloudflare recommends A or B for new sites.
A drag and drop project can't be connected to GitHub later.

## 4. Your own domain

The domain has to be on your Cloudflare account first.

**After A or B:** open your project under **Workers & Pages**, then
**Settings**, **Domains & Routes**, **Add**, **Custom Domain**, and type the domain.
Cloudflare makes the DNS record and the certificate.
If it complains about an existing CNAME record for that name, delete the old record first.

**After C:** open the project, then **Custom domains**, **Set up a custom domain**.

Finally, put your domain in the `og:image` line in `public/index.html` and deploy again.

## What the files do

| File | What it does |
|---|---|
| `public/projects.js` | Your content and settings |
| `public/index.html` | Page structure and the text for search engines |
| `public/styles.css` | Layout, fonts and the colours outside the marble |
| `public/demos.js` | The six live demos. Add your own here |
| `public/marble.js` | Draws the stone, the carving, the crack and the plaque |
| `public/main.js` | Titles, opening and closing, changing the stone |
| `public/plaque.js` | The screws and the swinging plaque |
| `public/404.html` | Shown for addresses that don't exist |
| `public/_headers` | Security and caching rules for Cloudflare |
| `wrangler.jsonc` | Cloudflare settings: name, folder, domain |
| `check.js` | The checker behind `npm run check` |

The fonts, Marcellus and Hanken Grotesk, are free to use. Their licences are in `public/fonts/LICENSES.txt`.
