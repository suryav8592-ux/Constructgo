import { useState } from "react";
import { submitReport } from "../services/adminApi";

function ReportIssue({ profile, onCancel, onSubmitted }) {
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await submitReport({ subject, description });
      setSubmitted(true);
    } catch (requestError) {
      setError(requestError.message || "Could not submit your report.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="report-page">
      <div className="report-card">
        <span className="eyebrow">CONSTRUCTGO / TRUST & SUPPORT</span>
        <h1>Tell us what happened.</h1>
        <p>Your report will be reviewed by the platform superuser. You are submitting as <strong>{profile?.username}</strong>.</p>
        {submitted ? (
          <div className="report-submitted" role="status">
            <strong>Your report has been sent.</strong>
            <p>The platform team can now review and update its status.</p>
            <button className="button button-primary" type="button" onClick={onSubmitted}>Back to ConstructGo</button>
          </div>
        ) : (
        <form onSubmit={handleSubmit}>
          <label htmlFor="report-subject">Subject</label>
          <input id="report-subject" maxLength="160" value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Briefly describe the issue" required />
          <label htmlFor="report-description">Details</label>
          <textarea id="report-description" rows="6" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Include relevant details to help us investigate" required />
          {error && <p className="workflow-alert workflow-error" role="alert">{error}</p>}
          <div className="report-form-actions">
            <button className="button button-outline" type="button" onClick={onCancel}>Cancel</button>
            <button className="button button-primary" type="submit" disabled={submitting}>{submitting ? "Sending…" : "Submit report"}</button>
          </div>
        </form>
        )}
      </div>
    </section>
  );
}

export default ReportIssue;
