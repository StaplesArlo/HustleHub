import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import Alert from '../components/Alert.jsx';
import FormField from '../components/FormField.jsx';
import Spinner from '../components/Spinner.jsx';
import { GIG_CATEGORIES, categoryLabel, validateGig } from '../utils/gigs.js';

const EMPTY = { title: '', description: '', category: '', price: '', deliveryTime: '' };

const CATEGORY_OPTIONS = [{ value: '', label: 'Choose a category' }].concat(
  GIG_CATEGORIES.map((category) => ({ value: category, label: categoryLabel(category) })),
);

// Create a gig (/freelancer/gigs/new) or edit one (/freelancer/gigs/:id/edit). The owner is
// never sent: the API takes it from the token, so nobody can create or move a gig for someone else.
export default function GigFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const [values, setValues] = useState(EMPTY);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);

  // When editing, load the gig first
  useEffect(() => {
    if (!editing) return undefined;
    let active = true;
    api
      .get(`/gigs/${id}`)
      .then((data) => {
        if (!active) return;
        const { gig } = data;
        setValues({
          title: gig.title,
          description: gig.description,
          category: gig.category,
          price: String(gig.price),
          deliveryTime: String(gig.deliveryTime),
        });
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [editing, id]);

  const handleChange = (event) => {
    setValues({ ...values, [event.target.name]: event.target.value });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    const problems = validateGig(values);
    setFieldErrors(problems);
    if (Object.keys(problems).length > 0) return;

    const body = {
      title: values.title.trim(),
      description: values.description.trim(),
      category: values.category,
      price: Number(values.price),
      deliveryTime: Number(values.deliveryTime),
    };

    setSaving(true);
    try {
      const data = editing ? await api.patch(`/gigs/${id}`, body) : await api.post('/gigs', body);
      navigate(`/gigs/${data.gig._id}`, { replace: true });
    } catch (err) {
      // Field errors from the API (422) go next to the fields; anything else at the top
      const fromServer = {};
      (err.fieldErrors || []).forEach((item) => {
        fromServer[item.field] = item.message;
      });
      setFieldErrors(fromServer);
      setError(err.message);
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="page">
        <Spinner label="Loading gig..." />
      </div>
    );
  }

  return (
    <div className="page page-narrow">
      <h1>{editing ? 'Edit gig' : 'New gig'}</h1>
      <Alert>{error}</Alert>
      <form onSubmit={handleSubmit} noValidate>
        <FormField label="Title" name="title" value={values.title} onChange={handleChange} error={fieldErrors.title} maxLength={100} />
        <FormField
          label="Description"
          name="description"
          as="textarea"
          rows={5}
          value={values.description}
          onChange={handleChange}
          error={fieldErrors.description}
          maxLength={2000}
        />
        <FormField
          label="Category"
          name="category"
          as="select"
          options={CATEGORY_OPTIONS}
          value={values.category}
          onChange={handleChange}
          error={fieldErrors.category}
        />
        <FormField
          label="Price (Rands)"
          name="price"
          type="number"
          min="1"
          step="1"
          value={values.price}
          onChange={handleChange}
          error={fieldErrors.price}
        />
        <FormField
          label="Delivery time (days)"
          name="deliveryTime"
          type="number"
          min="1"
          max="365"
          step="1"
          value={values.deliveryTime}
          onChange={handleChange}
          error={fieldErrors.deliveryTime}
        />
        <div className="actions">
          <button type="submit" className="btn" disabled={saving}>
            {saving ? 'Saving...' : editing ? 'Save changes' : 'Create gig'}
          </button>
          <Link to="/freelancer/gigs" className="btn btn-secondary">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
