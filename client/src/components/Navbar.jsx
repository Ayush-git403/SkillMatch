import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useState, useRef, useEffect } from "react";
import "../theme.css";

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const onApplicant = location.pathname === "/applicant";
  const tab = new URLSearchParams(location.search).get("tab");
  const onApplications = onApplicant && tab === "applications";
  const onAssistant = onApplicant && tab === "assistant";

  const [profileOpen, setProfileOpen] = useState(false);
  const [theme, setTheme] = useState(
    () => document.documentElement.getAttribute("data-theme") || "light",
  );

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("theme", next);
    } catch {}
    setTheme(next);
  };
  const profileRef = useRef(null);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target)
      ) {
        setProfileOpen(false);
      }
    };

    document.addEventListener(
      "mousedown",
      handleClickOutside
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        handleClickOutside
      );
    };
  }, []);

  const dashboardPath =
    user?.role === "employer"
      ? "/employer"
      : "/applicant";

  return (
    <nav className="skillmatch-navbar">

      <div className="skillmatch-navbar-inner">

        {/* LOGO */}

        <Link
          to="/"
          className="skillmatch-logo"
        >
          <svg
            className="logo-mark"
            width="32"
            height="32"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              d="M12 1C12.9 7.2 16.8 11.1 23 12C16.8 12.9 12.9 16.8 12 23C11.1 16.8 7.2 12.9 1 12C7.2 11.1 11.1 7.2 12 1Z"
              fill="currentColor"
            />
          </svg>
          <span className="logo-skill">Skill</span>
          <span className="logo-match">Match</span>
        </Link>


        {/* NAVIGATION */}

        <div className="skillmatch-nav-links">

          {user?.role === "applicant" && (
            <>
              <Link
                to="/applicant"
                className={
                  onApplicant && !onApplications && !onAssistant
                    ? "skillmatch-nav-link active"
                    : "skillmatch-nav-link"
                }
              >
                Find jobs
              </Link>

              <Link
                to="/applicant?tab=applications"
                className={
                  onApplications
                    ? "skillmatch-nav-link active"
                    : "skillmatch-nav-link"
                }
              >
                My applications
              </Link>

              <Link
                to="/applicant?tab=assistant"
                className={
                  onAssistant
                    ? "skillmatch-nav-link active"
                    : "skillmatch-nav-link"
                }
              >
                Assistant
              </Link>
            </>
          )}

          {user?.role === "employer" && (
            <Link
              to="/employer"
              className="skillmatch-nav-link"
            >
              Dashboard
            </Link>
          )}

        </div>


        {/* RIGHT SIDE */}

        <div className="skillmatch-navbar-right">

          <button
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={
              theme === "dark"
                ? "Switch to light mode"
                : "Switch to dark mode"
            }
            title={theme === "dark" ? "Light mode" : "Dark mode"}
          >
            {theme === "dark" ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <circle
                  cx="12"
                  cy="12"
                  r="4"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <path
                  d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path
                  d="M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </button>

          {!user ? (
            <>
              <Link
                to="/login"
                className="navbar-login"
              >
                Login
              </Link>

              <Link
                to="/register"
                className="navbar-get-started"
              >
                Get started
              </Link>
            </>
          ) : (

            /* PROFILE */

            <div
              className="profile-wrapper"
              ref={profileRef}
            >

              <button
                className={
                  profileOpen
                    ? "profile-button open"
                    : "profile-button"
                }
                onClick={() =>
                  setProfileOpen(
                    !profileOpen
                  )
                }
                onMouseEnter={() =>
                  setProfileOpen(true)
                }
              >

                <div className="profile-text">

                  <span className="profile-name">
                    {user.name}
                  </span>

                </div>


                <div className="profile-avatar">
                  {(user.name || "A")
                    .charAt(0)
                    .toUpperCase()}
                </div>

                <span
                  className={
                    profileOpen
                      ? "profile-arrow rotate"
                      : "profile-arrow"
                  }
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M6 9l6 6 6-6"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>

              </button>


              {/* DROPDOWN */}

              {profileOpen && (

                <div
                  className="profile-dropdown"
                  onMouseLeave={() =>
                    setProfileOpen(false)
                  }
                >

                  <div className="dropdown-user">

                    <div className="dropdown-avatar">
                      {(user.name || "A")
                        .charAt(0)
                        .toUpperCase()}
                    </div>

                    <div>

                      <strong>
                        {user.name}
                      </strong>

                      {user.email && <span>{user.email}</span>}

                    </div>

                  </div>


                  <div className="dropdown-divider" />

                  {user?.role === "applicant" && (
                    <>
                      {[
                        ["/applicant", "Find jobs"],
                        ["/applicant?tab=applications", "My applications"],
                        ["/applicant?tab=assistant", "Assistant"],
                      ].map(([path, label]) => (
                        <Link
                          key={path}
                          to={path}
                          className="dropdown-item dropdown-mobile"
                          onClick={() => setProfileOpen(false)}
                        >
                          <span className="dropdown-icon" />
                          {label}
                        </Link>
                      ))}
                      <div className="dropdown-divider dropdown-mobile" />
                    </>
                  )}

                  <Link
                    to={dashboardPath}
                    className="dropdown-item"
                    onClick={() =>
                      setProfileOpen(false)
                    }
                  >
                    <span className="dropdown-icon">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                        <rect
                          x="4"
                          y="4"
                          width="7"
                          height="7"
                          rx="1.5"
                          stroke="currentColor"
                          strokeWidth="1.5"
                        />
                        <rect
                          x="13"
                          y="4"
                          width="7"
                          height="7"
                          rx="1.5"
                          stroke="currentColor"
                          strokeWidth="1.5"
                        />
                        <rect
                          x="4"
                          y="13"
                          width="7"
                          height="7"
                          rx="1.5"
                          stroke="currentColor"
                          strokeWidth="1.5"
                        />
                        <rect
                          x="13"
                          y="13"
                          width="7"
                          height="7"
                          rx="1.5"
                          stroke="currentColor"
                          strokeWidth="1.5"
                        />
                      </svg>
                    </span>

                    Dashboard
                  </Link>


                  <button
                    className="dropdown-item logout-item"
                    onClick={handleLogout}
                  >
                    <span className="dropdown-icon">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                        <path
                          d="M10 5H6a2 2 0 00-2 2v10a2 2 0 002 2h4M15 8l4 4-4 4M19 12H9"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>

                    Logout
                  </button>

                </div>

              )}

            </div>

          )}

        </div>

      </div>


      {/* CSS */}

      <style>{`

        .skillmatch-navbar {
          width: 100%;
          height: 64px;
          background: var(--card);
          border-bottom: 1px solid var(--line);
          position: sticky;
          top: 0;
          z-index: 1000;
          font-family: Geist, Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        }
        .skillmatch-navbar button { font-family: inherit; }
        .skillmatch-navbar a:focus-visible,
        .skillmatch-navbar button:focus-visible {
          outline: 2px solid var(--ink);
          outline-offset: 2px;
        }

        .skillmatch-navbar-inner {
          max-width: 1440px;
          height: 100%;
          margin: 0 auto;
          padding: 0 32px;
          display: flex;
          align-items: center;
        }

        .skillmatch-logo {
          display: flex;
          align-items: center;
          color: var(--ink);
          text-decoration: none;
          font-size: 26px;
          font-weight: 700;
          line-height: 1;
        }
        .logo-mark { margin-right: 8px; flex-shrink: 0; color: var(--brand); }
        .logo-match { color: var(--brand); }

        .skillmatch-nav-links {
          height: 100%;
          margin-left: 40px;
          display: flex;
          align-items: center;
          gap: 4px;
        }
        .skillmatch-nav-link {
          height: 32px;
          padding: 0 12px;
          display: flex;
          align-items: center;
          color: var(--text-2);
          text-decoration: none;
          font-size: 14px;
          font-weight: 400;
          border-radius: 8px;
          transition: color 0.15s var(--ease), background-color 0.15s var(--ease);
        }
        .skillmatch-nav-link:hover,
        .skillmatch-nav-link.active { color: var(--ink); background: var(--raised); }

        .skillmatch-navbar-right {
          margin-left: auto;
          display: flex;
          align-items: center;
        }
        .theme-toggle {
          width: 32px;
          height: 32px;
          margin-right: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: transparent;
          border: none;
          border-radius: 8px;
          color: var(--text-2);
          cursor: pointer;
          transition: color 0.15s var(--ease), background-color 0.15s var(--ease);
        }
        .theme-toggle:hover { color: var(--ink); background: var(--raised); }
        .navbar-login {
          margin-right: 16px;
          color: var(--text-2);
          text-decoration: none;
          font-size: 14px;
          transition: color 0.15s var(--ease);
        }
        .navbar-login:hover { color: var(--ink); }
        .navbar-get-started {
          height: 36px;
          padding: 0 16px;
          display: flex;
          align-items: center;
          background: var(--ink);
          color: var(--on-ink);
          border-radius: 8px;
          text-decoration: none;
          font-size: 14px;
          font-weight: 500;
          transition: background-color 0.15s var(--ease);
        }
        .navbar-get-started:hover { background: var(--ink-hover); }

        .profile-wrapper { position: relative; }
        .profile-button {
          height: 48px;
          padding: 4px 8px 4px 12px;
          display: flex;
          align-items: center;
          gap: 12px;
          background: transparent;
          border: 1px solid transparent;
          border-radius: 12px;
          cursor: pointer;
          transition: background-color 0.15s var(--ease), border-color 0.15s var(--ease);
        }
        .profile-button:hover,
        .profile-button.open {
          background: var(--raised);
          border-color: var(--line);
        }
        .profile-text {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          line-height: 16px;
        }
        .profile-name { color: var(--ink); font-size: 14px; font-weight: 500; line-height: 20px; }

        .profile-avatar {
          width: 32px;
          height: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: var(--raised);
          border: 1px solid var(--line);
          border-radius: 50%;
          color: var(--ink);
          font-size: 14px;
          font-weight: 500;
        }
        .profile-arrow {
          display: flex;
          color: var(--muted);
          transition: transform 0.15s var(--ease);
        }
        .profile-arrow.rotate { transform: rotate(180deg); }

        .profile-dropdown {
          position: absolute;
          top: calc(100% + 8px);
          right: 0;
          width: 224px;
          padding: 8px;
          background: var(--card);
          border: 1px solid var(--line);
          border-radius: 12px;
          box-shadow: var(--shadow-pop);
          animation: dropdownIn 0.18s var(--ease);
        }
        @keyframes dropdownIn {
          from { opacity: 0; transform: translateY(-6px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .dropdown-user { padding: 8px; display: flex; align-items: center; gap: 12px; }
        .dropdown-avatar {
          width: 32px;
          height: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: var(--raised);
          border: 1px solid var(--line);
          border-radius: 50%;
          color: var(--ink);
          font-size: 14px;
          font-weight: 500;
        }
        .dropdown-user div:last-child { display: flex; flex-direction: column; }
        .dropdown-user strong { color: var(--ink); font-size: 14px; font-weight: 500; line-height: 20px; }
        .dropdown-user span { color: var(--muted); font-size: 12px; line-height: 16px; }

        .dropdown-divider { height: 1px; margin: 4px 0; background: var(--line); }

        .dropdown-item {
          width: 100%;
          height: 36px;
          padding: 0 8px;
          display: flex;
          align-items: center;
          gap: 8px;
          background: transparent;
          border: none;
          border-radius: 8px;
          color: var(--text-2);
          text-decoration: none;
          font-size: 14px;
          text-align: left;
          cursor: pointer;
          transition: background-color 0.15s var(--ease), color 0.15s var(--ease);
        }
        .dropdown-item:hover { background: var(--raised); color: var(--ink); }
        .dropdown-mobile { display: none; }
        .dropdown-icon { width: 16px; height: 16px; display: flex; color: var(--muted); }
        .dropdown-item:hover .dropdown-icon { color: var(--ink); }
        .logout-item:hover { color: var(--negative); }
        .logout-item:hover .dropdown-icon { color: var(--negative); }

        @media (max-width: 480px) {
          .skillmatch-navbar-inner { padding: 0 12px; }
          .skillmatch-logo { font-size: 20px; }
          .logo-mark { width: 24px; height: 24px; margin-right: 6px; }
          .navbar-login { margin-right: 8px; }
          .navbar-get-started { padding: 0 12px; }
        }
        @media (max-width: 420px) {
          .navbar-login { display: none; }
        }

        @media (max-width: 700px) {
          .dropdown-item.dropdown-mobile { display: flex; }
          .dropdown-divider.dropdown-mobile { display: block; }
          .skillmatch-navbar-inner { padding: 0 16px; }
          .skillmatch-nav-links { display: none; }
          .profile-text { display: none; }
          .profile-button { padding-left: 8px; }
        }
      `}</style>
    </nav>
  );
};

export default Navbar;