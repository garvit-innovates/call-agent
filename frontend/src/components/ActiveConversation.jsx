import { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  PhoneOff,
  Volume2,
  Loader2,
  Send,
  Radio,
  Sparkles,
} from 'lucide-react';

function formatDuration(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function ActiveConversation({
  customerPhone,
  callStatus,
  duration,
  isMuted,
  micStatus,
  aiActivity, // 'idle' | 'listening' | 'customer_speaking' | 'thinking' | 'generating_speech' | 'speaking'
  messages,
  onToggleMute,
  onEndCall,
  onSendTextMessage,
  onToggleRecording,
  isRecording,
}) {
  const [draft, setDraft] = useState('');
  const chatEndRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, aiActivity]);

  const handleSend = (e) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSendTextMessage(trimmed);
    setDraft('');
  };

  const activityBanner = {
    customer_speaking: {
      icon: <Mic className="w-4 h-4 text-emerald-600 animate-pulse" />,
      text: 'Customer is speaking...',
      style: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    thinking: {
      icon: <Loader2 className="w-4 h-4 text-blue-600 animate-spin" />,
      text: 'AI is processing response...',
      style: 'bg-blue-50 text-blue-700 border-blue-200',
    },
    generating_speech: {
      icon: <Sparkles className="w-4 h-4 text-indigo-600 animate-pulse" />,
      text: 'AI is generating speech...',
      style: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    },
    speaking: {
      icon: <Volume2 className="w-4 h-4 text-indigo-600 animate-pulse" />,
      text: 'AI is speaking...',
      style: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    },
    listening: {
      icon: <Radio className="w-4 h-4 text-emerald-600" />,
      text: 'Listening for customer...',
      style: 'bg-slate-50 text-slate-700 border-slate-200',
    },
  }[aiActivity];

  const isAiBusy =
    aiActivity === 'thinking' ||
    aiActivity === 'generating_speech' ||
    aiActivity === 'speaking';

  return (
    <section className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden transition-all">
      {/* Top Bar */}
      <div className="px-6 py-4 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-base">{customerPhone}</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-white/10 text-slate-200">
                Browser Voice / Mock Call
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 mt-0.5">
              <span>Status: {callStatus}</span>
              <span>•</span>
              <span>Duration: {formatDuration(duration)}</span>
              <span>•</span>
              <span>
                Mic:{' '}
                {micStatus === 'denied'
                  ? 'Permission Denied'
                  : isMuted
                  ? 'Muted'
                  : 'Active'}
              </span>
              <span>•</span>
              <span>
                AI: {aiActivity === 'speaking' ? 'Speaking' : aiActivity === 'thinking' || aiActivity === 'generating_speech' ? 'Processing' : 'Ready'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              isMuted
                ? 'bg-amber-500/20 text-amber-200 hover:bg-amber-500/30 border border-amber-400/30'
                : 'bg-white/10 text-white hover:bg-white/20 border border-white/10'
            }`}
          >
            {isMuted ? (
              <>
                <MicOff className="w-4 h-4" />
                <span>Unmute</span>
              </>
            ) : (
              <>
                <Mic className="w-4 h-4" />
                <span>Mute</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onEndCall}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors cursor-pointer shadow-sm"
          >
            <PhoneOff className="w-4 h-4" />
            <span>End Call</span>
          </button>
        </div>
      </div>

      {/* Live Activity Indicator */}
      {activityBanner && (
        <div
          className={`px-6 py-2.5 border-b text-xs font-medium flex items-center gap-2 ${activityBanner.style}`}
        >
          {activityBanner.icon}
          <span>{activityBanner.text}</span>
        </div>
      )}

      {/* Chat Transcript */}
      <div className="p-6 space-y-4 max-h-96 overflow-y-auto bg-slate-50/60">
        {messages.length === 0 ? (
          <div className="text-center py-8 text-sm text-slate-400">
            Initializing conversation...
          </div>
        ) : (
          messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={idx}
                className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm shadow-xs ${
                    isUser
                      ? 'bg-blue-600 text-white rounded-br-sm'
                      : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm'
                  }`}
                >
                  <div
                    className={`text-[11px] font-semibold mb-1 ${
                      isUser ? 'text-blue-100' : 'text-slate-400'
                    }`}
                  >
                    {isUser ? 'Customer' : 'AI Agent'}
                  </div>
                  <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                  <div
                    className={`text-[10px] mt-1.5 ${
                      isUser ? 'text-blue-200 text-right' : 'text-slate-400'
                    }`}
                  >
                    {new Date(msg.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Voice / Message Controls */}
      <div className="px-6 py-4 bg-white border-t border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <button
          type="button"
          onClick={onToggleRecording}
          disabled={isMuted || isAiBusy || micStatus === 'denied'}
          className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
            isRecording
              ? 'bg-red-600 hover:bg-red-700 text-white animate-pulse'
              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
          }`}
        >
          <Mic className="w-4 h-4" />
          <span>{isRecording ? 'Stop Speaking' : 'Speak (Mic)'}</span>
        </button>

        <form onSubmit={handleSend} className="flex flex-1 gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            disabled={isAiBusy}
            placeholder="Or type customer message to test..."
            className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
          />
          <button
            type="submit"
            disabled={!draft.trim() || isAiBusy}
            className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </section>
  );
}
