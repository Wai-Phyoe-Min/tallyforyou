/** Small status message. The element is an aria-live region in index.html. */
export function createToast(el, duration = 2200) {
  let timer = null;
  return function show(text) {
    el.textContent = text;
    el.classList.add('is-visible');
    clearTimeout(timer);
    timer = setTimeout(() => el.classList.remove('is-visible'), duration);
  };
}
