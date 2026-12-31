import { expect, IJupyterLabPageFixture } from '@jupyterlab/galata';
import { Locator, Page } from '@playwright/test';
import {
  backendPath,
  mockBookmarks,
  openPanel,
  row,
  section,
  test
} from './helpers';

const COPY_COMMAND = 'jupyterlab_bookmarks_manager_extension:copy';

const TREE = mockBookmarks({
  links: [
    {
      kind: 'folder',
      id: 'apps',
      name: 'Apps',
      children: [{ kind: 'link', id: 'mlflow', name: 'MLflow', url: 'mlflow/' }]
    },
    {
      kind: 'link',
      id: 'docs',
      name: 'Docs',
      url: 'https://example.com/docs/'
    },
    { kind: 'link', id: 'lab-path', name: 'Lab path', url: '/lab/tree/notes' }
  ],
  files: [
    {
      kind: 'folder',
      id: 'notes',
      name: 'Notes',
      children: [{ kind: 'file', id: 'a', name: 'a.txt', path: 'notes/a.txt' }]
    },
    { kind: 'file', id: 'b', name: 'b.txt', path: 'b.txt' }
  ],
  sessions: [
    {
      kind: 'session',
      id: 'train',
      name: 'Train session',
      cwd: '/home/lab/work',
      command: 'python train.py',
      env: { K: 'v' }
    },
    {
      kind: 'session',
      id: 'plain',
      name: 'Plain session',
      cwd: '/tmp',
      command: 'sleep 300',
      env: {}
    },
    {
      kind: 'session',
      id: 'env-only',
      name: 'Env only',
      cwd: '/tmp',
      command: '',
      env: { K: 'v' }
    },
    {
      kind: 'session',
      id: 'cwd-only',
      name: 'Cwd only',
      cwd: '/tmp',
      command: '',
      env: {}
    },
    {
      kind: 'session',
      id: 'no-cwd',
      name: 'No cwd',
      cwd: '',
      command: 'sleep 300',
      env: { K: 'v' }
    },
    {
      kind: 'session',
      id: 'quoted',
      name: 'Quoted session',
      cwd: "/tmp/a b'$c",
      command: 'echo $HOME',
      env: { A: "it's $HOME" }
    }
  ]
});

/** The Copy item of the open row context menu. */
const copyItem = (page: IJupyterLabPageFixture) =>
  page.getByRole('menuitem', { name: 'Copy', exact: true });

/** The Proxy section row whose shown title is `name`. */
const recentRow = (page: IJupyterLabPageFixture, name: string) =>
  section(page, 'recent')
    .locator('.jp-BookmarksPanel-row')
    .filter({ hasText: name });

/** Right-clicks `target` and waits for its row menu to offer Copy. */
async function openCopyMenu(
  page: IJupyterLabPageFixture,
  target: Locator
): Promise<void> {
  await target.click({ button: 'right' });
  await expect(copyItem(page)).toBeVisible();
}

/** Clicks Copy on `target`'s row menu and reads the system clipboard. */
async function copyRow(
  page: IJupyterLabPageFixture,
  target: Locator
): Promise<string> {
  await openCopyMenu(page, target);
  await copyItem(page).click();
  return page.evaluate(() => navigator.clipboard.readText());
}

/** Asserts the open menu's entries in order: a command id, or 'separator'. */
async function expectMenuOrder(
  page: IJupyterLabPageFixture,
  commands: string[]
): Promise<void> {
  const items = page.locator('.lm-Menu-content > .lm-Menu-item');
  for (let index = 0; index < commands.length; index++) {
    if (commands[index] === 'separator') {
      await expect(items.nth(index)).toHaveAttribute('data-type', 'separator');
    } else {
      await expect(items.nth(index)).toHaveAttribute(
        'data-command',
        `jupyterlab_bookmarks_manager_extension:${commands[index]}`
      );
    }
  }
}

/** Opens the path under the lab in a browser tab, as a typed URL does, and waits for its requests. */
async function openByUrl(
  page: IJupyterLabPageFixture,
  baseURL: string,
  path: string
): Promise<Page> {
  const tab = await page.context().newPage();
  await tab.goto(`${baseURL}/${path}`);
  await expect(tab.locator('body')).toHaveAttribute('data-done', 'yes');
  return tab;
}

test.describe('row context menu Copy', () => {
  test.use({ mockSettings: TREE });

  test.beforeEach(async ({ page }) => {
    await page
      .context()
      .grantPermissions(['clipboard-read', 'clipboard-write']);
    await openPanel(page);
  });

  // ACC-COPY-168-MENU
  test('Copy is first in the Links, Files and Sessions row menus, above the separator', async ({
    page
  }) => {
    for (const name of ['Docs', 'b.txt', 'Plain session']) {
      await row(page, name).click({ button: 'right' });
      await expect(copyItem(page)).toBeVisible();
      await expect(copyItem(page)).toHaveAttribute(
        'data-command',
        COPY_COMMAND
      );
      await expect(copyItem(page).locator('.lm-Menu-itemIcon svg')).toHaveCount(
        1
      );
      await expectMenuOrder(page, ['copy', 'edit', 'separator', 'remove']);
      await page.keyboard.press('Escape');
    }
  });

  // ACC-COPY-169-FOLDER
  test('a folder row has no Copy entry', async ({ page }) => {
    for (const name of ['Apps', 'Notes']) {
      await row(page, name).click({ button: 'right' });
      await expect(
        page.getByRole('menuitem', { name: 'Rename Folder...', exact: true })
      ).toBeVisible();
      await expect(copyItem(page)).toHaveCount(0);
      await page.keyboard.press('Escape');
    }
  });

  // ACC-COPY-170-LINK
  test('Copy on a Links row copies the absolute URL its tooltip shows', async ({
    page
  }) => {
    const expected = 'https://example.com/docs/';
    await expect(row(page, 'Docs')).toHaveAttribute('title', expected);
    expect(await copyRow(page, row(page, 'Docs'))).toBe(expected);
  });

  // ACC-COPY-171-REL-LINK
  test('Copy on a relative or lab-path link copies the absolute URL', async ({
    page,
    baseURL
  }) => {
    const relative = `${baseURL}/mlflow/`;
    await expect(row(page, 'MLflow')).toHaveAttribute('title', relative);
    expect(await copyRow(page, row(page, 'MLflow'))).toBe(relative);

    const labPath = new URL('/lab/tree/notes', baseURL).href;
    await expect(row(page, 'Lab path')).toHaveAttribute('title', labPath);
    expect(await copyRow(page, row(page, 'Lab path'))).toBe(labPath);
  });

  // ACC-COPY-172-FILE
  test('Copy on a Files row copies the path relative to the server root', async ({
    page
  }) => {
    expect(await copyRow(page, row(page, 'a.txt'))).toBe('notes/a.txt');
    expect(await copyRow(page, row(page, 'b.txt'))).toBe('b.txt');
  });

  // ACC-COPY-173-SESSION
  test('Copy on a Sessions row copies the shell recipe line', async ({
    page
  }) => {
    expect(await copyRow(page, row(page, 'Train session'))).toBe(
      "cd '/home/lab/work' && export K='v'; python train.py"
    );
  });

  // ACC-COPY-174-EMPTY-PARTS
  test('Copy on a Sessions row leaves out empty recipe parts', async ({
    page
  }) => {
    for (const [name, line] of [
      ['Plain session', "cd '/tmp' && sleep 300"],
      ['Env only', "cd '/tmp' && export K='v'"],
      ['Cwd only', "cd '/tmp'"],
      ['No cwd', "export K='v'; sleep 300"]
    ] as const) {
      expect(await copyRow(page, row(page, name))).toBe(line);
    }
  });

  // ACC-COPY-175-QUOTING
  test('Copy on a Sessions row single-quotes spaces, $ and single quotes', async ({
    page
  }) => {
    expect(await copyRow(page, row(page, 'Quoted session'))).toBe(
      "cd '/tmp/a b'\\''$c' && export A='it'\\''s $HOME'; echo $HOME"
    );
  });

  // ACC-COPY-168-MENU, ACC-COPY-176-PROXY
  test('Copy is first in a Proxy row menu and copies the page address', async ({
    page,
    baseURL
  }) => {
    const path = backendPath('Copy page');
    const tab = await openByUrl(page, baseURL, path);
    await tab.close();
    const proxyRow = recentRow(page, 'Copy page');
    await expect(proxyRow).toBeVisible();

    await proxyRow.click({ button: 'right' });
    await expect(copyItem(page)).toBeVisible();
    await expect(copyItem(page)).toHaveAttribute('data-command', COPY_COMMAND);
    await expect(copyItem(page).locator('.lm-Menu-itemIcon svg')).toHaveCount(
      1
    );
    await expectMenuOrder(page, [
      'copy',
      'add-recent',
      'separator',
      'remove-recent'
    ]);
    await expect(proxyRow).toHaveAttribute('data-id', `${baseURL}/${path}`);
    await copyItem(page).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      `${baseURL}/${path}`
    );
  });

  // ACC-COPY-176-PROXY
  test('Copy on a Proxy row keeps copying the held address after another page renames the row', async ({
    page,
    baseURL
  }) => {
    const alpha = backendPath('alpha');
    const beta = backendPath('beta');
    let tab = await openByUrl(page, baseURL, alpha);
    await tab.close();
    await expect(recentRow(page, 'alpha')).toBeVisible();

    tab = await openByUrl(page, baseURL, beta);
    await tab.close();
    const renamed = recentRow(page, 'beta');
    await expect(renamed).toBeVisible();
    await expect(recentRow(page, 'alpha')).toHaveCount(0);
    await expect(renamed).toHaveAttribute('data-id', `${baseURL}/${alpha}`);
    expect(await copyRow(page, renamed)).toBe(`${baseURL}/${alpha}`);
  });
});
