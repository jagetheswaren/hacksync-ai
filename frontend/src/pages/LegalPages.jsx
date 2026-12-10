import { Link } from 'react-router-dom';

export function PrivacyPolicy() {
  return (
    <div className="container animate-up" style={{ maxWidth: 820 }}>
      <p className="cap">Legal · Privacy Policy</p>
      <h1 style={{ fontSize: 'clamp(34px, 5vw, 52px)', margin: '8px 0 20px' }}>Privacy Policy</h1>
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16, lineHeight: 1.7 }}>
        <p style={{ margin: 0 }}>
          <strong>Effective Date:</strong> December 2026. HackSync AI collects only the information needed to run hackathon collaboration: your name, email address, skills, team memberships, tasks, chat messages, uploaded files, and project submissions.
        </p>
        <div>
          <h2 style={{ fontSize: 18, marginBottom: 6 }}>1. Essential Session Cookies</h2>
          <p style={{ margin: 0, color: 'var(--ink-soft)' }}>
            We use a single essential <code>HttpOnly</code> authentication cookie (<code>token</code>) to keep you signed in securely. We do not use third-party advertising or tracking cookies.
          </p>
        </div>
        <div>
          <h2 style={{ fontSize: 18, marginBottom: 6 }}>2. Third-Party Processors</h2>
          <p style={{ margin: 0, color: 'var(--ink-soft)' }}>
            When enabled, HackSync AI uses MongoDB Atlas (database), Cloudinary (file storage), LiveKit (real-time audio/video), Resend (transactional email), and Google Gemini (AI tools—prompts are never used to train models on your private workspace unless explicitly submitted).
          </p>
        </div>
        <div>
          <h2 style={{ fontSize: 18, marginBottom: 6 }}>3. Your Rights (DPDP Act &amp; GDPR)</h2>
          <p style={{ margin: 0, color: 'var(--ink-soft)' }}>
            You can export your data anytime via <code>GET /api/users/me/export</code> or permanently delete your account and associated assets from your <Link to="/profile" className="lk">Profile</Link>.
          </p>
        </div>
      </div>
    </div>
  );
}

export function TermsOfService() {
  return (
    <div className="container animate-up" style={{ maxWidth: 820 }}>
      <p className="cap">Legal · Terms of Service</p>
      <h1 style={{ fontSize: 'clamp(34px, 5vw, 52px)', margin: '8px 0 20px' }}>Terms of Service</h1>
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16, lineHeight: 1.7 }}>
        <p style={{ margin: 0 }}>
          By creating an account on HackSync AI, you agree to use the platform respectfully for hackathon collaboration and event participation.
        </p>
        <div>
          <h2 style={{ fontSize: 18, marginBottom: 6 }}>1. Acceptable Use</h2>
          <p style={{ margin: 0, color: 'var(--ink-soft)' }}>
            Harassment, spam, unauthorized scraping, or uploading malicious files is prohibited. Organizers may suspend accounts or remove abusive content reported by participants.
          </p>
        </div>
        <div>
          <h2 style={{ fontSize: 18, marginBottom: 6 }}>2. AI &amp; Submissions</h2>
          <p style={{ margin: 0, color: 'var(--ink-soft)' }}>
            AI-generated task plans, reviews, and code feedback are advisory. Teams remain responsible for their submitted hackathon projects and code licensing.
          </p>
        </div>
      </div>
    </div>
  );
}
