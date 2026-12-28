// Returns a timezone-independent YYYYMMDD number for a DD.MM.YYYY concert date.
export function parseConcertDate(value) {
  const match = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(String(value ?? '').trim());
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return year * 10000 + month * 100 + day;
}

function dateValue(gig) {
  return parseConcertDate(gig.date) ?? 0;
}

function gigKey(gig) {
  return [gig.date, gig.venue, gig.city, gig.band]
    .map(value => String(value ?? '').trim().toLowerCase())
    .join('|');
}

export function mergeGigs(primary, secondary) {
  const seen = new Set();
  const merged = [];

  for (const gig of [...primary, ...secondary]) {
    const key = gigKey(gig);
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(gig);
  }

  return merged;
}

export function categorizeGigs(gigs) {
  const today = new Date();
  const todayKey = today.getFullYear() * 10000 +
    (today.getMonth() + 1) * 100 + today.getDate();

  const upcomingGigs = [];
  const pastGigs = [];

  gigs.forEach(gig => {
    const concertDate = parseConcertDate(gig.date);
    if (concertDate === null || concertDate >= todayKey) {
      upcomingGigs.push(gig);
    } else {
      pastGigs.push(gig);
    }
  });

  upcomingGigs.sort((a, b) => dateValue(a) - dateValue(b));
  pastGigs.sort((a, b) => dateValue(b) - dateValue(a));

  return {
    upcoming: upcomingGigs,
    past: pastGigs
  };
}
