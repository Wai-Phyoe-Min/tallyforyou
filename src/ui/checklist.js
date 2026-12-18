import { CHECKLIST_KEY, loadChecklist, saveChecklist } from '../core/persistence.js';
import { debounce } from '../shared/debounce.js';

/** Milestone checklist ticks, stored under tallyforyou.v1.checklist. */
export function createChecklist(allowedKeys, storage) {
  let map = loadChecklist(allowedKeys, storage);
  const persist = debounce(() => saveChecklist({ ...map }, storage), 250);
  return {
    has: (key) => map[key] === true,
    set(key, on) {
      if (!allowedKeys.includes(key)) return;
      if (on) map[key] = true;
      else delete map[key];
      persist();
    },
    flush: () => persist.flush(),
    clear() {
      map = Object.create(null);
      persist.cancel();
      try {
        if (storage) storage.removeItem(CHECKLIST_KEY);
      } catch {
        /* storage unavailable */
      }
    },
  };
}
