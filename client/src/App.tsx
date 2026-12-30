import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Brain,
  CheckCircle2,
  Grid,
  LogOut,
  MessageSquare,
  Mic,
  MicOff,
  Play,
  Plus,
  Search,
  Send,
  Settings,
  ShieldAlert,
  Sparkles,
  Square,
  Trash2,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { SonicAvatar } from './components/SonicAvatar';
import { api, getStoredToken, setStoredToken } from './services/api';
import { AppItem, ChatMessage, LanguageMode, MemoryItem, SystemStatus, UserProfile } from './types';

type TabId = 'chat' | 'apps' | 'memory' | 'settings';

const CATEGORIES = [
  { id: 'all', label: 'All Apps' },
  { id: 'connected', label: 'Connected' },
  { id: 'not_connected', label: 'Not Connected' },
  { id: 'google', label: 'Google' },
  { id: 'communication', label: 'Communication' },
  { id: 'productivity', label: 'Productivity' },
  { id: 'microsoft', label: 'Microsoft' },
  { id: 'social', label: 'Social Media' },
  { id: 'development', label: 'Development' },
  { id: 'entertainment', label: 'Entertainment' },
  { id: 'business', label: 'Business' },
];

const QUICK_PROMPTS = [
  'सोनिक, मुझे एक ईमेल लिखकर दो।',
  'Sonic, schedule my meeting.',
  'Sonic, mera calendar check karo.',
  'SONIC, check my Gmail.',
];

export default function App() {
  const [tab, setTab] = useState<TabId>('chat');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  const [authError, setAuthError] = useState('');

  // System status
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
  const [apiTestResult, setApiTestResult] = useState<{
    groq: { ok: boolean; message: string };
    elevenlabs: { ok: boolean; message: string };
  } | null>(null);
  const [testingApis, setTestingApis] = useState(false);

  // Language & voice
  const [language, setLanguage] = useState<LanguageMode>('auto');
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [voiceSpeed, setVoiceSpeed] = useState(1.0);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recognitionRef = useRef<any>(null);

  // Chat
  const [input, setInput] = useState('');
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      language: 'en',
      content:
        'Namaste! I am SONIC AI — your personal assistant for Hindi, English, and Hinglish. Ask me anything, use voice, or connect your apps in the SONIC App Center.',
      timestamp: new Date().toISOString(),
    },
  ]);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Apps
  const [apps, setApps] = useState<AppItem[]>([]);
  const [appSummary, setAppSummary] = useState({ total: 0, connected: 0, apiSupported: 0, oauthConfigured: 0 });
  const [appCategory, setAppCategory] = useState('all');
  const [appSearch, setAppSearch] = useState('');
  const [appNotice, setAppNotice] = useState<string | null>(null);

  // Memory
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [memoryForm, setMemoryForm] = useState<{ category: MemoryItem['category']; key: string; value: string }>({
    category: 'preference',
    key: '',
    value: '',
  });
  const [memoryNotice, setMemoryNotice] = useState<string | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking]);

  useEffect(() => {
    api.getSystemStatus().then(setSystemStatus).catch(() => {});
    if (getStoredToken()) {
      api
        .me()
        .then((res) => {
          setUser(res.user);
          setLanguage(res.user.preferredLanguage);
        })
        .catch(() => setStoredToken(null));
    }

    // Handle OAuth redirect banners
    const params = new URLSearchParams(window.location.search);
    const connected = params.get('oauth_connected');
    const oauthError = params.get('oauth_error');
    if (connected) {
      setAppNotice(`Successfully connected and verified ${connected}.`);
      setTab('apps');
      window.history.replaceState({}, '', '/');
    } else if (oauthError) {
      setAppNotice(`OAuth error: ${oauthError}`);
      setTab('apps');
      window.history.replaceState({}, '', '/');
    }
  }, []);

  useEffect(() => {
    api
      .listApps({ category: appCategory, search: appSearch })
      .then((res) => {
        setApps(res.apps);
        setAppSummary(res.summary);
      })
      .catch(() => {});
  }, [appCategory, appSearch, user]);

  useEffect(() => {
    if (tab === 'memory' && user) {
      api
        .listMemories()
        .then((res) => setMemories(res.memories))
        .catch(() => {});
    }
  }, [tab, user]);

  const stopSpeaking = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    window.speechSynthesis?.cancel();
    setIsSpeaking(false);
  };

  const speakText = async (text: string, lang?: 'hi' | 'en' | 'hinglish') => {
    stopSpeaking();
    setIsSpeaking(true);
    try {
      const blob = await api.speak(text, voiceSpeed);
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => {
        setIsSpeaking(false);
        URL.revokeObjectURL(url);
      };
      audio.onerror = () => {
        setIsSpeaking(false);
        URL.revokeObjectURL(url);
      };
      await audio.play();
    } catch {
      // Honest browser SpeechSynthesis fallback when ElevenLabs is not yet configured
      if ('speechSynthesis' in window) {
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
        utter.rate = voiceSpeed;
        utter.onend = () => setIsSpeaking(false);
        utter.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utter);
      } else {
        setIsSpeaking(false);
      }
    }
  };

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || isThinking) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [...messages.slice(-10), userMsg].map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg]);
    if (!overrideText) setInput('');
    setIsThinking(true);

    try {
      const res = await api.sendChat({
        message: text,
        conversationId,
        languagePreference: language,
        history: nextHistory,
      });

      if (res.conversationId) setConversationId(res.conversationId);

      const botMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        language: res.detectedLanguage,
        usedModel: res.usedModel,
        isConfigured: res.isConfigured,
        activeAction: res.activeAction,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, botMsg]);

      if (autoSpeak) {
        speakText(res.reply, res.effectiveLanguage);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content: `Error: ${err instanceof Error ? err.message : 'Unable to reach SONIC backend.'}`,
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsThinking(false);
    }
  };

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Speech recognition is not supported in this browser. Please use Chrome or Edge.');
      return;
    }

    const rec = new SpeechRecognition();
    rec.lang = language === 'hi' ? 'hi-IN' : 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    recognitionRef.current = rec;

    rec.onstart = () => setIsListening(true);
    rec.onend = () => setIsListening(false);
    rec.onerror = () => setIsListening(false);
    rec.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        setInput(transcript);
        handleSend(transcript);
      }
    };
    rec.start();
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res =
        authMode === 'register'
          ? await api.register({ ...authForm, preferredLanguage: language })
          : await api.login({ email: authForm.email, password: authForm.password });
      setStoredToken(res.token);
      setUser(res.user);
      setLanguage(res.user.preferredLanguage);
      setAuthModalOpen(false);
      setAuthForm({ name: '', email: '', password: '' });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed');
    }
  };

  const handleLogout = () => {
    setStoredToken(null);
    setUser(null);
    setMemories([]);
  };

  const handleConnectApp = async (app: AppItem) => {
    setAppNotice(null);
    if (!user) {
      setAuthModalOpen(true);
      setAppNotice(`Please sign in first to securely connect ${app.name}.`);
      return;
    }
    try {
      const res = await api.startOAuth(app.id);
      window.location.href = res.authUrl;
    } catch (err) {
      setAppNotice(err instanceof Error ? err.message : `Unable to connect ${app.name}.`);
    }
  };

  const handleDisconnectApp = async (app: AppItem) => {
    try {
      await api.disconnectApp(app.id);
      setAppNotice(`Disconnected ${app.name}.`);
      const res = await api.listApps({ category: appCategory, search: appSearch });
      setApps(res.apps);
      setAppSummary(res.summary);
    } catch (err) {
      setAppNotice(err instanceof Error ? err.message : 'Failed to disconnect.');
    }
  };

  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    if (!memoryForm.key.trim() || !memoryForm.value.trim()) return;
    try {
      const res = await api.createMemory(memoryForm);
      setMemories((prev) => [res.memory, ...prev]);
      setMemoryForm({ category: 'preference', key: '', value: '' });
      setMemoryNotice('Memory saved.');
    } catch (err) {
      setMemoryNotice(err instanceof Error ? err.message : 'Failed to save memory.');
    }
  };

  const avatarMode = isListening ? 'listening' : isThinking ? 'thinking' : isSpeaking ? 'speaking' : 'idle';

  return (
    <div className="min-h-screen flex flex-col md:flex-row text-slate-100">
      {/* Sidebar */}
      <aside className="glass-panel md:w-64 w-full shrink-0 border-b md:border-b-0 md:border-r border-sonic-blue/20 flex md:flex-col justify-between p-4 gap-4">
        <div className="flex md:flex-col items-center md:items-stretch gap-4 w-full">
          <div className="flex items-center gap-3">
            <SonicAvatar mode={avatarMode} size="sm" />
            <div>
              <h1 className="font-extrabold tracking-wider text-lg text-white leading-none">
                SONIC <span className="text-sonic-cyan">AI</span>
              </h1>
              <p className="text-[11px] text-sky-300/75 mt-1">Hindi • English • Hinglish</p>
            </div>
          </div>

          <nav className="flex md:flex-col gap-1.5 ml-auto md:ml-0 overflow-x-auto">
            {[
              { id: 'chat', label: 'Command Center', icon: MessageSquare },
              { id: 'apps', label: 'App Center', icon: Grid },
              { id: 'memory', label: 'Smart Memory', icon: Brain },
              { id: 'settings', label: 'Settings', icon: Settings },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id as TabId)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap ${
                    active
                      ? 'bg-sonic-blue/20 text-sonic-cyan border border-sonic-cyan/40 shadow-neon'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden md:flex flex-col gap-3">
          <div className="glass-card rounded-xl p-3 text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Groq AI</span>
              <span className={systemStatus?.groq.configured ? 'text-emerald-400' : 'text-amber-400'}>
                {systemStatus?.groq.configured ? 'Ready' : 'Key Needed'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">ElevenLabs</span>
              <span className={systemStatus?.elevenlabs.configured ? 'text-emerald-400' : 'text-amber-400'}>
                {systemStatus?.elevenlabs.configured ? 'Ready' : 'Key Needed'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Connected Apps</span>
              <span className="text-sonic-cyan font-semibold">{appSummary.connected}</span>
            </div>
          </div>

          {user ? (
            <div className="flex items-center justify-between gap-2 px-2 py-1">
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{user.name}</p>
                <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
              </div>
              <button
                onClick={handleLogout}
                title="Sign out"
                className="p-2 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setAuthModalOpen(true)}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-to-r from-sonic-electric to-sonic-blue text-white text-sm font-semibold shadow-neon hover:brightness-110 transition"
            >
              <User className="w-4 h-4" /> Sign In / Register
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col max-h-screen overflow-hidden">
        {/* Top bar */}
        <header className="glass-panel border-b border-sonic-blue/15 px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-sky-200">
            <Sparkles className="w-4 h-4 text-sonic-cyan" />
            <span className="font-semibold">
              {tab === 'chat' && 'SONIC Command Center'}
              {tab === 'apps' && 'SONIC App Center'}
              {tab === 'memory' && 'Smart Memory System'}
              {tab === 'settings' && 'API & Voice Configuration'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageMode)}
              className="bg-navy-800 border border-sonic-blue/30 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-sonic-cyan"
            >
              <option value="auto">Auto Detect</option>
              <option value="hi">हिंदी (Hindi)</option>
              <option value="en">English</option>
              <option value="hinglish">Hinglish</option>
            </select>

            <button
              onClick={() => {
                if (isSpeaking) stopSpeaking();
                setAutoSpeak((v) => !v);
              }}
              className="p-2 rounded-lg bg-navy-800 border border-sonic-blue/25 hover:border-sonic-cyan text-slate-200"
              title={autoSpeak ? 'Auto-speak ON' : 'Auto-speak OFF'}
            >
              {autoSpeak ? <Volume2 className="w-4 h-4 text-sonic-cyan" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
            </button>
          </div>
        </header>

        {/* TAB: CHAT */}
        {tab === 'chat' && (
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4">
              {/* Hero Mascot Banner */}
              {messages.length <= 1 && (
                <div className="flex flex-col items-center text-center py-6 space-y-3">
                  <SonicAvatar mode={avatarMode} size="lg" />
                  <h2 className="text-2xl font-bold tracking-tight">
                    Hey, I&apos;m <span className="text-sonic-cyan">SONIC</span>
                  </h2>
                  <p className="text-sm text-slate-300 max-w-md">
                    Speak or type in <strong>Hindi</strong>, <strong>English</strong>, or <strong>Hinglish</strong>. I only claim an app is connected once real OAuth verification succeeds.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2 pt-2">
                    {QUICK_PROMPTS.map((qp) => (
                      <button
                        key={qp}
                        onClick={() => handleSend(qp)}
                        className="text-xs px-3 py-1.5 rounded-full bg-navy-800/80 border border-sonic-blue/30 hover:border-sonic-cyan text-sky-200 transition"
                      >
                        {qp}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((msg) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] md:max-w-[70%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-gradient-to-r from-sonic-electric to-sonic-blue text-white shadow-neon'
                        : 'glass-card text-slate-100'
                    }`}
                  >
                    {msg.activeAction && (
                      <div
                        className={`inline-flex items-center gap-1.5 text-[11px] px-2 py-0.5 rounded-full mb-2 ${
                          msg.activeAction.status === 'connected'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                        }`}
                      >
                        {msg.activeAction.status === 'connected' ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <ShieldAlert className="w-3 h-3" />
                        )}
                        {msg.activeAction.appName}: {msg.activeAction.status === 'connected' ? 'Connected' : 'Not Connected'}
                      </div>
                    )}
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                    {msg.role === 'assistant' && (
                      <div className="flex items-center gap-3 mt-2 pt-2 border-t border-white/10 text-[11px] text-slate-400">
                        {msg.language && <span className="uppercase">{msg.language}</span>}
                        <button
                          onClick={() => speakText(msg.content, msg.language)}
                          className="inline-flex items-center gap-1 hover:text-sonic-cyan transition"
                        >
                          <Play className="w-3 h-3" /> Replay
                        </button>
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}

              {isThinking && (
                <div className="flex items-center gap-3 text-sm text-sonic-cyan">
                  <SonicAvatar mode="thinking" size="sm" />
                  <span>SONIC is thinking...</span>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Composer */}
            <div className="glass-panel border-t border-sonic-blue/20 p-4">
              <div className="max-w-4xl mx-auto flex items-center gap-2">
                <button
                  onClick={toggleListening}
                  className={`p-3 rounded-xl border transition ${
                    isListening
                      ? 'bg-rose-500/20 border-rose-400 text-rose-300 animate-pulse'
                      : 'bg-navy-800 border-sonic-blue/30 text-sonic-cyan hover:border-sonic-cyan'
                  }`}
                  title={isListening ? 'Stop listening' : 'Start voice input'}
                >
                  {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>

                {isSpeaking && (
                  <button
                    onClick={stopSpeaking}
                    className="p-3 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-300"
                    title="Stop speaking"
                  >
                    <Square className="w-5 h-5" />
                  </button>
                )}

                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                  placeholder="Type or speak in Hindi, English, or Hinglish..."
                  className="flex-1 bg-navy-900/80 border border-sonic-blue/30 rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sonic-cyan"
                />

                <button
                  onClick={() => handleSend()}
                  disabled={isThinking || !input.trim()}
                  className="p-3 rounded-xl neon-dual-btn text-white font-bold disabled:opacity-40 transition"
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB: APP CENTER */}
        {tab === 'apps' && (
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold">SONIC App Center</h2>
                <p className="text-xs text-slate-400 mt-1">
                  {appSummary.total} integrations • {appSummary.connected} connected • {appSummary.oauthConfigured} OAuth credentials configured
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={appSearch}
                  onChange={(e) => setAppSearch(e.target.value)}
                  placeholder="Search apps..."
                  className="w-full bg-navy-900/80 border border-sonic-blue/25 rounded-xl pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-sonic-cyan"
                />
              </div>
            </div>

            {appNotice && (
              <div className="glass-card border-amber-400/40 rounded-xl px-4 py-3 text-sm text-amber-200 flex items-center justify-between gap-3">
                <span>{appNotice}</span>
                <button onClick={() => setAppNotice(null)}>
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="flex gap-2 overflow-x-auto pb-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setAppCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition ${
                    appCategory === cat.id
                      ? 'bg-sonic-blue/25 border-sonic-cyan text-sonic-cyan'
                      : 'bg-navy-900/60 border-white/10 text-slate-300 hover:border-sonic-blue/40'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {apps.map((app) => (
                <div key={app.id} className="glass-card rounded-2xl p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-white">{app.name}</h3>
                        <span className="text-[11px] uppercase tracking-wider text-sky-300/70">
                          {app.category}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                          app.status === 'connected'
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                            : !app.apiSupported
                              ? 'bg-slate-700/50 text-slate-300 border-slate-600'
                              : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                        }`}
                      >
                        {app.status === 'connected'
                          ? 'Connected'
                          : !app.apiSupported
                            ? 'Setup Needed'
                            : 'Not Connected'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-2">{app.description}</p>
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {app.capabilities.slice(0, 3).map((cap) => (
                        <span
                          key={cap}
                          className="text-[10px] px-2 py-0.5 rounded-md bg-white/5 text-slate-300"
                        >
                          {cap}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                    <span className="text-[10px] text-slate-400 truncate" title={app.setupGuide}>
                      {app.oauthConfigured ? 'OAuth Ready' : app.apiSupported ? 'Missing Client ID' : 'API Pending'}
                    </span>
                    {app.status === 'connected' ? (
                      <button
                        onClick={() => handleDisconnectApp(app)}
                        className="text-xs px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30"
                      >
                        Disconnect
                      </button>
                    ) : (
                      <button
                        onClick={() => handleConnectApp(app)}
                        className="text-xs px-3 py-1.5 rounded-lg bg-sonic-blue/25 text-sonic-cyan border border-sonic-cyan/40 hover:bg-sonic-blue/40"
                      >
                        Connect
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB: SMART MEMORY */}
        {tab === 'memory' && (
          <div className="flex-1 overflow-y-auto p-5 max-w-4xl space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold">Smart Memory</h2>
                <p className="text-xs text-slate-400 mt-1">
                  User-controlled preferences and notes isolated per account.
                </p>
              </div>
              {user && (
                <button
                  onClick={async () => {
                    const res = await api.updatePreferences({ memoryEnabled: !user.memoryEnabled });
                    setUser(res.user);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                    user.memoryEnabled
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                      : 'bg-slate-700/40 border-slate-600 text-slate-300'
                  }`}
                >
                  Memory {user.memoryEnabled ? 'Enabled' : 'Disabled'}
                </button>
              )}
            </div>

            {!user ? (
              <div className="glass-card rounded-2xl p-6 text-center space-y-3">
                <p className="text-sm text-slate-300">Sign in to save, search, edit, and delete your private memories.</p>
                <button
                  onClick={() => setAuthModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-sonic-blue text-white text-sm font-semibold"
                >
                  Sign In / Register
                </button>
              </div>
            ) : (
              <>
                <form onSubmit={handleAddMemory} className="glass-card rounded-2xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
                  <select
                    value={memoryForm.category}
                    onChange={(e) => setMemoryForm((f) => ({ ...f, category: e.target.value as MemoryItem['category'] }))}
                    className="bg-navy-900 border border-sonic-blue/25 rounded-xl px-3 py-2 text-sm"
                  >
                    <option value="preference">Preference</option>
                    <option value="note">Note</option>
                    <option value="context">Context</option>
                    <option value="language">Language</option>
                  </select>
                  <input
                    value={memoryForm.key}
                    onChange={(e) => setMemoryForm((f) => ({ ...f, key: e.target.value }))}
                    placeholder="Title / Key"
                    className="bg-navy-900 border border-sonic-blue/25 rounded-xl px-3 py-2 text-sm"
                  />
                  <input
                    value={memoryForm.value}
                    onChange={(e) => setMemoryForm((f) => ({ ...f, value: e.target.value }))}
                    placeholder="Memory detail..."
                    className="bg-navy-900 border border-sonic-blue/25 rounded-xl px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-sonic-blue hover:bg-sonic-cyan hover:text-navy-950 font-semibold text-sm transition py-2"
                  >
                    <Plus className="w-4 h-4" /> Save
                  </button>
                </form>

                {memoryNotice && <p className="text-xs text-sonic-cyan">{memoryNotice}</p>}

                <div className="space-y-3">
                  {memories.length === 0 ? (
                    <p className="text-sm text-slate-400">No memories stored yet.</p>
                  ) : (
                    memories.map((mem) => (
                      <div key={mem.id} className="glass-card rounded-xl p-4 flex items-start justify-between gap-3">
                        <div>
                          <span className="text-[10px] uppercase tracking-wider text-sonic-cyan">{mem.category}</span>
                          <h4 className="font-semibold text-sm text-white">{mem.key}</h4>
                          <p className="text-xs text-slate-300 mt-1">{mem.value}</p>
                        </div>
                        <button
                          onClick={async () => {
                            await api.deleteMemory(mem.id);
                            setMemories((prev) => prev.filter((m) => m.id !== mem.id));
                          }}
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB: SETTINGS */}
        {tab === 'settings' && (
          <div className="flex-1 overflow-y-auto p-5 max-w-3xl space-y-5">
            <h2 className="text-xl font-bold">Settings &amp; API Diagnostics</h2>

            <div className="glass-card rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">Backend API Connections</h3>
                <button
                  onClick={async () => {
                    setTestingApis(true);
                    try {
                      setApiTestResult(await api.testApis());
                    } finally {
                      setTestingApis(false);
                    }
                  }}
                  disabled={testingApis}
                  className="px-3 py-1.5 rounded-lg bg-sonic-blue/25 border border-sonic-cyan/40 text-sonic-cyan text-xs font-semibold"
                >
                  {testingApis ? 'Testing...' : 'Test Groq & ElevenLabs'}
                </button>
              </div>
              <div className="text-xs space-y-2 text-slate-300">
                <p>
                  <strong>Groq API:</strong>{' '}
                  {systemStatus?.groq.configured ? `Configured (${systemStatus.groq.model})` : 'Not configured — add GROQ_API_KEY in server .env'}
                </p>
                <p>
                  <strong>ElevenLabs API:</strong>{' '}
                  {systemStatus?.elevenlabs.configured
                    ? `Configured (Voice ID: ${systemStatus.elevenlabs.voiceIdConfigured})`
                    : 'Not configured — add ELEVENLABS_API_KEY & ELEVENLABS_VOICE_ID in server .env'}
                </p>
              </div>
              {apiTestResult && (
                <div className="text-xs space-y-1.5 pt-2 border-t border-white/10">
                  <p className={apiTestResult.groq.ok ? 'text-emerald-400' : 'text-amber-400'}>
                    Groq test: {apiTestResult.groq.message}
                  </p>
                  <p className={apiTestResult.elevenlabs.ok ? 'text-emerald-400' : 'text-amber-400'}>
                    ElevenLabs test: {apiTestResult.elevenlabs.message}
                  </p>
                </div>
              )}
            </div>

            <div className="glass-card rounded-2xl p-5 space-y-3">
              <h3 className="font-semibold">Voice Playback Speed</h3>
              <div className="flex items-center gap-4">
                <input
                  type="range"
                  min={0.7}
                  max={1.2}
                  step={0.05}
                  value={voiceSpeed}
                  onChange={(e) => setVoiceSpeed(Number(e.target.value))}
                  className="flex-1 accent-sonic-cyan"
                />
                <span className="text-sm font-mono text-sonic-cyan">{voiceSpeed.toFixed(2)}x</span>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Auth Modal */}
      <AnimatePresence>
        {authModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.form
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              onSubmit={handleAuthSubmit}
              className="glass-panel rounded-2xl p-6 w-full max-w-md space-y-4 border border-sonic-cyan/40"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg">
                  {authMode === 'login' ? 'Sign In to SONIC AI' : 'Create SONIC AI Account'}
                </h3>
                <button type="button" onClick={() => setAuthModalOpen(false)}>
                  <X className="w-5 h-5 text-slate-400 hover:text-white" />
                </button>
              </div>
              {authError && <p className="text-xs text-rose-400">{authError}</p>}
              {authMode === 'register' && (
                <input
                  required
                  value={authForm.name}
                  onChange={(e) => setAuthForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Full Name"
                  className="w-full bg-navy-900 border border-sonic-blue/30 rounded-xl px-4 py-2.5 text-sm"
                />
              )}
              <input
                required
                type="email"
                value={authForm.email}
                onChange={(e) => setAuthForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="Email"
                className="w-full bg-navy-900 border border-sonic-blue/30 rounded-xl px-4 py-2.5 text-sm"
              />
              <input
                required
                type="password"
                minLength={6}
                value={authForm.password}
                onChange={(e) => setAuthForm((f) => ({ ...f, password: e.target.value }))}
                placeholder="Password"
                className="w-full bg-navy-900 border border-sonic-blue/30 rounded-xl px-4 py-2.5 text-sm"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-sonic-electric to-sonic-cyan text-navy-950 font-bold shadow-neon"
              >
                {authMode === 'login' ? 'Sign In' : 'Create Account'}
              </button>
              <button
                type="button"
                onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
                className="w-full text-xs text-sky-300 hover:underline"
              >
                {authMode === 'login' ? 'Need an account? Register' : 'Already have an account? Sign In'}
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
