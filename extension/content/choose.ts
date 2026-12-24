globalThis.vaultChooseCandidate = (candidates, pageText) => {
  if (candidates.length === 1) return candidates[0] ?? null;
  const text = pageText.toLowerCase();
  const shown = candidates.filter(
    (c) => c.username && text.includes(c.username.toLowerCase()),
  );
  return shown.length === 1 ? (shown[0] ?? null) : null;
};
