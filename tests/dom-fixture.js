class FakeElement {
  constructor(tagName, attrs = {}) {
    this.tagName = tagName;
    this.nodeType = 1;
    this.attributes = new Map();
    this.children = [];
    this.listeners = new Map();
    this.style = { setProperty() {} };
    this.hidden = false;
    this.value = '';
    this.clientWidth = 390;
    this.parentNode = null;
    this.classList = {
      add: (...names) => this.className = [...new Set([...this.className.split(/\s+/).filter(Boolean), ...names])].join(' '),
      remove: (...names) => this.className = this.className.split(/\s+/).filter((name) => name && !names.includes(name)).join(' '),
      toggle: (name, force) => {
        const has = this.className.split(/\s+/).includes(name);
        const add = force === undefined ? !has : force;
        if (add) this.classList.add(name);
        else this.classList.remove(name);
        return add;
      },
      contains: (name) => this.className.split(/\s+/).includes(name),
    };
    for (const [key, value] of Object.entries(attrs)) this.setAttribute(key, value);
  }

  get className() {
    return this.attributes.get('class') || '';
  }

  set className(value) {
    this.attributes.set('class', String(value));
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
    if (name === 'hidden') this.hidden = true;
  }

  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }

  append(...nodes) {
    for (const node of nodes) {
      node.parentNode = this;
      this.children.push(node);
    }
  }

  replaceChildren(...nodes) {
    this.children = [];
    this.append(...nodes);
  }

  addEventListener(type, handler) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(handler);
  }

  dispatchEvent(event) {
    event.target = event.target || this;
    event.currentTarget = this;
    event.preventDefault = event.preventDefault || (() => { event.defaultPrevented = true; });
    event.stopPropagation = event.stopPropagation || (() => { event.cancelBubble = true; });
    for (const handler of this.listeners.get(event.type) || []) handler(event);
    if (!event.cancelBubble && this.parentNode) this.parentNode.dispatchEvent(event);
    return !event.defaultPrevented;
  }

  closest(selector) {
    const classes = selector.split(',').map((part) => part.trim().slice(1));
    for (let node = this; node; node = node.parentNode) {
      if (classes.some((name) => node.classList.contains(name))) return node;
    }
    return null;
  }

  contains(target) {
    if (target === this) return true;
    return this.children.some((child) => child.contains(target));
  }

  querySelector(selector) {
    const name = selector.startsWith('.') ? selector.slice(1) : null;
    const tag = name ? null : selector.toLowerCase();
    for (const child of this.children) {
      if (name && child.classList && child.classList.contains(name)) return child;
      if (tag && child.tagName && child.tagName.toLowerCase() === tag) return child;
      const nested = child.querySelector(selector);
      if (nested) return nested;
    }
    return null;
  }

  get textContent() {
    return `${this._text || ''}${this.children.map((child) => child.textContent).join('')}`;
  }

  set textContent(value) {
    this._text = String(value);
    this.children = [];
  }

  getBoundingClientRect() {
    return { left: 0, top: 0, width: 390, height: 240 };
  }

  getComputedTextLength() {
    return this.textContent.length * 6;
  }
}

function fakeDocument() {
  return {
    createElement: (tag) => new FakeElement(tag),
    createElementNS: (_namespace, tag) => new FakeElement(tag),
    createTextNode: (text) => ({
      nodeType: 3,
      textContent: String(text),
      parentNode: null,
      contains(target) { return target === this; },
      querySelector() { return null; },
    }),
  };
}

export { FakeElement, fakeDocument };
