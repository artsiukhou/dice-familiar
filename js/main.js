'use strict';
// Start the app. Loaded last.

window.addEventListener('hashchange', () => {
  if (dialog.open) dialog.close(); // e.g. the edit pencil in the roll popup
  render();
  window.scrollTo(0, 0);
});
render();
if (storeProblem) setTimeout(() => alert(storeProblem), 0);
