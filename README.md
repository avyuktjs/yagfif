# yagfif

*yagfif — yet another good first issue finder*

A small web app for finding open GitHub issues you can actually work on.

You pick a label, language, or a few keywords, and it pulls matching open issues from GitHub. I made it because finding a good first issue usually means opening a bunch of tabs and filtering through noise.

## What it does

- Searches open GitHub issues (no pull requests mixed in)
- Filters by keywords, language, and label
- Sort by recently updated, newest, fewest comments, or most reactions
- Links straight to the issue on GitHub

## Running it locally

It’s just static files, so there’s no build step.

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## How it works

The app runs in the browser and calls the [GitHub Search API](https://docs.github.com/en/rest/search/search?apiVersion=2022-11-28#search-issues-and-pull-requests) directly. No backend, no account needed.

If you search a lot in a short time, GitHub might rate-limit anonymous requests. Waiting a bit usually fixes it.

## Project structure

```text
.
├── index.html      # main page
├── about/          # about page
├── styles.css
├── app.js
└── LICENSE
```

## Support

- Maintainer: Avyukt Sehgal
- Contact: avyuktbitb@gmail.com
- Issues: https://github.com/avyuktjs/yagfif/issues

## License

MIT