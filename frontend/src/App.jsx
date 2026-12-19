import { useCallback, useEffect, useRef, useState } from 'react';
import { FlightCanvas } from './components/FlightCanvas';
import { ProfileCard } from './components/ProfileCard';
import { ThemeToggle } from './components/ThemeToggle';
import { ContactModal } from './components/ContactModal';
import { useTheme } from './hooks/useTheme';
import { useFlightScroll } from './hooks/useFlightScroll';

const DEFAULT_PROFILE = {
  name: 'Ayush Thakur',
  initials: 'AT',
  avatar: '/avatar.jpg',
  role: 'Backend, GenAI & Frontend Engineer',
  status: 'Open to Opportunities',
  bio: 'Intern at Hillix building scalable backend systems, Generative AI workflows, and fluid React frontends.',
  experience: [
    {
      company: 'Hillix',
      role: 'Intern',
    },
  ],
  skills: [
    { name: 'Backend Engineering', level: 'Node.js · Express · APIs' },
    { name: 'Generative AI', level: 'LLMs · RAG · AI Agents' },
    { name: 'Frontend Development', level: 'React.js · WebGL · UI' },
  ],
  links: {
    github: 'https://github.com/ayushthakur4',
    linkedin: 'https://www.linkedin.com/in/thakurayush4/',
    email: 'thakurayush9550@gmail.com',
    phone: '+91 78075 75400',
  },
};

export function App() {
  const { theme, toggleTheme } = useTheme();
  const [profile, setProfile] = useState(DEFAULT_PROFILE);
  const [sceneReady, setSceneReady] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);

  const canvasRef = useRef(null);
  const cardRef = useRef(null);

  useEffect(() => {
    let active = true;
    const apiBase = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
    fetch(`${apiBase}/api/profile`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.name) {
          setProfile(data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleFrame = useCallback(({ progress, velocity, manualDeg }) => {
    canvasRef.current?.renderFrame(progress, velocity);
    cardRef.current?.updateTransform(progress, manualDeg);
  }, []);

  const { triggerManualFlip } = useFlightScroll(handleFrame);

  return (
    <div className="app-shell">
      <FlightCanvas ref={canvasRef} theme={theme} onReady={() => setSceneReady(true)} />

      <div className={`loader ${sceneReady ? 'is-hidden' : ''}`} aria-hidden="true">
        <div className="loader-ring" />
      </div>

      <header className="floating-controls">
        <ThemeToggle theme={theme} onToggle={toggleTheme} />
      </header>

      <main className="card-stage">
        <ProfileCard
          ref={cardRef}
          profile={profile}
          onFlip={triggerManualFlip}
          onOpenContact={() => setContactOpen(true)}
        />
      </main>

      <ContactModal
        open={contactOpen}
        onClose={() => setContactOpen(false)}
        recipientName={profile.name}
      />

      <div className="scroll-track" aria-hidden="true" />
    </div>
  );
}

export default App;
