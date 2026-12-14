import { describe, expect, it } from 'vitest';
import { isMorphBoundary } from '@core/bindings/islands';
import { morphElement, type MorphOptions } from '@core/bindings/morph';

/**
 * The morph's contract, one case per promise, in the order ADR 0008 makes
 * them: what a retained node keeps (focus, caret, a selection, form state,
 * a disclosure), what pairs with what (keys, positions, namespaces,
 * hydration markers), and what is never entered (custom elements, islands,
 * contenteditable, owned and nested-fragment subtrees). `morph.test.ts`
 * holds the mechanics; this file is the fence around them (2.1 plan, M5):
 * a change to the engine that moves one of these lines is a change to the
 * contract, and the ADR addendum says so.
 *
 * jsdom has no layout, so scroll position, playback and rendering are the
 * browser suite's (`tests/e2e/specs/structural-morph.spec.ts`).
 */

// `toEqual` takes two nodes with the same markup for equal; here a node equals only itself.
expect.addEqualityTesters([
  (a, b) => (a instanceof Node && b instanceof Node ? a === b : undefined),
]);

const KEY = 'data-payload-key';
const options: MorphOptions = { keyAttributes: [KEY] };
const SVG = 'http://www.w3.org/2000/svg';
const XLINK = 'http://www.w3.org/1999/xlink';

function el(html: string): Element {
  const host = document.createElement('template');
  host.innerHTML = html.trim();
  const first = host.content.firstElementChild;
  if (first === null) throw new Error('no element');
  return document.importNode(first, true);
}

/** A live element attached to the document, where focus and selection exist. */
function mount(html: string): Element {
  const element = el(html);
  document.body.append(element);
  return element;
}

function blurCount(target: Element): () => number {
  let count = 0;
  target.addEventListener('blur', () => {
    count += 1;
  });
  return () => count;
}

describe('§1 what a retained node keeps', () => {
  it('keeps focus and the caret through an edit beside the focused input, without a blur', () => {
    const live = mount('<li data-payload-key="a"><span>old</span><input value="x"></li>');
    const input = live.querySelector('input')!;
    input.focus();
    input.value = 'typed here';
    input.setSelectionRange(3, 3);
    const blurs = blurCount(input);
    morphElement(
      live,
      el('<li data-payload-key="a"><span>new</span><input value="x"></li>'),
      options,
    );
    expect(document.activeElement).toBe(input);
    expect([input.selectionStart, input.selectionEnd]).toEqual([3, 3]);
    expect(input.value).toBe('typed here');
    expect(blurs()).toBe(0);
  });

  it('keeps a textarea caret and direction, and restores them after a keyed move', () => {
    const list = mount(
      '<ul><li data-payload-key="a">a</li><li data-payload-key="b"><textarea>draft</textarea></li></ul>',
    );
    const area = list.querySelector('textarea')!;
    area.focus();
    area.value = 'a longer draft';
    area.setSelectionRange(2, 8, 'backward');
    // In place first: nothing moves, nothing blurs.
    const blurs = blurCount(area);
    morphElement(
      list,
      el(
        '<ul><li data-payload-key="a">A</li><li data-payload-key="b"><textarea>draft</textarea></li></ul>',
      ),
      options,
    );
    expect(document.activeElement).toBe(area);
    expect(blurs()).toBe(0);
    expect([area.selectionStart, area.selectionEnd, area.selectionDirection]).toEqual([
      2,
      8,
      'backward',
    ]);
    // Then a move: the item is re-inserted, which blurs, and focus with its range comes back.
    morphElement(
      list,
      el(
        '<ul><li data-payload-key="b"><textarea>draft</textarea></li><li data-payload-key="a">A</li></ul>',
      ),
      options,
    );
    expect(list.firstElementChild?.querySelector('textarea')).toBe(area);
    expect(document.activeElement).toBe(area);
    expect(area.value).toBe('a longer draft');
    expect([area.selectionStart, area.selectionEnd]).toEqual([2, 8]);
  });

  it('keeps a text selection on the text node it edits in place, collapsed to its start', () => {
    const live = mount('<p data-payload-key="p">the quick brown fox</p>');
    const text = live.firstChild!;
    const range = document.createRange();
    range.setStart(text, 4);
    range.setEnd(text, 9);
    const selection = document.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    morphElement(live, el('<p data-payload-key="p">the quick brown cat</p>'), options);
    expect(live.firstChild).toBe(text);
    expect(text.nodeValue).toBe('the quick brown cat');
    // The node is the same, so the selection still points into the live
    // paragraph. Its offsets are not kept: writing `nodeValue` is the DOM's
    // "replace data" over the whole node, and that algorithm moves every
    // range boundary inside the replaced span to its start. A selection
    // across an edited text node therefore collapses; one across a sibling
    // the edit did not touch is untouched.
    const kept = selection.getRangeAt(0);
    expect(kept.startContainer).toBe(text);
    expect([kept.startOffset, kept.endOffset]).toEqual([0, 0]);
  });

  it('writes nothing where the rendered markup is what is there', () => {
    const html = '<div class="a"><!-- c --><p title="t">one</p> two <input value="x"></div>';
    const live = el(html);
    const observer = new MutationObserver(() => undefined);
    observer.observe(live, {
      attributes: true,
      characterData: true,
      childList: true,
      subtree: true,
    });
    morphElement(live, el(html), options);
    expect(observer.takeRecords()).toEqual([]);
    observer.disconnect();
  });

  it('keeps a listener and an expando on a retained element', () => {
    const live = mount('<li data-payload-key="a"><button>go</button></li>');
    const button = live.querySelector('button')!;
    let clicks = 0;
    button.addEventListener('click', () => {
      clicks += 1;
    });
    (button as HTMLButtonElement & { __site?: string }).__site = 'mine';
    morphElement(
      live,
      el('<li data-payload-key="a"><button class="c">go now</button></li>'),
      options,
    );
    expect(live.querySelector('button')).toBe(button);
    button.click();
    expect(clicks).toBe(1);
    expect((button as HTMLButtonElement & { __site?: string }).__site).toBe('mine');
    expect(button.className).toBe('c');
  });
});

describe('§3 form state the visitor owns', () => {
  it('keeps a visitor-toggled checkbox and radio when the template names neither', () => {
    const live = mount(
      '<li data-payload-key="a"><span>t</span><input type="checkbox"><input type="radio" name="r" value="1"><input type="radio" name="r" value="2"></li>',
    );
    const [box, one, two] = Array.from(live.querySelectorAll('input'));
    box!.checked = true;
    two!.checked = true;
    morphElement(
      live,
      el(
        '<li data-payload-key="a"><span>edited</span><input type="checkbox"><input type="radio" name="r" value="1"><input type="radio" name="r" value="2"></li>',
      ),
      options,
    );
    expect(live.querySelectorAll('input')[0]).toBe(box);
    expect([box!.checked, one!.checked, two!.checked]).toEqual([true, false, true]);
  });

  it("writes the checked attribute the template names, and the visitor's choice still wins once made", () => {
    const live = mount('<li data-payload-key="a"><input type="checkbox"></li>');
    const box = live.querySelector('input')!;
    // Untouched by the visitor: the template's `checked` reaches the property.
    morphElement(
      live,
      el('<li data-payload-key="a"><input type="checkbox" checked></li>'),
      options,
    );
    expect(box.hasAttribute('checked')).toBe(true);
    expect(box.checked).toBe(true);
    // Toggled by the visitor: the attribute is still synchronised, the property is theirs.
    box.checked = false;
    morphElement(
      live,
      el('<li data-payload-key="a"><input type="checkbox" checked></li>'),
      options,
    );
    expect(box.hasAttribute('checked')).toBe(true);
    expect(box.checked).toBe(false);
  });

  it('keeps a typed input value while the template changes the value attribute', () => {
    const live = mount('<li data-payload-key="a"><input value="cms"></li>');
    const input = live.querySelector('input')!;
    input.value = 'visitor';
    morphElement(live, el('<li data-payload-key="a"><input value="cms 2"></li>'), options);
    expect(input.getAttribute('value')).toBe('cms 2');
    expect(input.value).toBe('visitor');
  });

  it('keeps the chosen option of a select and the typed text of a textarea', () => {
    const live = mount(
      '<li data-payload-key="a"><select><option value="1">One</option><option value="2">Two</option></select><textarea>from cms</textarea></li>',
    );
    const select = live.querySelector('select')!;
    const area = live.querySelector('textarea')!;
    select.value = '2';
    area.value = 'the visitor wrote this';
    morphElement(
      live,
      el(
        '<li data-payload-key="a"><select><option value="1">Uno</option><option value="2">Dos</option></select><textarea>from cms, edited</textarea></li>',
      ),
      options,
    );
    expect(live.querySelector('select')).toBe(select);
    expect(select.value).toBe('2');
    expect(Array.from(select.options, (option) => option.textContent)).toEqual(['Uno', 'Dos']);
    expect(area.value).toBe('the visitor wrote this');
    expect(area.textContent).toBe('from cms, edited');
  });

  it('opens a details the template opens and never closes one by leaving `open` out', () => {
    const live = mount('<li data-payload-key="a"><details><summary>s</summary>body</details></li>');
    const details = live.querySelector('details')!;
    morphElement(
      live,
      el('<li data-payload-key="a"><details open><summary>s</summary>body</details></li>'),
      options,
    );
    expect(details.open).toBe(true);
    morphElement(
      live,
      el('<li data-payload-key="a"><details><summary>s</summary>body 2</details></li>'),
      options,
    );
    expect(details.open).toBe(true);
    expect(details.lastChild?.nodeValue).toBe('body 2');
  });
});

describe('§2 pairing across namespaces and hydration markers', () => {
  it('edits SVG attributes in place and keeps the SVG namespace and a namespaced href', () => {
    const live = mount(
      '<li data-payload-key="a"><svg viewBox="0 0 10 10"><use xlink:href="#one"></use><path d="M0 0"></path></svg></li>',
    );
    const svg = live.querySelector('svg')!;
    const use = live.querySelector('use')!;
    const path = live.querySelector('path')!;
    expect(use.getAttributeNS(XLINK, 'href')).toBe('#one');
    morphElement(
      live,
      el(
        '<li data-payload-key="a"><svg viewBox="0 0 20 20"><use xlink:href="#two"></use><path d="M1 1"></path></svg></li>',
      ),
      options,
    );
    expect(live.querySelector('svg')).toBe(svg);
    expect(svg.namespaceURI).toBe(SVG);
    expect(svg.getAttribute('viewBox')).toBe('0 0 20 20');
    expect(live.querySelector('use')).toBe(use);
    expect(use.getAttributeNS(XLINK, 'href')).toBe('#two');
    expect(use.getAttribute('xlink:href')).toBe('#two');
    expect(live.querySelector('path')).toBe(path);
    expect(path.getAttribute('d')).toBe('M1 1');
  });

  it('never pairs an element with its namesake in another namespace', () => {
    const live = mount('<li data-payload-key="a"><svg><a href="#x"><text>t</text></a></svg></li>');
    const svgAnchor = live.querySelector('a')!;
    expect(svgAnchor.namespaceURI).toBe(SVG);
    // The rendered item replaces the drawing with an HTML link at the same position.
    morphElement(live, el('<li data-payload-key="a"><a href="#x">t</a></li>'), options);
    const htmlAnchor = live.querySelector('a')!;
    expect(htmlAnchor).not.toBe(svgAnchor);
    expect(htmlAnchor.namespaceURI).toBe('http://www.w3.org/1999/xhtml');
    expect(live.querySelector('svg')).toBeNull();
  });

  it('keeps an HTML subtree inside foreignObject when both sides render it', () => {
    const live = mount(
      '<li data-payload-key="a"><svg><foreignObject><div class="note">old</div></foreignObject></svg></li>',
    );
    const div = live.querySelector('div')!;
    morphElement(
      live,
      el(
        '<li data-payload-key="a"><svg><foreignObject><div class="note">new</div></foreignObject></svg></li>',
      ),
      options,
    );
    expect(live.querySelector('div')).toBe(div);
    expect(div.textContent).toBe('new');
  });

  it('treats React and Vue hydration markers on one side only as insertions or surplus', () => {
    // Markers on the rendered side: inserted, the live elements keep their identity.
    const live = mount('<li data-payload-key="a"><span>one</span><span>two</span></li>');
    const [one, two] = Array.from(live.children);
    morphElement(
      live,
      el(
        '<li data-payload-key="a"><!--$--><span>one</span><!--/$--><!--[--><span>two</span><!--]--></li>',
      ),
      options,
    );
    expect(Array.from(live.children)).toEqual([one, two]);
    expect(live.innerHTML).toBe(
      '<!--$--><span>one</span><!--/$--><!--[--><span>two</span><!--]-->',
    );
    // Markers on the live side only: removed as surplus, the elements still keep their identity.
    morphElement(
      live,
      el('<li data-payload-key="a"><span>uno</span><span>dos</span></li>'),
      options,
    );
    expect(Array.from(live.children)).toEqual([one, two]);
    expect(live.innerHTML).toBe('<span>uno</span><span>dos</span>');
  });

  it('pairs duplicates the same way for a caller that does not ask about them', () => {
    const live = mount(`<ul><li ${KEY}="a">first</li><li ${KEY}="a">second</li></ul>`);
    const before = Array.from(live.children);
    morphElement(live, el(`<ul><li ${KEY}="a">1</li><li ${KEY}="a">2</li></ul>`), options);
    expect(Array.from(live.children)).toEqual(before);
    expect(live.textContent).toBe('12');
  });

  it('keeps every keyed item across a reorder with inserts and removals, in the rendered order', () => {
    const live = mount(
      '<ul><li data-payload-key="a">a</li><li data-payload-key="b">b</li><li data-payload-key="c">c</li></ul>',
    );
    const [a, , c] = Array.from(live.children);
    morphElement(
      live,
      el(
        '<ul><li data-payload-key="c">C</li><li data-payload-key="d">d</li><li data-payload-key="a">A</li></ul>',
      ),
      options,
    );
    expect(Array.from(live.children, (item) => item.getAttribute(KEY))).toEqual(['c', 'd', 'a']);
    expect(live.children[0]).toBe(c);
    expect(live.children[2]).toBe(a);
    expect(live.textContent).toBe('CdA');
  });
});

describe("§9 the ownership rule is the coordinator's, the engine only obeys it", () => {
  it('retains a compatible root the coordinator owns, without entering it', () => {
    const live = mount('<p class="mine" title="live">typed</p>');
    const result = morphElement(live, el('<p class="mine" title="fresh">cms</p>'), {
      ...options,
      boundary: (element) => element.classList.contains('mine'),
    });
    expect(result).toBe(live);
    expect(live.outerHTML).toBe('<p class="mine" title="live">typed</p>');
  });

  it('replaces keyed owned elements whose tag is no longer compatible', () => {
    const live = mount(
      '<div><p class="mine" data-payload-key="a">typed</p><span>kept</span></div>',
    );
    const owned = live.firstElementChild;
    morphElement(
      live,
      el('<div><section class="mine" data-payload-key="a">cms</section><span>kept</span></div>'),
      {
        ...options,
        boundary: (element) => element.classList.contains('mine'),
      },
    );
    expect(live.firstElementChild).not.toBe(owned);
    expect(live.firstElementChild?.tagName).toBe('SECTION');
    expect(live.firstElementChild?.textContent).toBe('cms');
  });

  it('enters a custom element under a rule that owns nothing, and leaves it whole under the package rule', () => {
    const owned = () => false;
    const live = mount('<li data-payload-key="a"><x-note title="t1"><i>light</i></x-note></li>');
    const note = live.firstElementChild!;
    morphElement(
      live,
      el('<li data-payload-key="a"><x-note title="t2"><i>other light</i></x-note></li>'),
      { ...options, boundary: owned },
    );
    // Engine only: the custom element is just another element, edited in place.
    expect(live.firstElementChild).toBe(note);
    expect(note.getAttribute('title')).toBe('t2');
    expect(note.innerHTML).toBe('<i>other light</i>');
    // The package rule, the default and what every coordinator hands in.
    morphElement(
      live,
      el('<li data-payload-key="a"><x-note title="t3"><i>third</i></x-note></li>'),
      options,
    );
    expect(note.getAttribute('title')).toBe('t2');
    expect(note.innerHTML).toBe('<i>other light</i>');
  });

  it('lets a coordinator extend the package rule: both marked and package-owned regions stay', () => {
    const live = mount(
      '<li data-payload-key="a"><p class="mine">typed</p><x-note>private</x-note><p>cms</p></li>',
    );
    const mine = live.firstElementChild!;
    const note = live.children[1];
    morphElement(
      live,
      el('<li data-payload-key="a"><p class="mine">cms</p><x-note>fresh</x-note><p>cms 2</p></li>'),
      {
        ...options,
        boundary: (element) => isMorphBoundary(element) || element.classList.contains('mine'),
      },
    );
    expect(live.firstElementChild).toBe(mine);
    expect(mine.textContent).toBe('typed');
    expect(live.children[1]).toBe(note);
    expect(note?.textContent).toBe('private');
    expect(live.lastElementChild?.textContent).toBe('cms 2');
  });
});

describe('§4 boundaries the morph never crosses', () => {
  it('leaves an upgraded custom element whole: its shadow root, its field, its attributes', () => {
    class Note extends HTMLElement {
      connected = 0;
      connectedCallback(): void {
        this.connected += 1;
        if (this.shadowRoot === null) {
          this.attachShadow({ mode: 'open' }).innerHTML = '<b>shadow</b>';
        }
      }
    }
    if (customElements.get('x-note') === undefined) customElements.define('x-note', Note);
    const live = mount('<li data-payload-key="a"><x-note title="t1"><i>light</i></x-note></li>');
    const note = live.querySelector<Note>('x-note')!;
    expect(note.connected).toBe(1);
    morphElement(
      live,
      el('<li data-payload-key="a"><x-note title="t2"><i>other light</i></x-note></li>'),
      options,
    );
    expect(live.querySelector('x-note')).toBe(note);
    expect(note.getAttribute('title')).toBe('t1');
    expect(note.innerHTML).toBe('<i>light</i>');
    expect(note.shadowRoot?.innerHTML).toBe('<b>shadow</b>');
    expect(note.connected).toBe(1);
  });

  it('leaves astro-island and a data-payload-island subtree exactly as they are', () => {
    const live = mount(
      '<li data-payload-key="a"><astro-island uid="1"><p>hydrated</p></astro-island><div data-payload-island class="x"><p>vue</p></div></li>',
    );
    const [island, marked] = Array.from(live.children);
    morphElement(
      live,
      el(
        '<li data-payload-key="a"><astro-island uid="2"><p>re-rendered</p></astro-island><div data-payload-island class="y"><p>again</p></div></li>',
      ),
      options,
    );
    expect(Array.from(live.children)).toEqual([island, marked]);
    expect(island!.outerHTML).toBe('<astro-island uid="1"><p>hydrated</p></astro-island>');
    expect(marked!.outerHTML).toBe('<div data-payload-island="" class="x"><p>vue</p></div>');
  });

  it('treats every contenteditable spelling but "false" as a boundary and keeps what was typed', () => {
    const live = mount(
      '<li data-payload-key="a"><p contenteditable="">typed</p><p contenteditable="true">typed</p><p contenteditable="plaintext-only">typed</p><p contenteditable="false">cms</p></li>',
    );
    const paragraphs = Array.from(live.children);
    morphElement(
      live,
      el(
        '<li data-payload-key="a"><p contenteditable="">cms</p><p contenteditable="true">cms</p><p contenteditable="plaintext-only">cms</p><p contenteditable="false">cms 2</p></li>',
      ),
      options,
    );
    expect(Array.from(live.children)).toEqual(paragraphs);
    expect(Array.from(live.children, (p) => p.textContent)).toEqual([
      'typed',
      'typed',
      'typed',
      'cms 2',
    ]);
  });

  it('keeps a consumer-owned subtree, and inserts a boundary fresh where the live tree had none', () => {
    const live = mount('<li data-payload-key="a"><div data-payload-owned><b>site</b></div></li>');
    const owned = live.firstElementChild!;
    morphElement(
      live,
      el(
        '<li data-payload-key="a"><div data-payload-owned><b>cms</b></div><x-late>new</x-late></li>',
      ),
      options,
    );
    expect(live.firstElementChild).toBe(owned);
    expect(owned.innerHTML).toBe('<b>site</b>');
    expect(live.lastElementChild?.outerHTML).toBe('<x-late>new</x-late>');
  });

  it("synchronises a nested fragment or slot's attributes and leaves its children to their own update", () => {
    const live = mount(
      '<section><h2>t</h2><div data-payload-fragment="hero" class="a"><p>rendered by the fragment</p></div></section>',
    );
    const fragment = live.querySelector('[data-payload-fragment]')!;
    const inner = fragment.firstElementChild;
    morphElement(
      live,
      el(
        '<section><h2>t2</h2><div data-payload-fragment="hero" class="b"><p>a whole-page render</p></div></section>',
      ),
      { ...options, retainChildrenOf: (element) => element.hasAttribute('data-payload-fragment') },
    );
    expect(live.querySelector('h2')?.textContent).toBe('t2');
    expect(live.querySelector('[data-payload-fragment]')).toBe(fragment);
    expect(fragment.className).toBe('b');
    expect(fragment.firstElementChild).toBe(inner);
    expect(fragment.textContent).toBe('rendered by the fragment');
  });
});
