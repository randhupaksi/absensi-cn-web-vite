/**
 * Scrolls the document viewport immediately, even when the global stylesheet
 * enables smooth scrolling. Keep route changes and scroll-lock restoration
 * from animating the entire page as an unintended side effect.
 */
export function scrollWindowToInstantly(top: number, left = 0) {
  const root = document.documentElement;
  const previousScrollBehavior = root.style.scrollBehavior;

  root.style.scrollBehavior = "auto";
  try {
    window.scrollTo({ top, left, behavior: "auto" });
  } finally {
    root.style.scrollBehavior = previousScrollBehavior;
  }
}
