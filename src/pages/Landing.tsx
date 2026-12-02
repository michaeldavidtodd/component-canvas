import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Hero } from '@/components/landing/Hero';
import { Chapters } from '@/components/landing/Chapters';
import { Checks } from '@/components/landing/Checks';
import { Benefits } from '@/components/landing/Benefits';
import { Closing } from '@/components/landing/Closing';
import { SiteFooter } from '@/components/landing/SiteFooter';
import { ScrollRail } from '@/components/landing/ScrollRail';
import { SkipLink } from '@/components/SkipLink';
import '@/components/landing/landing.css';

const Landing = () => {
	const { user, isAnonymous, switchToAnonymous, loading } = useAuth();
	const navigate = useNavigate();
	const signedIn = !!user && !isAnonymous;

	useEffect(() => {
		const prevBg = document.body.style.backgroundColor;
		const prevScroll = document.documentElement.style.scrollbarColor;
		document.body.style.backgroundColor = '#05070f';
		document.documentElement.style.scrollbarColor = '#26304e #05070f';
		return () => {
			document.body.style.backgroundColor = prevBg;
			document.documentElement.style.scrollbarColor = prevScroll;
		};
	}, []);

	const handleGuest = () => {
		switchToAnonymous();
		navigate('/app');
	};

	return (
		<div className="lp">
			<ScrollRail />
			<SkipLink targetId="main">Skip to content</SkipLink>
			<main id="main" tabIndex={-1} className="focus:outline-hidden">
				<Hero signedIn={signedIn} loading={loading} onGuest={handleGuest} />

				<section className="lp-statement" aria-label="The problem">
					<div className="lp-statement-inner">
						<h2 className="lp-h2 lp-rise-scroll">
							Component systems don't fail in the components. They fail in the seams.
						</h2>
						<p className="lp-rise-scroll">
							The variant nobody documented. The alias that points nowhere. The hierarchy three
							teams remember three ways. <strong>Component Canvas makes the seams visible</strong>{' '}
							while changing them is still cheap — before a wrong structure gets built, adopted,
							and defended.
						</p>
					</div>
				</section>

				<Chapters />
				<Checks />
				<Benefits />
				<Closing signedIn={signedIn} onGuest={handleGuest} />
			</main>

			<SiteFooter signedIn={signedIn} />
		</div>
	);
};

export default Landing;
