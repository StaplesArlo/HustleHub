import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import Alert from '../components/Alert.jsx';
import Spinner from '../components/Spinner.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { formatDate, formatRand } from '../utils/format.js';

const TEXT = {
  client: { title: 'My payments', intro: 'Payments you have made for bookings.', other: 'Freelancer' },
  freelancer: { title: 'Payments received', intro: 'Payments from clients who booked your gigs.', other: 'Client' },
  admin: { title: 'All payments', intro: 'Every payment recorded on the platform.', other: 'Client / freelancer' },
};

// The API decides which transactions this user is allowed to see (a client gets their own,
// a freelancer gets payments for their gigs, an admin gets all of them). This page only
// labels the list to match the role.
export default function TransactionsPage() {
  const { user } = useAuth();
  const [transactions, setTransactions] = useState(null);
  const [error, setError] = useState('');
  const text = TEXT[user?.role] ?? TEXT.client;

  useEffect(() => {
    let active = true;
    api
      .get('/transactions')
      .then((data) => {
        if (active) setTransactions(toList(data));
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
      <h1>{text.title}</h1>
      <p className="muted">{text.intro}</p>
      <Alert>{error}</Alert>
      {!error && !transactions && <Spinner label="Loading payments..." />}
      {transactions && transactions.length === 0 && <p className="muted">No payments yet.</p>}
      {transactions && transactions.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Reference</th>
                <th scope="col">Gig</th>
                <th scope="col">{text.other}</th>
                <th scope="col">Status</th>
                <th scope="col" className="amount">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((transaction, index) => (
                <tr key={transaction.id ?? transaction._id ?? transaction.reference ?? index}>
                  <td>{formatDate(transaction.createdAt)}</td>
                  <td>{transaction.reference ?? '-'}</td>
                  <td>{transaction.gig?.title ?? transaction.gigTitle ?? '-'}</td>
                  <td>{otherParty(transaction, user?.role)}</td>
                  <td>
                    <span className="badge">{transaction.status ?? 'completed'}</span>
                  </td>
                  <td className="amount">{formatRand(transaction.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// Accepts a plain list or a paged reply such as { items: [...] }.
function toList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.transactions)) return data.transactions;
  return [];
}

function nameOf(person) {
  return person && typeof person === 'object' && person.username ? person.username : '-';
}

function otherParty(transaction, role) {
  if (role === 'client') return nameOf(transaction.freelancer);
  if (role === 'freelancer') return nameOf(transaction.client);
  return `${nameOf(transaction.client)} / ${nameOf(transaction.freelancer)}`;
}
