import { JupyterFrontEnd } from '@jupyterlab/application';
import { MainAreaWidget } from '@jupyterlab/apputils';
import { IFrame, LabIcon, linkIcon } from '@jupyterlab/ui-components';
import { tabMatches, tabPageMatches } from '../classify/bookmark_match';
import { classifyTab, TabKind } from '../classify/tab_kind';
import { ILink, Node } from '../model/types';
import { capIcon } from './favicon';
import { isSameOrigin, toAbsoluteUrl } from './link_url';

/**
 * Opens `link` of the section's `links`: a page on the lab's origin in its
 * own lab tab, activated when that tab is open; a page on another origin in a
 * browser tab, because the lab's Content-Security-Policy blocks it in a frame.
 */
export function openLink(
  app: JupyterFrontEnd,
  links: Node[],
  link: ILink
): void {
  const { baseUrl } = app.serviceManager.serverSettings;
  const url = toAbsoluteUrl(link.url, baseUrl);
  if (!isSameOrigin(url)) {
    window.open(url, '_blank', 'noopener');
    return;
  }
  const id = `bookmarks-link-${link.id}`;
  const widgets = [
    ...app.shell.widgets('main'),
    ...app.shell.widgets('left'),
    ...app.shell.widgets('right'),
    ...app.shell.widgets('down')
  ];
  const open = widgets.find(w => w.id === id) as
    MainAreaWidget<IFrame> | undefined;
  if (open) {
    if (open.content.url !== url) {
      open.content.url = url;
    }
    app.shell.activateById(id);
    return;
  }
  // A tab another command opened on the same page, such as the tab the bookmark was added from.
  const find = (test: (kind: TabKind) => (node: Node) => boolean) =>
    widgets.find(w => {
      const kind = classifyTab(w, doc => (doc as any).context);
      return !!kind && test(kind)(link);
    });
  // The exact address goes first; a tab with a view fragment is the link's only when no other link records it.
  const same =
    find(kind => tabMatches(kind, [], baseUrl)) ??
    find(kind => tabPageMatches(links, kind, [], baseUrl));
  if (same) {
    app.shell.activateById(same.id);
    return;
  }
  const content = new IFrame({
    sandbox: [
      'allow-same-origin',
      'allow-scripts',
      'allow-popups',
      'allow-forms',
      'allow-downloads',
      'allow-modals'
    ]
  });
  content.url = url;
  const widget = new MainAreaWidget({ content });
  widget.id = id;
  widget.title.label = link.name;
  widget.title.closable = true;
  // Added without an icon: jupyterlab_vscode_icons_extension offers Reload Page on a page tab it sees without one (DEF-LINK-84-RELOAD-PAGE).
  app.shell.add(widget, 'main');
  const icon = capIcon(link.icon);
  widget.title.icon = (icon ? imageIcon(id, icon) : linkIcon).bindprops({
    stylesheet: 'mainAreaTab'
  });
  if (icon) {
    // A favicon that cannot be drawn gives way to the link icon, as in the row (DEF-PROXY-64-BROKEN-ICON).
    const image = new Image();
    image.onerror = () => {
      // The shell gives an icon the style of a tab only when it adds the tab.
      widget.title.icon = linkIcon.bindprops({ stylesheet: 'mainAreaTab' });
    };
    image.src = icon;
  }
}

/** A tab icon that draws the image data URL `src`. */
function imageIcon(name: string, src: string): LabIcon {
  // LabIcon runs svgstr through decodeURIComponent, so `%` goes in as a character reference.
  const href = src
    .replace(/&/g, '&amp;')
    .replace(/%/g, '&#37;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;');
  return new LabIcon({
    name,
    svgstr: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><image href="${href}" width="16" height="16"/></svg>`
  });
}
