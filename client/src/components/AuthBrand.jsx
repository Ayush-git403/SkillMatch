const AuthBrand = ({ tagline }) => (
  <div className="auth-brand">
    <svg
      className="auth-brand-mark"
      width="40"
      height="40"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        d="M12 1C12.9 7.2 16.8 11.1 23 12C16.8 12.9 12.9 16.8 12 23C11.1 16.8 7.2 12.9 1 12C7.2 11.1 11.1 7.2 12 1Z"
        fill="currentColor"
      />
    </svg>
    <div>
      <h1>
        Skill<span>Match</span>
      </h1>
      <p>{tagline}</p>
    </div>
  </div>
);

export default AuthBrand;