import Prism from "./prism.mjs";

const languages = {
  android: "kotlin",
  compose: "kotlin",
  ios: "swift",
  swiftui: "swift",
  web: "javascript",
  typescript: "typescript",
};

export function tokenizeExample(source, platform) {
  // Android View always starts with the layout, followed by the Activity example.
  if (platform === "android-view") {
    const boundary = source.indexOf("\n\n// In your Activity");
    if (boundary < 0) return [source];
    return [
      ...Prism.tokenize(source.slice(0, boundary), Prism.languages.xml),
      ...Prism.tokenize(source.slice(boundary), Prism.languages.kotlin),
    ];
  }
  const grammar = Prism.languages[languages[platform]];
  return grammar ? Prism.tokenize(source, grammar) : [source];
}

function appendTokens(parent, tokens) {
  for (const token of tokens) {
    if (typeof token === "string") {
      parent.append(token);
      continue;
    }
    const span = parent.ownerDocument.createElement("span");
    span.className = "token " + token.type;
    if (Array.isArray(token.content)) appendTokens(span, token.content);
    else span.textContent = token.content;
    parent.append(span);
  }
}

export function highlightExample(code, platform) {
  const source = code.textContent;
  // Avoid expensive tokenization of oversized input, including failed QR attempts.
  if (!source || source.length > 32768) return;
  try {
    const fragment = code.ownerDocument.createDocumentFragment();
    appendTokens(fragment, tokenizeExample(source, platform));
    if (fragment.textContent === source) code.replaceChildren(fragment);
  } catch {
    // The original text stays available for selection and copying.
  }
}
