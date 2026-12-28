#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const concertsFile = path.join(repoRoot, 'public', 'concerts.txt');
const actionsUrl = 'https://github.com/TablesNextJargon/glhwebsite/actions/workflows/deploy-cloudflare-pages.yml';
const liveUrl = 'https://www.georgehadow.com/concerts';

function usage() {
  console.log(`
Usage:
  npm run concert:add
  npm run concert:add -- "DD.MM.YYYY" "Venue" "City" ["Ticket link"] ["Band"]

Interactive mode asks for each field. In argument mode, link and band are
optional; pass "" as a placeholder to skip the link and set a band.

Example:
  npm run concert:add -- 14.03.2027 "Jazz Cafe" "London (UK)" "https://jazzcafe.com/tickets" "KUHN FU"
`);
}

function fail(message) {
  console.error(`\nError: ${message}\n`);
  process.exit(1);
}

function git(args, options = {}) {
  return execFileSync('git', args, {
    cwd: repoRoot,
    encoding: 'utf8',
    ...options,
  });
}

function normalizeDate(value) {
  const match = String(value ?? '').trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return `${String(day).padStart(2, '0')}.${String(month).padStart(2, '0')}.${year}`;
}

function cleanField(value, label, required = true) {
  const trimmed = String(value ?? '').trim();
  if (trimmed.includes('|')) fail(`${label} cannot contain the "|" character.`);
  if (required && !trimmed) fail(`${label} is required.`);
  return trimmed;
}

async function promptFields() {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    console.log('\nAdd a concert\n');
    return {
      date: await rl.question('Date (DD.MM.YYYY, e.g. 14.03.2027): '),
      venue: await rl.question('Venue: '),
      city: await rl.question('City (e.g. Berlin (GER)): '),
      link: await rl.question('Ticket link (optional, press Enter to skip): '),
      band: await rl.question('Band (press Enter for KUHN FU): '),
    };
  } finally {
    rl.close();
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    usage();
    return;
  }

  const dryRun = args.includes('--dry-run');
  const positional = args.filter(arg => !arg.startsWith('--'));

  let fields;
  if (positional.length > 0) {
    if (positional.length < 3 || positional.length > 5) {
      usage();
      fail('Expected: DATE "VENUE" "CITY" ["LINK"] ["BAND"]');
    }
    fields = {
      date: positional[0],
      venue: positional[1],
      city: positional[2],
      link: positional[3] ?? '',
      band: positional[4] ?? '',
    };
  } else {
    fields = await promptFields();
  }

  const date = normalizeDate(fields.date);
  if (!date) fail('Date must be a real date in DD.MM.YYYY format (for example 14.03.2027).');

  const venue = cleanField(fields.venue, 'Venue');
  const city = cleanField(fields.city, 'City');
  const link = cleanField(fields.link, 'Ticket link', false);
  if (link && !/^https?:\/\//i.test(link)) {
    fail('Ticket link must start with http:// or https:// (or leave it blank).');
  }
  const band = cleanField(fields.band, 'Band', false) || 'KUHN FU';

  const entryFields = [date, venue, city, link];
  if (band !== 'KUHN FU') entryFields.push(band);
  const entry = entryFields.join('|');

  if (dryRun) {
    console.log(`\nWould add: ${entry}\n`);
    return;
  }

  try {
    const branch = git(['branch', '--show-current']).trim();
    if (branch !== 'main') {
      fail(`You are on branch "${branch || 'detached HEAD'}". Switch to main before adding a concert.`);
    }
    if (git(['status', '--porcelain']).trim()) {
      fail('You have uncommitted changes. Commit or stash them first, then run this again.');
    }
    git(['pull', '--ff-only']);
  } catch (error) {
    const detail = String(error.stderr || error.message).trim();
    fail(`Could not update the repository from GitHub: ${detail}`);
  }

  const text = readFileSync(concertsFile, 'utf8');
  const existing = text.split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#'));

  const duplicate = existing.some(line => {
    const [existingDate, existingVenue, existingCity] = line.split('|').map(value => value.trim());
    return existingDate === date &&
      existingVenue.toLowerCase() === venue.toLowerCase() &&
      existingCity.toLowerCase() === city.toLowerCase();
  });
  if (duplicate) {
    fail('A concert with the same date, venue, and city is already in public/concerts.txt.');
  }

  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(eol);
  const headingIndex = lines.findIndex(line => line.trim() === '# Upcoming Concerts');
  if (headingIndex === -1) {
    lines.push(entry);
  } else {
    lines.splice(headingIndex + 1, 0, entry);
  }
  writeFileSync(concertsFile, lines.join(eol));

  const message = `Add concert: ${venue}, ${city} (${date})`;
  try {
    git(['add', 'public/concerts.txt']);
    git(['commit', '-m', message]);
    git(['push'], { stdio: 'inherit' });
  } catch (error) {
    const detail = String(error.stderr || error.message).trim();
    fail(`The concert was saved in public/concerts.txt but git could not finish the commit/push: ${detail}\nRun "git status" and push the change manually.`);
  }

  console.log(`\nAdded: ${entry}`);
  console.log('Pushed to GitHub. The site usually updates in about a minute.');
  console.log(`Deploy status: ${actionsUrl}`);
  console.log(`Live concerts page: ${liveUrl}\n`);
}

await main();
