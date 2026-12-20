import { tabMatches, tabPageMatches } from '../classify/bookmark_match';
import { findNode, removeNodes } from '../model/tree';
import { TabKind } from '../classify/tab_kind';
import { Node } from '../model/types';

const base = 'http://lab.example:8888/user/kj/';

const link = (id: string, url: string): Node => ({
  kind: 'link',
  id,
  name: id,
  url
});

const tab = (url: string): TabKind => ({ kind: 'link', url: base + url });

/** The id of the bookmark the ribbon and the panel dot give the tab at `url`. */
const bookmarkOf = (links: Node[], url: string): string | undefined =>
  findNode(links, tabPageMatches(links, tab(url), [], base))?.node.id;

/** The ids left after Remove Tab from Bookmarks on the tab at `url`. */
const leftAfterRemove = (links: Node[], url: string): string[] =>
  removeNodes(links, tabMatches(tab(url), [], base)).map(node => node.id);

describe('classify/bookmark_match', () => {
  it('a page that adds a fragment to its address keeps its bookmark (DEF-MARK-77-LOST-RIBBON)', () => {
    const links = [link('login', 'proxy/8765/?profile=demo')];
    expect(bookmarkOf(links, 'proxy/8765/?profile=demo')).toBe('login');
    expect(bookmarkOf(links, 'proxy/8765/?profile=demo#config')).toBe('login');
  });

  it('a route of a bookmarked page is another page', () => {
    const links = [link('app', 'proxy/8501/app/')];
    expect(bookmarkOf(links, 'proxy/8501/app/#/a')).toBeUndefined();
    expect(bookmarkOf(links, 'proxy/8501/app/#!a')).toBeUndefined();
  });

  it('a page and its section, both bookmarked, each keep their own tab', () => {
    const links = [link('page', 'doc/page.html'), link('x', 'doc/page.html#x')];
    expect(bookmarkOf(links, 'doc/page.html')).toBe('page');
    expect(bookmarkOf(links, 'doc/page.html#x')).toBe('x');
  });

  it('links that differ only by their fragment each match their own tab', () => {
    const links = [
      link('app', 'proxy/8501/app/'),
      link('a', 'proxy/8501/app/#/a'),
      link('b', 'proxy/8501/app/#/b')
    ];
    for (const [id, url, left] of [
      ['app', 'proxy/8501/app/', ['a', 'b']],
      ['a', 'proxy/8501/app/#/a', ['app', 'b']],
      ['b', 'proxy/8501/app/#/b', ['app', 'a']]
    ] as const) {
      expect(bookmarkOf(links, url)).toBe(id);
      expect(leftAfterRemove(links, url)).toEqual(left);
    }
  });
});
