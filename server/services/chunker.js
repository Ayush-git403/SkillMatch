const HEADINGS =
  /^(summary|profile|objective|career objective|experience|work experience|professional experience|internships?|education|academics?|projects?|personal projects?|technical skills|skills|certifications?|achievements?|awards?|extracurricular activities|positions? of responsibility|hackathons?|links?)\s*:?$/i;

const isHeading = (line) => {
  if (HEADINGS.test(line)) return true;
  const letters = line.replace(/[^A-Za-z]/g, '');
  return letters.length >= 4 && line.length <= 40 && line === line.toUpperCase();
};

const titleCase = (text) =>
  text
    .replace(/:$/, '')
    .toLowerCase()
    .replace(/\b[a-z]/g, (char) => char.toUpperCase());

const splitLong = (line, maxChars) => {
  if (line.length <= maxChars) return [line];
  const pieces = [];
  let rest = line;
  while (rest.length > maxChars) {
    let cut = rest.lastIndexOf(' ', maxChars);
    if (cut < maxChars * 0.5) cut = maxChars;
    pieces.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) pieces.push(rest);
  return pieces;
};

const tailOf = (text, chars) => {
  if (text.length <= chars) return text;
  const tail = text.slice(-chars);
  const space = tail.indexOf(' ');
  return space === -1 ? tail : tail.slice(space + 1);
};

function chunkResume(text, { maxChars = 700, overlapChars = 80, maxChunks = 30 } = {}) {
  const lines = String(text || '')
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const chunks = [];
  let section = null;
  let buffer = '';
  let hasNew = false;

  const flush = () => {
    const content = buffer.trim();
    if (hasNew && content.length >= 20) chunks.push({ section, content });
    buffer = '';
    hasNew = false;
  };

  for (const line of lines) {
    if (isHeading(line)) {
      flush();
      section = titleCase(line);
      continue;
    }

    for (const piece of splitLong(line, maxChars)) {
      if (buffer && buffer.length + 1 + piece.length > maxChars) {
        const tail = tailOf(buffer, overlapChars);
        flush();
        buffer = tail;
      }
      buffer = buffer ? `${buffer}\n${piece}` : piece;
      hasNew = true;
    }
  }
  flush();

  return chunks.slice(0, maxChunks).map((chunk, index) => ({ index, ...chunk }));
}

module.exports = { chunkResume };