import type { HoleReview } from '@screenjoy/pocket-golf/element';

type GolfAPI = typeof import('@screenjoy/pocket-golf/element');

// The gallery's Clear saved data action takes the same exclusive lock as Lab saves.
export async function withReviewLock<T>(action: () => T): Promise<T> {
  if (!navigator.locks) return action();
  return navigator.locks.request('screenjoy:golf-generation-reviews:v1', action);
}

export function holeLink(origin: string, address: string) {
  const url = new URL('/golf/lab', origin);
  url.searchParams.set('hole', address);
  return url.href;
}

export function labFeedback(
  { REVIEW_STORAGE_KEY: key, parseReviews, reviewText }: Pick<GolfAPI, 'REVIEW_STORAGE_KEY' | 'parseReviews' | 'reviewText'>,
  update: (reviews: HoleReview[], warning: string) => void,
) {
  // Only failed saves belong to this tab. Never write a cached list back after a clear.
  const tabOnly: HoleReview[] = [];
  const read = () => parseReviews(window.localStorage.getItem(key));

  function refresh() {
    let stored: HoleReview[] = [];
    let warning = '';
    try { stored = read(); }
    catch { warning = 'Saved feedback is unavailable. '; }
    if (tabOnly.length) warning += 'Some feedback is in this tab only. Export it before closing the page.';
    const reviews = [...tabOnly, ...stored];
    update(reviews, warning);
    return reviews;
  }

  async function save(review: HoleReview) {
    try {
      await withReviewLock(() => {
        const latest = read();
        window.localStorage.setItem(key, JSON.stringify([review, ...latest]));
      });
    } catch {
      tabOnly.unshift(review);
      refresh();
      return false;
    }
    refresh();
    return true;
  }

  function listen() {
    function sync(event: StorageEvent) {
      if (event.key === key || event.key === null) refresh();
    }
    window.addEventListener('storage', sync);
    window.addEventListener('pageshow', refresh);
    refresh();
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('pageshow', refresh);
    };
  }

  function copyText(id?: string) {
    return refresh().filter(item => id === undefined || item.id === id)
      .map(item => reviewText(item, window.location.origin)).join('\n\n---\n\n');
  }

  function exportJSON() {
    const reviews = refresh();
    if (!reviews.length) return;
    return JSON.stringify({ format: 'screenjoy-golf-feedback-v1', reviews }, null, 2);
  }

  return { save, listen, copyText, exportJSON };
}
