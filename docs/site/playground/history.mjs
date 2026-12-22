// Snapshots contain plain records and immutable strings, including shared logo data.
function equal(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(key => equal(a[key], b[key]));
}

export function createHistory(initial, limit = 50) {
  const past = [];
  const future = [];
  let current = initial;
  let group = null;

  function move(from, to) {
    group = null;
    if (!from.length) return null;
    to.push(current);
    current = from.pop();
    return current;
  }

  return {
    get canUndo() { return past.length > 0; },
    get canRedo() { return future.length > 0; },
    undo: () => move(past, future),
    redo: () => move(future, past),
    finish() { group = null; },
    record(next, edit = null) {
      if (equal(current, next)) return;
      if (edit === null || edit !== group) {
        past.push(current);
        if (past.length > limit) past.shift();
      }
      current = next;
      future.length = 0;
      group = edit;
      if (equal(past.at(-1), current)) {
        past.pop();
        group = null;
      }
    },
  };
}
