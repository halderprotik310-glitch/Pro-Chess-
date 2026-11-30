export type AiDifficulty = 'beginner' | 'intermediate' | 'advanced' | 'expert';
export type PlayerColor = 'w' | 'b';
export type SideChoice = PlayerColor | 'random';
export type BoardThemeId = 'wooden' | 'marble' | 'royal' | 'classic' | 'obsidian';
export type PieceStyleId = '3d-royal' | 'staunton' | 'marble' | 'minimal';
export type UiMode = 'dark' | 'light';
export type AnimSpeed = '0.18s' | '0.08s' | '0s';
export type AppLanguage = 'en' | 'bn' | 'hi';

export type NavSectionId =
  | 'dashboard'
  | 'play-chess'
  | 'local-multiplayer'
  | 'play-vs-ai'
  | 'online-multiplayer'
  | 'pro-chess-ai'
  | 'rewards-wallet'
  | 'puzzles'
  | 'academy'
  | 'openings'
  | 'analysis'
  | 'hints'
  | 'profile'
  | 'leaderboard'
  | 'history'
  | 'statistics'
  | 'board-themes'
  | 'piece-styles'
  | 'sound-settings'
  | 'app-settings'
  | 'admin-panel'
  | 'help'
  | 'about'
  | 'privacy'
  | 'arena';

export interface MatchHistoryItem {
  id: string;
  date: string;
  opponent: string;
  mode: 'ai' | 'local';
  playerSide: PlayerColor;
  result: string;
  outcome: 'win' | 'loss' | 'draw';
  reason: string;
  eloDelta: number;
  movesCount: number;
  pgn: string;
}

export interface PlayerProfile {
  username: string;
  avatar: string;
  player2Name: string;
  player2Avatar: string;
  elo: number;
  wins: number;
  losses: number;
  draws: number;
  puzzleScore: number;
  solvedPuzzleIds: number[];
  history: MatchHistoryItem[];
}

export interface AppSettings {
  boardTheme: BoardThemeId;
  pieceStyle: PieceStyleId;
  uiMode: UiMode;
  sound: boolean;
  animSpeed: AnimSpeed;
  language: AppLanguage;
  sidebarCollapsed: boolean;
  autoFlipLocal: boolean;
  showCoordinates: boolean;
}

export interface CustomAdConfig {
  envMode: 'PRODUCTION' | 'TEST';
  text: string;
  url: string;
}

export interface SavedGameState {
  fen: string;
  pgn: string;
  mode: 'ai' | 'local';
  aiLevel: AiDifficulty;
  playerSide: PlayerColor;
  p1Side?: PlayerColor;
}

export interface AppState {
  profile: PlayerProfile;
  settings: AppSettings;
  customAds: CustomAdConfig;
  savedGame: SavedGameState | null;
}

export interface GameConfig {
  mode: 'ai' | 'local';
  aiLevel: AiDifficulty;
  playerSide: PlayerColor;
  boardOrientation: PlayerColor;
  isAiThinking: boolean;
  gameOverHandled: boolean;
}

export interface PuzzleItem {
  id: number;
  title: string;
  theme: string;
  difficulty: string;
  points: number;
  fen: string;
  solution: string[];
  hint: string;
  desc: string;
}

export interface AcademyLesson {
  id: string;
  category: 'openings' | 'tactics' | 'checkmates' | 'endgames';
  title: string;
  moves: string;
  fen: string;
  desc: string;
}

export interface OpeningLine {
  id: string;
  eco: string;
  name: string;
  moves: string;
  fen: string;
  side: 'White' | 'Black' | 'Universal';
  style: string;
  summary: string;
}

export interface WalletTransaction {
  id: number;
  type: 'match_reward' | 'ad_reward' | 'image_generation_debit' | 'admin_credit' | 'admin_debit' | string;
  amount: number;
  balance_after: number;
  reference_id: string;
  description: string;
  status: string;
  created_at: string;
}

export interface DailyQuotaSummary {
  adsToday: number;
  chatsToday: number;
  imagesToday: number;
}

export interface ServerUserRecord {
  id: string;
  username: string;
  avatar: string;
  player2Name: string;
  player2Avatar: string;
  elo: number;
  wins: number;
  losses: number;
  draws: number;
  puzzleScore: number;
  pointsBalance: number;
  status: 'active' | 'disabled';
}

export interface AiChatSessionSummary {
  id: string;
  title: string;
  language: AppLanguage;
  message_count: number;
  last_preview: string | null;
  created_at: string;
  updated_at: string;
}

export interface AiChatMessageItem {
  id: number | string;
  role: 'user' | 'assistant';
  text: string;
  model?: string;
  created_at?: string;
}

export interface PublicConfigPayload {
  ads: {
    provider: string;
    environmentMode: 'PRODUCTION' | 'TEST';
    activeAppId: string;
    activeRewardedUnitId: string;
    activeBannerUnitId: string;
    activeInterstitialUnitId: string;
    activeNativeUnitId: string;
    activeAppOpenUnitId: string;
    rewardedAdsEnabled: boolean;
    rewardEnabled: boolean;
    rewardAmount: number;
    matchRewardAmount: number;
    dailyRewardLimit: number;
    cooldownSeconds: number;
    sponsorText: string;
    sponsorUrl: string;
  };
  ai: {
    aiEnabled: boolean;
    provider: string;
    chatModel: string;
    chatDailyLimit: number;
    imageGenEnabled: boolean;
    imageModel: string;
    imageCostPoints: number;
    imageDailyLimit: number;
    geminiConfigured: boolean;
  };
  features: {
    aiAssistant: boolean;
    imageGeneration: boolean;
    rewardedAds: boolean;
    matchRewards: boolean;
    puzzles: boolean;
    onlineRooms: boolean;
    soundEffects: boolean;
  };
}
