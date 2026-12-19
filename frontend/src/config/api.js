const FALLBACK_RENDER_BACKEND = 'https://vefold-profile-card.onrender.com';

const configured = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

function resolveApiBase() {
  if (configured) return configured;

  if (import.meta.env.PROD && typeof window !== 'undefined') {
    const host = window.location.hostname;
    const isLocal = host === 'localhost' || host === '127.0.0.1';
    const isRenderSameOrigin = host.endsWith('.onrender.com');
    if (!isLocal && !isRenderSameOrigin) {
      return FALLBACK_RENDER_BACKEND;
    }
  }

  return '';
}

export const API_BASE = resolveApiBase();

export function apiUrl(path) {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE}${normalized}`;
}
