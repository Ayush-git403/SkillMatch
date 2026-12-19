import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import AuthBrand from '../components/AuthBrand';
import '../theme.css';
import '../ui.css';

const options = [
  { role: 'applicant', title: "I'm looking for a job", subtitle: 'Browse roles and see how well your resume fits each one.' },
  { role: 'employer', title: "I'm hiring", subtitle: 'Post jobs and review the people who apply.' }
];

const ChooseRole = () => {
  const { user, login, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Not signed in -> back to login. Already has a role -> straight to the
  // dashboard, so this screen can't be revisited to change it.
  useEffect(() => {
    if (authLoading) return;
    if (!user) navigate('/login');
    else if (user.role === 'employer') navigate('/employer');
    else if (user.role === 'applicant') navigate('/applicant');
  }, [user, authLoading, navigate]);

  const choose = async (role_name) => {
    setSaving(true);
    setError('');
    try {
      const res = await API.patch('/auth/role', { role_name });
      // Replaces the stored token with the fresh one that carries the role.
      login(res.data.user, res.data.token);
      navigate(role_name === 'employer' ? '/employer' : '/applicant');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save your choice');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="auth-page">
      <div className="auth-card">
        <AuthBrand tagline="Find roles that fit your resume" />
        <h2 className="auth-heading">One last step</h2>
        <p className="auth-sub">
          How will you use SkillMatch? This can't be changed later.
        </p>

        {error && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}

        {options.map((option) => (
          <button
            key={option.role}
            className="role-option"
            onClick={() => choose(option.role)}
            disabled={saving}
          >
            <strong>{option.title}</strong>
            <span>{option.subtitle}</span>
          </button>
        ))}
      </div>
    </main>
  );
};

export default ChooseRole;