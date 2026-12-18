const count = document.querySelector("#count"),
  status = document.querySelector("#status");
async function refresh() {
  const { captures = [] } = await chrome.storage.local.get("captures");
  count.textContent = `${captures.length} / 30 screens captured`;
  document.querySelector("#export").disabled = !captures.length;
  document.querySelector("#clear").disabled = !captures.length;
  return captures;
}
document.querySelector("#capture").onclick = async () => {
  const button = document.querySelector("#capture");
  button.disabled = true;
  status.textContent = "Preparing your screen…";
  try {
    const result = await chrome.runtime.sendMessage({ type: "capture" });
    if (result?.error) throw new Error(result.error);
    window.close();
  } catch (e) {
    status.textContent = e.message;
    button.disabled = false;
  }
};
document.querySelector("#export").onclick = async () => {
  const steps = await refresh();
  const file = new Blob(
    [JSON.stringify({ format: "startitup-capture-v1", steps }, null, 2)],
    { type: "application/json" },
  );
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = "startitup-capture.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  status.textContent =
    "Import this file using “Import capture” in your demo editor.";
};
document.querySelector("#clear").onclick = async () => {
  if (
    !confirm(
      "Clear all captured screens? Export first if you want to keep them.",
    )
  )
    return;
  await chrome.storage.local.remove("captures");
  await chrome.action.setBadgeText({ text: "" });
  await refresh();
  status.textContent = "Ready for a fresh start.";
};
chrome.storage.onChanged.addListener(refresh);
refresh();
