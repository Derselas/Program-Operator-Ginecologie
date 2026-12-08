import React from 'react';
import {
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  HeartPulse,
  LogOut,
  Settings,
  Stethoscope,
  Users,
} from 'lucide-react';
import { AuthorizedUser } from '../types';
import { isEmulatorMode } from '../firebase';
import { isDemoPreviewMode } from '../demoStore';

export type ActiveTab =
  | 'schedule'
  | 'consultations'
  | 'doctors'
  | 'catalog'
  | 'settings'
  | 'users';

interface HeaderProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  staffProfile: AuthorizedUser;
  onLogout: () => Promise<void>;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  staffProfile,
  onLogout,
}) => {
  return (
    <header className="app-header no-print">
      <div className="app-header-inner">
        <div className="brand-group">
          <div className="brand-mark">
            <HeartPulse size={20} />
          </div>
          <div>
            <h1 className="brand-title">Program operator – Obstetrică și Ginecologie</h1>
            <div className="brand-subtitle">
              <span>Bloc Operator & Consultații</span>
              {isDemoPreviewMode ? (
                <span className="badge badge-warning">Preview Demo (Date fictive)</span>
              ) : isEmulatorMode ? (
                <span className="badge badge-warning">Mod local (Emulator)</span>
              ) : null}
            </div>
          </div>
        </div>

        <nav className="nav-tabs" aria-label="Navigare principală">
          <button
            type="button"
            id="nav-consultations"
            className={`nav-tab ${activeTab === 'consultations' ? 'active' : ''}`}
            onClick={() => onSelectTab('consultations')}
          >
            <CalendarCheck2 size={16} />
            Caiet consultații
          </button>
          <button
            type="button"
            id="nav-schedule"
            className={`nav-tab ${activeTab === 'schedule' ? 'active' : ''}`}
            onClick={() => onSelectTab('schedule')}
          >
            <CalendarDays size={16} />
            Caiet operații
          </button>
          <button
            type="button"
            id="nav-doctors"
            className={`nav-tab ${activeTab === 'doctors' ? 'active' : ''}`}
            onClick={() => onSelectTab('doctors')}
          >
            <Stethoscope size={16} />
            Medici
          </button>
          <button
            type="button"
            id="nav-catalog"
            className={`nav-tab ${activeTab === 'catalog' ? 'active' : ''}`}
            onClick={() => onSelectTab('catalog')}
          >
            <BookOpen size={16} />
            Catalog operații
          </button>
          <button
            type="button"
            id="nav-settings"
            className={`nav-tab ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => onSelectTab('settings')}
          >
            <Settings size={16} />
            Setări și notificări
          </button>
          {staffProfile.role === 'admin' && (
            <button
              type="button"
              id="nav-users"
              className={`nav-tab ${activeTab === 'users' ? 'active' : ''}`}
              onClick={() => onSelectTab('users')}
            >
              <Users size={16} />
              Utilizatori
            </button>
          )}
        </nav>

        <div className="user-menu">
          <div className="user-info">
            <div className="user-name">
              {staffProfile.displayName}{' '}
              {staffProfile.staffCategory && (
                <span className="badge badge-primary" style={{ marginLeft: 4 }}>
                  {staffProfile.staffCategory}
                </span>
              )}
            </div>
            <div className="user-email">
              {staffProfile.username || staffProfile.email}
            </div>
          </div>
          <button
            type="button"
            id="btn-logout"
            className="btn btn-sm"
            onClick={onLogout}
            title="Deconectare"
          >
            <LogOut size={15} />
            Deconectare
          </button>
        </div>
      </div>
    </header>
  );
};
