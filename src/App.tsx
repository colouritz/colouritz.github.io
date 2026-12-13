import { useEffect, useState } from 'react';
import {
  deleteProfile,
  ForestTheme,
  getAllProfiles,
  saveProfile,
  UserProfile,
} from './db';
import './App.css';

interface ColoringPage {
  id: string;
  title: string;
  pdfUrl: string;
}

const pdfModules = import.meta.glob('../pdf/*.pdf', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const initialPages: ColoringPage[] = Object.entries(pdfModules).map(
  ([path, url]) => {
    const fileName = path.split('/').pop() || 'Coloring Page';
    const title = fileName
      .replace(/\.pdf$/i, '')
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, (char) => char.toUpperCase());

    return {
      id: path,
      title,
      pdfUrl: url,
    };
  }
);

const AVATARS = ['🦊', '🦉', '🐻', '🦌', '🦔', '🐇', '🐸', '🍄'];

const THEMES: { id: ForestTheme; label: string; swatch: string }[] = [
  { id: 'misty-pine', label: 'Misty Pine', swatch: '#2d4c39' },
  { id: 'autumn-maple', label: 'Autumn Maple', swatch: '#8f3d23' },
  { id: 'night-owl', label: 'Night Owl', swatch: '#18242b' },
];

const ACTIVE_PROFILE_KEY = 'colouritz_active_profile_id';

export default function App() {
  const [selectedPage, setSelectedPage] = useState<ColoringPage | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // IndexedDB Profile & Theme State
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [activeProfile, setActiveProfile] = useState<UserProfile | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAvatar, setNewAvatar] = useState(AVATARS[0]);
  const [newTheme, setNewTheme] = useState<ForestTheme>('misty-pine');

  useEffect(() => {
    async function initProfiles() {
      let existing = await getAllProfiles();

      if (existing.length === 0) {
        const defaultUser: UserProfile = {
          id: 'default-explorer',
          name: 'Woodland Explorer',
          avatar: '🦊',
          theme: 'misty-pine',
          createdAt: Date.now(),
        };
        await saveProfile(defaultUser);
        existing = [defaultUser];
      }

      setProfiles(existing);

      const savedActiveId = localStorage.getItem(ACTIVE_PROFILE_KEY);
      const found =
        existing.find((p) => p.id === savedActiveId) || existing[0];
      setActiveProfile(found);
    }

    initProfiles();
  }, []);

  // Apply the active profile's theme to the entire document
  useEffect(() => {
    const currentTheme = activeProfile?.theme || 'misty-pine';
    document.documentElement.setAttribute('data-theme', currentTheme);
  }, [activeProfile]);

  async function handleSelectProfile(profile: UserProfile) {
    setActiveProfile(profile);
    localStorage.setItem(ACTIVE_PROFILE_KEY, profile.id);
    setShowProfileModal(false);
  }

  async function handleThemeChange(theme: ForestTheme) {
    if (!activeProfile) return;
    const updated: UserProfile = { ...activeProfile, theme };
    await saveProfile(updated);
    setActiveProfile(updated);
    setProfiles((prev) =>
      prev.map((p) => (p.id === updated.id ? updated : p))
    );
  }

  async function handleCreateProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;

    const created: UserProfile = {
      id: `user-${Date.now()}`,
      name: newName.trim(),
      avatar: newAvatar,
      theme: newTheme,
      createdAt: Date.now(),
    };

    await saveProfile(created);
    const updatedList = [...profiles, created];
    setProfiles(updatedList);
    setActiveProfile(created);
    localStorage.setItem(ACTIVE_PROFILE_KEY, created.id);

    setNewName('');
    setNewAvatar(AVATARS[0]);
    setNewTheme('misty-pine');
    setShowProfileModal(false);
  }

  async function handleDeleteProfile(id: string) {
    if (profiles.length <= 1) return;
    await deleteProfile(id);
    const remaining = profiles.filter((p) => p.id !== id);
    setProfiles(remaining);

    if (activeProfile?.id === id) {
      setActiveProfile(remaining[0]);
      localStorage.setItem(ACTIVE_PROFILE_KEY, remaining[0].id);
    }
  }

  function handlePrint(pdfUrl: string) {
    const printWindow = window.open(pdfUrl, '_blank');
    if (printWindow) {
      printWindow.addEventListener('load', () => {
        printWindow.focus();
        printWindow.print();
      });
    }
  }

  const filteredPages = initialPages.filter((page) =>
    page.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="app-wrapper">
      <header className="hero-header">
        <div className="top-bar">
          <div className="theme-switcher">
            {THEMES.map((t) => (
              <button
                key={t.id}
                className={`theme-pill ${
                  activeProfile?.theme === t.id ? 'active' : ''
                }`}
                onClick={() => handleThemeChange(t.id)}
                title={`Switch to ${t.label}`}
              >
                <span
                  className="theme-dot"
                  style={{ backgroundColor: t.swatch }}
                />
                {t.label}
              </button>
            ))}
          </div>

          {activeProfile && (
            <button
              className="profile-trigger"
              onClick={() => setShowProfileModal(true)}
            >
              <span className="profile-avatar">{activeProfile.avatar}</span>
              <span className="profile-name">{activeProfile.name}</span>
              <span className="profile-caret">▾</span>
            </button>
          )}
        </div>

        <div className="brand-badge">🌿 Printable Coloring Studio</div>
        <h1>ColourItz</h1>
        <p>
          Welcome back,{' '}
          <strong>{activeProfile?.name || 'Woodland Explorer'}</strong>! Pick a
          sheet and print it for free.
        </p>

        <div className="search-bar">
          <input
            type="text"
            placeholder="Search coloring pages (e.g., forest, home)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </header>

      <main className="gallery-container">
        {filteredPages.length === 0 && (
          <p className="status-msg">
            No coloring pages found. Upload a <code>.pdf</code> to your{' '}
            <code>pdf/</code> folder!
          </p>
        )}

        <div className="card-grid">
          {filteredPages.map((page) => (
            <article key={page.id} className="coloring-card">
              <div className="pdf-thumbnail">
                <iframe
                  src={`${page.pdfUrl}#toolbar=0&navpanes=0&scrollbar=0`}
                  title={page.title}
                  tabIndex={-1}
                />
                <div
                  className="thumbnail-overlay"
                  onClick={() => setSelectedPage(page)}
                >
                  <span>Click to Preview</span>
                </div>
              </div>

              <div className="card-footer">
                <h2>{page.title}</h2>
                <div className="card-actions">
                  <button
                    className="btn btn-secondary"
                    onClick={() => setSelectedPage(page)}
                  >
                    Open
                  </button>
                  <button
                    className="btn btn-primary"
                    onClick={() => handlePrint(page.pdfUrl)}
                  >
                    Print
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </main>

      {/* PDF Preview Modal */}
      {selectedPage && (
        <div className="modal-backdrop" onClick={() => setSelectedPage(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{selectedPage.title}</h2>
              <div className="modal-buttons">
                <a
                  href={selectedPage.pdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-secondary"
                >
                  Open Full Tab
                </a>
                <button
                  className="btn btn-primary"
                  onClick={() => handlePrint(selectedPage.pdfUrl)}
                >
                  Print PDF
                </button>
                <button
                  className="btn btn-close"
                  onClick={() => setSelectedPage(null)}
                >
                  ✕
                </button>
              </div>
            </div>

            <iframe
              className="modal-pdf-viewer"
              src={selectedPage.pdfUrl}
              title={selectedPage.title}
            />
          </div>
        </div>
      )}

      {/* Local Profile Switcher Modal */}
      {showProfileModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowProfileModal(false)}
        >
          <div
            className="profile-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2>Local Profiles</h2>
              <button
                className="btn btn-close"
                onClick={() => setShowProfileModal(false)}
              >
                ✕
              </button>
            </div>

            <div className="profile-modal-body">
              <p className="profile-subtitle">
                Switch accounts or create a new profile saved on this device.
              </p>

              <div className="profile-list">
                {profiles.map((profile) => (
                  <div
                    key={profile.id}
                    className={`profile-row ${
                      activeProfile?.id === profile.id ? 'selected' : ''
                    }`}
                  >
                    <button
                      className="profile-select-btn"
                      onClick={() => handleSelectProfile(profile)}
                    >
                      <span className="row-avatar">{profile.avatar}</span>
                      <div className="row-info">
                        <strong>{profile.name}</strong>
                        <small>
                          Theme:{' '}
                          {THEMES.find((t) => t.id === profile.theme)?.label}
                        </small>
                      </div>
                    </button>

                    {profiles.length > 1 && (
                      <button
                        className="delete-profile-btn"
                        onClick={() => handleDeleteProfile(profile.id)}
                        title="Delete profile"
                      >
                        🗑️
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <form className="new-profile-form" onSubmit={handleCreateProfile}>
                <h3>Create New Profile</h3>

                <input
                  type="text"
                  placeholder="Enter name (e.g., Maya)"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  maxLength={24}
                  required
                />

                <label className="picker-label">Choose Animal Avatar:</label>
                <div className="avatar-grid">
                  {AVATARS.map((av) => (
                    <button
                      type="button"
                      key={av}
                      className={`avatar-option ${
                        newAvatar === av ? 'picked' : ''
                      }`}
                      onClick={() => setNewAvatar(av)}
                    >
                      {av}
                    </button>
                  ))}
                </div>

                <label className="picker-label">
                  Choose Default Forest Theme:
                </label>
                <div className="theme-select-grid">
                  {THEMES.map((t) => (
                    <button
                      type="button"
                      key={t.id}
                      className={`theme-option ${
                        newTheme === t.id ? 'picked' : ''
                      }`}
                      onClick={() => setNewTheme(t.id)}
                    >
                      <span
                        className="theme-dot"
                        style={{ backgroundColor: t.swatch }}
                      />
                      {t.label}
                    </button>
                  ))}
                </div>

                <button type="submit" className="btn btn-primary create-btn">
                  Save &amp; Switch Profile
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
