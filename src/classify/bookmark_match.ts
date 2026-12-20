import { toAbsoluteUrl, withoutView } from '../link/link_url';
import { bookmarksIn, findNode } from '../model/tree';
import { Node, SectionKey } from '../model/types';
import { ITerminalInfo, sameSetup } from '../session/terminal_snapshot';
import { TabKind } from './tab_kind';

/** The section a tab kind's bookmarks live in. */
export const SECTION: Record<TabKind['kind'], SectionKey> = {
  link: 'links',
  file: 'files',
  terminal: 'sessions'
};

/**
 * The bookmark that records the tab: the same file path, the same resolved
 * URL, or the terminal's command and cwd.
 */
export function tabMatches(
  kind: TabKind,
  terminals: ITerminalInfo[],
  baseUrl: string
): (node: Node) => boolean {
  switch (kind.kind) {
    case 'file':
      return node => node.kind === 'file' && node.path === kind.path;
    case 'link':
      return node =>
        node.kind === 'link' && toAbsoluteUrl(node.url, baseUrl) === kind.url;
    case 'terminal': {
      const entry = terminals.find(t => t.name === kind.name);
      return node =>
        node.kind === 'session' && !!entry && sameSetup(node, entry);
    }
  }
}

/**
 * The test of `tabMatches`, or, when no bookmark of `nodes` records the
 * address a web tab shows, the test of that address without its view fragment.
 */
export function tabPageMatches(
  nodes: Node[],
  kind: TabKind,
  terminals: ITerminalInfo[],
  baseUrl: string
): (node: Node) => boolean {
  const exact = tabMatches(kind, terminals, baseUrl);
  return kind.kind !== 'link' || findNode(nodes, exact)
    ? exact
    : tabMatches({ ...kind, url: withoutView(kind.url) }, terminals, baseUrl);
}

/** The address without query and fragment, with one final slash; empty when it does not parse, as a mistyped one the command line stored. */
function pageAddress(url: string): string {
  try {
    const { origin, pathname } = new URL(url);
    return origin + pathname.replace(/\/?$/, '/');
  } catch {
    return '';
  }
}

/**
 * True when a bookmark of `links` holds the page at `url`: the page is the bookmark's page or
 * lies below it. A bookmark of the lab itself, its base URL or above, holds no page.
 */
export function linkHolds(
  links: Node[],
  url: string,
  baseUrl: string
): boolean {
  const page = pageAddress(url);
  const lab = pageAddress(baseUrl);
  return bookmarksIn(links).some(node => {
    if (node.kind !== 'link') {
      return false;
    }
    const held = pageAddress(toAbsoluteUrl(node.url, baseUrl));
    return page.startsWith(held) && !lab.startsWith(held);
  });
}
