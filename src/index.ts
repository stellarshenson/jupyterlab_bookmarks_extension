import {
  ILayoutRestorer,
  JupyterFrontEnd,
  JupyterFrontEndPlugin
} from '@jupyterlab/application';
import { IWindowResolver } from '@jupyterlab/apputils';
import { IDocumentManager } from '@jupyterlab/docmanager';
import { ISettingRegistry } from '@jupyterlab/settingregistry';
import { IStateDB } from '@jupyterlab/statedb';
import { ITranslator, nullTranslator } from '@jupyterlab/translation';
import { addCommands } from './commands';
import { fetchFavicon } from './link/favicon';
import { TabMarks } from './mark/marks';
import { carryOldSettings } from './model/carry_over';
import { guardSaves } from './model/guarded_saves';
import { BookmarkStore, PLUGIN_ID } from './model/store';
import { BookmarksPanel } from './panel/bookmarks_panel';
import { LastPresentStore } from './panel/last_present';
import { addTabDrop } from './panel/tab_drop';
import { followFrameLoads, followProxyOpens } from './recent/proxy_feed';
import { RecentProxyStore } from './recent/recent';
import { saveOnLeave } from './recent/save_on_leave';
import { TerminalSnapshot } from './session/terminal_snapshot';
import { addTabMenu } from './tab_menu';

/**
 * The bookmarks side panel, its commands, the tab-menu item and the Proxy
 * section's list that the server's proxy tap feeds.
 */
const plugin: JupyterFrontEndPlugin<void> = {
  id: PLUGIN_ID,
  description:
    'Bookmarks side panel for web pages, files and terminal sessions, in folders, with tab menu actions',
  autoStart: true,
  requires: [ISettingRegistry, IDocumentManager, IStateDB],
  optional: [ILayoutRestorer, ITranslator, IWindowResolver],
  activate: async (
    app: JupyterFrontEnd,
    registry: ISettingRegistry,
    docManager: IDocumentManager,
    state: IStateDB,
    restorer: ILayoutRestorer | null,
    translator: ITranslator | null,
    resolver: IWindowResolver | null
  ) => {
    const trans = (translator ?? nullTranslator).load(
      'jupyterlab_bookmarks_manager_extension'
    );
    console.log(
      'JupyterLab extension @stellarshenson/jupyterlab-bookmarks-manager-extension is activated!'
    );
    const settings = await registry.load(PLUGIN_ID);
    const { serverSettings } = app.serviceManager;
    guardSaves(registry, serverSettings);
    await carryOldSettings(registry, settings, serverSettings);
    const store = new BookmarkStore(registry, settings, serverSettings);
    const recent = new RecentProxyStore(state, serverSettings.baseUrl, url =>
      fetchFavicon(url, serverSettings)
    );
    const lastPresent = new LastPresentStore(state);
    // One terminal snapshot feeds the tab menu's label and the marks.
    const snapshot = new TerminalSnapshot(
      serverSettings,
      app.serviceManager.terminals
    );
    const marks = new TabMarks(app, store, docManager, snapshot);
    const panel = new BookmarksPanel(
      app,
      store,
      recent,
      lastPresent,
      docManager.registry,
      marks,
      trans
    );
    // Never await the state database here: its fetch waits for the workspace load, which runs
    // after every plugin has activated, so awaiting it inside activate would deadlock the start.
    followProxyOpens(app, recent, store);
    followFrameLoads(recent, store, serverSettings.baseUrl);
    if (resolver) {
      saveOnLeave(app, state, recent, resolver);
    }
    app.shell.add(panel, 'left', { rank: 600, type: 'Bookmarks' });
    restorer?.add(panel, panel.id);
    addCommands(app, store, recent, trans);
    addTabMenu(app, store, docManager, snapshot, trans);
    addTabDrop(app, store, docManager, snapshot, trans);
  }
};

export default plugin;
