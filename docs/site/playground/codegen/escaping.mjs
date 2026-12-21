// Keep invisible formatting controls visible in copied source.
const sourceControl = /[\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/u;

export function webString(value) {
  // A literal closing script tag would terminate an inline module.
  return JSON.stringify(value).replaceAll("<", "\\u003c").replace(new RegExp(sourceControl, "gu"),
    character => "\\u" + character.charCodeAt(0).toString(16).padStart(4, "0"));
}

export function kotlinString(value) {
  let result = '"';

  // Work with UTF-16 code units so that supplementary characters
  // are preserved as a pair of Kotlin Unicode escapes.
  for (let index = 0; index < value.length; index++) {
    const character = value[index];
    const code = value.charCodeAt(index);

    switch (character) {
      case '"':
        result += '\\"';
        break;
      case "\\":
        result += "\\\\";
        break;
      case "$":
        result += "\\$";
        break;
      case "\n":
        result += "\\n";
        break;
      case "\r":
        result += "\\r";
        break;
      case "\t":
        result += "\\t";
        break;
      case "\b":
        result += "\\b";
        break;
      default:
        if (code < 0x20 || code > 0x7e) {
          result += "\\u" + code.toString(16).padStart(4, "0");
        } else {
          result += character;
        }
    }
  }

  return result + '"';
}

// Swift supports Unicode scalar escapes in the form \u{...}.
// Return null for isolated UTF-16 surrogates, which Swift strings
// cannot represent as Unicode scalars.
export function swiftString(value) {
  let result = '"';

  for (const character of value) {
    const code = character.codePointAt(0);

    if (code >= 0xd800 && code <= 0xdfff) {
      return null;
    }

    switch (character) {
      case '"':
        result += '\\"';
        break;
      case "\\":
        result += "\\\\";
        break;
      case "\n":
        result += "\\n";
        break;
      case "\r":
        result += "\\r";
        break;
      case "\t":
        result += "\\t";
        break;
      default:
        if (code < 0x20 || code === 0x7f ||
            sourceControl.test(character)) {
          result += "\\u{" + code.toString(16) + "}";
        } else {
          result += character;
        }
    }
  }

  return result + '"';
}
