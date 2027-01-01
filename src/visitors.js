const STORAGE_KEY = 'pune3d_visits';
const DATE_KEY = 'pune3d_first_visit';

export function setupVisitorCounter() {
  let count = 1;
  let firstVisit = new Date().toISOString();
  let isReturn = false;

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    const storedDate = localStorage.getItem(DATE_KEY);
    if (stored) {
      count = parseInt(stored, 10) + 1;
      isReturn = true;
    }
    if (storedDate) firstVisit = storedDate;
    else localStorage.setItem(DATE_KEY, firstVisit);
    localStorage.setItem(STORAGE_KEY, String(count));
  } catch {}

  return { count, firstVisit, isReturn };
}
