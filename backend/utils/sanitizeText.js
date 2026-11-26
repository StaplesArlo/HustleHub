// Gig text is displayed to other users. Remove every HTML tag and attribute before it is
// validated or stored so a later client cannot accidentally render attacker-controlled markup.
function sanitizeText(value) {
  if (typeof value !== 'string') return value;

  // Remove executable/non-visible blocks together with their contents. Repeat until stable so
  // nested malicious blocks cannot expose a second block after the first replacement.
  const executableBlock = /<\s*(script|style|textarea|option|noscript)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
  let text = value;
  let previous;
  do {
    previous = text;
    text = text.replace(executableBlock, ' ');
  } while (text !== previous);

  // Replace all remaining tags with spaces, then remove stray angle brackets from malformed
  // markup. Encoded tags remain encoded text and React displays them as text rather than HTML.
  return text
    .replace(/<[^>]*>/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

module.exports = { sanitizeText };
