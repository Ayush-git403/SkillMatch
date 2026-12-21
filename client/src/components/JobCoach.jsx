import { useEffect, useState } from "react";
import api from "../api/axios";

const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

const JobCoach = ({ jobId, hasResume }) => {
  const [coaching, setCoaching] = useState(null);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(null);

  useEffect(() => {
    setCoaching(null);
    setError("");
    if (!hasResume) return undefined;

    let cancelled = false;
    setChecking(true);

    api
      .get(`/coach/jobs/${jobId}`)
      .then((response) => {
        if (!cancelled) setCoaching(response.data.coaching || null);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setChecking(false);
      });

    return () => {
      cancelled = true;
    };
  }, [jobId, hasResume]);

  const generate = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.post(`/coach/jobs/${jobId}`);
      setCoaching(response.data.coaching);
    } catch (err) {
      setError(
        err?.response?.data?.message || "Could not get suggestions right now",
      );
    } finally {
      setLoading(false);
    }
  };

  const copy = async (text, key) => {
    if (await copyText(text)) {
      setCopied(key);
      setTimeout(() => setCopied(null), 1500);
    }
  };

  if (!hasResume) return null;

  return (
    <div className="coach">
      <div className="coach-head">
        <div>
          <h3>Tailor your resume</h3>
          <p>Suggestions for this role, based on your saved resume</p>
        </div>
        {coaching ? (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={generate}
            disabled={loading}
          >
            {loading ? "Working" : "Refresh"}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary"
            onClick={generate}
            disabled={loading || checking}
          >
            {loading ? "Reading your resume" : "Get suggestions"}
          </button>
        )}
      </div>

      {loading && (
        <p className="coach-note">This can take up to 30 seconds</p>
      )}

      {error && (
        <div className="coach-error" role="alert">
          {error}
        </div>
      )}

      {coaching && (
        <div className="coach-body">
          {coaching.summary && (
            <p className="coach-summary">{coaching.summary}</p>
          )}

          {coaching.strengths?.length > 0 && (
            <section>
              <h4>What already fits</h4>
              {coaching.strengths.map((item, index) => (
                <div key={index} className="coach-item">
                  <p>{item.point}</p>
                  <blockquote>{item.evidence}</blockquote>
                </div>
              ))}
            </section>
          )}

          {coaching.suggested_bullets?.length > 0 && (
            <section>
              <h4>Sharper bullets</h4>
              {coaching.suggested_bullets.map((item, index) => (
                <div key={index} className="coach-item">
                  <p className="coach-before">{item.before}</p>
                  <p className="coach-after">{item.after}</p>
                  {item.why && <small>{item.why}</small>}
                  <button
                    type="button"
                    className="coach-copy"
                    onClick={() => copy(item.after, index)}
                  >
                    {copied === index ? "Copied" : "Copy"}
                  </button>
                </div>
              ))}
            </section>
          )}

          {coaching.gaps?.length > 0 && (
            <section>
              <h4>Skills to build</h4>
              {coaching.gaps.map((item, index) => (
                <div key={index} className="coach-item">
                  <p>
                    <strong>{item.skill}</strong>
                  </p>
                  <p className="coach-advice">{item.advice}</p>
                </div>
              ))}
            </section>
          )}

          {coaching.keywords?.length > 0 && (
            <section>
              <h4>Keywords to include if they are true for you</h4>
              <div className="coach-keywords">
                {coaching.keywords.map((keyword) => (
                  <span key={keyword}>{keyword}</span>
                ))}
              </div>
            </section>
          )}

          <p className="coach-disclaimer">
            AI suggestions. Only add what is true, and check every line before
            using it.
          </p>
        </div>
      )}

      <style>{`
        .coach { margin-top: 24px; padding: 20px; background: var(--card); border: 1px solid var(--line); border-radius: 12px; }
        .coach-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
        .coach-head h3 { margin: 0 0 4px; font-size: 16px; font-weight: 500; line-height: 24px; }
        .coach-head p { margin: 0; color: var(--text-2); font-size: 13px; line-height: 20px; }
        .coach-note { margin: 12px 0 0; color: var(--muted); font-size: 12px; }
        .coach-error { margin-top: 16px; padding: 12px 16px; background: var(--raised); border: 1px solid var(--line); border-radius: 8px; color: var(--negative); font-size: 13px; line-height: 20px; }
        .coach-body { margin-top: 20px; }
        .coach-summary { margin: 0 0 20px; color: var(--ink); font-size: 14px; line-height: 22px; }
        .coach section { margin-bottom: 20px; }
        .coach h4 { margin: 0 0 12px; color: var(--muted); font-size: 12px; font-weight: 500; }
        .coach-item { position: relative; margin-bottom: 12px; padding: 12px 16px; background: var(--raised); border-radius: 8px; }
        .coach-item p { margin: 0; font-size: 14px; line-height: 20px; }
        .coach-item blockquote { margin: 8px 0 0; padding-left: 12px; border-left: 2px solid var(--line-strong); color: var(--text-2); font-size: 13px; line-height: 20px; }
        .coach-before { color: var(--muted); text-decoration: line-through; }
        .coach-after { margin-top: 8px !important; padding-right: 56px; }
        .coach-item small { display: block; margin-top: 8px; color: var(--muted); font-size: 12px; line-height: 16px; }
        .coach-advice { margin-top: 4px !important; color: var(--text-2); }
        .coach-copy { position: absolute; right: 12px; bottom: 12px; padding: 4px 8px; background: var(--card); border: 1px solid var(--line); border-radius: 6px; color: var(--ink); font-family: inherit; font-size: 12px; cursor: pointer; }
        .coach-copy:hover { border-color: var(--line-strong); }
        .coach-keywords { display: flex; flex-wrap: wrap; gap: 8px; }
        .coach-keywords span { padding: 4px 8px; background: var(--raised); border-radius: 6px; color: var(--text-2); font-size: 12px; line-height: 16px; }
        .coach-disclaimer { margin: 0; color: var(--muted); font-size: 12px; line-height: 16px; }
        @media (max-width: 550px) {
          .coach-head { flex-direction: column; }
        }
      `}</style>
    </div>
  );
};

export default JobCoach;