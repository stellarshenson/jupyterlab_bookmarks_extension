import { JupyterFrontEnd } from '@jupyterlab/application';
import { IWindowResolver } from '@jupyterlab/apputils';
import { WorkspaceManager } from '@jupyterlab/services';
import { IStateDB, StateDB } from '@jupyterlab/statedb';
import type { RecentProxyStore } from './recent';

/** JupyterLab saves the workspace 500 ms after its last change; the rest is the time of that request. */
const DUE_MS = 1000;

/** The largest body a browser takes for a request that outlives its page. */
const KEEPALIVE_BYTES = 64 * 1024;

/** Sends the workspace save that is still due when the page is left: JupyterLab drops it, and closed tabs and removed Proxy rows return. */
export function saveOnLeave(
  app: JupyterFrontEnd,
  state: IStateDB,
  recent: RecentProxyStore,
  resolver: IWindowResolver
): void {
  let changed = -Infinity;
  // Only a removed row or a closed tab: a reset or a rename of the workspace changes other keys just before it leaves, and a save would undo it.
  recent.removed.connect(() => {
    changed = Date.now();
  });
  // The interface does not name the signal; JupyterLab's own save listens to it on this class.
  (state as StateDB).changed.connect((_, { type }) => {
    if (type === 'remove') {
      changed = Date.now();
    }
  });
  // Not `pagehide`: it comes after the browser's 'Leave site?' question, which can stay open longer than the limit.
  window.addEventListener('beforeunload', async () => {
    if (Date.now() - changed > DUE_MS) {
      return;
    }
    const id = resolver.name;
    const workspace = { data: await state.toJSON(), metadata: { id } };
    const { serverSettings } = app.serviceManager;
    const keepalive =
      new Blob([JSON.stringify(workspace)]).size <= KEEPALIVE_BYTES;
    void new WorkspaceManager({
      serverSettings: {
        ...serverSettings,
        init: { ...serverSettings.init, keepalive }
      }
    }).save(id, workspace);
  });
}
