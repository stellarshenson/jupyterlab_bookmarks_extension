import { linkHolds, tabPageMatches } from '../classify/bookmark_match';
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
  removeNodes(links, tabPageMatches(links, tab(url), [], base)).map(
    node => node.id
  );

describe('classify/bookmark_match', () => {
  it('a page that adds a fragment to its address keeps its bookmark (DEF-MARK-77-LOST-RIBBON)', () => {
    const links = [link('login', 'proxy/8765/?profile=demo')];
    expect(bookmarkOf(links, 'proxy/8765/?profile=demo')).toBe('login');
    expect(bookmarkOf(links, 'proxy/8765/?profile=demo#config')).toBe('login');
    expect(leftAfterRemove(links, 'proxy/8765/?profile=demo#config')).toEqual(
      []
    );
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
    expect(leftAfterRemove(links, 'doc/page.html#x')).toEqual(['page']);
    expect(leftAfterRemove(links, 'doc/page.html#config')).toEqual(['x']);
    expect(leftAfterRemove(links, 'doc/page.html#/a')).toEqual(['page', 'x']);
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

  it.each([
    ['proxy/8765/', 'proxy/8765/?profile=a', true],
    ['proxy/8765/', 'proxy/8765/config', true],
    ['proxy/8765/', 'proxy/8765/a/b?x=1', true],
    ['proxy/8765/?profile=a#config', 'proxy/8765/?profile=b', true],
    ['proxy/8765/docs', 'proxy/8765/docs?x=1', true],
    ['proxy/8765/docs', 'proxy/8765/docs/', true],
    ['proxy/8765/docs', 'proxy/8765/docs/a', true],
    ['proxy/8765/docs/', 'proxy/8765/docs', true],
    ['proxy/8765/docs', 'proxy/8765/docs2', false],
    ['proxy/8765/docs', 'proxy/8765/other', false],
    ['proxy/8765/docs', 'proxy/8765/', false],
    ['proxy/8765/', 'proxy/8766/', false],
    // The address with another scheme is another origin.
    ['https://lab.example:8888/user/kj/proxy/8765/', 'proxy/8765/', false],
    // The command line stores an address as typed.
    ['/user/kj/proxy/8765/My page', 'proxy/8765/My%20page', true],
    [`${base}proxy/8765/My page`, 'proxy/8765/My%20page', true],
    ['http://', 'proxy/8765/', false],
    // The lab itself, at its base URL or above.
    ['', 'proxy/8765/', false],
    ['?reset', 'proxy/8765/', false],
    ['http://lab.example:8888/user/kj', 'proxy/8765/', false],
    ['http://lab.example:8888/', 'proxy/8765/', false]
  ])(
    'a bookmark of "%s" holds the opened page %s: %s',
    (bookmark, opened, holds) => {
      const links = [link('a', bookmark)];
      expect(linkHolds(links, base + opened, base)).toBe(holds);
    }
  );

  it('a bookmark in a folder of a folder holds its page', () => {
    const folder = (id: string, children: Node[]): Node => ({
      kind: 'folder',
      id,
      name: id,
      children
    });
    const links = [
      folder('outer', [folder('inner', [link('a', 'proxy/8765/')])])
    ];
    expect(linkHolds(links, `${base}proxy/8765/a`, base)).toBe(true);
    expect(linkHolds(links, `${base}proxy/8766/a`, base)).toBe(false);
  });
});
