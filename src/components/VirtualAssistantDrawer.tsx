import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Compass,
  ExternalLink,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Wrench,
  X,
} from 'lucide-react';
import {
  AssistantChatMessage,
  AssistantSourceCitation,
  AssistantThinkingDepth,
  AssistantToolCallTrace,
  AssistantUiAction,
  KumbungNode,
  Language,
  NavSection,
  WarehouseItem,
} from '../types/platform';

interface VirtualAssistantDrawerProps {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  lang: Language;
  activeSection: NavSection;
  ownerKey: string;
  kumbungs: KumbungNode[];
  inventory: WarehouseItem[];
  onKumbungUpdated: (node: KumbungNode) => void;
  onNavigateSection: (section: NavSection) => void;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

const STORAGE_KEY_PREFIX = 'kaffah_assistant_session_v1';

const COPY = {
  id: {
    buttonLabel: 'Asisten Kaffah',
    title: 'Kaffah Assistant',
    subtitlePrefix: 'Kopilot Agro-IoT, Koperasi & SDGs',
    resetChat: 'Percakapan Baru',
    depthLabel: 'Penalaran',
    depths: { low: 'Cepat', medium: 'Seimbang', high: 'Mendalam' },
    emptyTitle: 'Asisten Cerdas Islamicity 4B Kaffah',
    emptyBody:
      'Tanyakan kondisi mikroklimat kumbung, kendalikan misting/exhaust secara langsung, audit stok gudang & bagi hasil 80/20, atau unggah foto jamur/baglog untuk diagnosis.',
    placeholder: 'Tanya data live, kontrol kumbung, atau unggah foto jamur...',
    send: 'Kirim',
    stop: 'Henti',
    attachPhoto: 'Lampirkan foto jamur/kumbung',
    voiceStart: 'Dikte suara',
    voiceStop: 'Hentikan mikrofon',
    toolsExecuted: 'Aksi & Data Live',
    sourcesTitle: 'Referensi Web',
    navTriggered: 'Berpindah ke halaman',
    thinkingDefault: 'Menghubungkan kecerdasan agro-IoT...',
    imageTooLarge: 'Ukuran gambar maksimal 4 MB.',
    sectionNames: {
      overview: 'Ringkasan Eksekutif',
      iot: 'IoT Kumbung',
      pos_inventory: 'POS & Gudang',
      blockchain: 'Rantai Pasok',
      finance: 'Keuangan Koperasi',
      security_api: 'Keamanan & API',
    } as Record<NavSection, string>,
  },
  en: {
    buttonLabel: 'Kaffah Assistant',
    title: 'Kaffah Assistant',
    subtitlePrefix: 'Agro-IoT, Cooperative & SDGs Copilot',
    resetChat: 'New Chat',
    depthLabel: 'Reasoning',
    depths: { low: 'Fast', medium: 'Balanced', high: 'Deep' },
    emptyTitle: 'Islamicity 4B Kaffah Intelligent Assistant',
    emptyBody:
      'Inspect live kumbung telemetry, trigger misting or exhaust relays directly, audit warehouse stock & 80/20 profit share, or upload a mushroom/baglog photo for visual diagnosis.',
    placeholder: 'Ask live telemetry, actuate a chamber, or upload a photo...',
    send: 'Send',
    stop: 'Stop',
    attachPhoto: 'Attach mushroom/chamber photo',
    voiceStart: 'Voice input',
    voiceStop: 'Stop microphone',
    toolsExecuted: 'Live Actions & Tools',
    sourcesTitle: 'Web Sources',
    navTriggered: 'Switched workspace to',
    thinkingDefault: 'Analyzing Agro-IoT state...',
    imageTooLarge: 'Maximum image size is 4 MB.',
    sectionNames: {
      overview: 'Executive Overview',
      iot: 'IoT Chambers',
      pos_inventory: 'POS & Inventory',
      blockchain: 'Supply Chain',
      finance: 'Coop Finance',
      security_api: 'Security & API',
    } as Record<NavSection, string>,
  },
  ar: {
    buttonLabel: 'مساعد كفاح',
    title: 'مساعد كفاح الذكي',
    subtitlePrefix: 'مساعد إنترنت الأشياء والتعاونية والتنمية المستدامة',
    resetChat: 'محادثة جديدة',
    depthLabel: 'التفكير',
    depths: { low: 'سريع', medium: 'متوازن', high: 'عميق' },
    emptyTitle: 'المساعد الذكي لمنصة إسلاميسيتي كفاح',
    emptyBody:
      'اسأل عن قراءات الغرف الفطرية الحية، أو شغّل الرذاذ والتهوية مباشرة، أو راجع المخزون وتقاسم الأرباح 80/20، أو أرفق صورة للفطر للتشخيص.',
    placeholder: 'اسأل عن البيانات الحية أو تحكم بالغرف أو أرفق صورة...',
    send: 'إرسال',
    stop: 'إيقاف',
    attachPhoto: 'إرفاق صورة للفطر أو الغرفة',
    voiceStart: 'إدخال صوتي',
    voiceStop: 'إيقاف الميكروفون',
    toolsExecuted: 'الإجراءات والبيانات الحية',
    sourcesTitle: 'مصادر الويب',
    navTriggered: 'تم الانتقال إلى',
    thinkingDefault: 'جارٍ تحليل بيانات النظام...',
    imageTooLarge: 'الحد الأقصى لحجم الصورة 4 ميجابايت.',
    sectionNames: {
      overview: 'الملخص التنفيذي',
      iot: 'غرف إنترنت الأشياء',
      pos_inventory: 'نقاط البيع والمخزون',
      blockchain: 'سلسلة التوريد',
      finance: 'مالية التعاونية',
      security_api: 'الأمان والواجهات',
    } as Record<NavSection, string>,
  },
};

function renderInlineSegments(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 font-mono text-[11px] text-emerald-700 dark:text-emerald-300"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedAssistantText({ text }: { text: string }) {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: Array<{ ordered: boolean; content: string }> = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    const isOrdered = listItems[0].ordered;
    const Tag = isOrdered ? 'ol' : 'ul';
    blocks.push(
      <Tag
        key={keyPrefix}
        className={`space-y-1 my-1.5 ${
          isOrdered ? 'list-decimal pl-5' : 'list-disc pl-5'
        } text-[13px] leading-relaxed`}
      >
        {listItems.map((item, idx) => (
          <li key={idx}>{renderInlineSegments(item.content)}</li>
        ))}
      </Tag>,
    );
    listItems = [];
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trimEnd();
    const bulletMatch = line.match(/^\s*[-*•]\s+(.+)$/);
    const orderedMatch = line.match(/^\s*\d+[.)]\s+(.+)$/);

    if (bulletMatch) {
      if (listItems.length > 0 && listItems[0].ordered) flushList(`list-${index}`);
      listItems.push({ ordered: false, content: bulletMatch[1] });
      return;
    }
    if (orderedMatch) {
      if (listItems.length > 0 && !listItems[0].ordered) flushList(`list-${index}`);
      listItems.push({ ordered: true, content: orderedMatch[1] });
      return;
    }

    flushList(`list-${index}`);

    const trimmed = line.trim();
    if (!trimmed) {
      blocks.push(<div key={`gap-${index}`} className="h-1.5" />);
      return;
    }
    if (trimmed.startsWith('### ')) {
      blocks.push(
        <h4
          key={`h3-${index}`}
          className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mt-2.5 mb-1"
        >
          {renderInlineSegments(trimmed.slice(4))}
        </h4>,
      );
      return;
    }
    if (trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
      const headingBody = trimmed.startsWith('## ') ? trimmed.slice(3) : trimmed.slice(2);
      blocks.push(
        <h3
          key={`h2-${index}`}
          className="text-[13px] font-bold text-slate-900 dark:text-white mt-2.5 mb-1"
        >
          {renderInlineSegments(headingBody)}
        </h3>,
      );
      return;
    }
    blocks.push(
      <p key={`p-${index}`} className="text-[13px] leading-relaxed">
        {renderInlineSegments(trimmed)}
      </p>,
    );
  });

  flushList('list-end');

  return <div className="space-y-0.5">{blocks}</div>;
}

function getStorageKey(ownerKey: string): string {
  const safe = ownerKey.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 48) || 'default';
  return `${STORAGE_KEY_PREFIX}_${safe}`;
}

function createSessionId(): string {
  return `kaffah_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export const VirtualAssistantDrawer: React.FC<VirtualAssistantDrawerProps> = ({
  open,
  onOpen,
  onClose,
  lang,
  activeSection,
  ownerKey,
  kumbungs,
  inventory,
  onKumbungUpdated,
  onNavigateSection,
}) => {
  const t = COPY[lang];
  const storageKey = useMemo(() => getStorageKey(ownerKey), [ownerKey]);

  const [sessionId, setSessionId] = useState<string>(() => {
    try {
      const raw = localStorage.getItem(getStorageKey(ownerKey));
      if (raw) {
        const parsed = JSON.parse(raw) as { sessionId?: string };
        if (parsed.sessionId) return parsed.sessionId;
      }
    } catch {
      // ignore storage failure
    }
    return createSessionId();
  });

  const [messages, setMessages] = useState<AssistantChatMessage[]>(() => {
    try {
      const raw = localStorage.getItem(getStorageKey(ownerKey));
      if (raw) {
        const parsed = JSON.parse(raw) as { messages?: AssistantChatMessage[] };
        if (Array.isArray(parsed.messages)) {
          return parsed.messages.slice(-24);
        }
      }
    } catch {
      // ignore storage failure
    }
    return [];
  });

  const [thinkingDepth, setThinkingDepth] = useState<AssistantThinkingDepth>('medium');
  const [input, setInput] = useState('');
  const [pendingImage, setPendingImage] = useState<{
    dataUrl: string;
    mimeType: string;
    name: string;
  } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [isListening, setIsListening] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const pendingResetRef = useRef(false);

  const speechSupported = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as Record<string, unknown>;
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  }, []);

  // Reload stored conversation when owner changes
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          sessionId?: string;
          messages?: AssistantChatMessage[];
        };
        setSessionId(parsed.sessionId || createSessionId());
        setMessages(Array.isArray(parsed.messages) ? parsed.messages.slice(-24) : []);
      } else {
        setSessionId(createSessionId());
        setMessages([]);
      }
    } catch {
      // ignore
    }
  }, [storageKey]);

  // Persist conversation cleanly (strip bulky base64 thumbnails beyond last 3 images)
  useEffect(() => {
    try {
      const compact = messages.slice(-20).map((m, idx, arr) => {
        const keepImage = idx >= arr.length - 3;
        return keepImage ? m : { ...m, imagePreviewUrl: undefined };
      });
      localStorage.setItem(storageKey, JSON.stringify({ sessionId, messages: compact }));
    } catch {
      // ignore quota error
    }
  }, [messages, sessionId, storageKey]);

  // Scroll to newest message when open or streaming
  useEffect(() => {
    if (!open) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [open, messages, isStreaming]);

  // Escape key closes drawer
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const lowStockCount = useMemo(
    () => inventory.filter((item) => item.stockKg <= item.minThresholdKg).length,
    [inventory],
  );

  const quickPrompts = useMemo(() => {
    const firstChamber = kumbungs[0]?.name || 'Kumbung 01';
    if (lang === 'en') {
      const base = [
        'Analyze live microclimate status across all kumbung chambers right now',
        `Check warehouse stock alerts (${lowStockCount} low SKU) & recent POS orders`,
        'Summarize monthly cooperative revenue & 80/20 Sharia profit distribution',
        `Turn ON misting for ${firstChamber} and explain expected humidity response`,
      ];
      if (activeSection === 'overview') {
        base[3] = 'Review our SDGs & KOMPOS certification readiness based on current harvest data';
      }
      return base;
    }
    if (lang === 'ar') {
      return [
        'حلل حالة المناخ الدقيق الحية لجميع غرف الفطر الآن',
        'راجع تنبيهات مخزون المستودع والطلبات الحديثة',
        'لخص إيرادات التعاونية الشهرية وتوزيع الأرباح 80/20',
        `شغّل نظام الرذاذ في ${firstChamber} واشرح الأثر المتوقع`,
      ];
    }

    const baseId = [
      'Analisis kondisi suhu, kelembapan, & CO2 live seluruh kumbung saat ini',
      `Audit stok gudang menipis (${lowStockCount} SKU) dan order POS terbaru`,
      'Ringkas keuangan koperasi bulan ini & bagi hasil syariah 80/20 petani',
      `Nyalakan misting pada ${firstChamber} dan cek target kelembapannya`,
    ];
    if (activeSection === 'overview') {
      baseId[3] = 'Evaluasi kesiapan sertifikasi SDGs & KOMPOS dari histori panen koperasi';
    } else if (activeSection === 'finance') {
      baseId[0] = 'Audit tren pendapatan harian 7 hari terakhir & settlement bank API';
    }
    return baseId;
  }, [activeSection, kumbungs, lang, lowStockCount]);

  const handleResetChat = useCallback(() => {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
    setStatusText('');
    setMessages([]);
    setSessionId(createSessionId());
    pendingResetRef.current = true;
    setUploadError(null);
  }, []);

  const handleStopStream = useCallback(() => {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
    setStatusText('');
  }, []);

  const handleImagePick = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      if (file.size > 4 * 1024 * 1024) {
        setUploadError(t.imageTooLarge);
        return;
      }
      setUploadError(null);
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPendingImage({
            dataUrl: reader.result,
            mimeType: file.type || 'image/jpeg',
            name: file.name,
          });
        }
      };
      reader.readAsDataURL(file);
    },
    [t.imageTooLarge],
  );

  const toggleVoice = useCallback(() => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechCtor) return;

    const rec = new SpeechCtor();
    rec.lang = lang === 'en' ? 'en-US' : lang === 'ar' ? 'ar-SA' : 'id-ID';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setInput((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    setIsListening(true);
    rec.start();
  }, [isListening, lang]);

  const sendMessage = useCallback(
    async (overridePrompt?: string) => {
      const prompt = (overridePrompt ?? input).trim();
      if ((!prompt && !pendingImage) || isStreaming) return;

      const userMsgId = `u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const assistantMsgId = `a_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const attached = pendingImage;

      const userMsg: AssistantChatMessage = {
        id: userMsgId,
        role: 'user',
        text: prompt || (lang === 'id' ? 'Analisis gambar ini' : 'Analyze this image'),
        createdAt: new Date().toISOString(),
        imagePreviewUrl: attached?.dataUrl,
      };

      const assistantPlaceholder: AssistantChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        text: '',
        createdAt: new Date().toISOString(),
        thinkingDepth,
        toolCalls: [],
        citations: [],
      };

      const historyPayload = messages
        .filter((m) => !m.error && m.text.trim().length > 0)
        .slice(-8)
        .map((m) => ({ role: m.role, text: m.text }));

      setMessages((prev) => [...prev, userMsg, assistantPlaceholder]);
      if (!overridePrompt) setInput('');
      setPendingImage(null);
      setUploadError(null);
      setIsStreaming(true);
      setStatusText(t.thinkingDefault);

      const controller = new AbortController();
      abortControllerRef.current = controller;
      const shouldReset = pendingResetRef.current;
      pendingResetRef.current = false;

      try {
        const res = await fetch('/api/ai/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            message: userMsg.text,
            sessionId,
            ownerKey,
            lang,
            activeSection,
            thinkingDepth,
            imageBase64: attached?.dataUrl,
            imageMimeType: attached?.mimeType,
            resetSession: shouldReset,
            history: historyPayload,
          }),
        });

        if (!res.ok) {
          let errText = `HTTP ${res.status}`;
          try {
            const errJson = (await res.json()) as { error?: string };
            if (errJson.error) errText = errJson.error;
          } catch {
            // fallback status text
          }
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId ? { ...m, text: errText, error: true } : m,
            ),
          );
          setIsStreaming(false);
          setStatusText('');
          return;
        }

        if (!res.body) {
          throw new Error('Response stream unavailable');
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';

        const handleEvent = (ev: Record<string, unknown>) => {
          const evType = String(ev.type || '');
          if (evType === 'status' && typeof ev.text === 'string') {
            setStatusText(ev.text);
          } else if (evType === 'delta' && typeof ev.text === 'string') {
            setStatusText('');
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantMsgId ? { ...m, text: m.text + ev.text } : m)),
            );
          } else if (evType === 'tool_call') {
            const trace: AssistantToolCallTrace = {
              name: String(ev.name || 'tool'),
              summary: String(ev.summary || ''),
              status: ev.status === 'error' ? 'error' : 'ok',
            };
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? { ...m, toolCalls: [...(m.toolCalls || []), trace] }
                  : m,
              ),
            );
          } else if (evType === 'ui_action' && ev.action && typeof ev.action === 'object') {
            const action = ev.action as AssistantUiAction;
            if (action.type === 'kumbung_updated' && action.node) {
              onKumbungUpdated(action.node);
            } else if (action.type === 'navigate' && action.section) {
              onNavigateSection(action.section);
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId ? { ...m, navTarget: action.section } : m,
                ),
              );
            }
          } else if (evType === 'citations' && Array.isArray(ev.citations)) {
            const cleanCitations = ev.citations.filter(
              (c): c is AssistantSourceCitation =>
                Boolean(c && typeof c === 'object' && typeof (c as { url?: unknown }).url === 'string'),
            );
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantMsgId ? { ...m, citations: cleanCitations } : m)),
            );
          } else if (evType === 'error') {
            const errMsg = typeof ev.error === 'string' ? ev.error : 'Asisten mengalami gangguan.';
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      text: m.text ? `${m.text}\n\n${errMsg}` : errMsg,
                      error: true,
                    }
                  : m,
              ),
            );
          }
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          let splitIdx = buffer.indexOf('\n\n');
          while (splitIdx !== -1) {
            const rawBlock = buffer.slice(0, splitIdx);
            buffer = buffer.slice(splitIdx + 2);
            const lines = rawBlock.split('\n');
            for (const line of lines) {
              const trimmedLine = line.trim();
              if (!trimmedLine.startsWith('data:')) continue;
              const jsonStr = trimmedLine.slice(5).trim();
              if (!jsonStr) continue;
              try {
                const parsed = JSON.parse(jsonStr) as Record<string, unknown>;
                handleEvent(parsed);
              } catch {
                // ignore malformed chunk
              }
            }
            splitIdx = buffer.indexOf('\n\n');
          }
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          const msg = err instanceof Error ? err.message : 'Koneksi gagal';
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId ? { ...m, text: msg, error: true } : m,
            ),
          );
        }
      } finally {
        setIsStreaming(false);
        setStatusText('');
        abortControllerRef.current = null;
      }
    },
    [
      activeSection,
      input,
      isStreaming,
      lang,
      messages,
      onKumbungUpdated,
      onNavigateSection,
      ownerKey,
      pendingImage,
      sessionId,
      t.thinkingDefault,
      thinkingDepth,
    ],
  );

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={onOpen}
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-lg shadow-emerald-900/25 border border-emerald-400/40 transition-colors whitespace-nowrap shrink-0"
          aria-label={t.buttonLabel}
        >
          <Sparkles className="w-4 h-4" />
          <span>{t.buttonLabel}</span>
        </button>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="flex-1 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={onClose}
            aria-hidden="true"
          />

          <aside
            role="dialog"
            aria-label={t.title}
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
            className="w-full max-w-lg h-full bg-white dark:bg-[#111921] border-l border-slate-200 dark:border-slate-800 flex flex-col shadow-2xl"
          >
            {/* Header */}
            <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1116] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-emerald-600/15 border border-emerald-500/35 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Bot className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {t.title}
                    </h2>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 shrink-0">
                      LIVE
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {t.sectionNames[activeSection]} · {kumbungs.length} Kumbung ·{' '}
                    {lowStockCount > 0 ? `${lowStockCount} Low SKU` : 'Stok Aman'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleResetChat}
                  title={t.resetChat}
                  className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
                  aria-label={t.resetChat}
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Reasoning Depth Bar */}
            <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-2 text-[11px]">
              <span className="text-slate-500 dark:text-slate-400 font-medium">
                {t.depthLabel}:
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-100 dark:bg-[#0B1116] p-0.5">
                {(['low', 'medium', 'high'] as AssistantThinkingDepth[]).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setThinkingDepth(level)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      thinkingDepth === level
                        ? 'bg-white dark:bg-[#192430] text-emerald-700 dark:text-emerald-300 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {t.depths[level]}
                  </button>
                ))}
              </div>
            </div>

            {/* Messages Thread */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
              {messages.length === 0 ? (
                <div className="space-y-4 pt-2">
                  <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-4 space-y-1.5">
                    <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <span>{t.emptyTitle}</span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {t.emptyBody}
                    </p>
                  </div>

                  <div className="space-y-2">
                    {quickPrompts.map((prompt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => void sendMessage(prompt)}
                        className="w-full text-left px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1116]/70 hover:border-emerald-500/50 hover:bg-emerald-500/5 text-xs text-slate-700 dark:text-slate-200 transition-colors leading-snug"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg, index) => {
                  const isUser = msg.role === 'user';
                  const isLastAssistant = !isUser && index === messages.length - 1;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} gap-1.5`}
                    >
                      <div
                        className={`max-w-[92%] rounded-xl px-3.5 py-2.5 border ${
                          isUser
                            ? 'bg-emerald-600 text-white border-emerald-500'
                            : msg.error
                              ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                              : 'bg-slate-50 dark:bg-[#0B1116] border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {msg.imagePreviewUrl && (
                          <img
                            src={msg.imagePreviewUrl}
                            alt="Uploaded preview"
                            className="mb-2 max-h-44 rounded-lg object-cover border border-white/20"
                          />
                        )}

                        {!isUser && msg.toolCalls && msg.toolCalls.length > 0 && (
                          <div className="mb-2 pb-2 border-b border-slate-200/80 dark:border-slate-800 space-y-1">
                            <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                              <Wrench className="w-3 h-3 text-emerald-500" />
                              <span>{t.toolsExecuted}</span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {msg.toolCalls.map((call, tcIdx) => (
                                <span
                                  key={tcIdx}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-[10px] font-mono text-emerald-700 dark:text-emerald-300"
                                >
                                  <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />
                                  <span>{call.name}</span>
                                  {call.summary && (
                                    <span className="text-slate-500 dark:text-slate-400">
                                      ({call.summary})
                                    </span>
                                  )}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {isUser ? (
                          <p className="text-[13px] leading-relaxed whitespace-pre-wrap">
                            {msg.text}
                          </p>
                        ) : msg.text ? (
                          <FormattedAssistantText text={msg.text} />
                        ) : isLastAssistant && isStreaming ? (
                          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 py-0.5">
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-500" />
                            <span>{statusText || t.thinkingDefault}</span>
                          </div>
                        ) : null}

                        {!isUser && isLastAssistant && isStreaming && msg.text && statusText && (
                          <div className="mt-2 pt-1.5 border-t border-slate-200/70 dark:border-slate-800 flex items-center gap-1.5 text-[11px] text-emerald-600 dark:text-emerald-400">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            <span>{statusText}</span>
                          </div>
                        )}

                        {!isUser && msg.navTarget && (
                          <button
                            type="button"
                            onClick={() => onNavigateSection(msg.navTarget!)}
                            className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
                          >
                            <Compass className="w-3 h-3" />
                            <span>
                              {t.navTriggered}: {t.sectionNames[msg.navTarget]}
                            </span>
                          </button>
                        )}

                        {!isUser && msg.citations && msg.citations.length > 0 && (
                          <div className="mt-2.5 pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-1">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                              {t.sourcesTitle}
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {msg.citations.slice(0, 5).map((cite, cIdx) => (
                                <a
                                  key={cIdx}
                                  href={cite.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-200/60 dark:bg-slate-800 hover:bg-emerald-500/15 text-[11px] text-slate-700 dark:text-slate-300 max-w-[210px] truncate"
                                >
                                  <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                                  <span className="truncate">{cite.title || cite.url}</span>
                                </a>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Composer Footer */}
            <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1116] space-y-2">
              {uploadError && (
                <p className="text-[11px] text-rose-600 dark:text-rose-400">{uploadError}</p>
              )}

              {pendingImage && (
                <div className="flex items-center justify-between gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111921]">
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={pendingImage.dataUrl}
                      alt={pendingImage.name}
                      className="w-10 h-10 rounded object-cover shrink-0"
                    />
                    <span className="text-xs text-slate-600 dark:text-slate-300 truncate">
                      {pendingImage.name}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingImage(null)}
                    className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-white"
                    aria-label="Remove attachment"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="flex items-end gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImagePick}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isStreaming}
                  title={t.attachPhoto}
                  aria-label={t.attachPhoto}
                  className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111921] text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 disabled:opacity-50 shrink-0"
                >
                  <ImagePlus className="w-4 h-4" />
                </button>

                {speechSupported && (
                  <button
                    type="button"
                    onClick={toggleVoice}
                    disabled={isStreaming}
                    title={isListening ? t.voiceStop : t.voiceStart}
                    aria-label={isListening ? t.voiceStop : t.voiceStart}
                    className={`p-2.5 rounded-xl border shrink-0 transition-colors ${
                      isListening
                        ? 'border-rose-500 bg-rose-500/15 text-rose-600 dark:text-rose-400'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111921] text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400'
                    }`}
                  >
                    {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>
                )}

                <textarea
                  rows={1}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void sendMessage();
                    }
                  }}
                  placeholder={t.placeholder}
                  className="flex-1 resize-none max-h-28 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111921] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />

                {isStreaming ? (
                  <button
                    type="button"
                    onClick={handleStopStream}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shrink-0 whitespace-nowrap"
                  >
                    <Square className="w-3.5 h-3.5" />
                    <span>{t.stop}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void sendMessage()}
                    disabled={!input.trim() && !pendingImage}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-semibold shrink-0 whitespace-nowrap"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{t.send}</span>
                  </button>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
