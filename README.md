# George Hadow Concert Scraper

A Next.js web application that scrapes and displays upcoming concert dates for George Hadow from kuhnfumusic.com.

## Features

- 🎵 Real-time concert data scraping from kuhnfumusic.com/tour-dates
- 📱 Responsive design that works on all devices
- ⚡ Fast Next.js application with server-side rendering
- 🔄 Automatic data fetching and display
- 🎫 Direct links to ticket purchases
- ➕ Manual concert file and terminal helper
- 📅 Automatic sorting into upcoming and past concerts

## Tech Stack

- **Next.js** - Static export of React pages
- **React** - UI library
- **Cheerio** - HTML parsing and scraping
- **Cloudflare Pages** - Hosting and serverless API functions

## Getting Started

### Prerequisites

- Node.js 22.23+ installed
- npm or yarn package manager

### Installation

1. Clone the repository:
```bash
git clone https://github.com/TablesNextJargon/glhwebsite.git
cd glhwebsite
```

2. Install dependencies:
```bash
npm install
```

3. Run the development server:
```bash
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
george-hadow-concerts/
├── pages/                # Next.js pages and local development API routes
├── functions/api/        # Cloudflare Pages Functions for production
├── lib/                  # Shared scraping, date, and header helpers
├── components/           # Shared React components
├── data/                 # Legacy manual concert JSON
├── public/               # Static assets, including concerts.txt
├── scripts/              # Concert helper CLI
├── workers/contact/      # Private contact Worker
├── styles/               # Global CSS
├── tests/                # Hardening tests
├── package.json          # Dependencies and scripts
├── next.config.js        # Next.js configuration
├── AGENTS.md             # Development guidelines for AI agents
└── README.md             # This file
```

## Manual Concert Management

Manual concerts are managed via a text file in the repository. This approach is simpler and more maintainable than user interface forms.

For a non-technical step-by-step guide to share with the site owner, see
[`docs/updating-concerts.md`](docs/updating-concerts.md).

### Managing Manual Concerts

1. **Edit the `public/concerts.txt` file** in the repository (or directly on
   GitHub in the browser; committing to `main` triggers the automatic deploy)
2. Or use the helper: `npm run concert:add` (interactive) or
   `npm run concert:add -- "DD.MM.YYYY" "Venue" "City" ["Link"] ["Band"]`
3. **Format**: `Date|Venue|City|Link|Band` (one concert per line; link and band
   are optional and band defaults to `KUHN FU`)
4. **Example**:
   ```
   15.12.2024|Blue Note|New York, NY|https://example.com
   20.12.2024|Jazz Cafe|London, UK|https://jazzcafe.com|NEST
   ```

### File Format Details

- **Date**: Required `DD.MM.YYYY` format (for example `05.02.2027`)
- **Venue**: Name of the venue
- **City**: City and optional state/country
- **Link**: Optional ticket purchase URL
- **Band**: Optional band/project name; defaults to `KUHN FU`
- **Comments**: Lines starting with `#` are ignored

### File Location

The `concerts.txt` file must be placed in the `public/` directory to be accessible by the application.

Manual and scraped concerts are merged, deduplicated, and sorted chronologically.

## API Endpoints

### GET /api/gigs

Returns all merged concerts (upcoming and past), sorted chronologically. Ticket
links are restricted to `http://` and `https://`.

**Response Format:**
```json
[
  {
    "date": "15.01.2027",
    "venue": "The Venue Name",
    "city": "City, Country",
    "band": "KUHN FU",
    "link": "https://ticket-link.com",
    "source": "scraped"
  }
]
```

## Development

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint
- `npm run lint:fix` - Auto-fix ESLint issues

### Code Quality

This project follows strict coding standards defined in `AGENTS.md`. Key guidelines:

- TypeScript for type safety
- ESLint for code linting
- Prettier for code formatting
- Functional React components
- Proper error handling

## Deployment

The site is hosted on Cloudflare Pages at https://www.georgehadow.com/.
The apex domain redirects to `www`. Next.js exports static pages to `out/`;
Pages Functions in `functions/api/` provide the live concert API and contact form.
Scraped concert data is refreshed at the edge every 24 hours and retained for up
to 7 days, so the last good scrape keeps working if an upstream site is down.
The exported concert page provides initial content before the live refresh.

`lib/concerts.js` is the authoritative scraper for the build, development API,
and Pages Function. Manual gigs from `data/concerts-manual.json` and
`public/concerts.txt` are merged and deduplicated before chronological sorting.
Text entries use the documented `Date|Venue|City|Link` format and default to KUHN FU.
The build and development API read the text file from disk; Pages reads the current
deployed asset on every API request. Only scraped gigs enter the edge cache; expired
scrapes are refreshed and stale entries are served if the refresh fails.

Security headers for exported pages and assets live in `public/_headers`.
`functions/api/_middleware.ts` applies the matching policy to API responses,
including contact errors and redirects, because Pages asset rules do not cover
Functions. HSTS is scoped to the production domains without `includeSubDomains`
or preload. Local HTTP development does not require HSTS.

The CSP allows same-origin resources and API calls, YouTube frames and thumbnails,
and Cloudflare Turnstile scripts, frames, and connections. Inline scripts remain
allowed for the pre-paint theme initializer, existing structured data, and Next.js
inline output; inline styles remain allowed for React styles and styled-jsx.
This is a baseline policy, not a nonce-based strict CSP. There is no `unsafe-eval`.
The theme initializer reads `localStorage.theme` (`light` or `dark`) before the body
paints, falling back to the system preference when unset, invalid, or inaccessible.
The React provider follows system changes only when no valid preference is saved.
There is currently no on-page theme toggle.

Run `npm run test:hardening` for focused theme, policy, and concert-loading checks.

### Deploy an update

```bash
npm ci
npm run lint
npm run build
npx wrangler pages deploy out --project-name george-hadow --branch main
```

Run the upload from the repository root so the uploader includes `functions/`.
Use `cf` for project and domain management; the Pages directory uploader uses
Wrangler because `cf pages deployments create` only accepts already-uploaded assets.

GitHub Actions deploys automatically on every push to `main` using
`.github/workflows/deploy-cloudflare-pages.yml` (about one minute), including
edits made in the GitHub web interface. The workflow can also be started
manually from the Actions tab with `workflow_dispatch`. The manual command
above remains available for local deployments.

### Turnstile contact form

The native `/contact` form posts name, reply email, enquiry type (Booking,
Collaboration, Press, Other), subject, message, and `cf-turnstile-response` to
`/api/contact`. Pages forwards it through the private `CONTACT_WORKER` service
binding to `george-hadow-contact`. The Worker applies a per-IP rate limit
(5 submissions per minute) using a Cloudflare Rate Limiting binding, then
verifies Turnstile server-side (success, `contact` action, and an exact
production hostname) before awaiting Cloudflare Email Service delivery. This account allows 1,000 messages/day and
requires a verified recipient destination. The visitor's email becomes Reply-To.
The recipient is `georgehadow@gmail.com`, stored only as a Worker secret; it is
never returned in responses or included in the static site or browser bundle.
SendGrid is no longer used, including by the legacy development scraper.

Production resources:

- Turnstile widget: **George Hadow contact**, managed mode, site key
  `0x4AAAAAAGUlqtc21_lsGG6B`.
- Widget domains: `www.georgehadow.com`, `georgehadow.com`, `localhost`, `127.0.0.1`.
- Worker `TURNSTILE_HOSTNAMES`: `www.georgehadow.com,georgehadow.com`.
  Local hostnames must never be allowed by the production Worker.
- Email sending subdomain: `contact.georgehadow.com`, authenticated through
  Cloudflare's SPF, DKIM, and DMARC records. Existing domain mail routing is preserved.
- Pages production service binding: `CONTACT_WORKER` → `george-hadow-contact`.
  Preview deployments should use a separate test Worker and widget; production
  deliberately rejects preview hostnames.

Worker secrets (Cloudflare dashboard → **Workers & Pages → george-hadow-contact
→ Settings → Variables and Secrets**):

| Secret | Purpose |
| --- | --- |
| `TURNSTILE_SECRET` | Matching secret for the contact widget |
| `CONTACT_TO` | Private destination address, `georgehadow@gmail.com` |
| `CONTACT_FROM` | Authenticated sender, `website@contact.georgehadow.com` |

The Gmail destination is verified in Cloudflare. If the recipient changes,
confirm the new destination using Cloudflare’s verification email before testing.

The static Next.js build requires `NEXT_PUBLIC_TURNSTILE_SITE_KEY`. It is public;
copy `.env.example` to `.env.local` and set the site key above. A missing site key
shows an unavailable message and disables submission. Never put Worker secrets
in `NEXT_PUBLIC_*` variables or in `public/`.

For Worker changes, run:

```bash
npm run check:contact
npm run test:contact
npm run contact:build
npm run contact:deploy
```

`workers/contact/cloudflare.config.ts` declares the Worker, its email binding, and
its rate-limit binding. The build uses the Cloudflare Vite adapter. Deploy the
Worker after changing these settings so the live contact endpoint receives them. The initial setup stores secrets in
`.contact-secrets.json` (gitignored, permissions 0600). To upload these when creating
or rotating the Worker, run from `workers/contact/`:

```bash
npx cf deploy --secrets-file ../../.contact-secrets.json
```

Keep that file private. Existing Worker secrets are preserved on ordinary deployments.
After changing the public site key, rebuild and upload the static Pages site too.

### Local contact development

Use Node.js 22.23+ and run `npm ci` at the repository root (includes the Worker
workspace). Copy `workers/contact/.dev.vars.example` to
`workers/contact/.dev.vars`, and use Cloudflare's public always-pass **test** site
key `1x00000000000000000000AA` in `.env.local`. These test keys must never be
used in production. Start `npm run contact:dev` in one terminal and `npm run dev`
in another. The Next.js development API proxies to the local Worker on port 8787.
The Worker development hostnames are overridden in `.dev.vars`; email sending
is simulated locally unless remote bindings are explicitly enabled.

The automated contact checks stub Siteverify and email delivery; they do not
send real messages. They cover successful delivery, native redirects, invalid
and expired verification, action/hostname mismatches, malformed/oversized input,
origin checks, missing configuration, provider failures, and the Pages proxy.
A final live check requires a real visitor token: submit once on the production
contact page, confirm receipt in the destination inbox, then verify that reusing
the same token is rejected. Automated tests are not proof of inbox delivery.

## Manual Concert File

The `concerts.txt` file contains manually added concerts that complement the automatically scraped data. This file is loaded at runtime and concerts are merged with the scraped data.

Concert scraping needs no secret. The contact Worker requires the private settings listed above.

## Contributing

1. Follow the coding guidelines in `AGENTS.md`
2. Test your changes locally
3. Run linting before committing
4. Create descriptive commit messages

## License

MIT License - see LICENSE file for details.

## Disclaimer

This application scrapes data from kuhnfumusic.com. Please respect the website's terms of service and robots.txt. This is for informational purposes only.
