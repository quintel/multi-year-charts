import type { NextApiRequest, NextApiResponse } from 'next';

// Returns the tag this Version is deployed as. VERSION_TAG is read at runtime on the server, so the
// browser asks here for it.
const Version = (_req: NextApiRequest, res: NextApiResponse) => {
  res.status(200).json({ tag: process.env.VERSION_TAG ?? 'latest' });
};

export default Version;
