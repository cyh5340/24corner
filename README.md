# 24corner

Static site, no build step. Live at https://cyh5340.github.io/24corner/

## Run locally

From this folder:

```sh
python -m http.server 8080
```

Then open http://localhost:8080/ in a browser.

If it fails with `PermissionError: [WinError 10013]`, another program already has that port. Pick another number, e.g. `python -m http.server 8090`.

Serve it over HTTP: opening `index.html` directly (`file://`) blocks the first-person view, which downloads its files when you choose it.
