import { JupyterFrontEnd } from '@jupyterlab/application';
import { IDocumentManager } from '@jupyterlab/docmanager';
import { TranslationBundle } from '@jupyterlab/translation';
import { Widget } from '@lumino/widgets';
import { SECTION, tabPageMatches } from './classify/bookmark_match';
import { classifyTab, TabKind } from './classify/tab_kind';
import { CommandIds, NO_ARGS } from './commands';
import { bookmarksIcon } from './icons';
import { BookmarkStore } from './model/store';
import { findNode, removeNodes } from './model/tree';
import { TerminalSnapshot } from './session/terminal_snapshot';
import { addTabBookmark } from './tab_add';

/**
 * `Add Tab to Bookmarks` or `Remove Tab from Bookmarks` in the context menu
 * of a web, document or terminal tab; hidden on any other tab.
 */
export function addTabMenu(
  app: JupyterFrontEnd,
  store: BookmarkStore,
  docManager: IDocumentManager,
  snapshot: TerminalSnapshot,
  trans: TranslationBundle
): void {
  const { baseUrl } = app.serviceManager.serverSettings;

  /** The right-clicked tab's widget and what it shows. */
  const tab = (): { widget: Widget; kind: TabKind } | undefined => {
    const id = app.contextMenuHitTest(node => !!node.dataset.id)?.dataset.id;
    const widget = [
      ...app.shell.widgets('main'),
      ...app.shell.widgets('down')
    ].find(w => w.id === id);
    const kind = widget
      ? classifyTab(widget, w => docManager.contextForWidget(w))
      : null;
    return widget && kind ? { widget, kind } : undefined;
  };

  // The open menu's label follows the snapshot and the bookmarks: Lumino menus redraw only on update().
  const redraw = (): void => {
    app.commands.notifyCommandChanged(CommandIds.toggleTab);
    app.contextMenu.menu.update();
  };
  snapshot.changed.connect(redraw);
  store.changed.connect(redraw);
  // The menu opens with the snapshot; its opening reads the terminals again.
  app.contextMenu.opened.connect(() => {
    if (tab()?.kind.kind === 'terminal') {
      // The label only follows the read, so a failed read is dropped.
      void snapshot.refresh().catch(() => undefined);
    }
  });

  /** The test for the bookmark whose ribbon the tab shows. */
  const recorded = (kind: TabKind) =>
    tabPageMatches(
      store.bookmarks[SECTION[kind.kind]],
      kind,
      snapshot.terminals,
      baseUrl
    );

  // Execute performs the verb the label showed: Add never removes.
  let remove = false;

  app.commands.addCommand(CommandIds.toggleTab, {
    describedBy: NO_ARGS,
    icon: bookmarksIcon,
    label: () => {
      const target = tab();
      remove =
        !!target &&
        !!findNode(
          store.bookmarks[SECTION[target.kind.kind]],
          recorded(target.kind)
        );
      return remove ? 'Remove Tab from Bookmarks' : 'Add Tab to Bookmarks';
    },
    isVisible: () => !!tab(),
    execute: async () => {
      const target = tab();
      if (!target) {
        return;
      }
      const { widget, kind } = target;
      if (remove) {
        // Made here, not on the fresh read of the update: where another page has removed `page#x`, it would take `page`.
        const test = recorded(kind);
        await store.update(SECTION[kind.kind], nodes =>
          removeNodes(nodes, test)
        );
        return;
      }
      await addTabBookmark(app, store, snapshot, trans, widget, kind);
    }
  });

  for (const selector of [
    '#jp-main-dock-panel .lm-DockPanel-tabBar .lm-TabBar-tab',
    '#jp-down-stack .lm-TabBar-tab[data-id]'
  ]) {
    app.contextMenu.addItem({
      command: CommandIds.toggleTab,
      selector,
      rank: 25
    });
  }
}
