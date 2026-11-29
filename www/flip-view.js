/* Menerima HTML flipbook dari BacaPDF (asal yang sama saja) lalu menampilkannya di bingkai sandbox. */
window.addEventListener('message', function (e) {
  if (e.origin !== location.origin || e.source !== window.parent || !e.data || typeof e.data.flipHtml !== 'string') return;
  document.getElementById('f').srcdoc = e.data.flipHtml;
});
