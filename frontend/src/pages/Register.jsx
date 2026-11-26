import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/api';
import PasswordField from '../components/PasswordField.jsx';

export default function Register() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    role: 'client',
  });
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setFieldErrors({});
    setLoading(true);

    try {
      await api.post('/auth/register', form);
      navigate('/login', { state: { justRegistered: true } });
    } catch (err) {
      const data = err.response?.data;

      //---DISPLAY SECURITY ERROR MESSAGE---//--- Handle the PASSWORD_BREACHED error specifically
      
      if (data?.error?.code === 'PASSWORD_BREACHED') {
        setError('This password has appeared in a data breach. Please choose a different one.');
      } 
      // Handle standard express-validator errors
      else if (data?.errors && Array.isArray(data.errors)) {
        const map = {};
        data.errors.forEach((e) => {
          map[e.field] = e.message;
        });
        setFieldErrors(map);
        setError('Please fix the errors below.');
      } 
      // Handle other errors (e.g., duplicate email)
      else {
        setError(data?.message || 'Registration failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page auth-card">
      <div className="auth-heading">
        <span className="auth-kicker">Join the marketplace</span>
        <h1>Create your account</h1>
        <p>Choose how you want to use HustleHub+ and get started.</p>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <div className="form-group">
          <label htmlFor="username">Username</label>
          <input
            id="username"
            name="username"
            value={form.username}
            onChange={handleChange}
            minLength={3}
            maxLength={30}
            required
          />
          {fieldErrors.username && <span className="field-error">{fieldErrors.username}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            name="email"
            type="email"
            value={form.email}
            onChange={handleChange}
            autoComplete="email"
            required
          />
          {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
        </div>

        <PasswordField
          id="password"
          name="password"
          value={form.password}
          onChange={handleChange}
          autoComplete="new-password"
          required
          error={fieldErrors.password}
          hint="Must be 15–64 characters"
        />

        <div className="form-group">
          <label htmlFor="role">I am a</label>
          <select id="role" name="role" value={form.role} onChange={handleChange}>
            <option value="client">Client</option>
            <option value="freelancer">Freelancer</option>
          </select>
        </div>

        {error && <div className="error" role="alert">{error}</div>}

        <button type="submit" className="btn auth-submit" disabled={loading}>
          {loading ? 'Creating account...' : 'Register'}
        </button>
      </form>

      <p className="muted auth-footer">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </div>
  );
}
