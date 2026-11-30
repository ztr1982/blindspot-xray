(function initializeAppearance() {
  try {
    const root = document.documentElement;
    if (localStorage.getItem("vp-theme") === "dark") {
      root.setAttribute("data-theme", "dark");
    }
    if (localStorage.getItem("xray-locale") === "en") {
      root.setAttribute("data-locale", "en");
      root.lang = "en";
    }
  } catch {
    // Storage can be unavailable in restricted browser sessions.
  }
})();
