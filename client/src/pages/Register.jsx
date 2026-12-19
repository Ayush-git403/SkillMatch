import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import AuthBrand from '../components/AuthBrand';
import PasswordField from '../components/PasswordField';
import '../theme.css';
import '../ui.css';

const Register = () => {
  const [form, setForm] = useState({ name: '', email: '', password: '', role_name: 'applicant' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await API.post('/auth/register', form);
      login(res.data.user, res.data.token);

      if (res.data.user.role === 'employer') navigate('/employer');
      else navigate('/applicant');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <div className="auth-card">
        <AuthBrand tagline="Find roles or hire candidates" />

        {error && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="name">Name</label>
            <input
              id="name"
              type="text"
              name="name"
              placeholder="Your name"
              value={form.name}
              onChange={handleChange}
              required
              autoComplete="name"
            />
          </div>

          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              name="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={handleChange}
              required
              autoComplete="email"
            />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <PasswordField
              id="password"
              name="password"
              value={form.password}
              onChange={handleChange}
              autoComplete="new-password"
              placeholder="Min 6 characters"
              minLength={6}
            />
          </div>

          <div className="field">
            <label id="role-label">I am</label>
            <div className="role-toggle" role="group" aria-labelledby="role-label">
              {[
                ['applicant', 'Looking for a job'],
                ['employer', 'Hiring'],
              ].map(([value, text]) => (
                <button
                  key={value}
                  type="button"
                  className={form.role_name === value ? 'selected' : ''}
                  aria-pressed={form.role_name === value}
                  onClick={() => setForm({ ...form, role_name: value })}
                >
                  {text}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary btn-block"
          >
            {loading ? 'Creating account' : 'Create account →'}
          </button>
        </form>

        <p className="auth-foot">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </div>
    </main>
  );
};

export default Register;