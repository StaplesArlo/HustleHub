import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../api/api';

export default function BookGig() {
  const { gigId } = useParams();
  const navigate = useNavigate();

  const [gig, setGig] = useState(null);
  const [notes, setNotes] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState(null);

  // Load gig details
  useEffect(() => {
    const fetchGig = async () => {
      try {
        const { data } = await api.get(`/gigs/${gigId}`);
        // GET /gigs/:id replies { success, data: { gig } }
        setGig(data.data.gig ?? data.data);
      } catch (err) {
        setError('Could not load gig details');
      } finally {
        setLoading(false);
      }
    };
    fetchGig();
  }, [gigId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const { data } = await api.post('/bookings', {
        gigId,
        notes,
        scheduledDate: scheduledDate || undefined,
      });

      setConfirmation(data.data);
    } catch (err) {
      const message =
        err.response?.data?.message ||
        'Booking failed. Please try again.';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="loading">Loading gig...</div>;
  if (error && !gig) return <div className="error">{error}</div>;

  if (confirmation) {
    return (
      <div className="confirmation">
        <h2>Booking Request Sent</h2>
        <p>
          Your request for <strong>{confirmation.booking.gigTitle}</strong> is pending.
          The freelancer must accept or reject it.
        </p>
        <p><strong>Status:</strong> {confirmation.booking.status}</p>
        <p>No payment is recorded until the freelancer accepts.</p>
        <button onClick={() => navigate('/bookings')}>
          View My Bookings
        </button>
      </div>
    );
  }

  return (
    <div className="book-gig">
      <h1>Book This Gig</h1>

      <div className="gig-summary">
        <h2>{gig.title}</h2>
        <p>{gig.description}</p>
        <p className="price">
          <strong>Price:</strong> R{gig.price}
        </p>
        <p>
          <strong>Freelancer:</strong> {gig.freelancer?.username}
        </p>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="notes">Notes (optional)</label>
          <textarea
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={500}
            placeholder="Any details for the freelancer..."
          />
        </div>

        <div className="form-group">
          <label htmlFor="scheduledDate">Scheduled Date (optional)</label>
          <input
            id="scheduledDate"
            type="date"
            value={scheduledDate}
            onChange={(e) => setScheduledDate(e.target.value)}
          />
        </div>

        {error && <div className="error">{error}</div>}

        <button type="submit" disabled={submitting}>
          {submitting ? 'Submitting...' : 'Request Booking'}
        </button>
      </form>
    </div>
  );
}
