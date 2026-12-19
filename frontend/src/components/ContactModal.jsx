import { useState } from 'react';

export function ContactModal({ open, onClose, recipientName }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState({ state: 'idle', text: '' });

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus({ state: 'sending', text: '' });

    try {
      const apiBase = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
      const res = await fetch(`${apiBase}/api/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, message }),
      });
      const data = await res.json();

      if (!res.ok) {
        const msg = Array.isArray(data?.details) ? data.details[0] : data?.error || 'Could not send message.';
        setStatus({ state: 'error', text: msg });
        return;
      }

      setStatus({ state: 'sent', text: 'Message delivered.' });
      setName('');
      setEmail('');
      setMessage('');
      setTimeout(() => {
        setStatus({ state: 'idle', text: '' });
        onClose();
      }, 1200);
    } catch {
      setStatus({ state: 'error', text: 'Network error. Please try again.' });
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={`Message ${recipientName}`} onClick={onClose}>
      <div className="modal-sheet glass-surface" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title">Send a Message</h2>
            <p className="modal-subtitle">Direct to {recipientName}</p>
          </div>
          <button type="button" className="icon-circle-btn" onClick={onClose} aria-label="Close">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          <label className="field">
            <span>Name</span>
            <input
              type="text"
              required
              minLength={2}
              maxLength={80}
              placeholder="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>

          <label className="field">
            <span>Email</span>
            <input
              type="email"
              required
              maxLength={120}
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>

          <label className="field">
            <span>Message</span>
            <textarea
              required
              rows={3}
              minLength={5}
              maxLength={1200}
              placeholder="Let's build something together..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </label>

          {status.text && (
            <p className={`form-status ${status.state === 'error' ? 'is-error' : 'is-success'}`}>
              {status.text}
            </p>
          )}

          <button type="submit" className="ios-primary-btn" disabled={status.state === 'sending'}>
            {status.state === 'sending' ? 'Sending…' : 'Send Message'}
          </button>
        </form>
      </div>
    </div>
  );
}
