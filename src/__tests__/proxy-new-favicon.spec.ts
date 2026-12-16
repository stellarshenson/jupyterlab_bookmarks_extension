import { IStateDB } from '@jupyterlab/statedb';
import { IRecentProxyEntry, RecentProxyStore } from '../recent/recent';

// DEF-PROXY-75-NEW-FAVICON: a Proxy row added while its page served no favicon, after the page gains one.
const BASE = 'http://lab/user/a/';
const ROOT = `${BASE}proxy/8765/`;
const PROFILE = `${ROOT}?profile=kolomolo-admin`;
const ICON = 'data:image/svg+xml;base64,PHN2Zy8+';

const page = (url: string, openedAt: number): IRecentProxyEntry => ({
  url,
  title: 'AWS login',
  newBrowserTab: false,
  openedAt
});

/** `icons` is what each page serves now; `values` is the state database, and passing it again is a lab page reload. */
const started = async (
  icons: Record<string, string | undefined>,
  values: Map<string, unknown>
): Promise<{ store: RecentProxyStore; reads: jest.Mock }> => {
  const reads = jest.fn(async (url: string) => icons[url]);
  const store = new RecentProxyStore(
    {
      fetch: async (id: string) => values.get(id),
      save: async (id: string, value: unknown) => {
        values.set(id, value);
      }
    } as unknown as IStateDB,
    BASE,
    reads
  );
  await store.load();
  return { store, reads };
};
const settled = () => new Promise(resolve => setTimeout(resolve));

describe('a Proxy row whose page gains a favicon (DEF-PROXY-75)', () => {
  for (const [how, open] of [
    [
      'reopened from its row (record)',
      (store: RecentProxyStore) => store.record(store.entries[0], 100000)
    ],
    [
      'reopened through the proxy feed on another page (takeSeen)',
      (store: RecentProxyStore) => store.takeSeen([page(PROFILE, 2)], 2, 100000)
    ]
  ] as const) {
    it(`gets the favicon at its next open in the same lab page load and keeps it after a reload, ${how}`, async () => {
      const icons: Record<string, string | undefined> = {};
      const values = new Map<string, unknown>();

      // Step 1: the row is added while the page serves no favicon.
      const first = await started(icons, values);
      await first.store.takeSeen([page(ROOT, 1)], 1, 100000);
      await settled();
      expect(first.reads.mock.calls).toEqual([[ROOT]]);
      expect(first.store.entries[0].icon).toBeUndefined();

      // Step 2: the page gains a favicon; step 3: the row is opened again in the same lab page load.
      icons[ROOT] = ICON;
      await open(first.store);
      await settled();
      // A read that found no icon does not count: the reopen reads again and the row takes the favicon.
      expect(first.reads.mock.calls).toEqual([[ROOT], [ROOT]]);
      expect(first.store.entries[0].icon).toBe(ICON);

      // Step 4: a new lab page load; the row loads with the favicon and reads none, also when opened.
      const reloaded = await started(icons, values);
      expect(reloaded.store.entries[0].icon).toBe(ICON);
      await open(reloaded.store);
      await settled();
      expect(reloaded.reads).not.toHaveBeenCalled();
      expect(reloaded.store.entries[0].icon).toBe(ICON);
    });
  }

  it('reads the favicon of the row URL, not of the page that renamed the row', async () => {
    const icons: Record<string, string | undefined> = {};
    const values = new Map<string, unknown>([
      [
        'jupyterlab_bookmarks_manager_extension:recent-proxy',
        [{ ...page(ROOT, 1), namedBy: PROFILE }]
      ]
    ]);
    const { store, reads } = await started(icons, values);
    icons[PROFILE] = ICON;
    await store.takeSeen([page(PROFILE, 2)], 2, 100000);
    await settled();
    expect(reads.mock.calls).toEqual([[ROOT]]);
    expect(store.entries[0].icon).toBeUndefined();
  });
});
