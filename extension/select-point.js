(() => {
  document.getElementById("startitup-capture-overlay")?.remove();
  const overlay = document.createElement("div");
  overlay.id = "startitup-capture-overlay";
  overlay.style.cssText =
    "position:fixed;inset:0;z-index:2147483647;cursor:crosshair;background:rgba(237,103,78,.04);border:3px solid #ed674e;box-sizing:border-box;";
  const label = document.createElement("div");
  label.textContent =
    "StartitUP · Click the action you want to highlight. Press Esc to cancel.";
  label.style.cssText =
    "position:absolute;top:20px;left:50%;transform:translateX(-50%);background:#293c31;color:white;border-radius:8px;padding:13px 18px;font:13px/1.6 Arial,sans-serif;pointer-events:none;box-shadow:0 4px 30px #0002;max-width:90vw;";
  overlay.append(label);
  const cleanup = () => {
    overlay.remove();
    document.removeEventListener("keydown", onKey, true);
  };
  const onKey = (e) => {
    if (e.key === "Escape") {
      e.stopImmediatePropagation();
      e.preventDefault();
      cleanup();
      chrome.runtime.sendMessage({ type: "cancel-capture" });
    }
  };
  overlay.addEventListener(
    "click",
    async (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      const x = (e.clientX / innerWidth) * 100,
        y = (e.clientY / innerHeight) * 100;
      cleanup();
      try {
        const response = await chrome.runtime.sendMessage({
          type: "point-selected",
          x,
          y,
        });
        if (response?.error) alert("StartitUP: " + response.error);
      } catch {
        alert(
          "StartitUP could not save this capture. Reopen the extension and try again.",
        );
      }
    },
    { once: true },
  );
  document.addEventListener("keydown", onKey, true);
  document.documentElement.append(overlay);
})();
