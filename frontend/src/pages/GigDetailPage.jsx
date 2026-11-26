import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import Alert from '../components/Alert.jsx';
import Spinner from '../components/Spinner.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { formatRand } from '../utils/format.js';
import { categoryLabel } from '../utils/gigs.js';

// One gig. Clients get a "Book this gig" button, the freelancer who owns it gets Edit and
// Delete. Hiding buttons is only for convenience: the API checks the role and the owner again.
export default function GigDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [gig, setGig] = useState(null);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get(`/gigs/${id}`)
      .then((data) => {
        if (active) setGig(data.gig);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const ownerId = gig?.freelancer?._id ?? gig?.freelancer;
  const isOwner = Boolean(gig && user && String(ownerId) === String(user.id));
  const isClient = user?.role === 'client';

  const handleDelete = async () => {
    setError('');
    setDeleting(true);
    try {
      await api.del(`/gigs/${id}`);
      navigate('/freelancer/gigs', { replace: true });
    } catch (err) {
      setError(err.message);
      setDeleting(false);
    }
  };

  if (error && !gig) {
    return (
      <div className="page">
        <h1>Gig</h1>
        <Alert>{error}</Alert>
        <Link to="/gigs">Back to gigs</Link>
      </div>
    );
  }

  if (!gig) {
    return (
      <div className="page">
        <Spinner label="Loading gig..." />
      </div>
    );
  }

  return (
    <div className="page">
      <h1>{gig.title}</h1>
      <p className="gig-meta">
        {categoryLabel(gig.category)} · by {gig.freelancer?.username ?? 'unknown'}
        {!gig.isActive && ' · deleted'}
      </p>
      <Alert>{error}</Alert>
      <p>{gig.description}</p>
      <p>
        <strong>Price:</strong> {formatRand(gig.price)}
      </p>
      <p>
        <strong>Delivery:</strong> {gig.deliveryTime} day{gig.deliveryTime === 1 ? '' : 's'}
      </p>

      <div className="actions">
        {isClient && gig.isActive && (
          <Link to={`/gigs/${gig._id}/book`} className="btn">
            Book this gig
          </Link>
        )}
        {isOwner && gig.isActive && !confirming && (
          <>
            <Link to={`/freelancer/gigs/${gig._id}/edit`} className="btn btn-secondary">
              Edit
            </Link>
            <button type="button" className="btn btn-secondary" onClick={() => setConfirming(true)}>
              Delete
            </button>
          </>
        )}
        {isOwner && confirming && (
          <>
            <span>Delete this gig? Clients won&apos;t see it any more, but past bookings keep it.</span>
            <button type="button" className="btn" onClick={handleDelete} disabled={deleting}>
              {deleting ? 'Deleting...' : 'Yes, delete'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setConfirming(false)} disabled={deleting}>
              Cancel
            </button>
          </>
        )}
        <Link to="/gigs" className="btn btn-secondary">
          Back to gigs
        </Link>
      </div>
    </div>
  );
}
