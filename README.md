# Dementia — A Gentle Guide

A calm, plain-English blog about dementia for families and carers, with a page for booking a doctor on WhatsApp.

## Adding and changing things

Open `/admin/` on your website. From there you can:

- write, edit, hide, feature, delete and rearrange articles
- add doctors with their photo, degree, fee and timings
- set the WhatsApp number that receives booking requests

To publish, connect the dashboard to GitHub under **Settings**. You need a fine-grained personal access token limited to this repository, with **Contents: Read and write**. It is forgotten when you close the tab, unless you tick “Stay connected on this device”. Never commit it or share it.

This repository is public, so drafts and hidden doctors can be read here even though they are not on the website.

## How it is built

Plain HTML, CSS and JavaScript on GitHub Pages. No server and no outside services.

| Where | What |
| --- | --- |
| `data/` | Article details and order, doctors, settings |
| `content/` | The text of each article |
| `lib/render.mjs` | Turns the two folders above into finished pages |
| `assets/` | Styles, font, page scripts |
| `admin/` | The dashboard |
| `*.html`, `posts/` | Finished pages. Don't edit these: they are overwritten |

If you edit files by hand instead of using the dashboard, run `node build.mjs` to rebuild the pages.
To try the site on your computer, run `python3 -m http.server` and open `http://localhost:8000`.
