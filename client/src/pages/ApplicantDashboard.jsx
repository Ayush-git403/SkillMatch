import React, { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../api/axios";
import ScoreRing from "../components/ScoreRing";
import JobCoach from "../components/JobCoach";
import Assistant from "../components/Assistant";
import "../theme.css";

// ============================================================
// SMALL ICON COMPONENTS (replace text-glyph placeholders)
// ============================================================

const IconSearch = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
    <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.5" />
    <path
      d="M20 20L16.65 16.65"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

const IconPin = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
    <path
      d="M12 22s7-7.58 7-12.5A7 7 0 0 0 5 9.5C5 14.42 12 22 12 22Z"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <circle cx="12" cy="9.5" r="2.5" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);

const IconClose = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
    <path
      d="M6 6L18 18M18 6L6 18"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

const IconEmpty = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
    <rect
      x="3"
      y="7"
      width="18"
      height="14"
      rx="2"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    <path
      d="M3 7L7 3H17L21 7"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path
      d="M9 11H15"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

const IconUpload = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
    <path
      d="M12 16V4M12 4L7 9M12 4L17 9"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M4 16V18C4 19.1 4.9 20 6 20H18C19.1 20 20 19.1 20 18V16"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

const SkillGroup = ({ title, skills, missing = false, hint }) => {
  const list = (skills || []).map((skill) =>
    typeof skill === "string" ? skill : skill?.name || skill?.skill || "",
  ).filter(Boolean);

  if (list.length === 0) return null;

  return (
    <div className="matched-skills">
      <span className="matched-title">{title}</span>
      <div className={missing ? "skill-list missing" : "skill-list"}>
        {list.map((skill, index) => (
          <span key={index}>{skill}</span>
        ))}
      </div>
      {hint && <p className="skill-hint">{hint}</p>}
    </div>
  );
};

const ApplicantDashboard = () => {

  const [jobs, setJobs] = useState([]);
  const [myApplications, setMyApplications] = useState([]);

  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const activeTab =
    tabParam === "applications" || tabParam === "assistant" ? tabParam : "jobs";
  const setActiveTab = (tab) => setSearchParams(tab === "jobs" ? {} : { tab });
  const [selectedJob, setSelectedJob] = useState(null);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [locationInput, setLocationInput] = useState("");
  const [location, setLocation] = useState("");
  const [workMode, setWorkMode] = useState("all");
  const [jobTypeFilter, setJobTypeFilter] = useState("all");
  const [sortBy, setSortBy] = useState("relevance");
  const sortTouched = useRef(false);

  const [profileResume, setProfileResume] = useState(null);
  const [resumeLoaded, setResumeLoaded] = useState(false);
  const [resumeBusy, setResumeBusy] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const [message, setMessage] = useState("");

  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  // =========================================================
  // FETCH JOBS
  // =========================================================

  const latestRequest = useRef(0);

  const fetchJobs = async () => {
    const requestId = ++latestRequest.current;
    try {
      const response = await api.get("/jobs", {
        params: {
          page,
          limit: 10,
          q: search.trim() || undefined,
          job_type: jobTypeFilter === "all" ? undefined : jobTypeFilter,
          work_mode: workMode === "all" ? undefined : workMode,
          location: location || undefined,
          sort: sortBy === "relevance" ? undefined : sortBy,
        },
      });

      if (requestId !== latestRequest.current) return;

      // Tolerates both shapes during rollout — old array response or new { jobs, pagination }
      const data = Array.isArray(response.data)
        ? response.data
        : response.data.jobs || [];
      setJobs(data);
      setMessage((current) =>
        current === "Unable to load jobs." ? "" : current,
      );

      if (!Array.isArray(response.data) && response.data.pagination) {
        setPagination(response.data.pagination);
      }

      if (data.length > 0) {
        setSelectedJob((current) => {
          if (!current || !data.some((job) => job.id === current.id)) {
            return data[0];
          }
          return current;
        });
      } else {
        setSelectedJob(null);
      }
    } catch (error) {
      if (requestId !== latestRequest.current) return;
      console.error("Failed to fetch jobs:", error);
      setMessage("Unable to load jobs.");
    }
  };

  // =========================================================
  // FETCH APPLICATIONS
  // =========================================================

  const fetchApplications = async () => {
    try {
      const response = await api.get("/applications/my");
      const data = Array.isArray(response.data) ? response.data : [];
      setMyApplications(data);
    } catch (error) {
      console.error("Failed to fetch applications:", error);
    }
  };

  const fetchProfileResume = async () => {
    try {
      const response = await api.get("/profile/resume");
      const resume = response.data?.resume || null;
      setProfileResume(resume);
      if (resume && !sortTouched.current) setSortBy("match");
    } catch (error) {
      console.error("Failed to fetch resume:", error);
    } finally {
      setResumeLoaded(true);
    }
  };

  useEffect(() => {
    fetchProfileResume();
  }, []);

  // =========================================================
  // INITIAL LOAD
  // =========================================================

  useEffect(() => {
    const term = searchInput.trim();
    const place = locationInput.trim();
    const searchChanged = term !== search && term.length !== 1;
    const placeChanged = place !== location;
    if (!searchChanged && !placeChanged) return;

    const timer = setTimeout(() => {
      setPage(1);
      setSelectedJob(null);
      if (searchChanged) setSearch(term);
      if (placeChanged) setLocation(place);
    }, 200);

    return () => clearTimeout(timer);
  }, [searchInput, search, locationInput, location]);

  useEffect(() => {
    if (!resumeLoaded) return;
    fetchJobs();
    fetchApplications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeLoaded, page, search, location, workMode, jobTypeFilter, sortBy]);

  // =========================================================
  // GET SCORE OBJECT
  // =========================================================

  const getScoreData = (application) => {
    if (!application) return null;

    if (
      application.score &&
      typeof application.score === "object" &&
      !Array.isArray(application.score)
    ) {
      return application.score;
    }
    if (
      application.fit_score &&
      typeof application.fit_score === "object" &&
      !Array.isArray(application.fit_score)
    ) {
      return application.fit_score;
    }
    if (
      application.fit_score !== undefined ||
      application.matched_skills !== undefined ||
      application.status !== undefined
    ) {
      return application;
    }
    return null;
  };

  const getScore = (application) => {
    const scoreData = getScoreData(application);
    if (!scoreData) return null;
    const score = scoreData.fit_score;
    if (score === null || score === undefined || score === "") return null;
    const numericScore = Number(score);
    return Number.isNaN(numericScore) ? null : Math.round(numericScore);
  };

  const getScoreStatus = (application) => {
    const scoreData = getScoreData(application);
    if (!scoreData) return "pending";
    return String(
      scoreData.status ||
        application.score_status ||
        application.status ||
        "pending",
    ).toLowerCase();
  };

  const getMatchedSkills = (application) => {
    const scoreData = getScoreData(application);
    if (!scoreData) return [];
    const skills = scoreData.matched_skills;
    if (!Array.isArray(skills)) return [];
    return skills;
  };

  // =========================================================
  // POLL AI SCORING
  // =========================================================

  useEffect(() => {
    const shouldPoll = myApplications.some((application) => {
      const status = getScoreStatus(application);
      return (
        application.resume_url && ["pending", "processing"].includes(status)
      );
    });

    if (!shouldPoll) return;

    const interval = setInterval(() => {
      fetchApplications();
    }, 4000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myApplications]);

  // =========================================================
  // HELPERS
  // =========================================================

  const hasApplied = (jobId) =>
    myApplications.some((application) => application.job_id === jobId);
  const getApplicationForJob = (jobId) =>
    myApplications.find((application) => application.job_id === jobId);

  const handleApply = async (jobId) => {
    try {
      setMessage("");
      const response = await api.post("/applications", { job_id: jobId });
      setMessage(
        response.data?.scoring
          ? "Application submitted. Your fit score is being generated"
          : "Application submitted",
      );
      await fetchApplications();
    } catch (error) {
      console.error("Apply error:", error);
      setMessage(
        error?.response?.data?.message || "Unable to submit application",
      );
    }
  };

  const handleResumeUpload = async (file) => {
    if (!file) return;
    if (file.type !== "application/pdf") {
      setMessage("Please upload a PDF resume");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage("Resume must be under 5 MB");
      return;
    }

    try {
      setResumeBusy(true);
      setMessage("");

      const formData = new FormData();
      formData.append("resume", file);

      const response = await api.post("/profile/resume", formData);

      setProfileResume(response.data.resume);
      if (!sortTouched.current) setSortBy("match");
      setMessage("Resume saved. Your fit scores are being updated");
      await Promise.all([fetchApplications(), fetchJobs()]);
    } catch (error) {
      console.error("Resume upload error:", error);
      setMessage(error?.response?.data?.message || "Resume upload failed");
    } finally {
      setResumeBusy(false);
    }
  };

  const openJob = async (jobId) => {
    let job = jobs.find((item) => item.id === jobId);

    if (!job) {
      try {
        const response = await api.get(`/jobs/${jobId}`);
        job = response.data;
      } catch (error) {
        setMessage("Unable to open this job");
        return;
      }
    }

    setSelectedJob(job);
    setActiveTab("jobs");
  };

  const resumeInput = (label, secondary = false) => (
    <label className={secondary ? "resume-upload secondary" : "resume-upload"}>
      <input
        type="file"
        accept=".pdf,application/pdf"
        disabled={resumeBusy}
        onChange={(e) => {
          const file = e.target.files[0];
          e.target.value = "";
          handleResumeUpload(file);
        }}
      />
      <IconUpload />
      <span>{resumeBusy ? "Uploading" : label}</span>
    </label>
  );

  // Search is performed by the backend using semantic embeddings.
  // Only location and job-type filters are applied locally.
  const renderSkill = (skill) => {
    if (typeof skill === "string") return skill;
    if (skill && typeof skill === "object")
      return skill.name || skill.skill || skill.title || "";
    return String(skill);
  };

  // =========================================================
  // UI
  // =========================================================

  return (
    <div className="skillmatch-page">
      {/* NAVBAR */}

      {/* HERO */}
      {activeTab === "jobs" && (
        <section className="sm-search-section">
          <div className="sm-search-container">
            <div className="sm-hero-copy">
              <h1>Find roles that fit your resume</h1>
              <p>Save your resume once and see how well you fit every role</p>
            </div>

            <div className="sm-search-box">
              <div className="sm-search-field">
                <span className="search-icon">
                  <IconSearch />
                </span>
                <input
                  type="text"
                  placeholder="Job title or skill"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      setPage(1);
                      setSearch(searchInput.trim());
                    }
                  }}
                />
              </div>
              <div className="search-divider" />
              <div className="sm-search-field">
                <span className="location-icon">
                  <IconPin />
                </span>
                <input
                  type="text"
                  placeholder="Location"
                  value={locationInput}
                  onChange={(e) => setLocationInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      setPage(1);
                      setLocation(locationInput.trim());
                    }
                  }}
                />
              </div>
              <button
                className="sm-search-button"
                onClick={() => {
                  setPage(1);
                  setSearch(searchInput.trim());
                  setLocation(locationInput.trim());
                }}
              >
                Search jobs
              </button>
            </div>
          </div>
        </section>
      )}

      {/* MESSAGE */}
      {message && (
        <div className="sm-message">
          <span>{message}</span>
          <button onClick={() => setMessage("")}>
            <IconClose />
          </button>
        </div>
      )}

      <main className="sm-main">
        {/* JOBS TAB */}
        {activeTab === "jobs" && (
          <div className="sm-job-layout">
            {/* FILTER SIDEBAR */}
            <div className="sm-side">
            <button
              type="button"
              className="filters-toggle"
              aria-expanded={showFilters}
              onClick={() => setShowFilters((open) => !open)}
            >
              Filters
              {(jobTypeFilter !== "all" || workMode !== "all" || location) && (
                <span className="filters-count">
                  {(jobTypeFilter !== "all" ? 1 : 0) +
                    (workMode !== "all" ? 1 : 0) +
                    (location ? 1 : 0)}
                </span>
              )}
            </button>
            <aside
              className={
                showFilters ? "sm-filter-sidebar open" : "sm-filter-sidebar"
              }
            >
              <div className="filter-header">
                <h3>Filter jobs</h3>
                <button
                  onClick={() => {
                    setSearchInput("");
                    setSearch("");
                    setLocationInput("");
                    setLocation("");
                    setWorkMode("all");
                    setJobTypeFilter("all");
                    setPage(1);
                  }}
                >
                  Clear
                </button>
              </div>

              <div className="filter-section">
                <label>Job type</label>
                {[
                  ["all", "All jobs"],
                  ["full-time", "Full-time"],
                  ["part-time", "Part-time"],
                  ["internship", "Internship"],
                ].map(([value, text]) => (
                  <button
                    key={value}
                    className={
                      jobTypeFilter === value
                        ? "filter-option selected"
                        : "filter-option"
                    }
                    onClick={() => {
                      setPage(1);
                      setJobTypeFilter(value);
                    }}
                  >
                    <span className="filter-radio" />
                    {text}
                  </button>
                ))}
              </div>

              <div className="filter-section">
                <label>Work location</label>
                {[
                  ["all", "Any location"],
                  ["remote", "Remote"],
                  ["hybrid", "Hybrid"],
                  ["on-site", "On-site"],
                ].map(([value, text]) => (
                  <button
                    key={value}
                    className={
                      workMode === value
                        ? "filter-option selected"
                        : "filter-option"
                    }
                    onClick={() => {
                      setPage(1);
                      setWorkMode(value);
                    }}
                  >
                    <span className="filter-radio" />
                    {text}
                  </button>
                ))}
              </div>

            </aside>

            <div className="resume-card">
              <h4>Your resume</h4>
              {profileResume ? (
                <>
                  <p className="resume-file" title={profileResume.original_file_name}>
                    {profileResume.original_file_name || "resume.pdf"}
                  </p>
                  <small>
                    Saved{" "}
                    {new Date(profileResume.updatedAt).toLocaleDateString(
                      "en-IN",
                      { day: "numeric", month: "short", year: "numeric" },
                    )}
                  </small>
                  {resumeInput("Replace resume", true)}
                </>
              ) : (
                <>
                  <p>
                    Upload your resume once to rank roles by fit and score
                    every application
                  </p>
                  {resumeInput("Upload PDF resume")}
                </>
              )}
            </div>
            </div>

            {/* JOB LIST */}
            <section className="sm-job-list">
              <div className="job-list-header">
                <div>
                  <span className="results-count">
                    {pagination.total} roles
                  </span>
                  <h2>Open roles</h2>
                </div>
                <select
                  className="sort-select"
                  value={sortBy}
                  onChange={(e) => {
                    sortTouched.current = true;
                    setPage(1);
                    setSortBy(e.target.value);
                  }}
                >
                  {profileResume && <option value="match">Best match</option>}
                  <option value="relevance">Most relevant</option>
                  <option value="recent">Most recent</option>
                </select>
              </div>

              {jobs.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">
                    <IconEmpty />
                  </div>
                  <h3>No roles found</h3>
                  <p>Try changing your search or filters</p>
                </div>
              ) : (
                jobs.map((job) => {
                  const application = getApplicationForJob(job.id);
                  const applied = hasApplied(job.id);
                  const score = getScore(application);

                  return (
                    <article
                      key={job.id}
                      className={
                        selectedJob?.id === job.id
                          ? "job-card selected"
                          : "job-card"
                      }
                      onClick={() => setSelectedJob(job)}
                    >
                      <div className="job-card-top">
                        <div className="company-logo">
                          {(job.company || job.title || "")
                            .charAt(0)
                            .toUpperCase()}
                        </div>

                        <div className="job-card-content">
                          <div className="job-card-title-row">
                            <div>
                              <h3>{job.title}</h3>
                              {job.company && (
                                <p className="company-name">{job.company}</p>
                              )}
                            </div>
                            {applied && (
                              <span className="applied-badge">Applied</span>
                            )}
                          </div>

                          <div className="job-meta">
                            <span className="job-meta-item">
                              <IconPin />
                              {job.location || "Location not specified"}
                            </span>
                            <span className="meta-dot">·</span>
                            <span>{job.job_type || "Full-time"}</span>
                          </div>

                          {job.salary && (
                            <div className="job-salary">{job.salary}</div>
                          )}

                          {job.skills && (
                            <div className="job-skills">
                              {(Array.isArray(job.skills)
                                ? job.skills
                                : String(job.skills).split(",")
                              )
                                .slice(0, 4)
                                .map((skill, index) => (
                                  <span key={index}>{renderSkill(skill)}</span>
                                ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {score !== null ? (
                        <div className="mini-score">
                          <div className="mini-score-ring-wrap">
                            <ScoreRing value={score} size={34} stroke={3} />
                            <span className="mini-score-num">{score}</span>
                          </div>
                          <span>Fit score</span>
                        </div>
                      ) : (
                        !applied &&
                        job.match_score != null && (
                          <div className="mini-score">
                            <div className="mini-score-ring-wrap">
                              <ScoreRing
                                value={job.match_score}
                                size={34}
                                stroke={3}
                              />
                              <span className="mini-score-num">
                                {job.match_score}
                              </span>
                            </div>
                            <span>Estimated fit</span>
                          </div>
                        )
                      )}
                    </article>
                  );
                })
              )}
              {pagination.totalPages > 1 && (
                <div className="job-pagination">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </button>
                  <span>
                    Page {page} of {pagination.totalPages}
                  </span>
                  <button
                    disabled={page >= pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </button>
                </div>
              )}
            </section>

            {/* JOB DETAILS */}
            <aside className="sm-job-details">
              {!selectedJob ? (
                <div className="details-empty">
                  <div className="empty-icon">
                    <IconEmpty />
                  </div>
                  <h3>Select a role</h3>
                  <p>Choose a role to see its details</p>
                </div>
              ) : (
                <div className="details-inner" key={selectedJob.id}>
                  {selectedJob.company && (
                    <div className="details-company">
                      <div className="details-logo">
                        {selectedJob.company.charAt(0).toUpperCase()}
                      </div>
                      <span>{selectedJob.company}</span>
                    </div>
                  )}

                  <h1>{selectedJob.title}</h1>

                  <div className="details-meta">
                    <span className="job-meta-item">
                      <IconPin />
                      {selectedJob.location || "Location not specified"}
                    </span>
                    <span>{selectedJob.job_type || "Full-time"}</span>
                  </div>

                  {selectedJob.salary && (
                    <div className="details-salary">{selectedJob.salary}</div>
                  )}

                  <div className="details-actions">
                    {hasApplied(selectedJob.id) ? (
                      <button className="already-applied" disabled>
                        Application submitted
                      </button>
                    ) : (
                      <button
                        className="apply-button"
                        onClick={() => handleApply(selectedJob.id)}
                      >
                        Apply
                      </button>
                    )}
                  </div>

                  <div className="details-divider" />

                  {(() => {
                    const application = getApplicationForJob(selectedJob.id);
                    const score = getScore(application);
                    const status = getScoreStatus(application);
                    const matchedSkills = getMatchedSkills(application);

                    if (!application) {
                      if (profileResume && selectedJob.match_score != null) {
                        return (
                          <div className="ai-result-card">
                            <div className="ai-result-header">
                              <div>
                                <h3>Estimated fit</h3>
                                <p className="fit-note">
                                  Based on your saved resume. Apply to confirm
                                  your score
                                </p>
                              </div>
                              <div className="large-score-ring-wrap">
                                <ScoreRing
                                  value={selectedJob.match_score}
                                  size={84}
                                  stroke={6}
                                />
                                <div className="large-score">
                                  {selectedJob.match_score}
                                  <span>%</span>
                                </div>
                              </div>
                            </div>
                            <SkillGroup
                              title="Matching skills"
                              skills={selectedJob.match_skills}
                            />
                            <SkillGroup
                              title="Not found in your resume"
                              skills={selectedJob.missing_skills}
                              missing
                              hint="Add these to your resume if you have them"
                            />
                          </div>
                        );
                      }

                      return (
                        <div className="ai-match-card">
                          <h3>Check your fit</h3>
                          {profileResume ? (
                            <p>Apply to get your fit score for this role</p>
                          ) : (
                            <>
                              <p>
                                Upload your resume once to see how well you
                                match every role
                              </p>
                              {resumeInput("Upload PDF resume")}
                            </>
                          )}
                        </div>
                      );
                    }

                    if (!application.resume_url) {
                      return (
                        <div className="ai-match-card">
                          <h3>Add your resume</h3>
                          <p>Upload a PDF resume to get your fit score</p>
                          {resumeInput("Upload PDF resume")}
                        </div>
                      );
                    }

                    if (["pending", "processing"].includes(status)) {
                      return (
                        <div className="ai-match-card processing">
                          <h3>Analysing your resume</h3>
                          <p>
                            We're comparing your experience and skills with this
                            role
                          </p>
                          <div className="loading-line">
                            <span />
                          </div>
                          <small>This usually takes a few moments</small>
                        </div>
                      );
                    }

                    if (status === "failed" || status === "error") {
                      return (
                        <div className="ai-match-card error-card">
                          <h3>Analysis unavailable</h3>
                          <p>
                            We couldn't calculate your fit score right now.
                            Please try again later.
                          </p>
                        </div>
                      );
                    }

                    return (
                      <div className="ai-result-card">
                        <div className="ai-result-header">
                          <div>
                            <h3>Your fit for this role</h3>
                          </div>
                          <div className="large-score-ring-wrap">
                            <ScoreRing
                              value={score ?? 0}
                              size={84}
                              stroke={6}
                            />
                            <div className="large-score">
                              {score !== null ? score : "--"}
                              {score !== null && <span>%</span>}
                            </div>
                          </div>
                        </div>

                        <SkillGroup
                          title="Matching skills"
                          skills={matchedSkills}
                        />
                        <SkillGroup
                          title="Not found in your resume"
                          skills={application.missing_skills}
                          missing
                          hint="Add these to your resume if you have them"
                        />
                      </div>
                    );
                  })()}

                  <JobCoach
                    key={selectedJob.id}
                    jobId={selectedJob.id}
                    hasResume={Boolean(profileResume)}
                  />

                  <section className="job-description">
                    <h2>About this role</h2>
                    <div className="description-text">
                      {selectedJob.description ||
                        "No job description has been provided for this position."}
                    </div>
                  </section>
                </div>
              )}
            </aside>
          </div>
        )}

        {/* ASSISTANT TAB */}
        {activeTab === "assistant" && (
          <Assistant
            hasResume={Boolean(profileResume)}
            resumeLoaded={resumeLoaded}
            onOpenJob={openJob}
            onGoToJobs={() => setActiveTab("jobs")}
          />
        )}

        {/* APPLICATIONS TAB */}
        {activeTab === "applications" && (
          <section className="applications-page">
            <div className="applications-heading">
              <div>
                <h1>My applications</h1>
                <p>Track your applications and fit scores</p>
              </div>
              <div className="application-count">
                {myApplications.length}
                <span>applications</span>
              </div>
            </div>

            {myApplications.length === 0 ? (
              <div className="applications-empty">
                <div className="empty-icon">
                  <IconEmpty />
                </div>
                <h3>No applications yet</h3>
                <p>
                  Start exploring jobs and apply to roles that match your
                  skills.
                </p>
                <button onClick={() => setActiveTab("jobs")}>
                  Explore jobs
                </button>
              </div>
            ) : (
              <div className="applications-grid">
                {myApplications.map((application) => {
                  const score = getScore(application);
                  const status = getScoreStatus(application);
                  const matchedSkills = getMatchedSkills(application);

                  return (
                    <article className="application-card" key={application.id}>
                      <div className="application-card-header">
                        <div>
                          <span className="application-company">
                            {application.company ||
                              application.job?.company ||
                              "Company"}
                          </span>
                          <h3>
                            {application.title ||
                              application.job?.title ||
                              "Job application"}
                          </h3>
                        </div>
                        <span
                          className={`status ${application.status || "pending"}`}
                        >
                          {application.status || "pending"}
                        </span>
                      </div>

                      <div className="application-card-body">
                        <div className="application-info">
                          <span className="job-meta-item">
                            <IconPin />
                            {application.location ||
                              application.job?.location ||
                              "Location not specified"}
                          </span>
                        </div>

                        {!application.resume_url ? (
                          <div className="application-upload">
                            <p>Add your resume to get your fit score</p>
                            {resumeInput("Upload resume")}
                          </div>
                        ) : status === "pending" || status === "processing" ? (
                          <div className="score-pending">
                            <div className="small-loader" />
                            <span>Analysing your resume</span>
                          </div>
                        ) : (
                          <div className="application-score">
                            <div className="app-score-ring-wrap">
                              <ScoreRing
                                value={score ?? 0}
                                size={48}
                                stroke={4}
                              />
                              <span className="app-score-num">
                                {score !== null ? score : "--"}
                              </span>
                            </div>
                            <div className="app-score-text">
                              <span className="score-label">Fit score</span>
                              <strong>
                                {score !== null ? `${score}%` : "--"}
                              </strong>
                            </div>
                            <button onClick={() => openJob(application.job_id)}>
                              View job
                            </button>
                          </div>
                        )}

                        {matchedSkills.length > 0 && (
                          <div className="application-matched-skills">
                            <span>Matching skills</span>
                            <div>
                              {matchedSkills.slice(0, 6).map((skill, index) => (
                                <small key={index}>{renderSkill(skill)}</small>
                              ))}
                            </div>
                          </div>
                        )}

                        {(application.missing_skills || []).length > 0 && (
                          <div className="application-matched-skills">
                            <span>Not found in your resume</span>
                            <div className="missing">
                              {application.missing_skills
                                .slice(0, 6)
                                .map((skill, index) => (
                                  <small key={index}>{renderSkill(skill)}</small>
                                ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>

      <style>{`
        * { box-sizing: border-box; }

        .skillmatch-page {
          min-height: 100vh;
          background: var(--bg);
          color: var(--ink);
          font-family: Geist, Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          font-size: 14px;
          line-height: 20px;
        }
        .skillmatch-page button, .skillmatch-page input, .skillmatch-page select { font-family: inherit; }
        .skillmatch-page button:focus-visible,
        .skillmatch-page select:focus-visible,
        .skillmatch-page .resume-upload:focus-within {
          outline: 2px solid var(--ink);
          outline-offset: 2px;
        }

        .results-count, .job-salary, .details-salary, .mini-score-num, .large-score,
        .app-score-num, .application-score strong, .application-count, .job-pagination span {
          font-family: var(--mono);
          font-variant-numeric: tabular-nums;
        }

        /* HERO */
        .sm-search-section { background: var(--bg); border-bottom: 1px solid var(--line); }
        .sm-search-container { max-width: 1440px; margin: auto; padding: 48px 32px 48px; }
        .sm-hero-copy { margin-bottom: 32px; }
        .sm-hero-copy h1 {
          margin: 0 0 12px;
          font-size: clamp(32px, 4vw, 44px);
          font-weight: 500;
          line-height: 1.1;
          letter-spacing: -0.02em;
        }
        .sm-hero-copy p { max-width: 560px; margin: 0; color: var(--text-2); font-size: 16px; line-height: 24px; }

        .sm-search-box {
          max-width: 1000px;
          min-height: 64px;
          display: flex;
          align-items: center;
          padding: 8px;
          background: var(--card);
          border: 1px solid var(--line);
          border-radius: 16px;
          box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
          transition: border-color 0.15s var(--ease);
        }
        .sm-search-box:focus-within { border-color: var(--ink); }
        .sm-search-field { flex: 1; display: flex; align-items: center; gap: 12px; padding: 0 16px; }
        .sm-search-field input {
          width: 100%; border: none; outline: none; background: transparent;
          font-size: 14px; color: var(--ink);
        }
        .sm-search-field input::placeholder { color: var(--muted); }
        .search-icon, .location-icon { color: var(--muted); display: flex; }
        .search-divider { width: 1px; height: 32px; background: var(--line); }
        .sm-search-button {
          height: 48px; padding: 0 24px;
          border: none; border-radius: 8px;
          background: var(--ink); color: var(--on-ink);
          font-size: 14px; font-weight: 500;
          cursor: pointer;
          transition: background-color 0.15s var(--ease), transform 0.15s var(--ease);
        }
        .sm-search-button:hover { background: var(--ink-hover); }
        .sm-search-button:active { transform: scale(0.98); }

        /* MESSAGE */
        .sm-message {
          max-width: 1376px; margin: 16px auto 0; padding: 12px 16px;
          display: flex; align-items: center; justify-content: space-between;
          background: var(--raised); border: 1px solid var(--line); border-radius: 8px;
          color: var(--text-2); font-size: 13px;
        }
        .sm-message button {
          border: none; background: transparent; color: var(--muted);
          cursor: pointer; display: flex; padding: 4px; border-radius: 4px;
          transition: color 0.15s var(--ease);
        }
        .sm-message button:hover { color: var(--ink); }

        /* MAIN */
        .sm-main { max-width: 1440px; margin: auto; padding: 32px 32px 64px; }
        .sm-job-layout {
          display: grid;
          grid-template-columns: 240px minmax(340px, 0.9fr) minmax(420px, 1.15fr);
          gap: 24px;
          align-items: start;
        }

        /* FILTER */
        .sm-filter-sidebar { background: var(--card); border: 1px solid var(--line); border-radius: 12px; overflow: hidden; }
        .filter-header { padding: 16px 20px; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid var(--line); }
        .filter-header h3 { margin: 0; font-size: 14px; font-weight: 500; }
        .filter-header button { border: none; background: none; color: var(--muted); font-size: 13px; cursor: pointer; transition: color 0.15s var(--ease); }
        .filter-header button:hover { color: var(--ink); }
        .filter-section { padding: 16px 20px; border-bottom: 1px solid var(--line); }
        .filter-section label { display: block; margin-bottom: 8px; color: var(--muted); font-size: 12px; font-weight: 400; }
        .filter-option {
          width: 100%; display: flex; align-items: center; gap: 8px; padding: 6px 0;
          border: none; background: transparent; color: var(--text-2); font-size: 14px;
          text-align: left; cursor: pointer; transition: color 0.15s var(--ease);
        }
        .filter-option:hover { color: var(--ink); }
        .filter-option.selected { color: var(--ink); font-weight: 500; }
        .filter-radio { width: 16px; height: 16px; border: 1px solid var(--line-strong); border-radius: 50%; position: relative; flex-shrink: 0; transition: border-color 0.15s var(--ease); }
        .filter-option.selected .filter-radio { border-color: var(--ink); }
        .filter-option.selected .filter-radio::after {
          content: ""; position: absolute; width: 8px; height: 8px;
          left: 3px; top: 3px; background: var(--ink); border-radius: 50%;
        }
        .ai-sidebar-card { margin: 16px; padding: 16px; background: var(--raised); border-radius: 8px; }
        .ai-sidebar-card h4 { margin: 0 0 4px; font-size: 14px; font-weight: 500; line-height: 20px; }
        .ai-sidebar-card p { margin: 0; color: var(--text-2); font-size: 13px; line-height: 20px; }

        /* JOB LIST */
        .job-list-header { margin-bottom: 16px; display: flex; align-items: flex-end; justify-content: space-between; }
        .results-count { color: var(--muted); font-size: 12px; line-height: 16px; }
        .job-list-header h2 { margin: 4px 0 0; font-size: 24px; font-weight: 500; line-height: 28px; }
        .sort-select { padding: 8px 12px; background: var(--card); border: 1px solid var(--line); border-radius: 8px; color: var(--text-2); font-size: 13px; outline: none; }

        /* JOB CARD */
        .job-card {
          position: relative; margin-bottom: 12px; padding: 20px;
          background: var(--card); border: 1px solid var(--line); border-radius: 12px;
          cursor: pointer;
          transition: border-color 0.15s var(--ease), box-shadow 0.15s var(--ease);
        }
        .job-card:hover { border-color: var(--line-strong); }
        .job-card.selected { border-color: var(--ink); box-shadow: 0 0 0 1px var(--ink); }
        .job-card-top { display: flex; gap: 16px; }
        .company-logo, .details-logo {
          width: 40px; height: 40px; flex-shrink: 0;
          display: flex; align-items: center; justify-content: center;
          background: var(--raised); border: 1px solid var(--line); border-radius: 8px;
          color: var(--ink); font-size: 16px; font-weight: 500;
        }
        .job-card-content { flex: 1; min-width: 0; }
        .job-card-title-row { display: flex; justify-content: space-between; gap: 12px; }
        .job-card h3 { margin: 0; font-size: 16px; font-weight: 500; line-height: 24px; }
        .company-name { margin: 0; color: var(--text-2); font-size: 13px; line-height: 20px; }
        .applied-badge {
          white-space: nowrap; height: fit-content; display: inline-flex; align-items: center; gap: 6px;
          color: var(--positive); font-size: 12px; line-height: 16px;
        }
        .applied-badge::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: var(--positive); }
        .job-meta { margin-top: 12px; display: flex; align-items: center; flex-wrap: wrap; gap: 8px; color: var(--text-2); font-size: 13px; line-height: 20px; }
        .job-meta-item { display: inline-flex; align-items: center; gap: 4px; }
        .job-meta-item svg { color: var(--muted); flex-shrink: 0; }
        .meta-dot { color: var(--muted); }
        .job-salary { margin-top: 8px; color: var(--ink); font-size: 13px; line-height: 20px; }
        .job-skills { margin-top: 12px; display: flex; flex-wrap: wrap; gap: 8px; }
        .job-skills span { padding: 4px 8px; background: var(--raised); border-radius: 6px; color: var(--text-2); font-size: 12px; line-height: 16px; }

        .mini-score {
          margin-top: 16px; padding-top: 16px;
          display: flex; align-items: center; gap: 12px;
          border-top: 1px solid var(--line);
        }
        .mini-score-ring-wrap { position: relative; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; }
        .mini-score-num { position: absolute; font-size: 12px; font-weight: 500; color: var(--ink); }
        .mini-score > span { color: var(--muted); font-size: 12px; }

        .job-pagination { margin-top: 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px; color: var(--muted); font-size: 12px; }
        .job-pagination button {
          padding: 8px 16px; background: var(--card); border: 1px solid var(--line); border-radius: 8px;
          color: var(--ink); font-size: 13px; cursor: pointer;
          transition: border-color 0.15s var(--ease), background-color 0.15s var(--ease);
        }
        .job-pagination button:hover:not(:disabled) { border-color: var(--line-strong); background: var(--raised); }
        .job-pagination button:disabled { color: var(--muted); cursor: default; opacity: 0.6; }

        /* JOB DETAILS */
        .sm-job-details {
          min-height: 640px;
          position: sticky; top: 88px;
          background: var(--card); border: 1px solid var(--line); border-radius: 16px;
          overflow: hidden;
        }
        .details-inner { padding: 32px; animation: fadeIn 0.3s var(--ease); }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        .details-company { margin-bottom: 20px; display: flex; align-items: center; gap: 12px; }
        .details-company span { color: var(--text-2); font-size: 14px; }
        .details-inner > h1 { margin: 0; font-size: 28px; font-weight: 500; line-height: 32px; }
        .details-meta { margin-top: 12px; display: flex; align-items: center; flex-wrap: wrap; gap: 16px; color: var(--text-2); font-size: 14px; }
        .details-salary { margin-top: 8px; color: var(--ink); font-size: 14px; }
        .details-actions { margin-top: 24px; }
        .apply-button, .already-applied {
          width: 100%; height: 48px; border: none; border-radius: 8px;
          font-size: 14px; font-weight: 500;
          transition: background-color 0.15s var(--ease), transform 0.15s var(--ease);
        }
        .apply-button { background: var(--ink); color: var(--on-ink); cursor: pointer; }
        .apply-button:hover { background: var(--ink-hover); }
        .apply-button:active { transform: scale(0.98); }
        .already-applied { background: var(--raised); color: var(--text-2); }
        .details-divider { height: 1px; margin: 24px 0; background: var(--line); }

        /* FIT SCORE */
        .ai-match-card { padding: 20px; background: var(--raised); border-radius: 12px; }
        .ai-match-card h3, .ai-result-card h3 { margin: 0 0 4px; font-size: 16px; font-weight: 500; line-height: 24px; }
        .ai-match-card p { margin: 0 0 16px; color: var(--text-2); font-size: 14px; line-height: 20px; }
        .ai-match-card p:last-child { margin-bottom: 0; }
        .resume-upload {
          display: inline-flex; align-items: center; gap: 8px; justify-content: center;
          height: 40px; padding: 0 16px; background: var(--ink); color: var(--on-ink); border-radius: 8px;
          font-size: 13px; font-weight: 500; cursor: pointer; transition: background-color 0.15s var(--ease);
        }
        .resume-upload:hover { background: var(--ink-hover); }
        .resume-upload input { display: none; }
        .ai-match-card.processing { background: var(--raised); }
        .error-card { background: var(--raised); }
        .loading-line { height: 4px; margin: 16px 0 8px; background: var(--line); border-radius: 4px; overflow: hidden; }
        .loading-line span {
          display: block; width: 40%; height: 100%; background: var(--ink); border-radius: inherit;
          animation: loading 1.5s infinite var(--ease);
        }
        @keyframes loading { 0% { transform: translateX(-100%); } 100% { transform: translateX(300%); } }
        .ai-match-card small { color: var(--muted); font-size: 12px; }

        .ai-result-card { padding: 20px; background: var(--raised); border-radius: 12px; }
        .ai-result-header { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
        .large-score-ring-wrap { position: relative; width: 80px; height: 80px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .large-score { position: absolute; color: var(--ink); font-size: 20px; font-weight: 500; }
        .large-score span { font-size: 12px; color: var(--muted); }
        .matched-skills { margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--line); }
        .matched-title { display: block; margin-bottom: 8px; color: var(--muted); font-size: 12px; }
        .skill-list { display: flex; flex-wrap: wrap; gap: 8px; }
        .skill-list span { padding: 4px 8px; background: var(--card); border: 1px solid var(--line); border-radius: 6px; color: var(--ink); font-size: 12px; line-height: 16px; }

        /* DESCRIPTION */
        .job-description { margin-top: 32px; }
        .job-description h2 { margin: 0 0 12px; font-size: 16px; font-weight: 500; }
        .description-text { color: var(--text-2); font-size: 14px; line-height: 24px; white-space: pre-line; }

        /* EMPTY */
        .empty-state, .details-empty {
          padding: 48px 24px; background: var(--card); border: 1px dashed var(--line-strong); border-radius: 12px; text-align: center;
        }
        .empty-state h3, .details-empty h3 { margin: 12px 0 4px; font-size: 16px; font-weight: 500; }
        .empty-state p, .details-empty p { margin: 0; color: var(--muted); font-size: 14px; }
        .empty-icon {
          width: 40px; height: 40px; margin: auto;
          display: flex; align-items: center; justify-content: center;
          background: var(--raised); border-radius: 50%; color: var(--muted);
        }

        /* APPLICATIONS */
        .applications-page { max-width: 1100px; margin: auto; }
        .applications-heading { margin-bottom: 32px; display: flex; align-items: flex-end; justify-content: space-between; }
        .applications-heading h1 { margin: 0 0 4px; font-size: 32px; font-weight: 500; line-height: 36px; }
        .applications-heading p { margin: 0; color: var(--text-2); font-size: 14px; }
        .application-count {
          min-width: 96px; padding: 12px 16px; background: var(--card); border: 1px solid var(--line); border-radius: 12px;
          color: var(--ink); font-size: 24px; line-height: 28px; text-align: center;
        }
        .application-count span { display: block; margin-top: 4px; color: var(--muted); font-family: Geist, Inter, sans-serif; font-size: 12px; line-height: 16px; }
        .applications-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
        .application-card { background: var(--card); border: 1px solid var(--line); border-radius: 12px; overflow: hidden; transition: border-color 0.15s var(--ease); }
        .application-card:hover { border-color: var(--line-strong); }
        .application-card-header { padding: 20px; display: flex; justify-content: space-between; gap: 16px; border-bottom: 1px solid var(--line); }
        .application-company { color: var(--text-2); font-size: 13px; }
        .application-card h3 { margin: 4px 0 0; font-size: 16px; font-weight: 500; line-height: 24px; }
        .status { height: fit-content; padding: 4px 8px; background: var(--raised); border-radius: 6px; color: var(--text-2); font-size: 12px; line-height: 16px; text-transform: capitalize; }
        .status.completed { color: var(--positive); }
        .application-card-body { padding: 20px; }
        .application-info { display: flex; gap: 12px; color: var(--text-2); font-size: 13px; }
        .application-upload { margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--line); }
        .application-upload p { margin: 0 0 12px; color: var(--text-2); font-size: 13px; line-height: 20px; }
        .score-pending { margin-top: 20px; padding: 12px; display: flex; align-items: center; gap: 8px; background: var(--raised); border-radius: 8px; color: var(--text-2); font-size: 13px; }
        .small-loader { width: 16px; height: 16px; border: 2px solid var(--line); border-top-color: var(--ink); border-radius: 50%; animation: spin 0.8s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }
        .application-score { margin-top: 20px; padding-top: 16px; display: flex; align-items: center; gap: 16px; border-top: 1px solid var(--line); }
        .app-score-ring-wrap { position: relative; width: 48px; height: 48px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .app-score-num { position: absolute; font-size: 12px; font-weight: 500; color: var(--ink); }
        .app-score-text { flex: 1; }
        .score-label { display: block; color: var(--muted); font-size: 12px; line-height: 16px; }
        .application-score strong { display: block; margin-top: 4px; color: var(--ink); font-size: 20px; font-weight: 500; line-height: 24px; }
        .application-score button {
          padding: 8px 12px; background: var(--card); border: 1px solid var(--line); border-radius: 8px;
          color: var(--ink); font-size: 13px; cursor: pointer; transition: border-color 0.15s var(--ease), background-color 0.15s var(--ease);
        }
        .application-score button:hover { border-color: var(--line-strong); background: var(--raised); }
        .application-matched-skills { margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--line); }
        .application-matched-skills > span { display: block; margin-bottom: 8px; color: var(--muted); font-size: 12px; }
        .application-matched-skills > div { display: flex; flex-wrap: wrap; gap: 8px; }
        .application-matched-skills small { padding: 4px 8px; background: var(--raised); border-radius: 6px; color: var(--text-2); font-size: 12px; line-height: 16px; }
        .applications-empty { padding: 64px 24px; background: var(--card); border: 1px dashed var(--line-strong); border-radius: 12px; text-align: center; }
        .applications-empty h3 { margin: 16px 0 4px; font-size: 16px; font-weight: 500; }
        .applications-empty p { margin: 0; color: var(--muted); font-size: 14px; }
        .applications-empty button {
          margin-top: 16px; height: 40px; padding: 0 20px; background: var(--ink); color: var(--on-ink); border: none;
          border-radius: 8px; font-size: 13px; font-weight: 500; cursor: pointer; transition: background-color 0.15s var(--ease);
        }
        .applications-empty button:hover { background: var(--ink-hover); }

        /* RESPONSIVE */
        @media (max-width: 1150px) {
          .sm-job-layout { grid-template-columns: 200px minmax(300px, 1fr); }
          .sm-job-details { grid-column: 1 / -1; position: static; }
        }
        @media (max-width: 850px) {
          .sm-search-container, .sm-main { padding-left: 16px; padding-right: 16px; }
          .sm-search-box { flex-direction: column; padding: 8px; }
          .sm-search-field { width: 100%; min-height: 48px; }
          .search-divider { display: none; }
          .sm-search-button { width: 100%; }
          .sm-job-layout { display: block; }
          .sm-filter-sidebar { margin-bottom: 20px; }
          .sm-job-details { margin-top: 20px; }
          .applications-grid { grid-template-columns: 1fr; }
          .applications-heading { align-items: flex-start; gap: 20px; }
        }
        @media (max-width: 550px) {
          .sm-hero-copy h1 { font-size: 32px; }
          .sm-search-container { padding-top: 32px; }
          .job-card { padding: 16px; }
          .details-inner { padding: 20px; }
          .details-inner > h1 { font-size: 24px; line-height: 28px; }
          .applications-heading { flex-direction: column; }
          .applications-heading h1 { font-size: 28px; }
          .application-count { width: 100%; }
        }

        .sm-side { display: flex; flex-direction: column; gap: 16px; }
        .filters-toggle {
          display: none;
          align-items: center;
          justify-content: center;
          gap: 8px;
          height: 44px;
          background: var(--card);
          border: 1px solid var(--line);
          border-radius: 8px;
          color: var(--ink);
          font-size: 14px;
          font-weight: 500;
          cursor: pointer;
        }
        .filters-count {
          min-width: 20px;
          height: 20px;
          padding: 0 6px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: var(--ink);
          border-radius: 10px;
          color: var(--on-ink);
          font-size: 12px;
        }

        .resume-card { padding: 20px; background: var(--card); border: 1px solid var(--line); border-radius: 12px; }
        .resume-card h4 { margin: 0 0 8px; font-size: 14px; font-weight: 500; line-height: 20px; }
        .resume-card p { margin: 0 0 12px; color: var(--text-2); font-size: 13px; line-height: 20px; }
        .resume-card .resume-file { margin: 0 0 4px; color: var(--ink); font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .resume-card small { display: block; margin-bottom: 16px; color: var(--muted); font-size: 12px; }
        .resume-card .resume-upload { width: 100%; }
        .resume-upload.secondary { background: var(--card); border: 1px solid var(--line); color: var(--ink); }
        .resume-upload.secondary:hover { background: var(--raised); border-color: var(--line-strong); }

        .fit-note { margin: 4px 0 0; color: var(--text-2); font-size: 13px; line-height: 20px; }
        .skill-list.missing span { background: transparent; border-style: dashed; border-color: var(--line-strong); color: var(--text-2); }
        .skill-hint { margin: 8px 0 0; color: var(--muted); font-size: 12px; line-height: 16px; }
        .application-matched-skills .missing small { background: transparent; border: 1px dashed var(--line-strong); color: var(--text-2); }
        .status.shortlisted { color: var(--positive); }
        .status.rejected { color: var(--negative); }

        @media (max-width: 850px) {
          .sm-side { margin-bottom: 20px; }
          .sm-side .sm-filter-sidebar { margin-bottom: 0; display: none; }
          .sm-side .sm-filter-sidebar.open { display: block; }
          .filters-toggle { display: flex; }
        }
      `}</style>
    </div>
  );
};

export default ApplicantDashboard;