import { forwardRef, useImperativeHandle, useRef, useState } from 'react';

function FlipIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12a9 9 0 0 1 15.5-6.3L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-15.5 6.3L3 16" />
      <path d="M3 21v-5h5" />
    </svg>
  );
}

function CopyIcon({ copied }) {
  if (copied) {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 6 9 17l-5-5" />
      </svg>
    );
  }
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function smoother(edge0, edge1, x) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export const ProfileCard = forwardRef(function ProfileCard(
  { profile, onFlip, onOpenContact },
  ref
) {
  const cardInnerRef = useRef(null);
  const frontFaceRef = useRef(null);
  const backFaceRef = useRef(null);
  const [copiedField, setCopiedField] = useState(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useImperativeHandle(ref, () => ({
    updateTransform(progress, manualDeg) {
      const inner = cardInnerRef.current;
      if (!inner) return;

      const flipT = smoother(0.28, 0.68, progress);
      const totalDeg = flipT * 180 + manualDeg;
      const midLift = Math.sin(flipT * Math.PI);
      const scale = 1 + midLift * 0.04;

      inner.style.transform = `rotateY(${totalDeg.toFixed(2)}deg) scale(${scale.toFixed(4)})`;

      // Toggle pointer-events cleanly based on which face is currently facing viewer
      const rad = (totalDeg * Math.PI) / 180;
      const frontFacing = Math.cos(rad) >= 0;
      if (frontFaceRef.current && backFaceRef.current) {
        frontFaceRef.current.style.pointerEvents = frontFacing ? 'auto' : 'none';
        backFaceRef.current.style.pointerEvents = frontFacing ? 'none' : 'auto';
      }
    },
  }));

  const handleCopy = async (field, value) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField((cur) => (cur === field ? null : cur)), 1500);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const skills = (profile?.skills || []).slice(0, 3);
  const experience = profile?.experience || [];
  const links = profile?.links || {};
  const cleanPhone = String(links.phone || '').replace(/[^\d+]/g, '');

  return (
    <div className="card-perspective">
      <div className="card-inner" ref={cardInnerRef}>
        {/* FRONT FACE: Name, Role & 3 Technical Skills */}
        <article className="card-face card-face-front glass-surface" ref={frontFaceRef}>
          <div className="card-top-row">
            <span className="status-pill">{profile.status}</span>
            <button
              type="button"
              className="icon-circle-btn"
              onClick={onFlip}
              title="Flip card"
              aria-label="Flip card to contact details"
            >
              <FlipIcon />
            </button>
          </div>

          <div className="identity-block">
            <div className="avatar-ring">
              {profile.avatar && !avatarFailed ? (
                <img
                  src={profile.avatar}
                  alt={profile.name}
                  className="avatar-img"
                  onError={() => setAvatarFailed(true)}
                />
              ) : (
                <span aria-hidden="true">{profile.initials}</span>
              )}
            </div>
            <h1 className="profile-name">{profile.name}</h1>
            <p className="profile-role">{profile.role}</p>
          </div>

          {experience.length > 0 && (
            <div className="experience-section">
              <p className="section-label">Experience</p>
              <ul className="skills-list">
                {experience.map((exp) => (
                  <li key={`${exp.company}-${exp.role}`} className="skill-row">
                    <span className="skill-name">{exp.company}</span>
                    <span className="skill-sub">{exp.role}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="skills-section">
            <p className="section-label">Core Stack</p>
            <ul className="skills-list">
              {skills.map((skill) => (
                <li key={skill.name} className="skill-row">
                  <span className="skill-name">{skill.name}</span>
                  <span className="skill-sub">{skill.level}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="card-footer-hint">
            <span>Scroll to fly &amp; flip</span>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 5v14M19 12l-7 7-7-7" />
            </svg>
          </div>
        </article>

        {/* BACK FACE: GitHub, LinkedIn, Email, Phone + vCard & Message */}
        <article className="card-face card-face-back glass-surface" ref={backFaceRef}>
          <div className="card-top-row">
            <span className="section-label-pill">Contact &amp; Links</span>
            <button
              type="button"
              className="icon-circle-btn"
              onClick={onFlip}
              title="Flip back"
              aria-label="Flip back to profile summary"
            >
              <FlipIcon />
            </button>
          </div>

          <p className="back-bio">{profile.bio}</p>

          <div className="contact-list">
            <a
              className="contact-row"
              href={links.github}
              target="_blank"
              rel="noreferrer"
            >
              <span className="contact-icon" aria-hidden="true">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 .5A11.5 11.5 0 0 0 .5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56v-2.02c-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.76 0c2.2-1.49 3.16-1.18 3.16-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.38-5.26 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12 11.5 11.5 0 0 0 12 .5z" />
                </svg>
              </span>
              <span className="contact-text">
                <strong>GitHub</strong>
                <small>{String(links.github || '').replace(/^https?:\/\//, '')}</small>
              </span>
              <span className="row-chevron" aria-hidden="true">↗</span>
            </a>

            <a
              className="contact-row"
              href={links.linkedin}
              target="_blank"
              rel="noreferrer"
            >
              <span className="contact-icon" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M4.98 3.5a2.49 2.49 0 1 1 0 4.98 2.49 2.49 0 0 1 0-4.98zM3 9h4v12H3V9zm7 0h3.8v1.64h.05c.53-1 1.82-2.06 3.75-2.06 4.01 0 4.75 2.64 4.75 6.07V21h-4v-5.63c0-1.34-.03-3.07-1.87-3.07-1.88 0-2.16 1.46-2.16 2.97V21h-4V9z" />
                </svg>
              </span>
              <span className="contact-text">
                <strong>LinkedIn</strong>
                <small>{String(links.linkedin || '').replace(/^https?:\/\/(www\.)?/, '')}</small>
              </span>
              <span className="row-chevron" aria-hidden="true">↗</span>
            </a>

            <div className="contact-row-group">
              <a className="contact-row has-action" href={`mailto:${links.email}`}>
                <span className="contact-icon" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="4" width="20" height="16" rx="2" />
                    <path d="m22 7-10 6L2 7" />
                  </svg>
                </span>
                <span className="contact-text">
                  <strong>Email</strong>
                  <small>{links.email}</small>
                </span>
              </a>
              <button
                type="button"
                className="copy-mini-btn"
                onClick={() => handleCopy('email', links.email)}
                aria-label="Copy email address"
                title="Copy email"
              >
                <CopyIcon copied={copiedField === 'email'} />
              </button>
            </div>

            <div className="contact-row-group">
              <a className="contact-row has-action" href={`tel:${cleanPhone}`}>
                <span className="contact-icon" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                </span>
                <span className="contact-text">
                  <strong>Phone</strong>
                  <small>{links.phone}</small>
                </span>
              </a>
              <button
                type="button"
                className="copy-mini-btn"
                onClick={() => handleCopy('phone', links.phone)}
                aria-label="Copy phone number"
                title="Copy phone"
              >
                <CopyIcon copied={copiedField === 'phone'} />
              </button>
            </div>
          </div>

          <div className="back-actions">
            <a
              className="ios-secondary-btn"
              href={`${(import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '')}/api/profile/vcard`}
              download
            >
              Save vCard
            </a>
            <button type="button" className="ios-primary-btn" onClick={onOpenContact}>
              Message
            </button>
          </div>
        </article>
      </div>
    </div>
  );
});
