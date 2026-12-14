import { describe, expect, it, vi } from 'vitest';
import { isMorphBoundary } from '@core/bindings/islands';
import {
  isMorphCompatible,
  morphElement,
  syncAttributes,
  type MorphOptions,
} from '@core/bindings/morph';

/**
 * ADR 0008 made executable: the morph retains live nodes wherever the
 * rendered markup is compatible, edits attributes with the state exception,
 * pairs children by key or position, and never crosses a boundary.
 */

const KEY = 'data-payload-key';
const options = { keyAttributes: [KEY] };

function el(html: string): Element {
  const host = document.createElement('template');
  host.innerHTML = html.trim();
  const first = host.content.firstElementChild;
  if (first === null) throw new Error('no element');
  return first;
}

describe('compatibility and boundaries', () => {
  it('morphs marked custom-element light DOM while retaining the host and protected descendants', () => {
    class MorphWidget extends HTMLElement {
      connected = 0;
      state = { expanded: true };
      connectedCallback(): void {
        this.connected += 1;
      }
    }
    customElements.define('my-morph-widget', MorphWidget);
    const live = document.importNode(
      el(
        '<my-morph-widget data-payload-morph title="old"><b>old</b><p data-payload-owned>owned</p></my-morph-widget>',
      ),
      true,
    );
    document.body.append(live);
    if (!(live instanceof MorphWidget)) throw new Error('the registry did not upgrade the element');
    const state = live.state;
    const listener = vi.fn();
    live.addEventListener('click', listener);
    const shadow = live.attachShadow({ mode: 'open' });
    shadow.textContent = 'shadow';
    const rendered = el(
      '<my-morph-widget data-payload-morph="false" title="new"><b>new</b><p data-payload-owned>new</p></my-morph-widget>',
    );
    expect(morphElement(live, rendered, options)).toBe(live);
    expect(live.getAttribute('title')).toBe('new');
    expect(live.querySelector('b')?.textContent).toBe('new');
    expect(live.querySelector('p')?.textContent).toBe('owned');
    expect(shadow.textContent).toBe('shadow');
    expect(live.shadowRoot).toBe(shadow);
    expect(live.state).toBe(state);
    expect(live.connected).toBe(1);
    live.dispatchEvent(new Event('click'));
    expect(listener).toHaveBeenCalledOnce();
  });

  it('opts a custom element in only when both sides carry the attribute, whatever its value', () => {
    const marked = '<my-morph-pair data-payload-morph></my-morph-pair>';
    expect(
      isMorphCompatible(
        el(marked),
        el('<my-morph-pair data-payload-morph="false"></my-morph-pair>'),
      ),
    ).toBe(true);
    expect(isMorphCompatible(el(marked), el('<my-morph-pair></my-morph-pair>'))).toBe(false);
    expect(isMorphCompatible(el('<my-morph-pair></my-morph-pair>'), el(marked))).toBe(false);
    const live = el('<div><my-morph-pair data-payload-morph><i>old</i></my-morph-pair></div>');
    const kept = live.firstElementChild;
    morphElement(live, el('<div><my-morph-pair><i>new</i></my-morph-pair></div>'), options);
    expect(live.firstElementChild).not.toBe(kept);
    expect(live.querySelector('i')?.textContent).toBe('new');
  });

  it('keeps the protection of islands, owned and editable hosts when the attribute is present', () => {
    for (const attrs of ['data-payload-island', 'data-payload-owned', 'contenteditable']) {
      expect(isMorphBoundary(el(`<my-widget data-payload-morph ${attrs}></my-widget>`))).toBe(true);
    }
    expect(isMorphBoundary(el('<astro-island data-payload-morph></astro-island>'))).toBe(true);
    expect(isMorphBoundary(el('<my-widget data-payload-morph></my-widget>'))).toBe(false);
    expect(isMorphBoundary(el('<div data-payload-morph></div>'))).toBe(false);
  });

  it('replaces differently named custom-element boundaries even when they share a key', () => {
    const live = el('<div><my-first data-payload-key="a"></my-first></div>');
    morphElement(live, el('<div><my-second data-payload-key="a"></my-second></div>'), options);
    expect(live.firstElementChild?.tagName).toBe('MY-SECOND');
  });

  it('is compatible for the same tag, incompatible across tags', () => {
    expect(isMorphCompatible(el('<li>a</li>'), el('<li>b</li>'))).toBe(true);
    expect(isMorphCompatible(el('<li>a</li>'), el('<div>b</div>'))).toBe(false);
  });

  it('treats custom elements, islands, contenteditable and owned subtrees as boundaries', () => {
    expect(isMorphBoundary(el('<my-widget></my-widget>'))).toBe(true);
    expect(isMorphBoundary(el('<astro-island></astro-island>'))).toBe(true);
    expect(isMorphBoundary(el('<div data-payload-island></div>'))).toBe(true);
    expect(isMorphBoundary(el('<div data-payload-owned></div>'))).toBe(true);
    expect(isMorphBoundary(el('<div contenteditable></div>'))).toBe(true);
    expect(isMorphBoundary(el('<div contenteditable="false"></div>'))).toBe(false);
    expect(isMorphBoundary(el('<div></div>'))).toBe(false);
  });

  it('morphs through an island that explicitly opted back into patching', () => {
    const live = el('<main><div data-payload-island="patch"><span>published</span></div></main>');
    const span = live.querySelector('span');

    morphElement(
      live,
      el('<main><div data-payload-island="patch"><span>draft</span></div></main>'),
      options,
    );

    expect(live.querySelector('span')).toBe(span);
    expect(span?.textContent).toBe('draft');
  });

  it('returns the rendered element when incompatible, without touching the live one', () => {
    const live = el('<li class="keep">a</li>');
    const rendered = el('<div>b</div>');
    expect(morphElement(live, rendered, options)).toBe(rendered);
    expect(live.outerHTML).toBe('<li class="keep">a</li>');
  });
});

describe('attributes', () => {
  it('sets, updates and removes attributes to match the rendered element', () => {
    const live = el('<li class="old" data-x="1" title="t">a</li>');
    syncAttributes(live, el('<li class="new" data-y="2">a</li>'));
    expect(live.getAttribute('class')).toBe('new');
    expect(live.hasAttribute('data-x')).toBe(false);
    expect(live.hasAttribute('title')).toBe(false);
    expect(live.getAttribute('data-y')).toBe('2');
  });

  it('leaves open/value/checked/selected alone unless the template names them', () => {
    const live = el('<details open><summary>s</summary></details>');
    syncAttributes(live, el('<details><summary>s</summary></details>'));
    expect(live.hasAttribute('open')).toBe(true);
    syncAttributes(live, el('<details open="">x</details>'));
    expect(live.hasAttribute('open')).toBe(true);
    const input = el('<input value="typed" checked>');
    syncAttributes(input, el('<input>'));
    expect(input.getAttribute('value')).toBe('typed');
    expect(input.hasAttribute('checked')).toBe(true);
    syncAttributes(input, el('<input value="cms">'));
    expect(input.getAttribute('value')).toBe('cms');
  });
});

describe('children', () => {
  it('retains the element and updates text in place', () => {
    const live = el('<li><span>old</span> text</li>');
    const span = live.querySelector('span');
    const text = live.lastChild;
    const kept = morphElement(live, el('<li><span>new</span> words</li>'), options);
    expect(kept).toBe(live);
    expect(live.querySelector('span')).toBe(span);
    expect(live.lastChild).toBe(text);
    expect(live.innerHTML).toBe('<span>new</span> words');
  });

  it('pairs keyed children by key across a reorder and keeps their identity', () => {
    const live = el(`<ul><li ${KEY}="a">A</li><li ${KEY}="b">B</li><li ${KEY}="c">C</li></ul>`);
    const [a, b, c] = Array.from(live.children);
    morphElement(
      live,
      el(`<ul><li ${KEY}="c">C!</li><li ${KEY}="a">A</li><li ${KEY}="b">B</li></ul>`),
      options,
    );
    expect(Array.from(live.children)).toEqual([c, a, b]);
    expect(c?.textContent).toBe('C!');
  });

  it('inserts new keyed children and removes vanished ones', () => {
    const live = el(`<ul><li ${KEY}="a">A</li><li ${KEY}="b">B</li></ul>`);
    const a = live.firstElementChild;
    morphElement(live, el(`<ul><li ${KEY}="a">A</li><li ${KEY}="z">Z</li></ul>`), options);
    expect(live.firstElementChild).toBe(a);
    expect(live.children[1]?.getAttribute(KEY)).toBe('z');
    expect(live.children).toHaveLength(2);
  });

  it('pairs unkeyed children positionally by kind and replaces a different kind', () => {
    const live = el('<div><p>one</p><span>two</span></div>');
    const p = live.querySelector('p');
    morphElement(live, el('<div><p>uno</p><em>dos</em></div>'), options);
    expect(live.querySelector('p')).toBe(p);
    expect(live.querySelector('em')?.textContent).toBe('dos');
    expect(live.querySelector('span')).toBeNull();
  });

  it('never pairs a keyed child with an unkeyed one', () => {
    const live = el(`<ul><li>plain</li></ul>`);
    const plain = live.firstElementChild;
    morphElement(live, el(`<ul><li ${KEY}="k">keyed</li></ul>`), options);
    expect(live.firstElementChild).not.toBe(plain);
    expect(live.firstElementChild?.getAttribute(KEY)).toBe('k');
    expect(live.children).toHaveLength(1);
  });

  it('pairs later duplicates positionally without touching their attributes and reports the key once', () => {
    const onDuplicateKey = vi.fn();
    const live = el(`<ul><li ${KEY}="a">first</li><li ${KEY}="a">second</li></ul>`);
    const [first, second] = Array.from(live.children);
    morphElement(live, el(`<ul><li ${KEY}="a">FIRST</li><li ${KEY}="a">SECOND</li></ul>`), {
      ...options,
      onDuplicateKey,
    });
    expect(onDuplicateKey).toHaveBeenCalledWith(live, 'a');
    expect(first?.textContent).toBe('FIRST');
    expect(live.children[1]).toBe(second);
    expect(second?.getAttribute(KEY)).toBe('a');
    expect(second?.textContent).toBe('SECOND');
  });

  it('does not treat an empty-valued key attribute as a key', () => {
    const onDuplicateKey = vi.fn();
    const live = el(
      '<div><div data-payload-island><input value="a"></div><div data-payload-island>B</div></div>',
    );
    const [a, b] = Array.from(live.children);
    (a!.firstElementChild as HTMLInputElement).value = 'typed';
    morphElement(
      live,
      el('<div><div data-payload-island><input></div><div data-payload-island>B!</div></div>'),
      { keyAttributes: ['data-payload-island'], onDuplicateKey },
    );
    expect(onDuplicateKey).not.toHaveBeenCalled();
    expect(live.children[0]).toBe(a);
    expect(live.children[1]).toBe(b);
    expect(b?.hasAttribute('data-payload-island')).toBe(true);
    expect((a!.firstElementChild as HTMLInputElement).value).toBe('typed');
  });

  it('inserts a leading comment or whitespace without consuming the live elements', () => {
    const live = el('<section><p>one</p><p>two</p></section>');
    const [p1, p2] = Array.from(live.children);
    morphElement(live, el('<section><!-- c --><p>one!</p><p>two!</p></section>'), options);
    expect(live.children[0]).toBe(p1);
    expect(live.children[1]).toBe(p2);
    expect(live.innerHTML).toBe('<!-- c --><p>one!</p><p>two!</p>');

    const spaced = el('<section><p>one</p><p>two</p></section>');
    const [s1, s2] = Array.from(spaced.children);
    morphElement(spaced, el('<section>\n  <p>uno</p><p>dos</p></section>'), options);
    expect(spaced.children[0]).toBe(s1);
    expect(spaced.children[1]).toBe(s2);
  });

  it('treats an inserted element as an insertion when the following node pairs with the live one', () => {
    const live = el('<div><p>a</p><span>b</span></div>');
    const [p, span] = Array.from(live.children);
    morphElement(live, el('<div><h2>title</h2><p>a!</p><span>b!</span></div>'), options);
    expect(live.children[0]?.tagName).toBe('H2');
    expect(live.children[1]).toBe(p);
    expect(live.children[2]).toBe(span);
  });

  it('replaces exactly one live element on a tag change and keeps pairing the rest', () => {
    const live = el('<div><p>a</p><span>b</span><em>c</em></div>');
    const [, span, em] = Array.from(live.children);
    morphElement(live, el('<div><h2>a</h2><span>b!</span><em>c!</em></div>'), options);
    expect(live.children[0]?.tagName).toBe('H2');
    expect(live.children[1]).toBe(span);
    expect(live.children[2]).toBe(em);
  });

  it('never rewrites a text node into a comment or back', () => {
    const live = el('<p>text</p>');
    morphElement(live, el('<p><!-- note --></p>'), options);
    expect(live.firstChild?.nodeType).toBe(Node.COMMENT_NODE);
    expect(live.textContent).toBe('');
  });

  it('restores focus and selection on an input inside a keyed item that moved', () => {
    document.body.innerHTML = '';
    const live = el(
      `<ul><li ${KEY}="a"><input value="x"></li><li ${KEY}="b"><input value="y"></li></ul>`,
    );
    document.body.append(live);
    const input = live.querySelectorAll('input')[1]!;
    input.value = 'moved';
    input.focus();
    input.setSelectionRange(1, 3);
    morphElement(
      live,
      el(`<ul><li ${KEY}="b"><input></li><li ${KEY}="a"><input></li></ul>`),
      options,
    );
    expect(live.firstElementChild?.getAttribute(KEY)).toBe('b');
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe('moved');
    expect([input.selectionStart, input.selectionEnd]).toEqual([1, 3]);
  });
});

describe('boundaries inside an item', () => {
  it('keeps a custom element untouched, including its own children and attributes', () => {
    const live = el('<li><x-counter count="5"><b>internal</b></x-counter><span>t</span></li>');
    const counter = live.firstElementChild;
    morphElement(live, el('<li><x-counter count="0"></x-counter><span>u</span></li>'), options);
    expect(live.firstElementChild).toBe(counter);
    expect(counter?.getAttribute('count')).toBe('5');
    expect(counter?.innerHTML).toBe('<b>internal</b>');
    expect(live.querySelector('span')?.textContent).toBe('u');
  });

  it('keeps an island and a contenteditable subtree as they are', () => {
    const live = el(
      '<li><div data-payload-island><i>hydrated</i></div><p contenteditable>typed by the visitor</p></li>',
    );
    const [island, editable] = Array.from(live.children);
    morphElement(
      live,
      el('<li><div data-payload-island><i>fresh</i></div><p contenteditable>cms</p></li>'),
      options,
    );
    expect(live.children[0]).toBe(island);
    expect(island?.innerHTML).toBe('<i>hydrated</i>');
    expect(live.children[1]).toBe(editable);
    expect(editable?.textContent).toBe('typed by the visitor');
  });

  it('inserts a boundary fresh where the live tree had none', () => {
    const live = el('<li><span>t</span></li>');
    morphElement(live, el('<li><span>t</span><x-new>hi</x-new></li>'), options);
    expect(live.children[1]?.tagName.toLowerCase()).toBe('x-new');
    expect(live.children[1]?.textContent).toBe('hi');
  });
});

describe('what a retained node keeps', () => {
  it('keeps focus and the listener on an input inside a morphed item', () => {
    document.body.innerHTML = '';
    const live = el('<li><label>Name</label><input name="n"></li>');
    document.body.append(live);
    const input = live.querySelector('input')!;
    const heard = vi.fn();
    input.addEventListener('input', heard);
    input.value = 'half-typed';
    input.focus();
    expect(document.activeElement).toBe(input);
    morphElement(live, el('<li><label>Full name</label><input name="n"></li>'), options);
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe('half-typed');
    input.dispatchEvent(new Event('input'));
    expect(heard).toHaveBeenCalledOnce();
    expect(live.querySelector('label')?.textContent).toBe('Full name');
  });
});

describe('replacement paths', () => {
  it('replaces a keyed child whose tag changed under the same key', () => {
    const live = el(`<ul><li ${KEY}="a">A</li></ul>`);
    const old = live.firstElementChild;
    morphElement(live, el(`<ul><div ${KEY}="a">A</div></ul>`), options);
    expect(live.firstElementChild).not.toBe(old);
    expect(live.firstElementChild?.tagName).toBe('DIV');
    expect(live.children).toHaveLength(1);
  });

  it('replaces a positional child that became a boundary on one side only', () => {
    const live = el('<li><div data-payload-owned>site-owned</div></li>');
    const owned = live.firstElementChild;
    morphElement(live, el('<li><div>plain now</div></li>'), options);
    expect(live.firstElementChild).not.toBe(owned);
    expect(live.firstElementChild?.textContent).toBe('plain now');
  });

  it('places reordered keyed children at their new slots when their tags also change', () => {
    const live = el(`<div><div ${KEY}="a">A</div><div ${KEY}="b">B</div></div>`);
    morphElement(
      live,
      el(`<div><span ${KEY}="b">B</span><span ${KEY}="a">A</span></div>`),
      options,
    );
    expect(live.innerHTML).toBe(`<span ${KEY}="b">B</span><span ${KEY}="a">A</span>`);
  });

  it('rotates keyed children mixing compatible identity preservation and tag/boundary replacement', () => {
    const live = el(
      `<div><div ${KEY}="a">A</div><div ${KEY}="b" data-payload-owned>B</div><div ${KEY}="c">C</div></div>`,
    );
    const keepA = live.children[0];
    morphElement(
      live,
      el(`<div><span ${KEY}="c">C!</span><div ${KEY}="a">A!</div><div ${KEY}="b">B!</div></div>`),
      options,
    );
    expect(live.children[1]).toBe(keepA);
    expect(live.innerHTML).toBe(
      `<span ${KEY}="c">C!</span><div ${KEY}="a">A!</div><div ${KEY}="b">B!</div>`,
    );
  });

  it('places an incompatibly replaced unkeyed child after preceding whitespace', () => {
    const live = el('<div>\n<div data-payload-owned>x</div><span>b</span></div>');
    const span = live.children[1];
    morphElement(live, el('<div>\n<div>y</div><span>b!</span></div>'), options);
    expect(live.innerHTML).toBe('\n<div>y</div><span>b!</span>');
    expect(live.children[1]).toBe(span);
  });

  it('detaches only the replaced node so a retained sibling is never moved in the DOM', () => {
    const observeRemoved = (root: Element, run: () => void): Node[] => {
      const removed: Node[] = [];
      const observer = new MutationObserver((records) => {
        for (const record of records) removed.push(...Array.from(record.removedNodes));
      });
      observer.observe(root, { childList: true });
      run();
      observer.takeRecords().forEach((record) => removed.push(...Array.from(record.removedNodes)));
      observer.disconnect();
      return removed;
    };

    // Keyed: replacing `a` (tag change) must neither move surviving `b` nor detach a kept key.
    const keyed = el(`<div><div ${KEY}="a">A</div><div ${KEY}="b">B</div></div>`);
    const [keyA, keyB] = Array.from(keyed.children);
    const keyedKeepRemoved = observeRemoved(keyed, () => {
      morphElement(
        keyed,
        el(`<div><div ${KEY}="a">A!</div><div ${KEY}="b">B!</div></div>`),
        options,
      );
    });
    expect(keyedKeepRemoved).not.toContain(keyA);
    expect(keyedKeepRemoved).not.toContain(keyB);

    const keyedReplaceRemoved = observeRemoved(keyed, () => {
      morphElement(
        keyed,
        el(`<div><span ${KEY}="a">A2</span><div ${KEY}="b">B2</div></div>`),
        options,
      );
    });
    expect(keyedReplaceRemoved).toContain(keyA);
    expect(keyedReplaceRemoved).not.toContain(keyB);

    // Unkeyed sameKind boundary replacement must leave the following sibling unmoved.
    const boundary = el('<div><div data-payload-owned>x</div><span>b</span></div>');
    const [owned, spanAfterBoundary] = Array.from(boundary.children);
    const boundaryRemoved = observeRemoved(boundary, () => {
      morphElement(boundary, el('<div><div>y</div><span>b!</span></div>'), options);
    });
    expect(boundaryRemoved).toContain(owned);
    expect(boundaryRemoved).not.toContain(spanAfterBoundary);

    // Unkeyed text -> comment replacement must leave the following sibling unmoved.
    const textComment = el('<div>hello<span>b</span></div>');
    const spanAfterText = textComment.children[0]!;
    const textRemoved = observeRemoved(textComment, () => {
      morphElement(textComment, el('<div><!-- note --><span>b!</span></div>'), options);
    });
    expect(textRemoved).not.toContain(spanAfterText);
  });
});

describe('whitespace between children', () => {
  it('keeps a retained element in place when the live markup carries indentation the template does not', () => {
    // Astro 4–6, and most SSR that keeps source indentation, render text
    // nodes between the elements; the template renders none. A retained
    // element must not be moved to reach the rendered order — a DOM move is a
    // remove-and-insert that blurs a focused input.
    document.body.innerHTML =
      '<li data-key="b">\n  <span class="t">Beta</span>\n  <input class="i" aria-label="Beta">\n  <details><summary>more</summary></details>\n</li>';
    const live = document.body.firstElementChild as HTMLElement;
    const input = live.querySelector('input')!;
    input.value = 'half typed';
    const removed: Node[] = [];
    const observer = new MutationObserver((records) => {
      for (const record of records) removed.push(...Array.from(record.removedNodes));
    });
    observer.observe(live, { childList: true, subtree: true });

    const rendered = document.createElement('template');
    rendered.innerHTML =
      '<li data-key="b"><span class="t">Beta, edited</span><input class="i" aria-label="Beta, edited"><details><summary>more</summary></details></li>';
    const result = morphElement(live, rendered.content.firstElementChild!, {
      keyAttributes: ['data-key'],
    });
    observer.takeRecords().forEach((record) => removed.push(...Array.from(record.removedNodes)));
    observer.disconnect();

    expect(result).toBe(live);
    expect(live.querySelector('input')).toBe(input);
    expect(input.value).toBe('half typed');
    expect(input.getAttribute('aria-label')).toBe('Beta, edited');
    expect(live.querySelector('.t')?.textContent).toBe('Beta, edited');
    expect(removed.filter((node) => node.nodeType === Node.ELEMENT_NODE)).toEqual([]);
    expect(live.innerHTML).not.toContain('\n');
  });

  it('captures and restores focus once at the root rather than at every recursive depth', () => {
    document.body.innerHTML =
      '<section><div><ul data-list><li data-key="a">A</li><li data-key="b"><input value="keep"></li></ul></div></section>';
    const live = document.body.firstElementChild as HTMLElement;
    const input = live.querySelector('input')!;
    input.focus();
    const containsSpy = vi.spyOn(Node.prototype, 'contains');

    const rendered = document.createElement('template');
    rendered.innerHTML =
      '<section><div><ul data-list><li data-key="b"><input value="keep"></li><li data-key="a">A2</li></ul></div></section>';
    morphElement(live, rendered.content.firstElementChild!, { keyAttributes: ['data-key'] });

    // Only the root `captureFocus(live)` checks `live.contains(activeElement)`.
    expect(containsSpy).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(input);
    containsSpy.mockRestore();
  });
});

describe('depth ceiling', () => {
  function nestAt(depth: number, leaf: Element): Element {
    const root = document.createElement('div');
    let current: Element = root;
    for (let i = 0; i < depth; i += 1) {
      const next = document.createElement('div');
      current.appendChild(next);
      current = next;
    }
    current.appendChild(leaf);
    return root;
  }

  function nestedSpan(depth: number, text: string): { root: Element; leaf: Element } {
    const leaf = el(`<span>${text}</span>`);
    return { root: nestAt(depth, leaf), leaf };
  }

  it('morphs in place up to depth 256 and replaces deeper subtrees directly', () => {
    const liveAtLimit = nestedSpan(255, 'old');
    expect(morphElement(liveAtLimit.root, nestedSpan(255, 'new').root, options)).toBe(
      liveAtLimit.root,
    );
    expect(liveAtLimit.root.querySelector('span')).toBe(liveAtLimit.leaf);
    expect(liveAtLimit.leaf.textContent).toBe('new');

    const liveOverLimit = nestedSpan(256, 'old');
    const renderedOverLimit = nestedSpan(256, 'new');
    expect(morphElement(liveOverLimit.root, renderedOverLimit.root, options)).toBe(
      liveOverLimit.root,
    );
    const updatedLeaf = liveOverLimit.root.querySelector('span');
    expect(updatedLeaf).toBe(renderedOverLimit.leaf);
    expect(updatedLeaf).not.toBe(liveOverLimit.leaf);
    expect(updatedLeaf?.textContent).toBe('new');

    const liveVeryDeep = nestedSpan(400, 'before');
    expect(morphElement(liveVeryDeep.root, nestedSpan(400, 'after').root, options)).toBe(
      liveVeryDeep.root,
    );
    expect(liveVeryDeep.root.querySelector('span')?.textContent).toBe('after');
  });

  it('preserves matching ownership boundaries at depth 257 instead of replacing them', () => {
    const liveLeaf = el('<p contenteditable="">visitor typed</p>');
    const liveRoot = nestAt(256, liveLeaf);
    expect(morphElement(liveRoot, nestAt(256, el('<p contenteditable="">cms</p>')), options)).toBe(
      liveRoot,
    );
    expect(liveRoot.querySelector('p')).toBe(liveLeaf);
    expect(liveLeaf.textContent).toBe('visitor typed');
  });

  it('honors retainChildrenOf at depth 257 by syncing attributes and preserving live children', () => {
    const retainOpts: MorphOptions = {
      ...options,
      retainChildrenOf: (liveEl) => liveEl.getAttribute('data-slot') === 'owned',
    };
    for (const depth of [1, 256]) {
      const slot = el('<section data-slot="owned" class="before"><em>kept</em></section>');
      const child = slot.firstElementChild!;
      const liveRoot = nestAt(depth, slot);
      const rendered = nestAt(
        depth,
        el('<section data-slot="owned" class="after"><em>discarded</em></section>'),
      );
      expect(morphElement(liveRoot, rendered, retainOpts)).toBe(liveRoot);
      expect(liveRoot.querySelector('section')).toBe(slot);
      expect(slot.getAttribute('class')).toBe('after');
      expect(slot.firstElementChild).toBe(child);
      expect(child.textContent).toBe('kept');
    }
  });
});
