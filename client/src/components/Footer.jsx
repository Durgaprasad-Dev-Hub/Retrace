import { Link } from 'react-router-dom';
import { Wordmark } from './Nav.jsx';

export default function Footer() {
  return (
    <footer className="border-t border-line bg-alabaster">
      <div className="editorial-container grid gap-8 py-10 md:grid-cols-[1.25fr_.8fr_1fr] lg:gap-12 lg:py-12">
        <div>
          <Wordmark className="text-4xl lg:text-5xl" />
          <p className="mt-4 max-w-xs text-sm muted">Matching lost and found items by evidence, and handing them back only to the people who can prove they are theirs.</p>
        </div>
        <nav aria-label="Footer" className="grid content-start justify-items-start gap-2 text-sm font-semibold"><p className="label mb-1 text-terra-deep">Explore</p><Link className="link-u" to="/discover">Discover reports</Link><Link className="link-u" to="/report?type=lost">Report a lost item</Link><Link className="link-u" to="/report?type=found">Report a found item</Link></nav>
        <p className="max-w-xs text-sm muted">Exact locations and ownership evidence are never shown publicly. Similarity scores rank reports; they never confirm ownership.</p>
      </div>
    </footer>
  );
}
