/**
 * Tiny state store: get / set (merge a patch) / replace / subscribe.
 * State objects have no prototype, so untrusted keys can never reach Object.prototype.
 */
export function createStore(initial = {}) {
  let state = Object.assign(Object.create(null), initial);
  const subscribers = new Set();

  function notify() {
    for (const fn of subscribers) fn(state);
  }

  return {
    get() {
      return state;
    },
    set(patch) {
      state = Object.assign(Object.create(null), state, patch);
      notify();
    },
    replace(next) {
      state = Object.assign(Object.create(null), next);
      notify();
    },
    subscribe(fn) {
      subscribers.add(fn);
      return () => subscribers.delete(fn);
    },
  };
}
