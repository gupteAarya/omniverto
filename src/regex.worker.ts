self.onmessage = ({ data: { pattern, flags, text } }) => {
  try {
    const matches = [];
    for (const match of text.matchAll(new RegExp(pattern, flags))) {
      if (matches.length === 1000) break;
      matches.push({
        index: match.index,
        match: match[0],
        groups: match.slice(1),
      });
    }
    self.postMessage({ matches, limit: 1000 });
  } catch (e) {
    self.postMessage({ error: String(e) });
  }
};
export {};
