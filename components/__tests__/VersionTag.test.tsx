import { act, render, screen } from '@testing-library/react';

import VersionTag from '../VersionTag';
import LocaleContext from '../../utils/LocaleContext';
import { resetVersionTagCache } from '../../utils/useVersionTag';

const respondWith = (response: object) => {
  global.fetch = jest.fn().mockResolvedValue(response);
};

const renderTag = () =>
  render(
    <LocaleContext.Provider
      value={{ translate: (id) => id, currentLocale: 'en', setLocale: jest.fn() }}
    >
      <VersionTag />
    </LocaleContext.Provider>
  );

beforeEach(() => resetVersionTagCache());

it('shows latest by name', async () => {
  respondWith({ ok: true, json: async () => ({ tag: 'latest' }) });
  renderTag();

  expect(await screen.findByText('Latest')).toBeInTheDocument();
});

it('shows a stable Version by its tag', async () => {
  respondWith({ ok: true, json: async () => ({ tag: '2027' }) });
  renderTag();

  expect(await screen.findByText('2027')).toBeInTheDocument();
});

it('shows nothing when the tag cannot be fetched', async () => {
  respondWith({ ok: false });
  const { container } = renderTag();

  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  expect(container).toBeEmptyDOMElement();
});
