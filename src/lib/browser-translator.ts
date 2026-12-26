// Browsers such as Chrome can translate a page by themselves. They replace every text with elements
// of their own, behind React's back. React then looks for a text that is gone, and the page crashes
// (https://github.com/facebook/react/issues/11538).

/** Whether a browser's translator has changed this page. */
export const isTranslatedByBrowser = (): boolean =>
  document.documentElement.matches(".translated-ltr, .translated-rtl") || document.querySelector("font > font") !== null;

/** Makes React carry on when a translator has replaced the text it wants to remove or put something before. */
export function surviveBrowserTranslator(): void {
  const { removeChild, insertBefore } = Node.prototype;
  Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
    return child.parentNode === this ? (removeChild.call(this, child) as T) : child;
  };
  Node.prototype.insertBefore = function <T extends Node>(this: Node, node: T, before: Node | null): T {
    return insertBefore.call(this, node, before && before.parentNode === this ? before : null) as T;
  };
}
