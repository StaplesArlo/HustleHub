import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import Alert from '../components/Alert.jsx';
import FormField from '../components/FormField.jsx';
import Spinner from '../components/Spinner.jsx';
import { formatRand } from '../utils/format.js';
import { GIG_CATEGORIES, categoryLabel } from '../utils/gigs.js';

const CATEGORY_OPTIONS = [{ value: '', label: 'All categories' }].concat(
  GIG_CATEGORIES.map((category) => ({ value: category, label: categoryLabel(category) })),
);

// Browse and search the active gigs. Any logged-in role can browse; the API only returns gigs
// that haven't been deleted.
export default function GigListPage() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [filters, setFilters] = useState({ q: '', category: '' });
  const [gigs, setGigs] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (filters.q) params.set('q', filters.q);
    if (filters.category) params.set('category', filters.category);
    const query = params.toString();

    setGigs(null);
    setError('');
    api
      .get(query ? `/gigs?${query}` : '/gigs')
      .then((data) => {
        if (active) setGigs(data.gigs ?? []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [filters]);

  const handleSearch = (event) => {
    event.preventDefault();
    setFilters({ q: search.trim(), category });
  };

  return (
    <div className="page">
      <h1>Browse gigs</h1>
      <form className="toolbar" onSubmit={handleSearch} role="search">
        <FormField
          label="Search"
          name="q"
          type="search"
          value={search}
          maxLength={100}
          onChange={(event) => setSearch(event.target.value)}
        />
        <FormField
          label="Category"
          name="category"
          as="select"
          options={CATEGORY_OPTIONS}
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        />
        <button type="submit" className="btn">
          Search
        </button>
      </form>

      <Alert>{error}</Alert>
      {!error && !gigs && <Spinner label="Loading gigs..." />}
      {gigs && gigs.length === 0 && <p className="muted">No gigs match your search yet.</p>}
      {gigs && gigs.length > 0 && (
        <div className="gig-grid">
          {gigs.map((gig) => (
            <article key={gig._id} className="gig-card">
              <h2>{gig.title}</h2>
              <p className="gig-meta">
                {categoryLabel(gig.category)} · {gig.deliveryTime} day{gig.deliveryTime === 1 ? '' : 's'} · by{' '}
                {gig.freelancer?.username ?? 'unknown'}
              </p>
              <p className="gig-price">{formatRand(gig.price)}</p>
              <div className="actions">
                <Link to={`/gigs/${gig._id}`} className="btn btn-secondary" aria-label={`View ${gig.title}`}>
                  View gig
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
