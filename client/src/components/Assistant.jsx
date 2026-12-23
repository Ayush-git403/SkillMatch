import { useEffect, useRef, useState } from "react";
import api from "../api/axios";

const STORAGE_KEY = "skillmatch-assistant";

const SUGGESTIONS = [
  "Which open jobs fit me best?",
  "What are the strongest parts of my resume?",
  "Which skills should I learn for backend roles?",
  "Find remote roles that match my skills",
];

const loadMessages = () => {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const renderText = (content) => {
  const blocks = [];
  let list = [];

  const flush = () => {
    if (list.length) {
      blocks.push(
        <ul key={`list-${blocks.length}`}>
          {list.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>,
      );
      list = [];
    }
  };

  content.split("\n").forEach((line) => {
    const text = line.trim();
    if (!text) {
      flush();
    } else if (text.startsWith("- ")) {
      list.push(text.slice(2));
    } else {
      flush();
      blocks.push(<p key={`p-${blocks.length}`}>{text}</p>);
    }
  });
  flush();

  return blocks;
};

const Assistant = ({ hasResume, resumeLoaded, onOpenJob, onGoToJobs }) => {
  const [messages, setMessages] = useState(loadMessages);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-30)));
    } catch {
      return;
    }
  }, [messages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading]);

  const send = async (text) => {
    const message = text.trim();
    if (!message || loading) return;

    const history = messages
      .filter((item) => !item.error)
      .slice(-6)
      .map(({ role, content }) => ({ role, content }));

    setMessages((current) => [...current, { role: "user", content: message }]);
    setInput("");
    setLoading(true);

    try {
      const response = await api.post("/assistant/chat", { message, history });
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: response.data.reply,
          jobs: response.data.jobs || [],
          sources: response.data.sources || [],
        },
      ]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content:
            error?.response?.data?.message ||
            "The assistant could not answer right now",
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const clearChat = () => {
    setMessages([]);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      return;
    }
  };

  if (!resumeLoaded) return null;

  return (
    <section className="assistant">
      <div className="assistant-head">
        <div>
          <h1>Career assistant</h1>
          <p>Ask about your resume and the open roles</p>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={clearChat}
          >
            New chat
          </button>
        )}
      </div>

      {!hasResume ? (
        <div className="assistant-empty">
          <h3>Save your resume first</h3>
          <p>
            The assistant answers from your saved resume and the current job
            listings
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onGoToJobs}
          >
            Go to Find jobs
          </button>
        </div>
      ) : (
        <>
          <div className="assistant-thread">
            {messages.length === 0 && (
              <div className="assistant-suggestions">
                <p>Try one of these</p>
                <div>
                  {SUGGESTIONS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => send(item)}
                      disabled={loading}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((item, index) => (
              <div
                key={index}
                className={
                  item.role === "user"
                    ? "assistant-msg user"
                    : item.error
                      ? "assistant-msg bot error"
                      : "assistant-msg bot"
                }
              >
                {renderText(item.content)}

                {item.jobs?.length > 0 && (
                  <div className="assistant-jobs">
                    {item.jobs.map((job) => (
                      <button
                        key={job.id}
                        type="button"
                        onClick={() => onOpenJob(job.id)}
                      >
                        <span>
                          <strong>{job.title}</strong>
                          <small>
                            {[job.location, job.job_type]
                              .filter(Boolean)
                              .join(" · ")}
                          </small>
                        </span>
                        {job.match_score != null && (
                          <em>{job.match_score}%</em>
                        )}
                      </button>
                    ))}
                  </div>
                )}

                {item.sources?.length > 0 && (
                  <details className="assistant-sources">
                    <summary>From your resume</summary>
                    {item.sources.map((source, sourceIndex) => (
                      <blockquote key={sourceIndex}>
                        <small>{source.section || "Resume"}</small>
                        {source.text}
                      </blockquote>
                    ))}
                  </details>
                )}
              </div>
            ))}

            {loading && (
              <div className="assistant-msg bot">
                <span className="assistant-typing" aria-label="Thinking">
                  <i />
                  <i />
                  <i />
                </span>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            className="assistant-input"
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
          >
            <textarea
              rows={1}
              maxLength={500}
              placeholder="Ask a question"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(input);
                }
              }}
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading || !input.trim()}
            >
              Send
            </button>
          </form>
          <p className="assistant-note">
            AI answers can be wrong. Check details before you rely on them.
          </p>
        </>
      )}

      <style>{`
        .assistant { max-width: 760px; margin: 0 auto; }
        .assistant-head { margin-bottom: 24px; display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; }
        .assistant-head h1 { margin: 0 0 4px; font-size: 32px; font-weight: 500; line-height: 36px; }
        .assistant-head p { margin: 0; color: var(--text-2); font-size: 14px; }
        .assistant-empty { padding: 48px 24px; background: var(--card); border: 1px dashed var(--line-strong); border-radius: 12px; text-align: center; }
        .assistant-empty h3 { margin: 0 0 4px; font-size: 16px; font-weight: 500; }
        .assistant-empty p { margin: 0 0 20px; color: var(--muted); font-size: 14px; }
        .assistant-thread { min-height: 320px; padding: 24px; display: flex; flex-direction: column; gap: 16px; background: var(--card); border: 1px solid var(--line); border-radius: 16px; }
        .assistant-suggestions p { margin: 0 0 12px; color: var(--muted); font-size: 13px; }
        .assistant-suggestions div { display: flex; flex-wrap: wrap; gap: 8px; }
        .assistant-suggestions button { padding: 8px 12px; background: var(--bg); border: 1px solid var(--line); border-radius: 8px; color: var(--ink); font-family: inherit; font-size: 13px; cursor: pointer; transition: border-color 0.15s var(--ease); }
        .assistant-suggestions button:hover:not(:disabled) { border-color: var(--ink); }
        .assistant-msg { max-width: 88%; font-size: 14px; line-height: 22px; }
        .assistant-msg p { margin: 0 0 8px; }
        .assistant-msg p:last-child { margin-bottom: 0; }
        .assistant-msg ul { margin: 0 0 8px; padding-left: 20px; }
        .assistant-msg.user { align-self: flex-end; padding: 10px 16px; background: var(--raised); border-radius: 12px; }
        .assistant-msg.bot { align-self: flex-start; }
        .assistant-msg.error { color: var(--negative); }
        .assistant-jobs { margin-top: 12px; display: flex; flex-direction: column; gap: 8px; }
        .assistant-jobs button { padding: 12px 16px; display: flex; align-items: center; justify-content: space-between; gap: 16px; background: var(--bg); border: 1px solid var(--line); border-radius: 8px; color: var(--ink); font-family: inherit; text-align: left; cursor: pointer; transition: border-color 0.15s var(--ease); }
        .assistant-jobs button:hover { border-color: var(--ink); }
        .assistant-jobs strong { display: block; font-size: 14px; font-weight: 500; }
        .assistant-jobs small { color: var(--muted); font-size: 12px; }
        .assistant-jobs em { font-family: var(--mono); font-variant-numeric: tabular-nums; font-size: 13px; font-style: normal; color: var(--text-2); }
        .assistant-sources { margin-top: 12px; }
        .assistant-sources summary { color: var(--muted); font-size: 12px; cursor: pointer; }
        .assistant-sources blockquote { margin: 8px 0 0; padding-left: 12px; border-left: 2px solid var(--line-strong); color: var(--text-2); font-size: 13px; line-height: 20px; }
        .assistant-sources small { display: block; color: var(--muted); font-size: 12px; }
        .assistant-typing { display: inline-flex; gap: 4px; padding: 8px 0; }
        .assistant-typing i { width: 6px; height: 6px; background: var(--muted); border-radius: 50%; animation: assistantDot 1.2s infinite var(--ease); }
        .assistant-typing i:nth-child(2) { animation-delay: 0.15s; }
        .assistant-typing i:nth-child(3) { animation-delay: 0.3s; }
        @keyframes assistantDot { 0%, 80%, 100% { opacity: 0.3; } 40% { opacity: 1; } }
        .assistant-input { margin-top: 16px; display: flex; gap: 12px; align-items: flex-end; }
        .assistant-input textarea { flex: 1; min-height: 44px; max-height: 120px; padding: 12px 16px; background: var(--card); border: 1px solid var(--line-strong); border-radius: 8px; color: var(--ink); font-family: inherit; font-size: 14px; line-height: 20px; resize: none; outline: none; transition: border-color 0.15s var(--ease); }
        .assistant-input textarea:focus { border-color: var(--ink); box-shadow: 0 0 0 1px var(--ink); }
        .assistant-input .btn { height: 44px; }
        .assistant-note { margin: 12px 0 0; color: var(--muted); font-size: 12px; text-align: center; }
        @media (max-width: 550px) {
          .assistant-head { flex-direction: column; align-items: flex-start; }
          .assistant-head h1 { font-size: 28px; }
          .assistant-thread { padding: 16px; }
          .assistant-msg { max-width: 100%; }
        }
      `}</style>
    </section>
  );
};

export default Assistant;