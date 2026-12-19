import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { GoogleOAuthProvider, GoogleLogin } from '@react-oauth/google';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import useTheme from '../useTheme';
import AuthBrand from '../components/AuthBrand';
import PasswordField from '../components/PasswordField';
import '../theme.css';
import '../ui.css';

// Public value, not a secret. Read at build time, so changing it in Vercel
// needs a redeploy.
const GOOGLE_CLIENT_ID = process.env.REACT_APP_GOOGLE_CLIENT_ID;

const googleWidth = () => Math.max(200, Math.min(326, window.innerWidth - 74));

const Login = () => {
  const [buttonWidth, setButtonWidth] = useState(googleWidth);
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const theme = useTheme();
  const navigate = useNavigate();

  useEffect(() => {
    const onResize = () => setButtonWidth(googleWidth());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const redirectByRole = (role) => {
    if (role === 'employer') navigate('/employer');
    else if (role === 'applicant') navigate('/applicant');
    else if (!role) navigate('/choose-role'); // new Google user, no role picked yet
    else navigate('/');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await API.post('/auth/login', form);
      login(res.data.user, res.data.token);
      redirectByRole(res.data.user.role);
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    setLoading(true);
    setError('');
    try {
      const res = await API.post('/auth/google', {
        credential: credentialResponse.credential
      });
      login(res.data.user, res.data.token);
      redirectByRole(res.data.user.role);
    } catch (err) {
      setError(err.response?.data?.message || 'Google sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <div className="auth-card">
        <AuthBrand tagline="Find roles that fit your resume" />

        {error && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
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
              autoComplete="current-password"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary btn-block"
          >
            {loading ? 'Logging in' : 'Log in →'}
          </button>
        </form>

        {GOOGLE_CLIENT_ID && (
          <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
            <div className="auth-divider">OR</div>
            <div className="auth-google">
              <GoogleLogin
                onSuccess={handleGoogleSuccess}
                onError={() => setError('Google sign-in failed')}
                text="continue_with"
                theme={theme === 'dark' ? 'filled_black' : 'outline'}
                size="large"
                width={String(buttonWidth)}
              />
            </div>
          </GoogleOAuthProvider>
        )}

        <p className="auth-foot">
          Don't have an account? <Link to="/register">Sign up</Link>
        </p>
      </div>
    </main>
  );
};

export default Login;