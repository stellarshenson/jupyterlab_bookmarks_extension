import { JupyterFrontEnd } from '@jupyterlab/application';
import { Clipboard, InputDialog, showDialog } from '@jupyterlab/apputils';
import { TranslationBundle } from '@jupyterlab/translation';
import {
  copyIcon,
  deleteIcon,
  editIcon,
  newFolderIcon
} from '@jupyterlab/ui-components';
import { UUID } from '@lumino/coreutils';
import { editFile } from './dialogs/edit_file';
import { editLink } from './dialogs/edit_link';
import { editSession } from './dialogs/edit_session';
import { dangerButtons } from './dialogs/form';
import { bookmarksIcon, eraserIcon } from './icons';
import { storeFavicon } from './link/favicon';
import { toAbsoluteUrl, toStoredUrl } from './link/link_url';
import { BookmarkStore } from './model/store';
import {
  addNode,
  countBookmarks,
  findNode,
  removeNodes,
  updateNode
} from './model/tree';
import { ILink, Node, SectionKey } from './model/types';
import { IRecentProxyEntry, RecentProxyStore } from './recent/recent';
import { recipeLine } from './session/shell_quote';

export namespace CommandIds {
  export const toggleTab = 'jupyterlab_bookmarks_manager_extension:toggle-tab';
  export const copy = 'jupyterlab_bookmarks_manager_extension:copy';
  export const edit = 'jupyterlab_bookmarks_manager_extension:edit';
  export const remove = 'jupyterlab_bookmarks_manager_extension:remove';
  export const newBookmark =
    'jupyterlab_bookmarks_manager_extension:new-bookmark';
  export const newFolder = 'jupyterlab_bookmarks_manager_extension:new-folder';
  export const renameFolder =
    'jupyterlab_bookmarks_manager_extension:rename-folder';
  export const deleteFolder =
    'jupyterlab_bookmarks_manager_extension:delete-folder';
  export const addRecent = 'jupyterlab_bookmarks_manager_extension:add-recent';
  export const removeRecent =
    'jupyterlab_bookmarks_manager_extension:remove-recent';
}

const BOOKMARK_ROW =
  '.jp-BookmarksPanel-row:not(.jp-BookmarksPanel-folder):not(.jp-BookmarksPanel-recent)';
const FOLDER_ROW = '.jp-BookmarksPanel-folder';
const RECENT_ROW = '.jp-BookmarksPanel-recent';
const DANGER = 'jp-BookmarksContextMenu-danger';

/** The description of a command that takes no arguments. */
export const NO_ARGS = { args: { type: 'object', properties: {} } };

/** The description of a command that takes the section to act on. */
const SECTION_ARG = {
  args: {
    type: 'object',
    properties: {
      section: { type: 'string', enum: ['links', 'files', 'sessions'] }
    }
  }
};

/** A bookmark of the section's kind with empty fields, for New Bookmark... */
function blank(section: SectionKey): Node {
  const id = UUID.uuid4();
  switch (section) {
    case 'links':
      return { kind: 'link', id, name: '', url: '' };
    case 'files':
      return { kind: 'file', id, name: '', path: '' };
    case 'sessions':
      return { kind: 'session', id, name: '', cwd: '', command: '', env: {} };
  }
}

/** The panel's commands and the row context menu: Copy, Edit and Remove on bookmarks, Rename and Delete on folders, Copy, Add to Bookmarks and Remove from Proxy on Proxy section pages. */
export function addCommands(
  app: JupyterFrontEnd,
  store: BookmarkStore,
  recent: RecentProxyStore,
  trans: TranslationBundle
): void {
  const { commands, contextMenu } = app;

  /** The bookmark or folder whose row was right-clicked. */
  const target = (): { section: SectionKey; node: Node } | undefined => {
    const row = app.contextMenuHitTest(n =>
      n.classList.contains('jp-BookmarksPanel-row')
    );
    const section = row?.closest<HTMLElement>('[data-section]')?.dataset
      .section as SectionKey | undefined;
    if (!row || !section) {
      return undefined;
    }
    const hit = findNode(
      store.bookmarks[section],
      n => n.id === row.dataset.id
    );
    return hit && { section, node: hit.node };
  };

  /** The Proxy section page whose row was right-clicked. */
  const recentTarget = (): IRecentProxyEntry | undefined => {
    const row = app.contextMenuHitTest(n =>
      n.classList.contains('jp-BookmarksPanel-recent')
    );
    return recent.entries.find(entry => entry.url === row?.dataset.id);
  };

  const remove = (section: SectionKey, id: string): Promise<void> =>
    store.update(section, nodes => removeNodes(nodes, n => n.id === id));

  /** The edit dialog of the bookmark's kind; Save adds a bookmark the section does not hold yet. */
  const edit = async (node: Node): Promise<void> => {
    switch (node.kind) {
      case 'link':
        await editLink(store, node, app.serviceManager.serverSettings, trans);
        break;
      case 'file':
        await editFile(store, node, app.serviceManager.contents, trans);
        break;
      case 'session':
        await editSession(store, node, trans);
        break;
    }
  };

  /** The text Copy puts on the clipboard for the right-clicked row; a folder copies nothing. */
  const copyText = (): string | undefined => {
    const entry = recentTarget();
    if (entry) {
      return entry.url;
    }
    const hit = target();
    if (!hit) {
      return undefined;
    }
    switch (hit.node.kind) {
      case 'link':
        return toAbsoluteUrl(
          hit.node.url,
          app.serviceManager.serverSettings.baseUrl
        );
      case 'file':
        return hit.node.path;
      case 'session':
        return recipeLine(hit.node.cwd, hit.node.env, hit.node.command);
      case 'folder':
        return undefined;
    }
  };

  commands.addCommand(CommandIds.newBookmark, {
    label: trans.__('New Bookmark...'),
    icon: bookmarksIcon,
    describedBy: SECTION_ARG,
    execute: args => edit(blank(args.section as SectionKey))
  });

  commands.addCommand(CommandIds.newFolder, {
    label: trans.__('New Folder'),
    icon: newFolderIcon,
    describedBy: SECTION_ARG,
    execute: async args => {
      const section = args.section as SectionKey;
      const result = await InputDialog.getText({
        title: trans.__('New Folder'),
        placeholder: trans.__('Folder name')
      });
      const name = result.value?.trim();
      if (result.button.accept && name) {
        await store.update(section, nodes =>
          addNode(nodes, {
            kind: 'folder',
            id: UUID.uuid4(),
            name,
            children: []
          })
        );
      }
    }
  });

  commands.addCommand(CommandIds.renameFolder, {
    label: trans.__('Rename Folder...'),
    icon: editIcon,
    describedBy: NO_ARGS,
    execute: async () => {
      const hit = target();
      if (!hit) {
        return;
      }
      const result = await InputDialog.getText({
        title: trans.__('Rename Folder'),
        text: hit.node.name
      });
      const name = result.value?.trim();
      if (result.button.accept && name) {
        await store.update(hit.section, nodes =>
          updateNode(nodes, hit.node.id, n => ({ ...n, name }))
        );
      }
    }
  });

  commands.addCommand(CommandIds.deleteFolder, {
    label: trans.__('Delete Folder'),
    icon: deleteIcon,
    describedBy: NO_ARGS,
    className: DANGER,
    execute: async () => {
      const hit = target();
      if (hit?.node.kind !== 'folder') {
        return;
      }
      const count = countBookmarks(hit.node.children);
      const result = await showDialog({
        title: trans.__('Delete Folder'),
        body:
          count === 0
            ? `Delete the empty folder "${hit.node.name}"?`
            : `Delete the folder "${hit.node.name}" and the ${count} ${count === 1 ? 'bookmark' : 'bookmarks'} in it?`,
        buttons: dangerButtons(trans.__('Delete'))
      });
      if (result.button.accept) {
        await remove(hit.section, hit.node.id);
      }
    }
  });

  commands.addCommand(CommandIds.copy, {
    label: trans.__('Copy'),
    icon: copyIcon,
    describedBy: NO_ARGS,
    execute: () => {
      const text = copyText();
      if (text) {
        Clipboard.copyToSystem(text);
      }
    }
  });

  commands.addCommand(CommandIds.edit, {
    label: trans.__('Edit Bookmark...'),
    icon: editIcon,
    describedBy: NO_ARGS,
    execute: async () => {
      const hit = target();
      if (hit) {
        await edit(hit.node);
      }
    }
  });

  commands.addCommand(CommandIds.remove, {
    label: trans.__('Remove Bookmark'),
    icon: deleteIcon,
    describedBy: NO_ARGS,
    className: DANGER,
    execute: async () => {
      const hit = target();
      if (hit) {
        await remove(hit.section, hit.node.id);
      }
    }
  });

  commands.addCommand(CommandIds.addRecent, {
    label: trans.__('Add to Bookmarks'),
    icon: bookmarksIcon,
    describedBy: NO_ARGS,
    execute: async () => {
      const entry = recentTarget();
      if (!entry) {
        return;
      }
      const link: ILink = {
        kind: 'link',
        id: UUID.uuid4(),
        name: entry.title,
        // The page that gave the row its name, so the link opens the page it is named after.
        url: toStoredUrl(
          entry.namedBy ?? entry.url,
          app.serviceManager.serverSettings.baseUrl
        )
      };
      await store.update('links', nodes =>
        findNode(nodes, n => n.kind === 'link' && n.url === link.url)
          ? nodes
          : addNode(nodes, link)
      );
      await storeFavicon(store, link, app.serviceManager.serverSettings);
    }
  });

  commands.addCommand(CommandIds.removeRecent, {
    label: trans.__('Remove from Proxy'),
    icon: eraserIcon,
    describedBy: NO_ARGS,
    className: DANGER,
    execute: async () => {
      const entry = recentTarget();
      if (entry) {
        await recent.remove(entry.url);
      }
    }
  });

  // The destructive entry is last, below a separator: the owner ruled Remove from Proxy destructive (2026-11-05).
  const entries: [string, string[], string][] = [
    [BOOKMARK_ROW, [CommandIds.copy, CommandIds.edit], CommandIds.remove],
    [FOLDER_ROW, [CommandIds.renameFolder], CommandIds.deleteFolder],
    [
      RECENT_ROW,
      [CommandIds.copy, CommandIds.addRecent],
      CommandIds.removeRecent
    ]
  ];
  for (const [selector, upper, last] of entries) {
    upper.forEach((command, index) =>
      contextMenu.addItem({ command, selector, rank: index + 1 })
    );
    contextMenu.addItem({ type: 'separator', selector, rank: 3 });
    contextMenu.addItem({ command: last, selector, rank: 4 });
  }
}
