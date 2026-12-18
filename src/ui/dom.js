/**
 * Tiny DOM helpers. Text is always set with textContent / text nodes, never innerHTML.
 */
const SVG_NS = 'http://www.w3.org/2000/svg';

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

function build(create, tag, attrs, kids) {
  const node = create(tag);
  for (const key of Object.keys(attrs || {})) {
    const value = attrs[key];
    if (value === null || value === undefined || value === false) continue;
    if (key === 'text') node.textContent = String(value);
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of kids.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return node;
}

/** HTML element: h('p', { class: 'x', text: 'hi' }, child, ...) */
export const h = (tag, attrs, ...kids) => build((t) => document.createElement(t), tag, attrs, kids);

/** SVG element in the SVG namespace. */
export const s = (tag, attrs, ...kids) => build((t) => document.createElementNS(SVG_NS, t), tag, attrs, kids);
