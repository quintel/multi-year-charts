/**
 * @jest-environment node
 */
import type { NextApiRequest, NextApiResponse } from 'next';

import handler from '../../pages/api/version';

const makeRes = () => {
  const res: Partial<NextApiResponse> = {};
  res.status = jest.fn().mockReturnValue(res) as any;
  res.json = jest.fn().mockReturnValue(res) as any;
  return res as NextApiResponse;
};

afterEach(() => {
  delete process.env.VERSION_TAG;
});

describe('/api/version', () => {
  it("returns this Version's tag", () => {
    process.env.VERSION_TAG = '2027';
    const res = makeRes();

    handler({} as NextApiRequest, res);

    expect(res.json).toHaveBeenCalledWith({ tag: '2027' });
  });

  it('falls back to latest when no tag is set', () => {
    const res = makeRes();

    handler({} as NextApiRequest, res);

    expect(res.json).toHaveBeenCalledWith({ tag: 'latest' });
  });
});
