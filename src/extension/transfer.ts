// Only extension pages share this origin. Each request gets a single-use key.
const cacheName = "omniverto-handoff";
export async function sendFile(file: File) {
  const cache = await caches.open(cacheName);
  const id = crypto.randomUUID();
  const key = "https://handoff.invalid/" + id;
  for (const req of await cache.keys()) {
    const item = await cache.match(req);
    if (Number(item?.headers.get("created")) < Date.now() - 600000)
      await cache.delete(req);
  }
  await cache.put(
    key,
    new Response(file, {
      headers: {
        name: encodeURIComponent(file.name),
        created: String(Date.now()),
      },
    }),
  );
  try {
    await chrome.tabs.create({
      url: chrome.runtime.getURL("index.html?transfer=" + id),
    });
  } catch (error) {
    await cache.delete(key);
    throw error;
  }
}
export async function receiveFile(id: string) {
  const cache = await caches.open(cacheName);
  const key = "https://handoff.invalid/" + id;
  const item = await cache.match(key);
  await cache.delete(key);
  if (!item || Number(item.headers.get("created")) < Date.now() - 600000)
    throw Error("File transfer expired. Send the file again.");
  const blob = await item.blob();
  return new File([blob], decodeURIComponent(item.headers.get("name")!), {
    type: blob.type,
  });
}
