const pdfParse = require('pdf-parse');

class ResumeError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const extractResumeText = async (file) => {
  if (!file) {
    throw new ResumeError(400, 'Attach a PDF in the "resume" field');
  }

  if (file.buffer.slice(0, 4).toString() !== '%PDF') {
    throw new ResumeError(400, 'Only PDF resumes are supported');
  }

  let text;
  try {
    const parsed = await pdfParse(file.buffer);
    text = (parsed.text || '').trim();
  } catch {
    throw new ResumeError(422, 'Could not read this PDF');
  }

  if (text.length < 50) {
    throw new ResumeError(
      422,
      'No readable text found in this PDF. Scanned or image-only resumes are not supported.'
    );
  }

  return text;
};

module.exports = { extractResumeText, ResumeError };
