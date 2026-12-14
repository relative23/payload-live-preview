import { describe, expect, it, vi } from 'vitest';
import { morphElement, type MorphOptions } from '@core/bindings/morph';

/**
 * ADR 0008 §11, one case per promise: siblings without a key pair in order, so
 * that an element that comes or goes costs no other its pair, its state or its
 * place in the tree. `morph-contract.test.ts` holds the sections before it and
 * `morph-keyed.property.test.ts` the same promise for any list.
 */

// `toEqual` takes two nodes with the same markup for equal; here a node equals only itself.
expect.addEqualityTesters([
  (a, b) => (a instanceof Node && b instanceof Node ? a === b : undefined),
]);

const options: MorphOptions = { keyAttributes: ['data-payload-key'] };

function el(html: string): Element {
  const host = document.createElement('template');
  host.innerHTML = html;
  const first = host.content.firstElementChild;
  if (first === null) throw new Error('no element');
  return document.importNode(first, true);
}

/** A live element attached to the document, where focus exists. */
function mount(html: string): Element {
  const element = el(html);
  document.body.replaceChildren(element);
  return element;
}

/** Morph, and return the elements that left the tree, a move included. */
function detached(live: Element, html: string): Node[] {
  const observer = new MutationObserver(() => undefined);
  observer.observe(live, { childList: true, subtree: true });
  morphElement(live, el(html), options);
  const removed = observer.takeRecords().flatMap((record) => Array.from(record.removedNodes));
  observer.disconnect();
  return removed.filter((node) => node instanceof Element);
}

describe('§11 an element that comes or goes costs no other its pair', () => {
  it('keeps a typed text, its focus and its place when the element before it goes and comes back', () => {
    const live = mount('<main><h1>t</h1><p class="lede">s</p><input><span>1</span></main>');
    const [, lede, input, stamp] = Array.from(live.children);
    (input as HTMLInputElement).value = 'rye';
    (input as HTMLInputElement).focus();
    let blurred = 0;
    input!.addEventListener('blur', () => (blurred += 1));
    expect(detached(live, '<main><h1>t</h1><input><span>2</span></main>')).toEqual([lede]);
    expect(Array.from(live.children).slice(1)).toEqual([input, stamp]);
    expect(
      detached(live, '<main><h1>t</h1><p class="lede">s</p><input><span>3</span></main>'),
    ).toEqual([]);
    expect(Array.from(live.children).slice(2)).toEqual([input, stamp]);
    expect((input as HTMLInputElement).value).toBe('rye');
    expect(document.activeElement).toBe(input);
    expect(blurred).toBe(0);
    expect(live.innerHTML).toBe('<h1>t</h1><p class="lede">s</p><input><span>3</span>');
  });

  it('keeps the rest when several elements come or go together, indentation included', () => {
    const live = mount('<main>\n<h1>t</h1>\n<h2>b</h2>\n<p>c</p>\n<input>\n</main>');
    const [h1, h2, p, input] = Array.from(live.children);
    expect(detached(live, '<main>\n<h1>t</h1>\n<input>\n</main>')).toEqual([h2, p]);
    expect(Array.from(live.children)).toEqual([h1, input]);
    expect(live.innerHTML).toBe('\n<h1>t</h1>\n<input>\n');
    expect(detached(live, '<main>\n<h1>t</h1>\n<h2>b</h2>\n<p>c</p>\n<input>\n</main>')).toEqual(
      [],
    );
    expect(live.children[3]).toBe(input);
    expect(live.innerHTML).toBe('\n<h1>t</h1>\n<h2>b</h2>\n<p>c</p>\n<input>\n');
  });

  it.each([
    ['class', 'class="wrap banner"', 'class="wrap search"'],
    ['id', 'id="banner"', 'id="search"'],
    ['attribute names', 'class="wrap" data-astro-cid-a', 'class="wrap" data-astro-cid-b'],
  ])('tells two siblings of one tag apart by their %s', (_by, banner, search) => {
    // No text, which would tell them apart as well.
    const live = mount(
      `<main><section ${banner}></section><section ${search}><input></section></main>`,
    );
    const [first, second] = Array.from(live.children);
    const field = live.querySelector('input')!;
    field.value = 'rye';
    expect(detached(live, `<main><section ${search}><input></section></main>`)).toEqual([first]);
    expect(live.firstElementChild).toBe(second);
    expect(live.querySelector('input')).toBe(field);
    // One that goes while another comes at the end: the one both have is the pair.
    const footer = `<section ${banner}></section>`;
    expect(detached(live, `<main><section ${search}><input></section>${footer}</main>`)).toEqual(
      [],
    );
    expect(detached(live, `<main>${footer}</main>`)).toEqual([second]);
  });

  it('prefers one sibling that is the same to several that only share its tag', () => {
    const live = mount(
      '<main><p class="a"></p><p class="b"></p><p class="c"></p><p id="s"></p></main>',
    );
    const same = live.children[3];
    morphElement(
      live,
      el('<main><p id="s"></p><p class="d"></p><p class="e"></p><p class="f"></p></main>'),
      options,
    );
    expect(live.firstElementChild).toBe(same);
    expect(live.children).toHaveLength(4);
  });

  it('keeps a container the site owns when a plain one before it goes', () => {
    const live = mount('<main><div>banner</div><div data-payload-owned></div></main>');
    const owned = live.children[1]!;
    owned.append('by a script');
    detached(live, '<main><div data-payload-owned></div></main>');
    expect(live.children).toHaveLength(1);
    expect(live.firstElementChild).toBe(owned);
    expect(owned.textContent).toBe('by a script');
  });

  it('keeps a plain container when the one the site owns before it goes', () => {
    const live = mount('<main><div data-payload-owned></div><div><input></div></main>');
    const [owned, plain] = Array.from(live.children);
    expect(detached(live, '<main><div><input></div></main>')).toEqual([owned]);
    expect(Array.from(live.children)).toEqual([plain]);
  });

  it('keeps the earlier element where only one of two can stay', () => {
    const live = mount('<main><h2 class="a"></h2><h2 class="b"></h2></main>');
    const first = live.firstElementChild;
    morphElement(live, el('<main><h2 class="c"></h2></main>'), options);
    expect(Array.from(live.children)).toEqual([first]);

    const swapped = mount('<main><h2 class="a"></h2><p class="b"></p></main>');
    const heading = swapped.firstElementChild;
    morphElement(swapped, el('<main><p class="c"></p><h2 class="d"></h2></main>'), options);
    expect(swapped.innerHTML).toBe('<p class="c"></p><h2 class="d"></h2>');
    expect(swapped.lastElementChild).toBe(heading);
  });

  it.each([
    ['an editor the visitor typed into', 'contenteditable=""'],
    ['a container a script filled', 'data-payload-owned'],
  ])('keeps %s when the one after it, whose text is still the same, goes', (_what, marker) => {
    const box = (more = ''): string => `<div class="note${more}" ${marker}>Note</div>`;
    const live = mount(`<main>${box()}${box(' wide')}</main>`);
    const [written, other] = Array.from(live.children);
    written!.textContent = 'not from the server';
    expect(detached(live, `<main>${box()}</main>`)).toEqual([other]);
    expect(Array.from(live.children)).toEqual([written]);
    expect(live.textContent).toBe('not from the server');
  });

  it('keeps the item a script marked where no text tells which one went', () => {
    const slides = (count: number): string =>
      `<ul>${'<li class="slide"><img alt=""></li>'.repeat(count)}</ul>`;
    const live = mount(slides(3));
    const [active, second, third] = Array.from(live.children);
    active!.classList.add('is-active');
    expect(detached(live, slides(2))).toEqual([third]);
    expect(Array.from(live.children)).toEqual([active, second]);
  });

  it('pairs like siblings in order, also where a script added a class, an id or an attribute', () => {
    const live = mount(
      '<ul><li class="card">a</li><li class="card">b</li><li class="card">c</li></ul>',
    );
    const [a, b, c] = Array.from(live.children);
    a!.classList.add('is-open');
    a!.id = 'set-by-a-script';
    a!.setAttribute('data-seen', '');
    expect(detached(live, '<ul><li class="card">A</li><li class="card">B</li></ul>')).toEqual([c]);
    expect(Array.from(live.children)).toEqual([a, b]);
    expect(live.textContent).toBe('AB');
  });

  it('tells siblings that look the same apart by their text, where one of them goes', () => {
    const card = (text: string, more = ''): string =>
      `<div class="card${more}">${text}<input></div>`;
    const live = mount(
      `<main>${card('Notice', ' notice')}${card('Search')}${card('Sign up')}</main>`,
    );
    const [notice, search, signUp] = Array.from(live.children);
    search!.classList.add('is-open');
    expect(detached(live, `<main>${card('Search')}${card('Sign up')}</main>`)).toEqual([notice]);
    expect(Array.from(live.children)).toEqual([search, signUp]);
    expect(
      detached(
        live,
        `<main>${card('Notice', ' notice')}${card('Search')}${card('Sign up')}</main>`,
      ),
    ).toEqual([]);
    expect(Array.from(live.children).slice(1)).toEqual([search, signUp]);
    // The one in the middle, and beside it one whose text changed in the same save.
    expect(detached(live, `<main>${card('News', ' notice')}${card('Sign up')}</main>`)).toEqual([
      search,
    ]);
    expect(live.lastElementChild).toBe(signUp);
  });

  it('keeps the items of a list without keys when one of them goes or comes', () => {
    const items = (...texts: string[]): string =>
      `<ul>${texts.map((text) => `<li>${text}</li>`).join('')}</ul>`;
    const live = mount(items('a', 'b', 'c'));
    const [a, b, c] = Array.from(live.children);
    expect(detached(live, items('b', 'c'))).toEqual([a]);
    expect(Array.from(live.children)).toEqual([b, c]);
    expect(detached(live, items('a', 'b', 'c'))).toEqual([]);
    expect(Array.from(live.children).slice(1)).toEqual([b, c]);
    expect(live.textContent).toBe('abc');
    // One goes and another comes: both stay and are rewritten, as by position.
    expect(detached(live, items('b', 'c', 'd'))).toEqual([]);
    expect(Array.from(live.children).slice(1)).toEqual([b, c]);
  });

  it.each([
    ['id', '<p id="a">one</p>', '<p id="b">two</p>', '<p id="b">one</p>'],
    [
      'classes',
      '<p class="a">one</p>',
      '<p class="b" title="1">two</p>',
      '<p class="b" title="2">one</p>',
    ],
  ])('goes by the %s before the text', (_by, first, second, rendered) => {
    const live = mount(`<main>${first}${second}</main>`);
    const [gone, kept] = Array.from(live.children);
    expect(detached(live, `<main>${rendered}</main>`)).toEqual([gone]);
    expect(Array.from(live.children)).toEqual([kept]);
  });

  it('tells siblings without a text apart by the values of their attributes', () => {
    const field = (name: string): string => `<input name="${name}" type="text">`;
    const live = mount(`<form>${field('optional')}${field('search')}${field('mail')}</form>`);
    const [optional, search, mail] = Array.from(live.children) as HTMLInputElement[];
    search!.value = 'rye';
    search!.classList.add('is-dirty');
    expect(detached(live, `<form>${field('search')}${field('mail')}</form>`)).toEqual([optional]);
    expect(Array.from(live.children)).toEqual([search, mail]);
    expect(search!.value).toBe('rye');
    expect(
      detached(live, `<form>${field('optional')}${field('search')}${field('mail')}</form>`),
    ).toEqual([]);
    expect(Array.from(live.children).slice(1)).toEqual([search, mail]);
  });

  it('keeps the earlier of two siblings that nothing tells apart, wherever they stand', () => {
    for (const before of ['', '<h1>gone</h1>']) {
      const live = mount(`<main>${before}<input><input></main>`);
      const inputs = Array.from(live.querySelectorAll('input'));
      inputs[0]!.value = 'rye';
      morphElement(live, el('<main><input></main>'), options);
      expect(Array.from(live.children)).toEqual([inputs[0]]);
    }
  });

  it('keeps every sibling where the server marks another one than the script', () => {
    const live = mount('<nav><a class="tab active">One</a><a class="tab">Two</a></nav>');
    const tabs = Array.from(live.children);
    expect(
      detached(live, '<nav><a class="tab">One</a><a class="tab active">Two</a></nav>'),
    ).toEqual([]);
    expect(Array.from(live.children)).toEqual(tabs);
    expect(live.innerHTML).toBe('<a class="tab">One</a><a class="tab active">Two</a>');
  });

  it('keeps both siblings where one takes the class the other had and their texts stay', () => {
    const live = mount('<main><div class="left">a</div><div class="right">b</div></main>');
    const before = Array.from(live.children);
    expect(
      detached(live, '<main><div class="right">a</div><div class="wide">b</div></main>'),
    ).toEqual([]);
    expect(Array.from(live.children)).toEqual(before);
    // With another text as well, the class says that the first one went and one came at the end.
    expect(
      detached(live, '<main><div class="wide">b</div><div class="left">c</div></main>'),
    ).toEqual([before[0]]);
    expect(live.firstElementChild).toBe(before[1]);
  });

  it('does not count the text a script or the visitor wrote inside a sibling', () => {
    const live = mount(
      '<main><div><span data-payload-owned>written</span></div><div><span data-payload-owned>Note</span></div></main>',
    );
    const [first, second] = Array.from(live.children);
    expect(detached(live, '<main><div><span data-payload-owned>Note</span></div></main>')).toEqual([
      second,
    ]);
    expect(live.firstElementChild).toBe(first);

    // What the server wrote beside it still tells them apart, as a text or in an element.
    for (const [open, close] of [
      ['', ''],
      ['<b>', '</b>'],
    ]) {
      const item = (name: string, written: string): string =>
        `<div>${open}${name}${close}<!--${written}--><p contenteditable>${written}</p></div>`;
      const named = mount(`<main>${item('A', 'x')}${item('B', 'y')}</main>`);
      const [a, b] = Array.from(named.children);
      expect(detached(named, `<main>${item('B', '')}</main>`)).toEqual([a]);
      expect(named.firstElementChild).toBe(b);
    }
  });

  it('counts the text of an element that says it is not editable', () => {
    const live = mount(
      '<main><div contenteditable="false">A<input></div><div contenteditable="false">B<input></div></main>',
    );
    const [first, second] = Array.from(live.children);
    expect(detached(live, '<main><div contenteditable="false">B<input></div></main>')).toEqual([
      first,
    ]);
    expect(live.firstElementChild).toBe(second);
  });

  it('goes by the classes where one of two siblings without a text goes and another comes', () => {
    const search = '<div class="search">\n<input>\n</div>';
    const live = mount(`<main><div class="banner">\n\n</div>${search}</main>`);
    const [banner, kept] = Array.from(live.children);
    expect(detached(live, `<main>${search}<div class="footer">\n\n</div></main>`)).toEqual([
      banner,
    ]);
    expect(live.firstElementChild).toBe(kept);
  });

  it('changes one tag in a repeating sequence without shifting the pairs after it', () => {
    const live = mount('<main><h2>a</h2><p>1</p><h3>b</h3><p>2</p></main>');
    const [h2, one, h3, two] = Array.from(live.children);
    expect(detached(live, '<main><h3>a</h3><p>1</p><h3>b</h3><p>2</p></main>')).toEqual([h2]);
    expect(Array.from(live.children).slice(1)).toEqual([one, h3, two]);
  });

  it('keeps siblings whose ids and classes are new in every render', () => {
    const live = mount(
      '<main><div id="r1" class="x1">a</div><div id="r2" class="x2">b</div></main>',
    );
    const before = Array.from(live.children);
    expect(
      detached(live, '<main><div id="r3" class="x3">a</div><div id="r4" class="x4">b</div></main>'),
    ).toEqual([]);
    expect(Array.from(live.children)).toEqual(before);
  });

  it('removes a keyed item without moving the ones after it', () => {
    const item = (key: string): string => `<li data-payload-key="${key}">${key}</li>`;
    const live = mount(`<ul>${item('a')}${item('b')}${item('c')}</ul>`);
    const [a, b, c] = Array.from(live.children);
    expect(detached(live, `<ul>${item('b')}${item('c')}</ul>`)).toEqual([a]);
    expect(Array.from(live.children)).toEqual([b, c]);
  });

  it('reads no text where nothing came or went', () => {
    const live = mount('<ul><li class="card in" title="a">a</li><li class="card in">b</li></ul>');
    const before = Array.from(live.children);
    const rendered = el('<ul><li class="card" title="A">A</li><li class="card">B</li></ul>');
    const read = vi.spyOn(Node.prototype, 'textContent', 'get');
    morphElement(live, rendered, options);
    const reads = read.mock.calls.length;
    read.mockRestore();
    expect(reads).toBe(0);
    expect(Array.from(live.children)).toEqual(before);
    expect(live.textContent).toBe('AB');
  });

  it('finds the two items that went from the middle of a list too long to compare', () => {
    const texts = Array.from({ length: 300 }, (_, i) => String(i));
    const items = (shown: readonly string[]): string =>
      `<ul>${shown.map((text) => `<li>${text}</li>`).join('')}</ul>`;
    const live = mount(items(texts));
    const before = Array.from(live.children);
    const gone = [before[150], before[160]];
    expect(detached(live, items(texts.filter((text) => text !== '150' && text !== '160')))).toEqual(
      gone,
    );
    expect(Array.from(live.children)).toEqual(before.filter((item) => !gone.includes(item)));
  });

  it('keeps the items of a list too long to compare where a script changed each of them', () => {
    const items = (from: number): string =>
      `<ul>${Array.from({ length: 300 - from }, (_, i) => `<li data-state="out">${String(from + i)}</li>`).join('')}</ul>`;
    const live = mount(items(0));
    const before = Array.from(live.children);
    for (const item of before) item.setAttribute('data-state', 'in');
    expect(detached(live, items(1))).toEqual([before[0]]);
    expect(Array.from(live.children)).toEqual(before.slice(1));
  });

  it('compares up to 10,000 pairs of siblings and pairs the rest of a longer list by index', () => {
    const items = (prefix: string, count: number): string =>
      Array.from({ length: count }, (_, i) => `<li class="${prefix}${String(i)}">x</li>`).join('');
    const same = '<li id="same"><input></li>';
    const rendered = `<ul>${items('new', 98)}${same}<li class="last">x</li></ul>`;

    const compared = mount(`<ul>${items('old', 1)}${same}${items('gone', 98)}</ul>`);
    const kept = compared.children[1];
    detached(compared, rendered);
    expect(compared.children).toHaveLength(100);
    expect(compared.children[98]).toBe(kept);

    const longer = mount(`<ul>${items('old', 1)}${same}${items('gone', 99)}</ul>`);
    const before = Array.from(longer.children);
    expect(detached(longer, rendered)).toContain(before[100]);
    expect(Array.from(longer.children)).toEqual(before.slice(0, 100));
  });
});
