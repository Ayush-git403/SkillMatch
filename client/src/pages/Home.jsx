import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import '../theme.css';
import '../ui.css';

const Home = () => {
  const { user } = useAuth();

  const dashboard =
    user?.role === 'employer'
      ? '/employer'
      : user?.role === 'applicant'
        ? '/applicant'
        : '/choose-role';

  return (
    <main className="page-center">
      <h1>Find roles that fit your resume</h1>
      <p>Search open roles, apply, and see how well your resume matches each one</p>
      <div className="page-actions">
        {user ? (
          <Link className="btn btn-primary" to={dashboard}>
            Go to dashboard
          </Link>
        ) : (
          <>
            <Link className="btn btn-primary" to="/register">
              Create account
            </Link>
            <Link className="btn btn-secondary" to="/login">
              Log in
            </Link>
          </>
        )}
      </div>
    </main>
  );
};

export default Home;