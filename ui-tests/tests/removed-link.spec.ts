import { expect, IJupyterLabPageFixture } from '@jupyterlab/galata';
import { APIRequestContext, Locator, Page } from '@playwright/test';
import {
  BACKEND_PORT_2,
  backendPath,
  bookmarks,
  contextMenu,
  holdRequest,
  openPanel,
  PANEL_ID,
  PLUGIN_ID,
  plusMenu,
  row,
  section,
  test,
  WRITE_ROUTE
} from './helpers';

// DEF-LINK-74-REMOVED-RETURNS: a removed Links bookmark of a page open in a lab tab stays removed in the
// panel, in the tab mark and in the saved settings. The real settings of the test server, as in
// storage.spec.ts; each test first writes the value it starts from.
test.use({ mockSettings: false, autoGoto: false });

const SETTING = `/lab/api/settings/${PLUGIN_ID}`;

/** The tab's title and the link's name, as the owner's link. */
const NAME = 'AWS login';

/** A page of the real service behind the proxy that declares a favicon, so the link's favicon read ends in a save. */
const PAGE = backendPath('iconic');

/** The page's own title, which names its Proxy section row. */
const PAGE_TITLE = 'iconic';

async function seed(
  request: APIRequestContext,
  value: Record<string, unknown>
): Promise<void> {
  const response = await request.put(SETTING, {
    data: { raw: JSON.stringify({ bookmarks: value }) }
  });
  expect(response.ok()).toBe(true);
}

/** The saved links, in folders too, whose URL is the page's. */
async function savedPageLinks(request: APIRequestContext): Promise<string[]> {
  const response = await request.get(SETTING);
  expect(response.ok()).toBe(true);
  const urls: string[] = [];
  const walk = (nodes: any[]): void =>
    nodes.forEach(node =>
      node.kind === 'folder' ? walk(node.children) : urls.push(node.url)
    );
  walk((await response.json()).settings.bookmarks.links);
  return urls.filter(url => url.endsWith(PAGE));
}

function tabOf(page: Page, name = NAME): Locator {
  return page.getByRole('main').getByRole('tab', { name });
}

/** The Proxy section row of the page. */
function proxyRow(page: IJupyterLabPageFixture): Locator {
  return section(page, 'recent')
    .locator('.jp-BookmarksPanel-row')
    .filter({ hasText: PAGE_TITLE });
}

/** The number of saves through the write route the page finished, counted from this call. */
function countSaves(page: Page): () => number {
  let saves = 0;
  page.on('requestfinished', request => {
    if (
      request.method() === 'POST' &&
      request.url().includes('/settings-write')
    ) {
      saves++;
    }
  });
  return () => saves;
}

/**
 * Opens the page as a lab tab titled `NAME` through the command a Proxy page and a launcher
 * button run, and waits for its image and fetch.
 */
async function openPage(page: Page, baseURL: string): Promise<void> {
  await page.evaluate(
    async ({ url, title }) => {
      await (window as any).jupyterapp.commands.execute('server-proxy:open', {
        url,
        title,
        newBrowserTab: false,
        id: `server-proxy:${title}`
      });
    },
    { url: `${baseURL}/${PAGE}`, title: NAME }
  );
  await expect(tabOf(page)).toBeVisible();
  await expect(
    page.frameLocator(`iframe[src$="${PAGE}"]`).locator('body')
  ).toHaveAttribute('data-done', 'yes');
}

async function closeTab(page: Page, name: string): Promise<void> {
  await tabOf(page, name).locator('.lm-TabBar-tabCloseIcon').click();
  await expect(tabOf(page, name)).toHaveCount(0);
}

/** Adds the open tab through its tab menu and waits until the link's row shows the stored favicon. */
async function addLink(page: IJupyterLabPageFixture): Promise<void> {
  await contextMenu(page, tabOf(page), 'Add Tab to Bookmarks');
  await expect(
    row(page, NAME).locator('img.jp-BookmarksPanel-rowIcon')
  ).toHaveAttribute('src', /^data:image\//);
  await expect(tabOf(page)).toHaveAttribute('data-bookmark', 'brand');
}

/**
 * Reloads the lab and waits for its layout restore, as recent.spec.ts: a restored proxy tab can
 * navigate after the load. server-proxy registers its tab restore after an awaited request, often
 * after the layout restore has run, so the page's tab opens again when the reload did not bring it.
 */
async function reloadLab(
  page: IJupyterLabPageFixture,
  baseURL: string
): Promise<void> {
  const loaded = page.waitForEvent('domcontentloaded');
  await page.evaluate(() => location.reload()).catch(() => undefined);
  await loaded;
  await page.waitForFunction(async () => {
    const app = (window as any).jupyterapp;
    if (typeof app !== 'object') {
      return false;
    }
    await app.restored;
    return true;
  });
  await page.locator(`.jp-SideBar [data-id="${PANEL_ID}"]`).first().waitFor();
  if ((await tabOf(page).count()) === 0) {
    console.log('the reload did not restore the page tab; it opens again');
    await openPage(page, baseURL);
  }
}

/**
 * A second lab page in the same browser, on a workspace of its own as JupyterLab gives a
 * second window, with the Bookmarks panel and the page's tab open.
 */
async function openSecondPage(
  page: IJupyterLabPageFixture,
  baseURL: string
): Promise<Page> {
  const second = await page.context().newPage();
  await second.goto(`${baseURL}/lab/workspaces/second-${Date.now()}`);
  await second.waitForFunction(async () => {
    const app = (window as any).jupyterapp;
    if (typeof app !== 'object') {
      return false;
    }
    await app.restored;
    return true;
  });
  await second.evaluate(
    id => (window as any).jupyterapp.shell.activateById(id),
    PANEL_ID
  );
  await openPage(second, baseURL);
  return second;
}

/**
 * The page's browser tab becomes visible again (ACC-PANEL-160-REFRESH-VISIBLE). Headless Chromium keeps
 * every page visible and fires no visibilitychange on bringToFront, so the page dispatches the event
 * a browser fires when its tab is shown; visibilityState is already 'visible'.
 */
async function showAgain(page: Page): Promise<void> {
  expect(await page.evaluate(() => document.visibilityState)).toBe('visible');
  await page.evaluate(() =>
    document.dispatchEvent(new Event('visibilitychange'))
  );
}

/** The link is in neither the panel nor the tab's mark of `page`, nor in the saved settings; `where` names the page in a failure. */
async function expectRemoved(
  page: Page,
  request: APIRequestContext,
  tab: Locator,
  where = 'the page that removed it'
): Promise<void> {
  await expect(tab, `${where}: the page tab`).toBeVisible();
  await expect(section(page as any, 'links')).toBeVisible();
  await expect(row(page as any, NAME), `${where}: the panel row`).toHaveCount(
    0
  );
  await expect(tab, `${where}: the tab mark`).not.toHaveAttribute(
    'data-bookmark'
  );
  expect(await savedPageLinks(request), 'the saved settings').toEqual([]);
}

const REMOVALS: [string, (page: IJupyterLabPageFixture) => Promise<void>][] = [
  [
    'Remove Bookmark in the panel',
    page => contextMenu(page, row(page, NAME), 'Remove Bookmark')
  ],
  [
    'Remove Tab from Bookmarks in the tab menu',
    page => contextMenu(page, tabOf(page), 'Remove Tab from Bookmarks')
  ]
];

/** A folder with a bookmark, so the second page has a folder to fold. */
const WORK = {
  kind: 'folder',
  id: 'work',
  name: 'Work',
  children: [
    {
      kind: 'link',
      id: 'docs',
      name: 'Docs',
      url: backendPath('docs', BACKEND_PORT_2)
    }
  ]
};

for (const [how, remove] of REMOVALS) {
  test.describe(how, () => {
    test('a. the favicon read ends after the removal, then the page reloads', async ({
      page,
      request,
      baseURL
    }) => {
      await seed(request, bookmarks());
      await page.goto();
      await openPanel(page);
      await openPage(page, baseURL!);
      // The Proxy row reads the same page for its title and favicon; once both are done, the next read is the link's.
      await expect(
        proxyRow(page).locator('img.jp-BookmarksPanel-rowIcon')
      ).toHaveAttribute('src', /^data:image\//);
      const read = await holdRequest(
        page,
        `${baseURL}/${PAGE}`,
        sent => sent.resourceType() === 'fetch'
      );
      const saves = countSaves(page);

      await contextMenu(page, tabOf(page), 'Add Tab to Bookmarks');
      await expect(row(page, NAME)).toBeVisible();
      await expect(tabOf(page)).toHaveAttribute('data-bookmark', 'brand');
      await read.held;
      await remove(page);
      // The add and the removal are saved; the favicon read is still held.
      await expect.poll(saves).toBe(2);
      expect(await savedPageLinks(request)).toEqual([]);
      read.release();
      // The favicon read saves what it read.
      await expect.poll(saves).toBe(3);

      await reloadLab(page, baseURL!);
      await openPanel(page);
      await expectRemoved(page, request, tabOf(page));
    });

    for (const [action, save] of [
      [
        'adds another bookmark',
        async (second: Page, baseURL: string) => {
          await plusMenu(second as any, 'Links', 'New Bookmark...');
          const dialog = second.locator('.jp-Dialog');
          await dialog.getByLabel('Name').fill('Other');
          await dialog
            .getByLabel('URL')
            .fill(`${baseURL}/${backendPath('other', BACKEND_PORT_2)}`);
          await dialog.locator('.jp-mod-accept').click();
          await expect(dialog).toHaveCount(0);
          await expect(row(second as any, 'Other')).toBeVisible();
        }
      ],
      [
        'folds a folder',
        async (second: Page) => {
          await row(second as any, 'Work').click();
          await expect(row(second as any, 'Work')).toHaveAttribute(
            'aria-expanded',
            'false'
          );
        }
      ],
      [
        'changes the marker colour, as the Settings Editor saves',
        async (second: Page) => {
          await second.evaluate(async plugin => {
            const galata = (window as any).galata;
            // Reading `app` binds the lab to galata's helpers; galata's page fixture does that for its own page only.
            void galata.app;
            const registry = await galata.getPlugin(
              '@jupyterlab/apputils-extension:settings'
            );
            await registry.set(plugin, 'markColour', 'red');
          }, PLUGIN_ID);
        }
      ]
    ] as [string, (second: Page, baseURL: string) => Promise<void>][]) {
      test(`b. a second lab page loaded before the removal ${action}`, async ({
        page,
        request,
        baseURL
      }) => {
        test.slow();
        await seed(request, bookmarks({ links: [WORK] }));
        await page.goto();
        await openPanel(page);
        await openPage(page, baseURL!);
        await addLink(page);
        const second = await openSecondPage(page, baseURL!);
        await expect(row(second as any, NAME)).toBeVisible();
        await expect(tabOf(second)).toHaveAttribute('data-bookmark', 'brand');

        await remove(page);
        await expect.poll(() => savedPageLinks(request)).toEqual([]);
        console.log(
          `[${how} / ${action}] second page after the removal, before its own action: ` +
            `rows named "${NAME}" ${await row(second as any, NAME).count()}, ` +
            `tab data-bookmark ${await tabOf(second).getAttribute('data-bookmark')}`
        );
        await save(second, baseURL!);

        // The saved settings and the page that removed it.
        expect(await savedPageLinks(request)).toEqual([]);
        await expectRemoved(page, request, tabOf(page));
        // The second page, once its browser tab is visible again; a save of its own reloaded it already.
        const fold = await row(second as any, 'Work').getAttribute(
          'aria-expanded'
        );
        await showAgain(second);
        await expectRemoved(second, request, tabOf(second), 'the second page');
        await expect(
          row(second as any, 'Work'),
          'the second page: the folder keeps its fold'
        ).toHaveAttribute('aria-expanded', fold!);
        await second.close();
      });
    }

    test('c. the tab closes and reopens, then opens from its Proxy section row', async ({
      page,
      request,
      baseURL
    }) => {
      await seed(request, bookmarks());
      await page.goto();
      await openPanel(page);
      await openPage(page, baseURL!);
      await addLink(page);
      await expect(proxyRow(page)).toBeVisible();

      await remove(page);
      await expect.poll(() => savedPageLinks(request)).toEqual([]);
      await expect(tabOf(page)).not.toHaveAttribute('data-bookmark');

      await closeTab(page, NAME);
      await openPage(page, baseURL!);
      await expectRemoved(page, request, tabOf(page));

      await closeTab(page, NAME);
      await proxyRow(page).click();
      await expect(
        page.frameLocator(`iframe[src$="${PAGE}"]`).locator('body')
      ).toHaveAttribute('data-done', 'yes');
      await expectRemoved(page, request, tabOf(page, PAGE_TITLE));
    });

    test('d. the removal comes while the add is still saving', async ({
      page,
      request,
      baseURL
    }) => {
      await seed(request, bookmarks());
      await page.goto();
      await openPanel(page);
      await openPage(page, baseURL!);
      // The add saves twice: the link, then the favicon it read. The second save is held.
      let posts = 0;
      const favicon = await holdRequest(
        page,
        WRITE_ROUTE,
        sent => sent.method() === 'POST' && ++posts === 2
      );
      const saves = countSaves(page);

      await contextMenu(page, tabOf(page), 'Add Tab to Bookmarks');
      await expect(row(page, NAME)).toBeVisible();
      await expect(tabOf(page)).toHaveAttribute('data-bookmark', 'brand');
      await favicon.held;
      await remove(page);
      favicon.release();
      // The favicon's save, then the removal.
      await expect.poll(saves).toBe(3);
      await expectRemoved(page, request, tabOf(page));

      await reloadLab(page, baseURL!);
      await openPanel(page);
      await expectRemoved(page, request, tabOf(page));
    });
  });
}
