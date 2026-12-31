import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { io } from 'socket.io-client';
import Header from './components/Header';
import ContactNumberCard from './components/ContactNumberCard';
import ActiveConversation from './components/ActiveConversation';
import RecentConversations from './components/RecentConversations';
import ConversationModal from './components/ConversationModal';

function validatePhone(countryCode, rawNumber) {
  const digits = rawNumber.replace(/\D/g, '');
  if (!digits) {
    return 'Please enter a customer mobile number.';
  }
  if (countryCode === '+91' && digits.length !== 10) {
    return 'Please enter a valid 10-digit Indian mobile number.';
  }
  if (digits.length < 7 || digits.length > 15) {
    return 'Please enter a valid phone number (7 to 15 digits).';
  }
  return null;
}

export default function App() {
  const [backendStatus, setBackendStatus] = useState('checking'); // 'checking' | 'connected' | 'offline'
  const [countryCode, setCountryCode] = useState('+91');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [callMode, setCallMode] = useState('mock'); // 'mock' | 'exotel'
  const [formError, setFormError] = useState('');

  // Call state
  const [isCallActive, setIsCallActive] = useState(false);
  const [activeCallId, setActiveCallId] = useState(null);
  const [activePhone, setActivePhone] = useState('');
  const [callStatus, setCallStatus] = useState('Ready');
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [micStatus, setMicStatus] = useState('unknown'); // unknown | active | denied
  const [aiActivity, setAiActivity] = useState('idle');
  const [isRecording, setIsRecording] = useState(false);
  const [messages, setMessages] = useState([]);
  const [liveNotice, setLiveNotice] = useState('');

  // History & modal
  const [conversations, setConversations] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [selectedConversation, setSelectedConversation] = useState(null);

  const timerRef = useRef(null);
  const streamRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const audioPlayerRef = useRef(null);
  const socketRef = useRef(null);
  const activeCallIdRef = useRef(null);

  useEffect(() => {
    activeCallIdRef.current = activeCallId;
  }, [activeCallId]);

  const fetchRecentCalls = async () => {
    setLoadingHistory(true);
    try {
      const res = await axios.get('/api/calls', { timeout: 5000 });
      if (res.data?.success && Array.isArray(res.data.data)) {
        setConversations(res.data.data);
      }
    } catch {
      // Handled by health status
    } finally {
      setLoadingHistory(false);
    }
  };

  const checkBackendHealth = async () => {
    setBackendStatus('checking');
    try {
      const res = await axios.get('/api/health', { timeout: 3000 });
      if (res.data?.status === 'ok') {
        setBackendStatus('connected');
        return { ok: true, data: res.data };
      }
      setBackendStatus('offline');
      return { ok: false, data: res.data };
    } catch {
      setBackendStatus('offline');
      return { ok: false, data: null };
    }
  };

  useEffect(() => {
    checkBackendHealth().then(({ ok }) => {
      if (ok) fetchRecentCalls();
    });

    const socketUrl =
      import.meta.env.VITE_SOCKET_URL ||
      (import.meta.env.DEV ? 'http://127.0.0.1:5000' : window.location.origin);
    const socket = io(socketUrl, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('connect', () => {
      setBackendStatus('connected');
    });

    socket.on('disconnect', () => {
      setBackendStatus('offline');
    });

    socket.on('call:status', ({ callId, status }) => {
      if (callId && String(callId) === String(activeCallIdRef.current)) {
        setCallStatus(status);
      }
    });

    socket.on('ai:thinking', ({ callId, thinking }) => {
      if (callId && String(callId) === String(activeCallIdRef.current) && thinking) {
        setAiActivity('thinking');
      }
    });

    socket.on('ai:speaking', ({ callId, speaking }) => {
      if (callId && String(callId) === String(activeCallIdRef.current) && speaking) {
        setAiActivity('speaking');
      }
    });

    socket.on('call:error', ({ message }) => {
      if (message) setLiveNotice(message);
    });

    socket.on('conversation:user-message', ({ callId, message }) => {
      if (callId && String(callId) === String(activeCallIdRef.current) && message?.text) {
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (last && last.role === 'user' && last.text === message.text) return prev;
          return [...prev, message];
        });
      }
    });

    socket.on('conversation:ai-message', ({ callId, message }) => {
      if (callId && String(callId) === String(activeCallIdRef.current) && message?.text) {
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (last && last.role === 'assistant' && last.text === message.text) return prev;
          return [...prev, message];
        });
      }
    });

    socket.on('call:ended', ({ callId }) => {
      if (callId && String(callId) === String(activeCallIdRef.current)) {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.onstop = null;
          mediaRecorderRef.current.stop();
        }
        stopAudioPlayback();
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        setIsRecording(false);
        setIsCallActive(false);
        setCallStatus('Call Ended');
        setAiActivity('idle');
        setActiveCallId(null);
        fetchRecentCalls();
      }
    });

    return () => {
      clearInterval(timerRef.current);
      socket.disconnect();
      stopAudioPlayback();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    if (isCallActive) {
      timerRef.current = setInterval(() => {
        setDuration((d) => d + 1);
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [isCallActive]);

  const stopAudioPlayback = () => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current.src = '';
      audioPlayerRef.current = null;
    }
  };

  const playAudioFromUrl = (url) =>
    new Promise((resolve) => {
      stopAudioPlayback();
      const audio = new Audio(url);
      audioPlayerRef.current = audio;
      setCallStatus('Speaking');
      setAiActivity('speaking');

      audio.onended = () => {
        audioPlayerRef.current = null;
        resolve();
      };
      audio.onerror = () => {
        audioPlayerRef.current = null;
        setLiveNotice('Audio playback failed in browser.');
        resolve();
      };
      audio.play().catch(() => {
        setLiveNotice('Browser blocked autoplay. Click Speak or interact with the page.');
        resolve();
      });
    });

  const playBase64Mp3 = async (base64) => {
    const byteChars = atob(base64);
    const byteNumbers = new Array(byteChars.length);
    for (let i = 0; i < byteChars.length; i += 1) {
      byteNumbers[i] = byteChars.charCodeAt(i);
    }
    const blob = new Blob([new Uint8Array(byteNumbers)], { type: 'audio/mpeg' });
    const url = URL.createObjectURL(blob);
    await playAudioFromUrl(url);
    URL.revokeObjectURL(url);
  };

  const requestMicrophone = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicStatus('denied');
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      setMicStatus('active');
      return true;
    } catch {
      setMicStatus('denied');
      return false;
    }
  };

  const handleStartCall = async () => {
    setFormError('');
    setLiveNotice('');

    const validationError = validatePhone(countryCode, phoneNumber);
    if (validationError) {
      setFormError(validationError);
      return;
    }

    const fullPhone = `${countryCode}${phoneNumber.replace(/\D/g, '')}`;

    if (callMode === 'exotel') {
      const confirmed = window.confirm(
        `Place a real outbound phone call via Exotel to ${fullPhone}?`
      );
      if (!confirmed) {
        return;
      }
    }

    setCallStatus('Connecting');

    const health = await checkBackendHealth();
    if (!health.ok) {
      setFormError(
        'Backend server or MongoDB is unavailable. Ensure MongoDB and the backend server (port 5000) are running.'
      );
      setCallStatus('Failed');
      return;
    }

    if (callMode === 'mock') {
      const micOk = await requestMicrophone();
      if (!micOk) {
        setFormError(
          'Microphone permission is required for Browser Voice / Mock Call mode. Please allow microphone access and try again.'
        );
        setCallStatus('Failed');
        return;
      }
    }

    try {
      const res = await axios.post(
        '/api/calls/start',
        {
          phoneNumber: fullPhone,
          mode: callMode,
          confirmRealCall: callMode === 'exotel',
        },
        { timeout: 25000 }
      );

      const { call, greeting, greetingAudioBase64, ttsError } = res.data.data;

      setActiveCallId(call._id);
      setActivePhone(call.customerPhone);
      setDuration(0);
      setIsMuted(false);
      setIsRecording(false);
      setMessages([greeting]);
      setIsCallActive(true);

      socketRef.current?.emit('join:call', { callId: call._id });

      if (ttsError) {
        setLiveNotice(`Voice playback unavailable: ${ttsError}`);
      }

      if (greetingAudioBase64) {
        await playBase64Mp3(greetingAudioBase64);
      }

      setCallStatus('Listening');
      setAiActivity('listening');
    } catch (err) {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      const msg = err.response?.data?.error?.message || err.message || 'Failed to start call.';
      setFormError(msg);
      setCallStatus('Failed');
      setIsCallActive(false);
    }
  };

  const handleSendTextMessage = async (text) => {
    if (!isCallActive || !activeCallId) return;
    setLiveNotice('');

    const optimisticUserMsg = {
      role: 'user',
      text,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUserMsg]);
    setCallStatus('Thinking');
    setAiActivity('thinking');

    try {
      const res = await axios.post(
        '/api/conversations/message',
        { callId: activeCallId, message: text },
        { timeout: 30000 }
      );

      const { assistantMessage, metadata } = res.data.data;
      setMessages((prev) => [...prev, assistantMessage]);

      // Generate ElevenLabs TTS audio on laptop only in Browser Voice (Mock) mode
      if (callMode === 'mock') {
        setAiActivity('generating_speech');
        try {
          const ttsRes = await axios.post(
            '/api/conversations/speak',
            { text: assistantMessage.text, callId: activeCallId },
            { responseType: 'blob', timeout: 25000 }
          );
          const audioUrl = URL.createObjectURL(ttsRes.data);
          await playAudioFromUrl(audioUrl);
          URL.revokeObjectURL(audioUrl);
        } catch (ttsErr) {
          let ttsMsg = 'ElevenLabs voice generation unavailable.';
          if (ttsErr.response?.data instanceof Blob) {
            try {
              const parsed = JSON.parse(await ttsErr.response.data.text());
              ttsMsg = parsed?.error?.message || ttsMsg;
            } catch {
              // ignore
            }
          }
          setLiveNotice(ttsMsg);
        }
      }

      if (metadata?.shouldEndCall) {
        await handleEndCall();
        return;
      }

      setCallStatus('Listening');
      setAiActivity('listening');
    } catch (err) {
      const msg = err.response?.data?.error?.message || err.message || 'Failed to process message.';
      setLiveNotice(msg);
      setCallStatus('Listening');
      setAiActivity('listening');
    }
  };

  const handleToggleRecording = () => {
    if (isMuted || micStatus === 'denied' || !streamRef.current) return;

    if (!isRecording) {
      setLiveNotice('');
      audioChunksRef.current = [];
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const recorder = mimeType
        ? new MediaRecorder(streamRef.current, { mimeType })
        : new MediaRecorder(streamRef.current);

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        if (blob.size < 500) {
          setLiveNotice('Recording was too short. Please speak clearly and try again.');
          setAiActivity('listening');
          return;
        }

        setCallStatus('Thinking');
        setAiActivity('thinking');

        try {
          const formData = new FormData();
          formData.append('audio', blob, 'recording.webm');
          if (activeCallIdRef.current) {
            formData.append('callId', activeCallIdRef.current);
          }

          const sttRes = await axios.post('/api/conversations/transcribe', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
            timeout: 25000,
          });

          const transcript = sttRes.data?.data?.text?.trim();
          if (!transcript) {
            setLiveNotice('Could not transcribe speech clearly. Please try again.');
            setCallStatus('Listening');
            setAiActivity('listening');
            return;
          }

          await handleSendTextMessage(transcript);
        } catch (err) {
          const msg =
            err.response?.data?.error?.message ||
            err.message ||
            'Speech-to-text transcription failed.';
          setLiveNotice(msg);
          setCallStatus('Listening');
          setAiActivity('listening');
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setAiActivity('customer_speaking');
    } else {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (streamRef.current) {
      streamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !nextMuted;
      });
    }
    if (nextMuted && isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      setAiActivity('listening');
    }
  };

  const handleEndCall = async () => {
    const endingCallId = activeCallIdRef.current;
    const finalDuration = duration;

    if (isRecording && mediaRecorderRef.current?.state !== 'inactive') {
      mediaRecorderRef.current.onstop = null;
      mediaRecorderRef.current.stop();
    }
    stopAudioPlayback();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;

    setIsRecording(false);
    setIsCallActive(false);
    setCallStatus('Call Ended');
    setAiActivity('idle');
    setActiveCallId(null);

    if (endingCallId) {
      try {
        await axios.post(
          '/api/calls/end',
          { callId: endingCallId, duration: finalDuration },
          { timeout: 25000 }
        );
        await fetchRecentCalls();
      } catch (err) {
        setFormError(
          err.response?.data?.error?.message || 'Call ended, but failed to save summary.'
        );
      }
    }
  };

  const handleClearAndCall = async () => {
    setFormError('');
    try {
      await axios.post('/api/calls/clear-active', {}, { timeout: 5000 });
      await fetchRecentCalls();
      await handleStartCall();
    } catch (err) {
      setFormError(err.response?.data?.error?.message || 'Failed to clear active calls.');
    }
  };

  const handleRefreshHistory = async () => {
    const health = await checkBackendHealth();
    if (health.ok) {
      await fetchRecentCalls();
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Header backendStatus={backendStatus} />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <ContactNumberCard
          countryCode={countryCode}
          onCountryCodeChange={setCountryCode}
          phoneNumber={phoneNumber}
          onPhoneNumberChange={setPhoneNumber}
          callMode={callMode}
          onCallModeChange={setCallMode}
          onStartCall={handleStartCall}
          onClearAndCall={handleClearAndCall}
          callStatus={callStatus}
          error={formError}
          isCallActive={isCallActive}
        />

        {liveNotice && isCallActive && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            {liveNotice}
          </div>
        )}

        {isCallActive && (
          <ActiveConversation
            customerPhone={activePhone}
            callStatus={callStatus}
            duration={duration}
            isMuted={isMuted}
            micStatus={micStatus}
            aiActivity={aiActivity}
            messages={messages}
            onToggleMute={handleToggleMute}
            onEndCall={handleEndCall}
            onSendTextMessage={handleSendTextMessage}
            onToggleRecording={handleToggleRecording}
            isRecording={isRecording}
          />
        )}

        <RecentConversations
          conversations={conversations}
          loading={loadingHistory}
          onRefresh={handleRefreshHistory}
          onSelectConversation={setSelectedConversation}
        />
      </main>

      <ConversationModal
        conversation={selectedConversation}
        onClose={() => setSelectedConversation(null)}
      />
    </div>
  );
}
