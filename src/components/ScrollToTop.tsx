import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Reset the scroll position on navigation. Without this the browser keeps the
 * window's scroll offset from the previous page, so a long page (the landing
 * surface, the privacy policy) reopens mid-way on the next route.
 */
export function ScrollToTop() {
	const { pathname, search } = useLocation();

	useEffect(() => {
		window.scrollTo(0, 0);
	}, [pathname, search]);

	return null;
}
