(() => {
  const teaser = document.querySelector("#teaser");
  const portal = document.querySelector("#card-portal");
  const world = document.querySelector("#card-world");
  const reset = world.querySelector(".card-world__reset");
  const theme = document.querySelector('meta[name="theme-color"]');
  const worldHash = "#card-world";

  function publishView() {
    document.dispatchEvent(new Event("eschaton:viewchange"));
  }

  function showWorld() {
    if (!world.hidden) return;
    portal.disabled = true;
    world.dispatchEvent(new Event("cardworld:opening"));

    try {
      window.cardInk?.open();
    } catch (error) {
      console.warn("The card gallery is opening with its still background.", error);
    }

    teaser.hidden = true;
    world.hidden = false;
    document.body.classList.add("card-world-open");
    theme.content = "#101c30";
    window.scrollTo(0, 0);
    publishView();
    world.dispatchEvent(new Event("cardworld:open"));
    world.focus({ preventScroll: true });
  }

  function showTeaser() {
    if (world.hidden) return;
    world.hidden = true;
    world.dispatchEvent(new Event("cardworld:close"));
    teaser.hidden = false;
    portal.disabled = false;
    document.body.classList.remove("card-world-open");
    theme.content = "#f5f1ea";
    window.cardInk?.close();
    window.scrollTo(0, 0);
    publishView();
    portal.focus({ preventScroll: true });
  }

  function syncRoute() {
    if (location.hash === worldHash) showWorld();
    else showTeaser();
  }

  portal.addEventListener("click", () => {
    history.pushState({ eschatonCardWorld: true }, "", worldHash);
    showWorld();
  });

  reset.addEventListener("click", () => {
    if (history.state?.eschatonCardWorld) {
      history.back();
    } else {
      history.replaceState(history.state, "", location.pathname + location.search);
      showTeaser();
    }
  });

  window.addEventListener("popstate", syncRoute);
  window.addEventListener("hashchange", syncRoute);
  syncRoute();
})();
