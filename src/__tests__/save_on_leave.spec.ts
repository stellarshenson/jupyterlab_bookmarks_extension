import { JupyterFrontEnd } from '@jupyterlab/application';
import { IWindowResolver } from '@jupyterlab/apputils';
import { ServerConnection, WorkspaceManager } from '@jupyterlab/services';
import { StateDB } from '@jupyterlab/statedb';
import { RECENT_STATE_ID, RecentProxyStore } from '../recent/recent';
import { saveOnLeave } from '../recent/save_on_leave';

describe('recent/save_on_leave', () => {
  let state: StateDB;
  let recent: RecentProxyStore;
  let leave: () => Promise<void>;
  let save: jest.SpyInstance;

  beforeEach(() => {
    state = new StateDB();
    recent = new RecentProxyStore(state, '/');
    save = jest.spyOn(WorkspaceManager.prototype, 'save').mockResolvedValue();
    const listen = jest.spyOn(window, 'addEventListener');
    const app = {
      serviceManager: { serverSettings: ServerConnection.makeSettings() }
    } as unknown as JupyterFrontEnd;
    saveOnLeave(app, state, recent, { name: 'mine' } as IWindowResolver);
    const [type, listener] = listen.mock.calls[0];
    expect(type).toBe('beforeunload');
    leave = listener as () => Promise<void>;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  /** The `keepalive` of the one save that was sent. */
  const keepalive = () => {
    expect(save).toHaveBeenCalledTimes(1);
    return save.mock.contexts[0].serverSettings.init.keepalive;
  };

  it('sends nothing when no change is due', async () => {
    await leave();
    await recent.remove('page');
    const now = Date.now();
    jest.spyOn(Date, 'now').mockReturnValue(now + 1001);
    await leave();
    expect(save).not.toHaveBeenCalled();
  });

  // Reset Workspace and a rename save the layout just before they leave; an opened page saves the list.
  it('sends nothing for a change that removes nothing', async () => {
    await state.save('layout-restorer:data', {});
    await state.save(RECENT_STATE_ID, []);
    await leave();
    expect(save).not.toHaveBeenCalled();
  });

  it('sends the list without a removed row once, with keepalive', async () => {
    await recent.remove('page');
    await leave();
    expect(keepalive()).toBe(true);
    expect(save).toHaveBeenCalledWith('mine', {
      data: { [RECENT_STATE_ID]: [] },
      metadata: { id: 'mine' }
    });
  });

  it('sends the state without a closed tab', async () => {
    await state.remove('server-proxy:page');
    await leave();
    expect(keepalive()).toBe(true);
  });

  it('sends a body above 64 KiB without keepalive', async () => {
    await state.save('key', 'x'.repeat(64 * 1024));
    await recent.remove('page');
    await leave();
    expect(keepalive()).toBe(false);
  });
});
