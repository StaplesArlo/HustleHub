import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/api';
import { useAuth } from '../context/AuthContext';

export default function Bookings() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchBookings = async () => {
    try {
      const { data } = await api.get('/bookings');
      setBookings(data.data);
    } catch (err) {
      setError('Could not load bookings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, []);

  const handleCancel = async (id) => {
    if (!window.confirm('Cancel this booking?')) return;
    try {
      await api.patch(`/bookings/${id}/cancel`);
      fetchBookings();
    } catch (err) {
      alert(err.response?.data?.message || 'Could not cancel');
    }
  };

  const handleDecision = async (id, decision) => {
    if (!window.confirm(`${decision === 'accept' ? 'Accept' : 'Reject'} this booking?`)) return;
    try {
      await api.patch(`/bookings/${id}/${decision}`);
      fetchBookings();
    } catch (err) {
      alert(err.response?.data?.message || `Could not ${decision} booking`);
    }
  };

  if (loading) return <div className="loading">Loading bookings...</div>;
  if (error) return <div className="error">{error}</div>;

  const isClient = user?.role === 'client';
  const isFreelancer = user?.role === 'freelancer';

  return (
    <div className="bookings-page">
      <h1>
        {isClient ? 'My Bookings' : isFreelancer ? 'Received Bookings' : 'All Bookings'}
      </h1>

      {bookings.length === 0 ? (
        <p className="empty">No bookings yet.</p>
      ) : (
        <div className="bookings-list">
          {bookings.map((b) => (
            <div key={b._id} className="booking-card">
              <h3>{b.gigTitle}</h3>
              <p>
                <strong>Price:</strong> R{b.price}
              </p>
              <p>
                <strong>Status:</strong> {b.status}
              </p>
              <p>
                <strong>Booked:</strong>{' '}
                {new Date(b.createdAt).toLocaleDateString()}
              </p>
              {b.notes && (
                <p>
                  <strong>Notes:</strong> {b.notes}
                </p>
              )}

              {isClient && ['pending', 'confirmed'].includes(b.status) && (
                <button onClick={() => handleCancel(b._id)}>Cancel</button>
              )}
              {isFreelancer && b.status === 'pending' && (
                <div className="booking-actions">
                  <button onClick={() => handleDecision(b._id, 'accept')}>Accept</button>
                  <button onClick={() => handleDecision(b._id, 'reject')}>Reject</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {isClient && (
        <Link to="/gigs" className="browse-link">
          Browse more gigs →
        </Link>
      )}
    </div>
  );
}
