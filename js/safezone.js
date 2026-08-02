window.KC = window.KC || {};

KC.SafeZone = (function () {
  function buildOverlay() {
    const div = document.createElement('div');
    div.className = 'safezone-overlay';
    div.innerHTML =
      '<div class="sz-zone sz-top"><span>Title / caption area</span></div>' +
      '<div class="sz-zone sz-right"><span>Like&#183;Comment&#183;Share</span></div>' +
      '<div class="sz-zone sz-bottom"><span>Caption / action bar</span></div>';
    return div;
  }

  return { buildOverlay };
})();
