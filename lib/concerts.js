import * as cheerio from 'cheerio/slim';

import manualConcerts from '../data/concerts-manual.json';
import { mergeGigs, parseConcertDate } from './concert-dates';

// Only absolute HTTP(S) links are safe to render as ticket anchors.
function sanitizeLink(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  try {
    const url = new URL(raw);
    return url.protocol === 'http:' || url.protocol === 'https:' ? raw : '';
  } catch {
    return '';
  }
}

function resolveScrapedLink(value, base) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  try {
    const url = new URL(raw, base);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    return url.href;
  } catch {
    return '';
  }
}

async function scrapeKuhnFu() {
  const gigs = [];

  try {
    console.log('Attempting to fetch concert data...');

    const response = await fetch('https://kuhnfumusic.com/tour-dates', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,image/apng,*/*;q=0.8',
      },
      signal: AbortSignal.timeout(20000),
    });

    if (!response.ok) throw new Error(`KUHN FU returned ${response.status}`);
    const data = await response.text();

    if (!data || data.length < 1000) {
      throw new Error('KUHN FU response is too small');
    }

    const $ = cheerio.load(data);
    const pageTitle = $('title').text();

    if (!pageTitle.includes('Tour Dates')) {
      throw new Error(`Unexpected KUHN FU page title: ${pageTitle}`);
    }

    const concertTable = $('.content-table table').length > 0
      ? $('.content-table table')
      : $('table').first();

    const readRows = (table, source) => {
      table.find('tr').each((_, row) => {
        const cells = $(row).find('td');
        if (cells.length >= 3) {
          const dateText = $(cells[0]).text().trim();
          const cityText = $(cells[1]).text().trim();
          const venueText = $(cells[2]).text().trim();
          const link = $(cells[0]).find('a').attr('href') ||
                       $(cells[1]).find('a').attr('href') ||
                       $(cells[2]).find('a').attr('href') || '';

          const dateRegex = /^\d{1,2}\.\d{1,2}\.\d{4}$/;
          if (dateText && dateRegex.test(dateText) && venueText && cityText) {
            gigs.push({
              date: dateText,
              venue: venueText,
              city: cityText,
              band: 'KUHN FU',
              link: resolveScrapedLink(link, 'https://kuhnfumusic.com'),
              source
            });
          }
        }
      });
    };
    readRows(concertTable, 'scraped');
    if (gigs.length === 0) readRows($('table'), 'scraped-comprehensive');

  } catch (error) {
    console.error('Failed to scrape KUHN FU:', error.message);
  }

  return gigs;
}

async function scrapeLabasheeda() {
  const gigs = [];

  try {
    const labasheedaResponse = await fetch('https://www.labasheeda.nl/agenda/', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
      signal: AbortSignal.timeout(15000)
    });

    if (!labasheedaResponse.ok) throw new Error(`Labasheeda returned ${labasheedaResponse.status}`);
    const $lab = cheerio.load(await labasheedaResponse.text());
    const events = $lab('.event_listing');

    events.each((_, elem) => {
      const title = $lab(elem).find('a h3.wpem-heading-text').text().trim();
      const dateTimeText = $lab(elem).find('a .wpem-event-date-time-text').text().trim();
      const locationText = $lab(elem).find('a .wpem-event-location-text').text().trim();
      const link = $lab(elem).find('a.wpem-event-action-url').attr('href');

      const dateMatch = dateTimeText.match(/(\d{2}-\d{2}-\d{4})/);

      if (dateMatch && title) {
        const [day, month, year] = dateMatch[1].split('-');
        gigs.push({
          date: `${day}.${month}.${year}`,
          venue: title,
          city: locationText,
          band: 'Labasheeda',
          link: sanitizeLink(link),
          source: 'labasheeda'
        });
      }
    });
  } catch (error) {
    console.log('Failed to scrape labasheeda:', error.message);
  }

  return gigs;
}

export async function scrapeConcerts() {
  const [kuhnGigs, labasheedaGigs] = await Promise.all([
    scrapeKuhnFu(),
    scrapeLabasheeda()
  ]);
  return [...kuhnGigs, ...labasheedaGigs];
}

export function loadManualConcerts(text = '') {
  try {
    const textConcerts = text.split(/\r?\n/).flatMap(line => {
      if (!line.trim() || line.trim().startsWith('#')) return [];
      const [date, venue, city, link = '', band = ''] = line.split('|').map(value => value.trim());
      if (!parseConcertDate(date) || !venue || !city) return [];
      return [{
        date,
        venue,
        city,
        band: band || 'KUHN FU',
        link: sanitizeLink(link),
        source: 'manual'
      }];
    });
    return mergeGigs(manualConcerts.map(gig => ({
      date: gig.date,
      venue: gig.venue,
      city: gig.city,
      band: gig.band,
      link: sanitizeLink(gig.link),
      source: 'manual'
    })), textConcerts);
  } catch {
    return [];
  }
}

export function sortGigsByDate(gigs) {
  return gigs.sort((a, b) => (parseConcertDate(a.date) ?? 0) - (parseConcertDate(b.date) ?? 0));
}

export async function getAllConcerts(manualText = '') {
  const [scrapedGigs, manualGigs] = await Promise.all([
    scrapeConcerts(),
    Promise.resolve(loadManualConcerts(manualText))
  ]);
  return sortGigsByDate(mergeGigs(manualGigs, scrapedGigs));
}
