chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message.type === "capture") {
    (async () => {
      const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      if (!tab?.id || !/^https?:/.test(tab.url || ""))
        throw new Error("Open an ordinary website tab before capturing.");
      const { captures = [] } = await chrome.storage.local.get("captures");
      if (captures.length >= 30)
        throw new Error("Export or clear your 30 captures before adding more.");
      const image = await chrome.tabs.captureVisibleTab(tab.windowId, {
        format: "jpeg",
        quality: 85,
      });
      await chrome.storage.session.set({
        pending: {
          tabId: tab.id,
          image,
          title: tab.title || "Captured screen",
        },
      });
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["select-point.js"],
      });
      respond({ ok: true });
    })().catch((error) => respond({ error: error.message }));
    return true;
  }
  if (message.type === "point-selected") {
    (async () => {
      const { pending } = await chrome.storage.session.get("pending");
      if (!pending || pending.tabId !== sender.tab?.id)
        throw new Error("This capture expired. Try again.");
      const { captures = [] } = await chrome.storage.local.get("captures");
      captures.push({
        title: pending.title,
        image: pending.image,
        x: Math.max(2, Math.min(98, Number(message.x) || 50)),
        y: Math.max(2, Math.min(98, Number(message.y) || 50)),
      });
      await chrome.storage.local.set({ captures });
      await chrome.storage.session.remove("pending");
      await chrome.action.setBadgeText({ text: String(captures.length) });
      await chrome.action.setBadgeBackgroundColor({ color: "#ed674e" });
      respond({ ok: true });
    })().catch((error) => respond({ error: error.message }));
    return true;
  }
  if (message.type === "cancel-capture" && sender.tab) {
    chrome.storage.session.get("pending").then(({ pending }) => {
      if (pending?.tabId === sender.tab.id)
        chrome.storage.session.remove("pending");
    });
  }
});
