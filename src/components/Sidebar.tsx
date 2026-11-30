import React from 'react';
import {
  LayoutDashboard,
  Crown,
  Users,
  Bot,
  Globe,
  Puzzle,
  GraduationCap,
  BookOpen,
  BarChart3,
  Lightbulb,
  User,
  Trophy,
  History,
  PieChart,
  Palette,
  Shapes,
  Volume2,
  Settings,
  HelpCircle,
  Info,
  ShieldCheck,
  Sparkles,
  Coins,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  Languages,
} from 'lucide-react';
import { I18N } from '../data/chessContent';
import type { AppLanguage, NavSectionId, PlayerProfile } from '../types/chess';

export const APP_ICON_URL = '/assets/aistudio/file_000000009cbc82088ce256175b54673b_23ada3dd.png';
export const AI_ICON_URL = '/assets/aistudio/file_0000000033c48210a92dfd029fc22d81_4eb5a3bf.png';

interface SidebarItem {
  id: NavSectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface SidebarGroup {
  title: string;
  items: SidebarItem[];
}

export const SIDEBAR_GROUPS: SidebarGroup[] = [
  {
    title: 'Main Menu',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'play-chess', label: 'Play Chess', icon: Crown },
      { id: 'local-multiplayer', label: 'Local Multiplayer', icon: Users },
      { id: 'play-vs-ai', label: 'Play vs AI', icon: Bot },
      { id: 'online-multiplayer', label: 'Online Multiplayer', icon: Globe },
      { id: 'pro-chess-ai', label: 'PRO CHESS AI', icon: Sparkles },
      { id: 'rewards-wallet', label: 'Rewards & Wallet', icon: Coins },
    ],
  },
  {
    title: 'Chess Center',
    items: [
      { id: 'puzzles', label: 'Chess Puzzles', icon: Puzzle },
      { id: 'academy', label: 'Training Academy', icon: GraduationCap },
      { id: 'openings', label: 'Opening Explorer', icon: BookOpen },
      { id: 'analysis', label: 'Game Analysis', icon: BarChart3 },
      { id: 'hints', label: 'Best Move & Hints', icon: Lightbulb },
    ],
  },
  {
    title: 'Player Zone',
    items: [
      { id: 'profile', label: 'My Profile', icon: User },
      { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
      { id: 'history', label: 'Match History', icon: History },
      { id: 'statistics', label: 'Player Statistics', icon: PieChart },
    ],
  },
  {
    title: 'Customization',
    items: [
      { id: 'board-themes', label: 'Board Themes', icon: Palette },
      { id: 'piece-styles', label: 'Chess Piece Styles', icon: Shapes },
      { id: 'sound-settings', label: 'Sound Settings', icon: Volume2 },
      { id: 'app-settings', label: 'Application Settings', icon: Settings },
    ],
  },
  {
    title: 'Administration & Info',
    items: [
      { id: 'admin-panel', label: 'Admin Control Panel', icon: Lock },
      { id: 'help', label: 'Help & Support', icon: HelpCircle },
      { id: 'about', label: 'About Pro Chess', icon: Info },
      { id: 'privacy', label: 'Privacy Policy', icon: ShieldCheck },
    ],
  },
];

interface SidebarProps {
  activeSection: NavSectionId;
  collapsed: boolean;
  mobileOpen: boolean;
  language: AppLanguage;
  profile: PlayerProfile;
  hasActiveMatch: boolean;
  onNavigate: (section: NavSectionId) => void;
  onChangeLanguage: (lang: AppLanguage) => void;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  collapsed,
  mobileOpen,
  language,
  profile,
  hasActiveMatch,
  onNavigate,
  onChangeLanguage,
  onToggleCollapse,
  onCloseMobile,
}) => {
  const t = I18N[language] || I18N.en;
  const handleSelect = (id: NavSectionId) => {
    onNavigate(id);
    onCloseMobile();
  };

  const renderSidebarBody = (isMobileDrawer: boolean) => {
    const isCompact = !isMobileDrawer && collapsed;

    return (
      <div className="flex h-full flex-col bg-white/95 dark:bg-[#070b18]/95 backdrop-blur-xl border-r border-amber-600/25 dark:border-amber-500/20 text-slate-900 dark:text-slate-100">
        {/* Top Brand Area */}
        <div className={`flex items-center ${isCompact ? 'justify-center px-2 py-4' : 'justify-between px-4 py-4'} border-b border-amber-600/20 dark:border-amber-500/15`}>
          <button
            type="button"
            onClick={() => handleSelect('dashboard')}
            className="flex items-center gap-3 text-left min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-xl"
          >
            <div className="w-10 h-10 rounded-xl p-0.5 bg-gradient-to-br from-amber-300 via-amber-500 to-amber-700 shadow-md shrink-0 overflow-hidden">
              <img
                src={APP_ICON_URL}
                alt="PRO CHESS GAME"
                className="w-full h-full object-cover rounded-[10px]"
                referrerPolicy="no-referrer"
              />
            </div>
            {!isCompact && (
              <div className="min-w-0">
                <div className="font-[family-name:var(--font-display)] text-sm font-black tracking-wide gold-gradient-text truncate">
                  PRO CHESS GAME
                </div>
                <div className="text-[10px] tracking-[0.2em] font-semibold text-amber-700 dark:text-amber-400/80 uppercase">
                  BY PROTIK
                </div>
              </div>
            )}
          </button>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-amber-500/10 hover:text-amber-500 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          ) : (
            !isCompact && (
              <button
                type="button"
                onClick={onToggleCollapse}
                title="Collapse Sidebar"
                aria-label="Collapse Sidebar"
                className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-amber-500/10 hover:text-amber-400 transition cursor-pointer shrink-0"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            )
          )}
        </div>

        {/* Expand button when collapsed on desktop */}
        {isCompact && (
          <div className="flex justify-center py-2 border-b border-amber-600/15 dark:border-amber-500/10">
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Expand Sidebar"
              aria-label="Expand Sidebar"
              className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-amber-500/10 hover:text-amber-400 transition cursor-pointer"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Active Match Quick Return */}
        {hasActiveMatch && (
          <div className={`px-3 pt-3 ${isCompact ? 'flex justify-center' : ''}`}>
            <button
              type="button"
              onClick={() => handleSelect('arena')}
              title="Return to Active Board"
              className={`w-full flex items-center ${isCompact ? 'justify-center p-2.5' : 'gap-2.5 px-3 py-2.5'} rounded-xl gold-btn text-xs font-bold uppercase tracking-wide cursor-pointer`}
            >
              <Crown className="w-4 h-4 shrink-0" />
              {!isCompact && <span className="truncate">Resume Active Match</span>}
            </button>
          </div>
        )}

        {/* Scrollable 21 Menu Items */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4" aria-label="Primary Chess Navigation">
          {SIDEBAR_GROUPS.map((group) => (
            <div key={group.title}>
              {!isCompact && (
                <div className="px-3 pb-1.5 text-[11px] font-bold tracking-wider uppercase text-slate-400 dark:text-slate-500">
                  {group.title}
                </div>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const localizedLabel = t.navLabels[item.id] || item.label;
                  const isActive =
                    activeSection === item.id ||
                    (activeSection === 'arena' && item.id === 'play-chess');

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect(item.id)}
                      title={isCompact ? localizedLabel : undefined}
                      className={`group relative w-full flex items-center ${
                        isCompact ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2.5'
                      } rounded-xl text-sm font-medium transition-all duration-150 cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-transparent text-amber-800 dark:text-amber-300 font-semibold shadow-[inset_0_0_0_1px_rgba(212,175,55,0.38)]'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-amber-500/10 hover:text-amber-700 dark:hover:text-amber-300'
                      }`}
                    >
                      {isActive && !isCompact && (
                        <span
                          aria-hidden="true"
                          className="absolute right-2.5 w-1.5 h-5 rounded-full bg-gradient-to-b from-amber-300 to-amber-600 shadow-[0_0_8px_rgba(212,175,55,0.8)]"
                        />
                      )}
                      {item.id === 'pro-chess-ai' ? (
                        <img
                          src={AI_ICON_URL}
                          alt="PRO CHESS AI"
                          className="w-5 h-5 rounded-md object-cover shrink-0 border border-amber-400/50 transition-transform duration-150 group-hover:scale-110"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <Icon
                          className={`w-4 h-4 shrink-0 transition-transform duration-150 group-hover:scale-110 ${
                            isActive
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-slate-500 dark:text-slate-400 group-hover:text-amber-500'
                          }`}
                        />
                      )}
                      {!isCompact && <span className="truncate pr-3">{localizedLabel}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Dedicated 3-Language Switcher (never overlaps any icon) */}
        {!isCompact && (
          <div className="border-t border-amber-600/20 dark:border-amber-500/15 px-3 py-2.5">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Languages className="w-3.5 h-3.5 text-amber-500" />
                <span>Language</span>
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100/90 dark:bg-slate-900/90 border border-amber-600/20 dark:border-amber-500/20">
              {(
                [
                  { code: 'en' as AppLanguage, label: 'English' },
                  { code: 'bn' as AppLanguage, label: 'বাংলা' },
                  { code: 'hi' as AppLanguage, label: 'हिन्दी' },
                ]
              ).map((langOpt) => (
                <button
                  key={langOpt.code}
                  type="button"
                  onClick={() => onChangeLanguage(langOpt.code)}
                  className={`py-1.5 px-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    language === langOpt.code
                      ? 'gold-btn'
                      : 'text-slate-600 dark:text-slate-300 hover:text-amber-500'
                  }`}
                >
                  {langOpt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Bottom Player Profile Strip */}
        <div className="border-t border-amber-600/20 dark:border-amber-500/15 p-3">
          <button
            type="button"
            onClick={() => handleSelect('profile')}
            title={`${profile.username} · ELO ${profile.elo}`}
            className={`w-full flex items-center ${
              isCompact ? 'justify-center p-1.5' : 'gap-3 p-2'
            } rounded-xl bg-slate-100/80 dark:bg-slate-900/80 hover:bg-amber-500/10 border border-amber-600/20 dark:border-amber-500/20 transition cursor-pointer text-left`}
          >
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 flex items-center justify-center text-lg shrink-0 shadow-sm">
              {profile.avatar}
            </div>
            {!isCompact && (
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold truncate text-slate-900 dark:text-slate-100">
                  {profile.username}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-amber-700 dark:text-amber-400">
                  ELO {profile.elo} · {profile.wins}W
                </div>
              </div>
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sticky Collapsible Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-[width] duration-200 z-30 ${
          collapsed ? 'w-[74px]' : 'w-[268px]'
        }`}
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile Slide-Out Navigation Drawer */}
      <div
        className={`fixed inset-0 z-50 lg:hidden transition-opacity duration-200 ${
          mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div
          className="absolute inset-0 bg-black/70 backdrop-blur-xs"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
        <div
          className={`relative h-full w-[284px] max-w-[85vw] transition-transform duration-200 ease-out ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {renderSidebarBody(true)}
        </div>
      </div>
    </>
  );
};
