'use strict';

for (const button of document.querySelectorAll('[data-copy-email]')) {
  const action = button.closest('.email-action');
  const address = action.querySelector('.email-address');
  const options = action.querySelector('.email-options');
  const feedback = action.querySelector('.email-feedback');

  button.hidden = false;
  button.addEventListener('click', async () => {
    feedback.textContent = '';
    try {
      await navigator.clipboard.writeText(address.textContent);
      feedback.textContent = 'Email address copied.';
    } catch {
      options.open = true;
      const selection = window.getSelection();
      if (selection) {
        const range = document.createRange();
        range.selectNodeContents(address);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      feedback.textContent = 'Could not copy automatically. Select and copy the address above.';
    }
  });
}
