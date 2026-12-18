/** Native <dialog>: Esc and focus return come from the browser; we add backdrop click and buttons. */
export function setupPrivacyDialog({ dialog, openBtn, closeBtns }) {
  const open = () => {
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  };
  const close = () => {
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
    if (typeof dialog.showModal !== 'function') openBtn.focus();
  };
  openBtn.addEventListener('click', open);
  closeBtns.forEach((btn) => btn.addEventListener('click', close));
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) close();
  });
  return { open, close };
}
