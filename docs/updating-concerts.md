# Adding or Changing Concerts on the Website

Concerts are published by pushing a change to `public/concerts.txt` on `main`.
The push triggers the automatic deploy to Cloudflare Pages, and the site
usually updates in about a minute.

## One-time setup

1. Make sure your GitHub account has **Write access** to
   `TablesNextJargon/glhwebsite`.
2. Clone the repository somewhere convenient (SSH or HTTPS, whichever you
   already use):

   ```bash
   git clone git@github.com:TablesNextJargon/glhwebsite.git
   cd glhwebsite
   ```

   Node.js 18 or newer is needed for the helper command below.

3. Run all commands from inside the `glhwebsite` folder.

## Adding a concert (easiest)

From the repository folder, run:

```bash
npm run concert:add
```

It asks for the date, venue, city, optional ticket link, and band (press Enter
for `KUHN FU`). It then updates `public/concerts.txt`, commits the change, and
pushes it to GitHub. If you prefer a one-liner:

```bash
npm run concert:add -- 14.03.2027 "Jazz Cafe" "London (UK)" "https://jazzcafe.com/tickets"
```

Details:

- **Date** must be a real date in `DD.MM.YYYY` format, for example `05.02.2027`.
- **Venue** and **City** are required.
- **Ticket link** is optional and must start with `https://` or `http://`.
- **Band** is optional and defaults to `KUHN FU`.
- The script refuses to run if you are not on `main`, have uncommitted
  changes, or try to add the same date/venue/city twice.

After it reports success, wait for the newest run to turn green on the
[deploy workflow page](https://github.com/TablesNextJargon/glhwebsite/actions/workflows/deploy-cloudflare-pages.yml),
then refresh <https://www.georgehadow.com/concerts>.

## Editing the file by hand

The helper is just a convenience. The underlying workflow is:

```bash
git checkout main
git pull --ff-only
# edit public/concerts.txt
git add public/concerts.txt
git commit -m "Add London concert in March"
git push
```

Each line in `public/concerts.txt` looks like this:

```
DD.MM.YYYY|Venue|City|Link|Band
```

Example:

```
14.03.2027|Jazz Cafe|London (UK)|https://jazzcafe.com/tickets|NEST
```

Only the first three fields are required. If there is no ticket link, leave
that field empty; if the band is `KUHN FU`, the last field can be omitted:

```
14.03.2027|Jazz Cafe|London (UK)|
```

- Do not use the `|` character inside a venue or city name.
- Start a line with `#` to leave a note or temporarily hide a concert.
- Lines that do not have a date, venue, and city separated by `|` are ignored
  without an error, so check the live page after deploying.
- Concerts in the past do not need to be moved: the site automatically sorts
  them into **Upcoming** and **Past** once the date has passed.

## Removing, cancelling, or changing a concert

- **Change a concert:** edit its line, then commit and push.
- **Cancel a concert:** delete the line, or put a `#` at the start of the line
  to hide it while keeping a record in git history.
- **Past concerts:** leave them in the file; they are shown in the Past section.

## If the update does not appear

- Check that the newest run on the
  [deploy workflow page](https://github.com/TablesNextJargon/glhwebsite/actions/workflows/deploy-cloudflare-pages.yml)
  succeeded. A red cross means the build failed; send the error to the site
  administrator.
- Make sure the change was pushed to `main` and that the date uses dots
  (`DD.MM.YYYY`).
- Hard-refresh <https://www.georgehadow.com/concerts> (or wait a minute and
  refresh again).
