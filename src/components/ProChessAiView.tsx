import React, { useCallback, useEffect, useState } from 'react';
import {
  Send,
  Image as ImageIcon,
  ShieldAlert,
  Coins,
  Loader2,
  Download,
  Plus,
  Trash2,
  MessageSquare,
  Languages,
} from 'lucide-react';
import type {
  AiChatMessageItem,
  AiChatSessionSummary,
  AppLanguage,
  DailyQuotaSummary,
  PublicConfigPayload,
} from '../types/chess';
import { userAuthHeaders, type StoredPlayerCredentials } from '../utils/storage';
import { AI_ICON_URL } from './Sidebar';

interface ProChessAiViewProps {
  creds: StoredPlayerCredentials | null;
  language: AppLanguage;
  pointsBalance: number;
  dailyQuota: DailyQuotaSummary;
  publicConfig: PublicConfigPayload | null;
  activeBoardFen: string;
  activeBoardPgn: string;
  onChangeLanguage: (lang: AppLanguage) => void;
  onBalanceChanged: (newBalance: number) => void;
  onRefreshWallet: () => void;
  onNotify: (msg: string) => void;
  onGoToRewards: () => void;
}

const AI_COPY: Record<
  AppLanguage,
  {
    subtitle: string;
    title: string;
    desc: string;
    assistantTab: string;
    imageTab: string;
    newChat: string;
    historyTitle: string;
    emptyHistory: string;
    welcomeMsg: string;
    placeholder: string;
    askBtn: string;
    boardContextLabel: string;
    starters: string[];
  }
> = {
  en: {
    subtitle: 'PRO CHESS AI · BY PROTIK · ALL-CAPABLE ASSISTANT',
    title: 'Your Smart Companion & Chess Grandmaster',
    desc: 'Ask anything: chess strategy, match analysis, coding, math, writing, general knowledge, and AI artwork in English, Bangla, or Hindi.',
    assistantTab: 'Smart AI Chat (Ask Anything)',
    imageTab: 'AI Image Studio',
    newChat: 'New Chat',
    historyTitle: 'Chat History',
    emptyHistory: 'No saved conversations yet. Send a message to start!',
    welcomeMsg:
      'Hello! I am PRO CHESS AI by Protik. I can help you with anything — analyze your chess board, teach openings, write code, solve math, draft messages, or answer any command in English, Bangla, or Hindi.',
    placeholder: 'Ask anything in English, বাংলা, or हिन्दी...',
    askBtn: 'Send',
    boardContextLabel: 'Attach active Chess Arena FEN/PGN',
    starters: [
      'Evaluate my current Arena position & best plan',
      'Teach me the Sicilian Defense step by step',
      'Help me write a clean JavaScript function',
      'Explain a smart daily study & chess routine',
    ],
  },
  bn: {
    subtitle: 'PRO CHESS AI · প্রতীক নির্মিত · সর্বজ্ঞ এআই সহায়ক',
    title: 'আপনার স্মার্ট এআই সঙ্গী ও গ্র্যান্ডমাস্টার কোচ',
    desc: 'যেকোনো কিছু জিজ্ঞেস করুন — দাবা বিশ্লেষণ, ওপেনিং শেখা, কোডিং, অঙ্ক, লেখালেখি, সাধারণ জ্ঞান এবং এআই ছবি তৈরি বাংলা, ইংরেজি ও হিন্দিতে।',
    assistantTab: 'স্মার্ট এআই চ্যাট (সব পারে)',
    imageTab: 'এআই ইমেজ স্টুডিও',
    newChat: 'নতুন চ্যাট',
    historyTitle: 'চ্যাট হিস্ট্রি',
    emptyHistory: 'এখনও কোনো চ্যাট সেভ নেই। বার্তা পাঠালেই অটো সেভ হবে!',
    welcomeMsg:
      'নমস্কার ও স্বাগতম! আমি PRO CHESS AI বাই প্রতীক। আমি আপনার দাবার চাল বিশ্লেষণ করা থেকে শুরু করে পড়াশোনা, কোডিং, অঙ্ক, লেখালেখি বা যেকোনো প্রশ্নের উত্তর বাংলা, ইংরেজি ও হিন্দিতে দিতে পারি।',
    placeholder: 'বাংলা, English বা हिन्दी-তে যেকোনো প্রশ্ন বা কমান্ড লিখুন...',
    askBtn: 'পাঠান',
    boardContextLabel: 'বর্তমান দাবা বোর্ডের পজিশন (FEN/PGN) যুক্ত করুন',
    starters: [
      'বর্তমান দাবা বোর্ডের সেরা চাল ও পরিকল্পনা বলে দাও',
      'দাবার সিসিলিয়ান ডিফেন্স সহজভাবে শেখাও',
      'একটি সুন্দর বাংলা প্রবন্ধ বা কবিতা লিখে দাও',
      'দৈনন্দিন পড়াশোনা ও দাবা অনুশীলনের রুটিন বানাও',
    ],
  },
  hi: {
    subtitle: 'PRO CHESS AI · प्रतीक द्वारा निर्मित · सर्वगुण संपन्न AI',
    title: 'आपका स्मार्ट AI साथी और ग्रैंडमास्टर कोच',
    desc: 'कुछ भी पूछें — शतरंज विश्लेषण, ओपनिंग गाइड, कोडिंग, गणित, लेखन, सामान्य ज्ञान और AI इमेज बनाना हिंदी, बांग्ला और अंग्रेज़ी में।',
    assistantTab: 'स्मार्ट AI चैट (सब कुछ पूछे)',
    imageTab: 'AI इमेज स्टूडियो',
    newChat: 'नई चैट',
    historyTitle: 'चैट इतिहास',
    emptyHistory: 'अभी कोई सेव की गई चैट नहीं है। संदेश भेजकर शुरू करें!',
    welcomeMsg:
      'नमस्ते! मैं PRO CHESS AI बाय प्रतीक हूँ। मैं शतरंज की चालों का विश्लेषण करने से लेकर कोडिंग, गणित, पढ़ाई, लेखन और किसी भी विषय के सवालों का जवाब हिंदी, बांग्ला और अंग्रेज़ी में दे सकता हूँ।',
    placeholder: 'हिन्दी, বাংলা या English में कोई भी प्रश्न या कमांड लिखें...',
    askBtn: 'भेजें',
    boardContextLabel: 'वर्तमान शतरंज बोर्ड FEN/PGN जोड़ें',
    starters: [
      'मेरी वर्तमान शतरंज स्थिति और सर्वश्रेष्ठ चाल बताओ',
      'शतरंज की क्वीन्स गैम्बिट ओपनिंग सिखाओ',
      'प्रोडक्टिव पढ़ाई और शतरंज अभ्यास की योजना बनाओ',
      'कोडिंग या गणित का कोई भी सवाल हल करने में मदद करो',
    ],
  },
};

export const ProChessAiView: React.FC<ProChessAiViewProps> = ({
  creds,
  language,
  pointsBalance,
  dailyQuota,
  publicConfig,
  activeBoardFen,
  activeBoardPgn,
  onChangeLanguage,
  onBalanceChanged,
  onRefreshWallet,
  onNotify,
  onGoToRewards,
}) => {
  const copy = AI_COPY[language] || AI_COPY.en;
  const [activeTab, setActiveTab] = useState<'assistant' | 'image-studio'>('assistant');

  // Persistent Chat Sessions & Active Thread
  const [sessions, setSessions] = useState<AiChatSessionSummary[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AiChatMessageItem[]>([
    { id: 'welcome', role: 'assistant', text: copy.welcomeMsg },
  ]);
  const [loadingSessions, setLoadingSessions] = useState(false);

  const [chatInput, setChatInput] = useState('');
  const [includeBoardContext, setIncludeBoardContext] = useState(true);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Image Generation Studio State
  const [imgPrompt, setImgPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '3:4' | '4:3' | '9:16' | '16:9'>('1:1');
  const [stylePreset, setStylePreset] = useState<'auto' | 'photo' | 'logo' | 'art3d' | 'chess'>('auto');
  const [imageSize, setImageSize] = useState<'1K' | '2K'>('1K');
  const [imgLoading, setImgLoading] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);
  const [generatedImages, setGeneratedImages] = useState<Array<{ id: string; url: string; prompt: string; cost: number }>>([]);

  const aiCfg = publicConfig?.ai;
  const imageCost = aiCfg?.imageCostPoints ?? 10;

  // Keep welcome bubble aligned when no persisted session is active yet
  useEffect(() => {
    if (!activeSessionId) {
      setMessages([{ id: 'welcome', role: 'assistant', text: AI_COPY[language].welcomeMsg }]);
    }
  }, [language, activeSessionId]);

  const loadChatSessions = useCallback(async () => {
    if (!creds) return;
    setLoadingSessions(true);
    try {
      const res = await fetch('/api/ai/chats', { headers: userAuthHeaders(creds) });
      if (res.ok) {
        const data = (await res.json()) as { sessions: AiChatSessionSummary[] };
        setSessions(data.sessions || []);
      }
    } catch {
      // Ignore transient errors cleanly
    } finally {
      setLoadingSessions(false);
    }
  }, [creds]);

  useEffect(() => {
    void loadChatSessions();
  }, [loadChatSessions]);

  const openSession = async (sessionId: string) => {
    if (!creds) return;
    setChatError(null);
    try {
      const res = await fetch(`/api/ai/chats/${encodeURIComponent(sessionId)}`, {
        headers: userAuthHeaders(creds),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { messages: AiChatMessageItem[] };
      setActiveSessionId(sessionId);
      setMessages(
        data.messages && data.messages.length > 0
          ? data.messages
          : [{ id: 'welcome', role: 'assistant', text: copy.welcomeMsg }]
      );
    } catch {
      onNotify('Failed to load chat history');
    }
  };

  const startNewChat = () => {
    setActiveSessionId(null);
    setChatError(null);
    setMessages([{ id: 'welcome', role: 'assistant', text: copy.welcomeMsg }]);
  };

  const deleteSession = async (sessionId: string) => {
    if (!creds) return;
    try {
      const res = await fetch(`/api/ai/chats/${encodeURIComponent(sessionId)}`, {
        method: 'DELETE',
        headers: userAuthHeaders(creds),
      });
      if (res.ok) {
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
        if (activeSessionId === sessionId) {
          startNewChat();
        }
        onNotify('Chat deleted from history');
      }
    } catch {
      onNotify('Failed to delete chat');
    }
  };

  const sendChat = async (promptText?: string) => {
    const query = (promptText ?? chatInput).trim();
    if (!query || chatLoading) return;
    if (!creds) {
      onNotify('Player session is still initializing.');
      return;
    }

    setChatError(null);
    setChatLoading(true);
    const optimisticUser: AiChatMessageItem = { id: `u-${Date.now()}`, role: 'user', text: query };
    setMessages((prev) => [...prev, optimisticUser]);
    if (!promptText) setChatInput('');

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...userAuthHeaders(creds),
        },
        body: JSON.stringify({
          message: query,
          language,
          sessionId: activeSessionId,
          fen: includeBoardContext ? activeBoardFen : '',
          pgn: includeBoardContext ? activeBoardPgn : '',
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        model?: string;
        sessionId?: string;
        error?: string;
      };
      if (!res.ok) {
        setChatError(data.error || 'PRO CHESS AI request failed.');
        return;
      }
      if (data.sessionId) {
        setActiveSessionId(data.sessionId);
      }
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: data.reply || '', model: data.model },
      ]);
      void loadChatSessions();
      onRefreshWallet();
    } catch {
      setChatError('Network error reaching PRO CHESS AI service.');
    } finally {
      setChatLoading(false);
    }
  };

  const generateArtwork = async () => {
    const prompt = imgPrompt.trim();
    if (!prompt || imgLoading) return;
    if (!creds) {
      onNotify('Player session is still initializing.');
      return;
    }
    setImgError(null);
    setImgLoading(true);

    try {
      const res = await fetch('/api/ai/generate-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...userAuthHeaders(creds),
        },
        body: JSON.stringify({ prompt, aspectRatio, stylePreset, imageSize }),
      });
      const rawText = await res.text();
      let data: {
        ok?: boolean;
        imageDataUrl?: string;
        pointsDeducted?: number;
        balanceAfter?: number;
        error?: string;
      } = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        data = { error: rawText ? `HTTP ${res.status}: ${rawText.slice(0, 140)}` : `HTTP ${res.status}` };
      }
      if (!res.ok || !data.imageDataUrl) {
        setImgError(data.error || `Image generation failed (HTTP ${res.status}). No points were deducted.`);
        return;
      }

      if (typeof data.balanceAfter === 'number') {
        onBalanceChanged(data.balanceAfter);
      }
      onRefreshWallet();
      setGeneratedImages((prev) => [
        {
          id: `img-${Date.now()}`,
          url: data.imageDataUrl!,
          prompt,
          cost: data.pointsDeducted ?? imageCost,
        },
        ...prev,
      ]);
      setImgPrompt('');
      onNotify(`Artwork generated (-${data.pointsDeducted ?? imageCost} points)`);
    } catch {
      setImgError('Network error while generating artwork. No points were deducted.');
    } finally {
      setImgLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header Banner featuring Official PRO CHESS AI Icon */}
      <div className="glass-panel rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 border border-amber-500/35">
        <div className="flex items-start sm:items-center gap-4">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl p-0.5 bg-gradient-to-br from-amber-300 via-amber-500 to-amber-700 shadow-[0_0_24px_rgba(212,175,55,0.35)] shrink-0 overflow-hidden">
            <img
              src={AI_ICON_URL}
              alt="PRO CHESS AI BY PROTIK"
              className="w-full h-full object-cover rounded-[14px]"
              referrerPolicy="no-referrer"
            />
          </div>
          <div>
            <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-amber-700 dark:text-amber-400 font-bold">
              {copy.subtitle}
            </div>
            <h1 className="font-[family-name:var(--font-display)] text-xl sm:text-3xl font-black gold-gradient-text mt-0.5">
              {copy.title}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-2xl">
              {copy.desc}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 text-right">
            <div className="text-[10px] text-slate-500 dark:text-slate-400">Wallet</div>
            <div className="font-mono tabular-nums text-sm font-extrabold text-amber-600 dark:text-amber-400 flex items-center gap-1">
              <Coins className="w-3.5 h-3.5" />
              <span>{pointsBalance} pts</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onGoToRewards}
            className="gold-btn px-4 py-2.5 rounded-xl text-xs uppercase tracking-wider cursor-pointer whitespace-nowrap"
          >
            Earn Points
          </button>
        </div>
      </div>

      {/* Sub-Navigation & Language Bar (cleanly separated from AI Icon) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('assistant')}
            className={`px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer transition ${
              activeTab === 'assistant'
                ? 'gold-btn'
                : 'glass-panel text-slate-700 dark:text-slate-300 hover:border-amber-400'
            }`}
          >
            <img src={AI_ICON_URL} alt="" className="w-4 h-4 rounded object-cover" referrerPolicy="no-referrer" />
            <span>{copy.assistantTab}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('image-studio')}
            className={`px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer transition ${
              activeTab === 'image-studio'
                ? 'gold-btn'
                : 'glass-panel text-slate-700 dark:text-slate-300 hover:border-amber-400'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span>
              {copy.imageTab} ({imageCost} pts)
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30">
          <Languages className="w-3.5 h-3.5 text-amber-500 ml-1.5 mr-0.5" />
          {(
            [
              { code: 'en' as AppLanguage, label: 'English' },
              { code: 'bn' as AppLanguage, label: 'বাংলা' },
              { code: 'hi' as AppLanguage, label: 'हिन्दी' },
            ]
          ).map((opt) => (
            <button
              key={opt.code}
              type="button"
              onClick={() => onChangeLanguage(opt.code)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                language === opt.code
                  ? 'gold-btn'
                  : 'text-slate-600 dark:text-slate-300 hover:text-amber-500'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'assistant' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Persistent AI Chat History Sidebar */}
          <aside className="lg:col-span-4 glass-panel rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-amber-500/20 pb-2.5">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-amber-500" />
                <h2 className="font-[family-name:var(--font-display)] text-sm font-bold text-slate-900 dark:text-amber-300">
                  {copy.historyTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={startNewChat}
                className="gold-btn px-3 py-1.5 rounded-lg text-[11px] uppercase flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{copy.newChat}</span>
              </button>
            </div>

            {loadingSessions ? (
              <div className="py-6 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Loading history...</span>
              </div>
            ) : sessions.length === 0 ? (
              <div className="py-6 px-3 text-center text-xs text-slate-500 dark:text-slate-400">
                {copy.emptyHistory}
              </div>
            ) : (
              <div className="space-y-1.5 max-h-[430px] overflow-y-auto pr-1">
                {sessions.map((s) => {
                  const selected = activeSessionId === s.id;
                  return (
                    <div
                      key={s.id}
                      className={`group flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs transition ${
                        selected
                          ? 'bg-amber-500/15 border-amber-400 text-slate-900 dark:text-amber-100'
                          : 'bg-slate-100/70 dark:bg-slate-900/70 border-amber-500/15 hover:border-amber-400/50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void openSession(s.id)}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <div className="font-bold truncate">{s.title}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5 truncate">
                          {s.language.toUpperCase()} · {s.message_count} msgs
                          {s.last_preview ? ` · ${s.last_preview}` : ''}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteSession(s.id)}
                        title="Delete chat"
                        aria-label="Delete chat"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </aside>

          {/* Main Chat Thread */}
          <div className="lg:col-span-8 glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-500/20 pb-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900 dark:text-amber-300">
                  {aiCfg?.aiEnabled ? 'AI Assistant Active' : 'AI Assistant Disabled by Admin'}
                </span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  · Today {dailyQuota.chatsToday}/{aiCfg?.chatDailyLimit ?? 40}
                </span>
              </div>
              <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={includeBoardContext}
                  onChange={(e) => setIncludeBoardContext(e.target.checked)}
                  className="w-4 h-4 accent-amber-500"
                />
                <span>{copy.boardContextLabel}</span>
              </label>
            </div>

            {!aiCfg?.geminiConfigured && (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/35 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                <span>
                  The server environment variable <code className="font-mono">GEMINI_API_KEY</code> is not attached yet. Configure it in Settings &gt; Secrets to enable live AI replies.
                </span>
              </div>
            )}

            {/* All-Capable Starter Prompts */}
            <div className="flex flex-wrap gap-2">
              {copy.starters.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={chatLoading || !aiCfg?.aiEnabled}
                  onClick={() => void sendChat(q)}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-900 hover:border-amber-400 border border-amber-500/25 text-xs text-slate-700 dark:text-slate-300 cursor-pointer disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Conversation Stream */}
            <div className="space-y-3 max-h-[420px] overflow-y-auto p-3 rounded-xl bg-slate-100/70 dark:bg-slate-950/70 border border-amber-500/15">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex items-start gap-2.5 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {m.role === 'assistant' && (
                    <img
                      src={AI_ICON_URL}
                      alt="PRO CHESS AI"
                      className="w-8 h-8 rounded-lg object-cover border border-amber-400/50 shrink-0 mt-0.5"
                      referrerPolicy="no-referrer"
                    />
                  )}
                  <div
                    className={`p-3.5 rounded-xl text-sm leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'max-w-[84%] bg-amber-500/20 border border-amber-500/35 text-slate-900 dark:text-amber-100'
                        : 'max-w-[88%] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <div className="text-[10px] font-mono uppercase tracking-wider text-amber-700 dark:text-amber-400 mb-1">
                      {m.role === 'user' ? 'You' : `PRO CHESS AI${m.model ? ` · ${m.model}` : ''}`}
                    </div>
                    {m.text}
                  </div>
                </div>
              ))}
              {chatLoading && (
                <div className="flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400 font-mono px-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Thinking...</span>
                </div>
              )}
            </div>

            {chatError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-700 dark:text-rose-300">
                {chatError}
              </div>
            )}

            <div className="flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void sendChat();
                }}
                placeholder={copy.placeholder}
                disabled={chatLoading || !aiCfg?.aiEnabled}
                className="flex-1 p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 text-sm"
              />
              <button
                type="button"
                disabled={chatLoading || !aiCfg?.aiEnabled || !chatInput.trim()}
                onClick={() => void sendChat()}
                className="gold-btn px-5 py-3 rounded-xl text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>{copy.askBtn}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="glass-panel rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-500/20 pb-3">
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-lg font-bold text-slate-900 dark:text-amber-300">
                {language === 'bn'
                  ? 'প্রিমিয়াম এআই ছবি ও লোগো স্টুডিও (Photo · Logo · Art)'
                  : language === 'hi'
                    ? 'प्रीमियम AI इमेज और लोगो स्टूडियो (Photo · Logo · Art)'
                    : 'Premium AI Photo, Logo & Art Studio'}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {language === 'bn'
                  ? `যেকোনো ফটো, ব্র্যান্ড লোগো, ৩ডি আর্ট বা প্রোফাইল ছবি তৈরি করুন — প্রতি ছবি ${imageCost} পয়েন্ট (ব্যর্থ হলে কোনো পয়েন্ট কাটা হবে না)।`
                  : language === 'hi'
                    ? `कोई भी फ़ोटो, लोगो, 3D आर्ट या पोर्ट्रेट बनाएँ — प्रति इमेज ${imageCost} अंक (विफल होने पर कोई अंक नहीं कटेंगे)।`
                    : `Create photorealistic photos, modern brand logos, 3D art, or avatars — ${imageCost} points per completed image (never deducted on failure).`}
              </p>
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              Today {dailyQuota.imagesToday}/{aiCfg?.imageDailyLimit ?? 10} · {aiCfg?.imageModel || 'gemini-nano-banana-2.1'}
            </div>
          </div>

          {/* Style Presets */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'auto', label: 'Any / General' },
                { id: 'photo', label: 'Realistic Photo' },
                { id: 'logo', label: 'Pro Brand Logo' },
                { id: 'art3d', label: '3D Render / Art' },
                { id: 'chess', label: 'Royal Chess' },
              ] as const
            ).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStylePreset(st.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                  stylePreset === st.id
                    ? 'gold-btn'
                    : 'bg-slate-100 dark:bg-slate-900 border border-amber-500/25 text-slate-700 dark:text-slate-300 hover:border-amber-400'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-6">
              <label className="block text-xs font-bold text-amber-700 dark:text-amber-400 mb-1.5">
                {language === 'bn' ? 'কী ছবি বা লোগো বানাতে চান লিখুন' : language === 'hi' ? 'अपनी इमेज या लोगो का विवरण लिखें' : 'Image / Photo / Logo Prompt'}
              </label>
              <input
                type="text"
                value={imgPrompt}
                onChange={(e) => setImgPrompt(e.target.value)}
                placeholder="e.g. A majestic Bengal tiger walking in golden morning mist"
                disabled={imgLoading || !aiCfg?.imageGenEnabled}
                className="w-full p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-amber-700 dark:text-amber-400 mb-1.5">
                Aspect Ratio
              </label>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value as '1:1' | '3:4' | '4:3' | '9:16' | '16:9')}
                className="w-full p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 text-sm"
              >
                <option value="1:1">1:1 Square / Logo</option>
                <option value="3:4">3:4 Portrait</option>
                <option value="4:3">4:3 Classic</option>
                <option value="9:16">9:16 Mobile Story</option>
                <option value="16:9">16:9 Wide Banner</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-amber-700 dark:text-amber-400 mb-1.5">
                Quality
              </label>
              <select
                value={imageSize}
                onChange={(e) => setImageSize(e.target.value as '1K' | '2K')}
                className="w-full p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 text-sm"
              >
                <option value="1K">1K HD</option>
                <option value="2K">2K Ultra HD</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <button
                type="button"
                disabled={imgLoading || !aiCfg?.imageGenEnabled || pointsBalance < imageCost || !imgPrompt.trim()}
                onClick={() => void generateArtwork()}
                className="w-full gold-btn py-3 rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {imgLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageIcon className="w-4 h-4" />}
                <span>Generate</span>
              </button>
            </div>
          </div>

          {/* Quick Ideas */}
          <div className="flex flex-wrap gap-2">
            {[
              { style: 'photo' as const, text: 'Majestic Bengal tiger in golden sunlight, shallow depth of field' },
              { style: 'logo' as const, text: 'Minimalist gold crown & lion emblem tech logo for PROTIK on dark navy' },
              { style: 'art3d' as const, text: 'Futuristic glowing cyberpunk neon city street after rain' },
            ].map((sample) => (
              <button
                key={sample.text}
                type="button"
                onClick={() => {
                  setStylePreset(sample.style);
                  setImgPrompt(sample.text);
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-amber-500/20 text-[11px] text-slate-600 dark:text-slate-300 hover:border-amber-400 cursor-pointer"
              >
                + {sample.text}
              </button>
            ))}
          </div>

          {pointsBalance < imageCost && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between gap-3">
              <span>You need {imageCost} points to generate an image. Complete a match or watch a verified rewarded ad.</span>
              <button type="button" onClick={onGoToRewards} className="underline font-bold shrink-0 cursor-pointer">
                Open Wallet
              </button>
            </div>
          )}

          {imgError && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-700 dark:text-rose-300">
              {imgError}
            </div>
          )}

          {generatedImages.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
              {generatedImages.map((item) => (
                <div key={item.id} className="rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-900 border border-amber-500/25">
                  <img src={item.url} alt={item.prompt} className="w-full aspect-square object-cover" />
                  <div className="p-3 flex items-center justify-between gap-2 text-xs">
                    <span className="truncate text-slate-700 dark:text-slate-300">{item.prompt}</span>
                    <a
                      href={item.url}
                      download={`pro-chess-art-${item.id}.png`}
                      className="p-1.5 rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300 shrink-0"
                      title="Download PNG"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
