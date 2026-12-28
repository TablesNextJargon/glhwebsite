import { getAllConcerts } from '../../lib/concerts';
import { readManualConcertText } from '../../lib/manual-concert-file';

import type { NextApiRequest, NextApiResponse } from 'next';

// Local Next.js development only. Production uses the Pages Function.
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  res.setHeader('Cache-Control', 'no-store');

  try {
    return res.status(200).json(await getAllConcerts(await readManualConcertText()));
  } catch (error) {
    console.error('Unexpected error in gigs API:', error);
    return res.status(503).json({ error: 'Unable to load concert data' });
  }
}
