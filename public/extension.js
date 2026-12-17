const menus = [
  ["sendImage", "Edit image in Omniverto", "image"],
  ["ocr", "Read text from image", "image"],
  ["scan", "Scan QR code", "image"],
  ["textQR", "Make QR from selection", "selection"],
  ["translate", "Translate selection", "selection"],
  ["count", "Count words and characters", "selection"],
  ["plan", "Use as file instructions", "selection"],
  ["pageQR", "Make page QR", "page"],
  ["full", "Capture full page", "page"],
];
async function installMenus() {
  registerClicks();
  await chrome.contextMenus.removeAll();
  for (const [id, title, context] of menus)
    chrome.contextMenus.create({
      id,
      title,
      contexts: [context],
      documentUrlPatterns: ["http://*/*", "https://*/*"],
    });
}
chrome.permissions.onAdded.addListener((p) => {
  if (p.permissions.includes("contextMenus")) installMenus();
});
chrome.runtime.onInstalled.addListener(async () => {
  if (await chrome.permissions.contains({ permissions: ["contextMenus"] }))
    await installMenus();
});
function openPanel(tab, tool, info) {
  if (!tab) return;
  chrome.sidePanel.open({ windowId: tab.windowId });
  if (tool)
    chrome.storage.session.set({
      ["request-" + tab.windowId]: {
        tool,
        tabId: tab.id,
        text: info?.selectionText,
        src: info?.srcUrl,
        time: Date.now(),
      },
    });
}
chrome.action.onClicked.addListener((tab) => openPanel(tab));
chrome.commands.onCommand.addListener((command, tab) => {
  if (command.startsWith("quick-")) openPanel(tab, command);
});
function onMenu(info, tab) {
  openPanel(tab, info.menuItemId, info);
}
function registerClicks() {
  const clicks = chrome.contextMenus?.onClicked;
  if (clicks && !clicks.hasListener(onMenu)) clicks.addListener(onMenu);
}
registerClicks();
