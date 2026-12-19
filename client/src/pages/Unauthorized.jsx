import { Link } from 'react-router-dom';
import '../theme.css';
import '../ui.css';

const Unauthorized = () => (
  <main className="page-center">
    <h1>You can't open this page</h1>
    <p>Your account doesn't have access to it</p>
    <div className="page-actions">
      <Link className="btn btn-primary" to="/">
        Back to home
      </Link>
    </div>
  </main>
);

export default Unauthorized;