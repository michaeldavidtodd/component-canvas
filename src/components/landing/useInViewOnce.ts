import { useEffect, useRef, useState } from 'react';

/* One-shot in-view trigger for diagram entrances. */
export function useInViewOnce<T extends HTMLElement>(threshold = 0.3) {
	const ref = useRef<T>(null);
	const [on, setOn] = useState(false);
	useEffect(() => {
		const el = ref.current;
		if (!el) return;
		const io = new IntersectionObserver(
			(entries) => {
				if (entries[0].isIntersecting) {
					setOn(true);
					io.disconnect();
				}
			},
			{ threshold },
		);
		io.observe(el);
		return () => io.disconnect();
	}, [threshold]);
	return { ref, on };
}
