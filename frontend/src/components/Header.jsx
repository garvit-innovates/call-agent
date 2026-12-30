import { PhoneCall, Wifi, WifiOff } from 'lucide-react';

export default function Header({ backendStatus }) {
  const isConnected = backendStatus === 'connected';
  const isChecking = backendStatus === 'checking';

  return (
    <header className="border-b border-slate-200 bg-white/90 backdrop-blur-sm sticky top-0 z-20">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
            <PhoneCall className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
              AI Calling Agent
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              AI-powered intelligent voice assistant.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
            Browser Voice / Mock Call
          </span>
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border ${
              isConnected
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : isChecking
                ? 'bg-amber-50 text-amber-700 border-amber-200'
                : 'bg-slate-100 text-slate-600 border-slate-200'
            }`}
            title={
              isConnected
                ? 'Backend server connected'
                : isChecking
                ? 'Checking backend connection...'
                : 'Backend offline — local UI preview'
            }
          >
            {isConnected ? (
              <Wifi className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <WifiOff className="w-3.5 h-3.5 text-slate-500" />
            )}
            <span>
              {isConnected
                ? 'Connected'
                : isChecking
                ? 'Connecting...'
                : 'Offline'}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
