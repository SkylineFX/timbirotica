import {
  RECENTLY_VIEWED_KEY,
  addRecentlyViewed,
  parseRecentlyViewed
} from '~~/shared/utils/recentlyViewed'

// Recently viewed products, saved in this browser only, newest first
// (shared/utils/recentlyViewed.ts). Use it in the browser only, such as in
// onMounted: the server has no localStorage. Storage that is turned off or
// full (a private window) just leaves the row empty.

function readRecentlyViewed(): number[] {
  try {
    return parseRecentlyViewed(localStorage.getItem(RECENTLY_VIEWED_KEY))
  } catch {
    return []
  }
}

function saveRecentlyViewed(ids: number[]) {
  try {
    if (ids.length) localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(ids))
    else localStorage.removeItem(RECENTLY_VIEWED_KEY)
  } catch {
    // Storage turned off or full: nothing is remembered.
  }
}

export function useRecentlyViewed() {
  return {
    readRecentlyViewed,
    recordRecentlyViewed: (productId: number) =>
      saveRecentlyViewed(addRecentlyViewed(readRecentlyViewed(), productId)),
    clearRecentlyViewed: () => saveRecentlyViewed([])
  }
}
