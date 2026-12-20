import { useState, useEffect, useMemo } from 'react';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import ScoreRing from '../components/ScoreRing';
import '../theme.css';
import '../ui.css';

const EmployerDashboard = () => {
  const { user } = useAuth();

  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);

  const [form, setForm] = useState({
    title: '',
    description: '',
    location: '',
    job_type: 'Full-time',
    salary: '',
    skills: '',
  });

  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [appSort, setAppSort] = useState('fit');

  const emptyForm = {
    title: '',
    description: '',
    location: '',
    job_type: 'Full-time',
    salary: '',
    skills: '',
  };

  // -----------------------------
  // FETCH EMPLOYER JOBS
  // -----------------------------
  const fetchMyJobs = async () => {
    try {
      const res = await API.get('/jobs/employer/myjobs');
      setJobs(res.data);
    } catch (err) {
      console.error('Error fetching jobs:', err);
    }
  };

  useEffect(() => {
    fetchMyJobs();
  }, []);

  // -----------------------------
  // HANDLE FORM INPUT
  // -----------------------------
  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // -----------------------------
  // POST OR EDIT JOB
  // -----------------------------
  const handleSubmitJob = async (e) => {
    e.preventDefault();

    setMessage('');
    setLoading(true);

    try {
      const jobData = {
        title: form.title.trim(),
        description: form.description.trim(),
        location: form.location.trim(),
        job_type: form.job_type,
        salary: form.salary ? Number(form.salary) : null,
        skills: form.skills
          .split(',')
          .map((skill) => skill.trim())
          .filter(Boolean),
      };

      if (editingId) {
        await API.put(`/jobs/${editingId}`, jobData);
        setMessage('Changes saved');
      } else {
        await API.post('/jobs', jobData);
        setMessage('Job posted');
      }

      setForm(emptyForm);
      setEditingId(null);

      await fetchMyJobs();
    } catch (err) {
      console.error('Error saving job:', err);

      setMessage(
        err.response?.data?.message || 'Could not save the job'
      );
    } finally {
      setLoading(false);
    }
  };

  const startEdit = (job) => {
    const jobType = ['Full-time', 'Part-time', 'Internship', 'Contract', 'Remote'].find(
      (option) => option.toLowerCase() === String(job.job_type || '').toLowerCase()
    );

    setEditingId(job.id);
    setMessage('');
    setForm({
      title: job.title || '',
      description: job.description || '',
      location: job.location || '',
      job_type: jobType || 'Full-time',
      salary: job.salary ? String(job.salary) : '',
      skills: Array.isArray(job.skills) ? job.skills.join(', ') : '',
    });

    document
      .getElementById('job-form')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm(emptyForm);
  };

  const toggleJobStatus = async (job) => {
    const nextStatus = job.status === 'closed' ? 'open' : 'closed';

    try {
      const res = await API.put(`/jobs/${job.id}`, { status: nextStatus });

      setJobs((current) =>
        current.map((item) => (item.id === job.id ? res.data.job : item))
      );
      setMessage(nextStatus === 'closed' ? 'Job closed' : 'Job reopened');
    } catch (err) {
      console.error('Error updating job status:', err);
      setMessage(err.response?.data?.message || 'Could not update the job');
    }
  };

  // -----------------------------
  // VIEW APPLICATIONS
  // -----------------------------
  const handleViewApplications = async (jobId) => {
    try {
      const res = await API.get(`/applications/job/${jobId}`);

      setApplications(res.data);
      setSelectedJob(jobId);
    } catch (err) {
      console.error('Error fetching applications:', err);
    }
  };

  // -----------------------------
  // UPDATE APPLICATION STATUS
  // -----------------------------
  const handleStatusUpdate = async (appId, status) => {
    try {
      await API.patch(`/applications/${appId}`, {
        status,
      });

      await handleViewApplications(selectedJob);
    } catch (err) {
      console.error('Error updating application:', err);
    }
  };

  // -----------------------------
  // DELETE JOB
  // -----------------------------
  const handleDeleteJob = async (jobId) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this job?'
    );

    if (!confirmed) return;

    try {
      await API.delete(`/jobs/${jobId}`);

      if (selectedJob === jobId) {
        setSelectedJob(null);
        setApplications([]);
      }

      if (editingId === jobId) cancelEdit();

      await fetchMyJobs();
    } catch (err) {
      console.error('Error deleting job:', err);
    }
  };

  const selectedJobTitle = jobs.find((job) => job.id === selectedJob)?.title;

  const sortedApplications = useMemo(() => {
    if (appSort !== 'fit') return applications;

    const scoreOf = (app) =>
      app.score?.status === 'done' && app.score.fit_score != null
        ? Number(app.score.fit_score)
        : -1;

    return [...applications].sort((a, b) => scoreOf(b) - scoreOf(a));
  }, [applications, appSort]);

  return (
    <div className="employer-page">
      <div className="employer-inner">
        <header className="employer-header">
          <h1>Welcome, {user?.name || 'Employer'}</h1>
          <p>Post roles and review the people who apply</p>
        </header>

        <section className="panel" id="job-form">
          <div className="panel-head">
            <h2>{editingId ? 'Edit job' : 'Post a job'}</h2>
            <p>
              {editingId
                ? 'Update the listing. Changes to the title, description or skills refresh fit scores'
                : 'Add the details candidates will see in the listing'}
            </p>
          </div>

          {message && (
            <div className="notice" role="status">
              <span>{message}</span>
              <button
                type="button"
                aria-label="Dismiss"
                onClick={() => setMessage('')}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M6 6l12 12M18 6L6 18"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>
          )}

          <form onSubmit={handleSubmitJob}>
            <div className="field">
              <label htmlFor="title">Job title</label>
              <input
                id="title"
                type="text"
                name="title"
                placeholder="Full Stack Developer"
                value={form.title}
                onChange={handleChange}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="description">Job description</label>
              <textarea
                id="description"
                name="description"
                placeholder="Describe the role, responsibilities and requirements"
                value={form.description}
                onChange={handleChange}
                required
                rows={5}
              />
            </div>

            <div className="form-grid">
              <div className="field">
                <label htmlFor="location">Location</label>
                <input
                  id="location"
                  type="text"
                  name="location"
                  placeholder="Gurgaon (Hybrid)"
                  value={form.location}
                  onChange={handleChange}
                />
                <small>
                  Add Remote, Hybrid or On-site so candidates can filter by it
                </small>
              </div>

              <div className="field">
                <label htmlFor="job_type">Job type</label>
                <select
                  id="job_type"
                  name="job_type"
                  value={form.job_type}
                  onChange={handleChange}
                >
                  <option value="Full-time">Full-time</option>
                  <option value="Part-time">Part-time</option>
                  <option value="Internship">Internship</option>
                  <option value="Contract">Contract</option>
                  <option value="Remote">Remote</option>
                </select>
              </div>
            </div>

            <div className="form-grid">
              <div className="field">
                <label htmlFor="salary">Salary</label>
                <input
                  id="salary"
                  type="number"
                  name="salary"
                  placeholder="800000"
                  value={form.salary}
                  onChange={handleChange}
                  min="0"
                />
                <small>Annual salary in rupees</small>
              </div>

              <div className="field">
                <label htmlFor="skills">Skills</label>
                <input
                  id="skills"
                  type="text"
                  name="skills"
                  placeholder="React, Node.js, PostgreSQL"
                  value={form.skills}
                  onChange={handleChange}
                />
                <small>Separate skills with commas</small>
              </div>
            </div>

            <div className="form-actions">
              <button type="submit" disabled={loading} className="btn btn-primary">
                {loading
                  ? 'Saving'
                  : editingId
                    ? 'Save changes'
                    : 'Post job'}
              </button>
              {editingId && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={cancelEdit}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="jobs-section">
          <div className="panel-head">
            <h2>Your jobs</h2>
            <p>
              {jobs.length} {jobs.length === 1 ? 'job' : 'jobs'} posted
            </p>
          </div>

          {jobs.length === 0 ? (
            <div className="empty">No jobs posted yet</div>
          ) : (
            <div className="jobs-grid">
              {jobs.map((job) => (
                <article
                  key={job.id}
                  className={
                    'job-item' +
                    (job.id === selectedJob ? ' selected' : '') +
                    (job.status === 'closed' ? ' closed' : '')
                  }
                >
                  <div className="job-item-top">
                    <div>
                      <h3>{job.title}</h3>
                      <p className="job-item-meta">
                        {job.location || 'No location'}
                        {' · '}
                        {job.job_type || 'No job type'}
                      </p>
                    </div>
                    <span className="chip">{job.status || 'open'}</span>
                  </div>

                  <p className="job-item-description">{job.description}</p>

                  {Array.isArray(job.skills) && job.skills.length > 0 && (
                    <div className="skill-chips">
                      {job.skills.map((skill, index) => (
                        <span key={index}>
                          {typeof skill === 'string'
                            ? skill
                            : skill?.name || skill?.skill || ''}
                        </span>
                      ))}
                    </div>
                  )}

                  {job.salary && (
                    <p className="job-item-salary">
                      ₹{Number(job.salary).toLocaleString('en-IN')}
                    </p>
                  )}

                  <div className="job-item-actions">
                    <button
                      className="btn btn-secondary"
                      onClick={() => handleViewApplications(job.id)}
                    >
                      Applications
                    </button>
                    <button
                      className="btn btn-secondary"
                      onClick={() => startEdit(job)}
                    >
                      Edit
                    </button>
                    <button
                      className="btn btn-secondary"
                      onClick={() => toggleJobStatus(job)}
                    >
                      {job.status === 'closed' ? 'Reopen' : 'Close'}
                    </button>
                    <button
                      className="btn btn-danger"
                      onClick={() => handleDeleteJob(job.id)}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {selectedJob && (
          <section className="panel">
            <div className="panel-head panel-head-row">
              <div>
                <h2>Applications</h2>
                <p>{selectedJobTitle || `Job #${selectedJob}`}</p>
              </div>
              {applications.length > 1 && (
                <div className="segmented" role="group" aria-label="Sort applicants">
                  {[
                    ['fit', 'Best fit'],
                    ['recent', 'Newest'],
                  ].map(([value, text]) => (
                    <button
                      key={value}
                      type="button"
                      className={appSort === value ? 'selected' : ''}
                      aria-pressed={appSort === value}
                      onClick={() => setAppSort(value)}
                    >
                      {text}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {applications.length === 0 ? (
              <div className="empty">No applications yet</div>
            ) : (
              <div className="application-list">
                {sortedApplications.map((app) => {
                  const done =
                    app.score?.status === 'done' && app.score.fit_score != null;
                  const fit = done ? Math.round(Number(app.score.fit_score)) : null;
                  const matched = Array.isArray(app.score?.matched_skills)
                    ? app.score.matched_skills
                    : [];
                  const missing = app.missing_skills || [];
                  const totalSkills = matched.length + missing.length;

                  return (
                    <div key={app.id} className="application-row">
                      <div>
                        <h3>{app.applicant?.name || 'Applicant'}</h3>
                        <p>{app.applicant?.email || 'No email available'}</p>
                      </div>

                      <div className="fit-cell">
                        {done ? (
                          <>
                            <div className="fit-ring">
                              <ScoreRing value={fit} size={44} stroke={4} />
                              <span>{fit}</span>
                            </div>
                            <div className="fit-meta">
                              <strong>{fit}% fit</strong>
                              {totalSkills > 0 && (
                                <small>
                                  {matched.length} of {totalSkills} skills
                                </small>
                              )}
                            </div>
                          </>
                        ) : (
                          <span className="fit-none">
                            {app.score &&
                            ['pending', 'processing'].includes(app.score.status)
                              ? 'Scoring'
                              : 'No fit score'}
                          </span>
                        )}
                        {done && (matched.length > 0 || missing.length > 0) && (
                          <div className="fit-skills">
                            {matched.slice(0, 4).map((skill) => (
                              <span key={`m-${skill}`}>{skill}</span>
                            ))}
                            {missing.slice(0, 3).map((skill) => (
                              <span key={`x-${skill}`} className="missing">
                                {skill}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="application-side">
                        <span
                          className={`application-status ${app.status || 'pending'}`}
                        >
                          {app.status || 'pending'}
                        </span>
                        <div className="application-actions">
                          <button
                            className="btn btn-secondary"
                            onClick={() =>
                              handleStatusUpdate(app.id, 'shortlisted')
                            }
                          >
                            Shortlist
                          </button>
                          <button
                            className="btn btn-danger"
                            onClick={() => handleStatusUpdate(app.id, 'rejected')}
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>

      <style>{`
        .employer-page {
          min-height: calc(100vh - 64px);
          padding: 48px 32px 96px;
          background: var(--bg);
          color: var(--ink);
          font-size: 14px;
          line-height: 20px;
        }
        .employer-inner { max-width: 1120px; margin: 0 auto; }
        .employer-header { margin-bottom: 32px; }
        .employer-header h1 { margin: 0 0 4px; font-size: 32px; font-weight: 500; line-height: 36px; }
        .employer-header p { margin: 0; color: var(--text-2); font-size: 14px; }

        .panel {
          margin-bottom: 32px;
          padding: 32px;
          background: var(--card);
          border: 1px solid var(--line);
          border-radius: 16px;
        }
        .panel-head { margin-bottom: 24px; }
        .panel-head h2 { margin: 0 0 4px; font-size: 20px; font-weight: 500; line-height: 28px; }
        .panel-head p { margin: 0; color: var(--text-2); font-size: 14px; }
        .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }

        .notice {
          margin-bottom: 20px;
          padding: 12px 16px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: var(--raised);
          border: 1px solid var(--line);
          border-radius: 8px;
          color: var(--text-2);
          font-size: 13px;
        }
        .notice button {
          padding: 4px;
          display: flex;
          background: transparent;
          border: none;
          border-radius: 4px;
          color: var(--muted);
          cursor: pointer;
          transition: color 0.15s var(--ease);
        }
        .notice button:hover { color: var(--ink); }

        .jobs-section { margin-bottom: 32px; }
        .jobs-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 16px; }
        .job-item {
          padding: 20px;
          display: flex;
          flex-direction: column;
          background: var(--card);
          border: 1px solid var(--line);
          border-radius: 12px;
          transition: border-color 0.15s var(--ease);
        }
        .job-item:hover { border-color: var(--line-strong); }
        .job-item.selected { border-color: var(--ink); box-shadow: 0 0 0 1px var(--ink); }
        .job-item-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
        .job-item h3 { margin: 0; font-size: 16px; font-weight: 500; line-height: 24px; }
        .job-item-meta { margin: 4px 0 0; color: var(--text-2); font-size: 13px; }
        .chip {
          padding: 4px 8px;
          background: var(--raised);
          border-radius: 6px;
          color: var(--text-2);
          font-size: 12px;
          line-height: 16px;
          text-transform: capitalize;
        }
        .job-item-description {
          margin: 16px 0;
          color: var(--text-2);
          font-size: 14px;
          line-height: 22px;
          display: -webkit-box;
          -webkit-line-clamp: 3;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .skill-chips { margin-bottom: 12px; display: flex; flex-wrap: wrap; gap: 8px; }
        .skill-chips span { padding: 4px 8px; background: var(--raised); border-radius: 6px; color: var(--text-2); font-size: 12px; line-height: 16px; }
        .job-item-salary { margin: 0 0 12px; font-family: var(--mono); font-variant-numeric: tabular-nums; font-size: 13px; }
        .job-item-actions { margin-top: auto; padding-top: 16px; display: flex; gap: 8px; border-top: 1px solid var(--line); }

        .application-list { margin-top: -8px; }
        .application-row {
          padding: 16px 0;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 24px;
          border-bottom: 1px solid var(--line);
        }
        .application-row:last-child { border-bottom: none; padding-bottom: 0; }
        .application-row h3 { margin: 0; font-size: 14px; font-weight: 500; }
        .application-row p { margin: 4px 0 0; color: var(--muted); font-size: 13px; }
        .application-side { display: flex; align-items: center; gap: 16px; }
        .application-status { color: var(--text-2); font-size: 12px; text-transform: capitalize; }
        .application-status.shortlisted { color: var(--positive); }
        .application-status.rejected { color: var(--negative); }
        .application-actions { display: flex; gap: 8px; }

        .empty {
          padding: 48px 24px;
          background: var(--card);
          border: 1px dashed var(--line-strong);
          border-radius: 12px;
          color: var(--muted);
          text-align: center;
        }
        .panel .empty { background: transparent; }

        @media (max-width: 700px) {
          .employer-page { padding: 32px 16px 64px; }
          .panel { padding: 20px; }
          .form-grid { grid-template-columns: 1fr; gap: 0; }
          .jobs-grid { grid-template-columns: 1fr; }
          .application-row { flex-direction: column; align-items: flex-start; gap: 12px; }
          .application-side { flex-wrap: wrap; }
        }

        .panel-head-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
        .form-actions { display: flex; gap: 12px; }
        .job-item.closed { opacity: 0.7; }
        .job-item-actions { flex-wrap: wrap; }

        .segmented { display: inline-flex; padding: 4px; gap: 4px; background: var(--raised); border-radius: 8px; }
        .segmented button {
          height: 32px;
          padding: 0 12px;
          background: transparent;
          border: none;
          border-radius: 6px;
          color: var(--text-2);
          font-family: inherit;
          font-size: 13px;
          cursor: pointer;
          transition: color 0.15s var(--ease), background-color 0.15s var(--ease);
        }
        .segmented button:hover { color: var(--ink); }
        .segmented button.selected { background: var(--card); color: var(--ink); font-weight: 500; }

        .application-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr) auto; }
        .fit-cell { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
        .fit-ring { position: relative; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .fit-ring span { position: absolute; font-family: var(--mono); font-variant-numeric: tabular-nums; font-size: 12px; font-weight: 500; }
        .fit-meta strong { display: block; font-family: var(--mono); font-variant-numeric: tabular-nums; font-size: 14px; font-weight: 500; }
        .fit-meta small { color: var(--muted); font-size: 12px; }
        .fit-none { color: var(--muted); font-size: 13px; }
        .fit-skills { width: 100%; display: flex; flex-wrap: wrap; gap: 6px; }
        .fit-skills span { padding: 2px 8px; background: var(--raised); border-radius: 6px; color: var(--text-2); font-size: 12px; line-height: 16px; }
        .fit-skills span.missing { background: transparent; border: 1px dashed var(--line-strong); color: var(--muted); }

        @media (max-width: 700px) {
          .application-row { grid-template-columns: 1fr; }
          .panel-head-row { flex-direction: column; }
        }
      `}</style>
    </div>
  );
};

export default EmployerDashboard;