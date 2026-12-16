import { expect, IJupyterLabPageFixture } from '@jupyterlab/galata';
import {
  backendPath,
  closedTabSaved,
  mockBookmarks,
  openPanel,
  PANEL_ID,
  section,
  test,
  workspaceSaved
} from './helpers';

// DEF-PROXY-75-NEW-FAVICON: a Proxy row added while its page served no favicon gets the favicon the page
// gains at its next open, in the same lab page load and after a reload (ACC-RECENT-153-ROW-ICON).
test.use({ mockSettings: mockBookmarks() });

/** The state key of the Proxy section's list. */
const LIST_KEY = 'jupyterlab_bookmarks_manager_extension:recent-proxy';

/** The page's own title, which names its Proxy section row. */
const TITLE = 'gains';
const PATH = backendPath(TITLE);

/** The Proxy section row of the page. */
const recentRow = (page: IJupyterLabPageFixture) =>
  section(page, 'recent')
    .locator('.jp-BookmarksPanel-row')
    .filter({ hasText: TITLE });

/** The page in its lab tab. */
const pageFrame = (page: IJupyterLabPageFixture) =>
  page.frameLocator(`iframe[src$="${PATH}"]`);

/**
 * Reloads the lab and waits for it to start, as `reloadLab` of recent.spec.ts: it waits on the new
 * document, because Galata's `page.reload` polls for `jupyterapp.started` once.
 */
async function reloadLab(page: IJupyterLabPageFixture): Promise<void> {
  const loaded = page.waitForEvent('domcontentloaded');
  await page.evaluate(() => location.reload()).catch(() => undefined);
  await loaded;
  await page.waitForFunction(async () => {
    const app = (window as any).jupyterapp;
    if (typeof app !== 'object') {
      return false;
    }
    await app.started;
    return true;
  });
  await page.locator(`.jp-SideBar [data-id="${PANEL_ID}"]`).first().waitFor();
}

/**
 * The page `gains` of proxy_backend.py, which declares no favicon; once `gain` runs, every load and read
 * of it declares `logo.svg` beside it, which the backend serves as image/svg+xml. `pageReads` counts the
 * fetches of the page from the lab page: the title read of a new row, then each favicon read.
 * Chromium of this suite refuses a fetch of a URL ending in `favicon.ico` before any request, so a
 * read of the page with no icon link ends in `No favicon for`, as one answered by a non-image does.
 */
async function pageThatGainsIcon(
  page: IJupyterLabPageFixture,
  baseURL: string
): Promise<{
  gain: () => void;
  pageReads: () => number;
  readsDone: () => Promise<unknown>;
}> {
  const url = `${baseURL}/${PATH}`;
  let served = false;
  await page.route(url, async route => {
    if (!served) {
      return route.fallback();
    }
    const response = await route.fetch();
    const body = (await response.text()).replace(
      '</head>',
      '<link rel="icon" href="logo.svg"></head>'
    );
    await route.fulfill({ response, body });
  });
  const reads: Promise<unknown>[] = [];
  page.on('request', request => {
    if (request.url() === url && request.resourceType() === 'fetch') {
      reads.push(request.response().then(response => response?.finished()));
    }
  });
  return {
    gain: () => (served = true),
    pageReads: () => reads.length,
    readsDone: () => Promise.all(reads)
  };
}

/** Opens `gains` in a lab tab through the command the launcher runs, and waits for its image and fetch. */
async function openInLabTab(
  page: IJupyterLabPageFixture,
  baseURL: string
): Promise<void> {
  await page.evaluate(
    async ({ url, title }) => {
      await (window as any).jupyterapp.commands.execute('server-proxy:open', {
        url,
        title,
        newBrowserTab: false,
        id: `server-proxy:${title}`
      });
    },
    { url: `${baseURL}/${PATH}`, title: TITLE }
  );
  await expect(page.activity.getTabLocator(TITLE)).toBeVisible();
  await expect(pageFrame(page).locator('body')).toHaveAttribute(
    'data-done',
    'yes'
  );
}

async function closeTab(page: IJupyterLabPageFixture): Promise<void> {
  await page.activity
    .getTabLocator(TITLE)
    .locator('.lm-TabBar-tabCloseIcon')
    .click();
  await expect(page.activity.getTabLocator(TITLE)).toHaveCount(0);
}

/** Adds the row while the page serves no favicon, waits for its reads, and checks the row shows the web icon. */
async function addRowWithoutIcon(
  page: IJupyterLabPageFixture,
  baseURL: string,
  icon: Awaited<ReturnType<typeof pageThatGainsIcon>>
): Promise<void> {
  await openPanel(page);
  await openInLabTab(page, baseURL);
  await expect(recentRow(page)).toHaveCount(1);
  // The title read, then the favicon read; the page each answered declares no icon.
  await expect.poll(icon.pageReads).toBeGreaterThanOrEqual(2);
  await icon.readsDone();
  await expect(
    recentRow(page).locator('.jp-BookmarksPanel-rowIcon svg')
  ).toHaveCount(1);
  await expect(recentRow(page).locator('img')).toHaveCount(0);
  await closeTab(page);
}

/** Opens the page again from its Proxy row; the page it loads now declares the favicon. */
async function reopenFromRow(page: IJupyterLabPageFixture): Promise<void> {
  await recentRow(page).click();
  await expect(pageFrame(page).locator('body')).toHaveAttribute(
    'data-done',
    'yes'
  );
  await expect(pageFrame(page).locator('link[rel="icon"]')).toHaveCount(1);
}

test('a row gets the favicon its page gained at its next open in the same lab page load', async ({
  page,
  baseURL
}) => {
  const icon = await pageThatGainsIcon(page, baseURL!);
  await addRowWithoutIcon(page, baseURL!, icon);

  icon.gain();
  await reopenFromRow(page);
  await expect(
    recentRow(page).locator('img.jp-BookmarksPanel-rowIcon')
  ).toHaveAttribute('src', /^data:image\/svg\+xml/);
});

test('a row gets the favicon its page gained at its next open after a lab page reload', async ({
  page,
  baseURL
}) => {
  const icon = await pageThatGainsIcon(page, baseURL!);
  await addRowWithoutIcon(page, baseURL!, icon);
  await closedTabSaved(page, PATH);
  await workspaceSaved(page, data =>
    (data[LIST_KEY] ?? []).some((row: any) => row.title === TITLE)
  );

  icon.gain();
  await reloadLab(page);
  await openPanel(page);
  await expect(
    recentRow(page).locator('.jp-BookmarksPanel-rowIcon svg')
  ).toHaveCount(1);
  await reopenFromRow(page);
  await expect(
    recentRow(page).locator('img.jp-BookmarksPanel-rowIcon')
  ).toHaveAttribute('src', /^data:image\/svg\+xml/);
});
