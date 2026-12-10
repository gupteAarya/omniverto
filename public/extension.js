chrome.action.onClicked.addListener(async (tab) => {
  let text = "";
  try {
    const [selection] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => window.getSelection()?.toString().slice(0, 2000),
    });
    text = selection.result || "";
  } catch {}
  chrome.tabs.create({
    url: chrome.runtime.getURL("index.html") + "#" + encodeURIComponent(text),
  });
});
