import { Notification } from '@jupyterlab/apputils';
import { ServerConnection } from '@jupyterlab/services';
import { Signal } from '@lumino/signaling';
import { BookmarkStore } from '../model/store';
import { settingsText, WRITE_ATTEMPTS } from '../model/settings_write';
import { addNode } from '../model/tree';
import { IBookmarks, Node } from '../model/types';
import { requestAPI } from '../request';

jest.mock('../request', () => ({ requestAPI: jest.fn() }));
jest.mock('@jupyterlab/apputils', () => ({
  Notification: { warning: jest.fn(), error: jest.fn() }
}));

const serverSettings = {} as ServerConnection.ISettings;
const file = (id: string): Node => ({ kind: 'file', id, name: id, path: id });
const ids = (nodes: Node[]): string[] => nodes.map(n => n.id);

const answer = (status: number, message?: string) =>
  new ServerConnection.ResponseError(
    {
      status,
      statusText: ''
    } as Response,
    message
  );

/**
 * A fake settings server. `reload` returns a settings object read from the saved
 * text; the write route saves after a delay, so a write that did not wait for
 * the previous one would read a stale value, and it refuses a changed base.
 */
function fakeServer() {
  const server = {
    raw: settingsText({
      bookmarks: { version: 1, links: [], files: [], sessions: [] }
    }),
    /** Runs between a writer's read and its write, once. */
    beforeWrite: undefined as (() => void) | undefined,
    get value(): IBookmarks {
      return JSON.parse(server.raw).bookmarks;
    },
    save(value: IBookmarks): void {
      server.raw = settingsText({ bookmarks: value as any });
    },
    settings(): any {
      const user = JSON.parse(server.raw);
      return {
        raw: server.raw,
        user,
        composite: user,
        data: { user, composite: user },
        dispose: () => undefined
      };
    },
    async write(_end: string, _settings: unknown, init: RequestInit) {
      const { base, raw } = JSON.parse(init.body as string);
      server.beforeWrite?.();
      server.beforeWrite = undefined;
      await new Promise(resolve => setTimeout(resolve, 10));
      if (base !== server.raw) {
        throw answer(409);
      }
      server.raw = raw;
    }
  };
  (requestAPI as jest.Mock).mockImplementation(server.write);
  return server;
}

describe('model/store', () => {
  beforeEach(() => {
    (requestAPI as jest.Mock).mockReset();
    (Notification.warning as jest.Mock).mockClear();
    (Notification.error as jest.Mock).mockClear();
  });

  /** A registry that reads `server`; a reload replaces what the page's settings hold, as the lab's does. */
  const registryOf = (
    read: () => any,
    page: any
  ): ConstructorParameters<typeof BookmarkStore>[0] =>
    ({
      connector: { fetch: async () => read() },
      validator: { validateData: () => null },
      reload: async () => Object.assign(page, read())
    }) as any;

  const storeOf = (server: ReturnType<typeof fakeServer>) => {
    const page = server.settings();
    return new BookmarkStore(
      registryOf(() => server.settings(), page),
      page,
      serverSettings
    );
  };

  it('write keeps a bookmark saved by another window', async () => {
    const server = fakeServer();
    const store = storeOf(server);
    // Another window saves after this one has loaded.
    server.save({ ...server.value, files: [file('other')] });

    await store.update('files', nodes => addNode(nodes, file('mine')));

    expect(ids(server.value.files)).toEqual(['other', 'mine']);

    // Two writes started together both land.
    await Promise.all([
      store.update('files', nodes => addNode(nodes, file('a'))),
      store.update('files', nodes => addNode(nodes, file('b')))
    ]);

    expect(ids(server.value.files)).toEqual(['other', 'mine', 'a', 'b']);
  });

  it('applies the change again after another writer saved between its read and its write', async () => {
    const server = fakeServer();
    const store = storeOf(server);
    server.beforeWrite = () =>
      server.save({ ...server.value, files: [file('other')] });

    await store.update('files', nodes => addNode(nodes, file('mine')));

    expect(ids(server.value.files)).toEqual(['other', 'mine']);
    expect(requestAPI).toHaveBeenCalledTimes(2);
  });

  it('keeps every other key of the settings text', async () => {
    const server = fakeServer();
    server.raw = settingsText({ ...JSON.parse(server.raw), markColour: 'red' });
    const store = storeOf(server);

    await store.update('files', nodes => addNode(nodes, file('mine')));

    expect(JSON.parse(server.raw).markColour).toBe('red');
  });

  it('a save refused every time ends with an error and no write', async () => {
    const server = fakeServer();
    const before = server.raw;
    (requestAPI as jest.Mock).mockRejectedValue(answer(409));
    const failed = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    await storeOf(server).update('files', nodes =>
      addNode(nodes, file('lost'))
    );

    expect(requestAPI).toHaveBeenCalledTimes(WRITE_ATTEMPTS);
    expect(server.raw).toBe(before);
    expect(Notification.error).toHaveBeenCalledTimes(1);
    expect(failed).toHaveBeenCalled();
    failed.mockRestore();
  });

  it('a server without the route says to restart, once, with no second write', async () => {
    const server = fakeServer();
    (requestAPI as jest.Mock).mockRejectedValue(answer(404));
    const failed = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    await storeOf(server).update('files', nodes =>
      addNode(nodes, file('lost'))
    );

    expect(requestAPI).toHaveBeenCalledTimes(1);
    expect(Notification.warning).toHaveBeenCalledTimes(1);
    expect((Notification.warning as jest.Mock).mock.calls[0][0]).toContain(
      'restart the Jupyter server'
    );
    failed.mockRestore();
  });

  it('a file the server cannot read refuses the write once, shows the error and keeps the list', async () => {
    const server = fakeServer();
    server.save({ ...server.value, files: [file('kept')] });
    const store = storeOf(server);
    // The file now holds text the lab reads as {}; the write route refuses every write on it.
    const before = server.raw;
    const masked = { version: 1, links: [], files: [], sessions: [] };
    const read = server.settings;
    server.settings = () => ({
      ...read(),
      raw: '{}',
      user: {},
      composite: { bookmarks: masked },
      data: { user: {}, composite: { bookmarks: masked } }
    });
    const message =
      '/srv/plugin.jupyterlab-settings cannot be read: it is not JSON5 or the settings schema rejects it, so nothing was saved and the file was not changed. Correct the file, then try again.';
    (requestAPI as jest.Mock).mockRejectedValue(answer(422, message));
    const failed = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    await store.update('files', nodes => addNode(nodes, file('new')));

    expect(requestAPI).toHaveBeenCalledTimes(1);
    expect(server.raw).toBe(before);
    expect(Notification.error).toHaveBeenCalledTimes(1);
    expect((Notification.error as jest.Mock).mock.calls[0][0]).toContain(
      message
    );
    expect(ids(store.bookmarks.files)).toEqual(['kept']);
    failed.mockRestore();
  });

  it('sessionEnvExclude is read at each capture, so an edit applies without a reload', () => {
    const settings: any = { composite: { sessionEnvExclude: ['JPY_*'] } };
    const store = new BookmarkStore(
      registryOf(() => settings, settings),
      settings,
      serverSettings
    );
    expect(store.sessionEnvExclude).toEqual(['JPY_*']);

    // The registry replaces composite when the setting is edited.
    settings.composite.sessionEnvExclude = ['FILTER_*'];
    expect(store.sessionEnvExclude).toEqual(['FILTER_*']);
  });

  it('a failed write does not stop the next one', async () => {
    const server = fakeServer();
    let fail = true;
    const page = server.settings();
    const store = new BookmarkStore(
      registryOf(() => {
        if (fail) {
          fail = false;
          throw new Error('offline');
        }
        return server.settings();
      }, page),
      page,
      serverSettings
    );
    const failed = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    await store.update('files', nodes => addNode(nodes, file('lost')));
    await store.update('files', nodes => addNode(nodes, file('kept')));

    expect(ids(server.value.files)).toEqual(['kept']);
    failed.mockRestore();
  });

  describe('the page becomes visible again', () => {
    const show = () => document.dispatchEvent(new Event('visibilitychange'));
    // The stores of the earlier tests listen too; one of them reads settings that hold no data.
    let warn: jest.SpyInstance;
    beforeEach(() => {
      warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    });
    afterEach(() => warn.mockRestore());

    /** A store whose reload emits `changed`, as the lab's registry does; `log` records each read and write. */
    const watched = (server: ReturnType<typeof fakeServer>) => {
      const changed = new Signal<unknown, void>({});
      const page = { ...server.settings(), changed };
      const log: string[] = [];
      let emitted = 0;
      (requestAPI as jest.Mock).mockImplementation(async (...args) => {
        log.push('write');
        await server.write(...(args as Parameters<typeof server.write>));
        log.push('saved');
      });
      const store = new BookmarkStore(
        {
          connector: {
            fetch: async () => {
              log.push('read');
              return server.settings();
            }
          },
          validator: { validateData: () => null },
          reload: async () => {
            Object.assign(page, server.settings());
            changed.emit(undefined);
            return page;
          }
        } as any,
        page,
        serverSettings
      );
      store.changed.connect(() => emitted++);
      return { store, log, emitted: () => emitted };
    };
    /** No queued read or write waits on a timer once the write route answered. */
    const settle = () => new Promise(resolve => setTimeout(resolve, 0));

    it('reads again and emits once when another writer changed the bookmarks', async () => {
      const server = fakeServer();
      const { store, log, emitted } = watched(server);
      server.save({ ...server.value, files: [file('other')] });

      show();
      await settle();

      expect(log).toEqual(['read']);
      expect(emitted()).toBe(1);
      expect(ids(store.bookmarks.files)).toEqual(['other']);
    });

    it('reads again and emits nothing when the bookmarks are the same; a hidden page does not read', async () => {
      const server = fakeServer();
      const { log, emitted } = watched(server);

      show();
      await settle();

      expect(log).toEqual(['read']);
      expect(emitted()).toBe(0);

      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        value: 'hidden'
      });
      show();
      await settle();
      delete (document as any).visibilityState;

      expect(log).toEqual(['read']);
    });

    it('reads only after a queued write has saved', async () => {
      const server = fakeServer();
      const { store, log, emitted } = watched(server);
      server.beforeWrite = show;

      await store.update('files', nodes => addNode(nodes, file('mine')));
      await settle();

      expect(log).toEqual(['read', 'write', 'saved', 'read']);
      // The write's own reload; the read after it found the same bookmarks.
      expect(emitted()).toBe(1);
      expect(ids(store.bookmarks.files)).toEqual(['mine']);
    });
  });
});
