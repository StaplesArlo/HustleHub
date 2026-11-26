import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import Alert from '../components/Alert.jsx';
import Spinner from '../components/Spinner.jsx';
import { formatRand } from '../utils/format.js';
import { categoryLabel } from '../utils/gigs.js';

// The logged-in freelancer's own gigs, including deleted ones (they stay in the database so
// old bookings and payments still point at them). The API picks the gigs from the token, so a
// freelancer can never load someone else's list.
export default function MyGigsPage() {
  const [gigs, setGigs] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get('/gigs/mine')
      .then((data) => {
        if (active) setGigs(data.gigs ?? []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="page">
      <h1>My gigs</h1>
      <p>
        <Link to="/freelancer/gigs/new" className="btn">
          New gig
        </Link>
      </p>
      <Alert>{error}</Alert>
      {!error && !gigs && <Spinner label="Loading your gigs..." />}
      {gigs && gigs.length === 0 && <p className="muted">You haven&apos;t created a gig yet.</p>}
      {gigs && gigs.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Title</th>
                <th scope="col">Category</th>
                <th scope="col" className="amount">
                  Price
                </th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {gigs.map((gig) => (
                <tr key={gig._id}>
                  <td>{gig.title}</td>
                  <td>{categoryLabel(gig.category)}</td>
                  <td className="amount">{formatRand(gig.price)}</td>
                  <td>
                    <span className={gig.isActive ? 'badge-active' : 'badge-inactive'}>
                      {gig.isActive ? 'Active' : 'Deleted'}
                    </span>
                  </td>
                  <td>
                    <Link to={`/gigs/${gig._id}`}>View</Link>
                    {gig.isActive && (
                      <>
                        {' · '}
                        <Link to={`/freelancer/gigs/${gig._id}/edit`}>Edit</Link>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
