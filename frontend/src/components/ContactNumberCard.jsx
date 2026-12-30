import { Phone, AlertCircle, Loader2 } from 'lucide-react';

const COUNTRY_CODES = [
  { code: '+91', label: 'IN (+91)' },
  { code: '+1', label: 'US (+1)' },
  { code: '+44', label: 'UK (+44)' },
  { code: '+61', label: 'AU (+61)' },
  { code: '+971', label: 'AE (+971)' },
];

export default function ContactNumberCard({
  countryCode,
  onCountryCodeChange,
  phoneNumber,
  onPhoneNumberChange,
  callMode,
  onCallModeChange,
  onStartCall,
  onClearAndCall,
  callStatus,
  error,
  isCallActive,
}) {
  const isConnecting = callStatus === 'Connecting';

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isCallActive && !isConnecting) {
      onStartCall();
    }
  };

  return (
    <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-slate-900">
            Start a Voice Conversation
          </h2>
          <p className="text-sm text-slate-500">
            Enter a customer phone number to launch a Browser Voice / Mock Call session.
          </p>
        </div>
        <StatusBadge status={callStatus} />
      </div>

      <div className="flex items-center gap-2 mb-4">
        <button
          type="button"
          disabled={isCallActive}
          onClick={() => onCallModeChange('mock')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-60 ${
            callMode === 'mock'
              ? 'bg-blue-50 text-blue-700 border-blue-200'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          Browser Voice (Mock)
        </button>
        <button
          type="button"
          disabled={isCallActive}
          onClick={() => onCallModeChange('exotel')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-60 ${
            callMode === 'exotel'
              ? 'bg-blue-50 text-blue-700 border-blue-200'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          Real Phone Call (Exotel)
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex flex-1 rounded-xl border border-slate-300 bg-white focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-100 transition-all overflow-hidden">
            <select
              aria-label="Country code"
              value={countryCode}
              onChange={(e) => onCountryCodeChange(e.target.value)}
              disabled={isCallActive}
              className="bg-slate-50 text-slate-800 font-medium text-sm px-3.5 py-3 border-r border-slate-200 focus:outline-none disabled:opacity-60 cursor-pointer"
            >
              {COUNTRY_CODES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code}
                </option>
              ))}
            </select>

            <input
              type="tel"
              inputMode="numeric"
              value={phoneNumber}
              onChange={(e) => onPhoneNumberChange(e.target.value)}
              disabled={isCallActive}
              placeholder="Enter customer mobile number"
              className="flex-1 px-4 py-3 text-slate-900 placeholder-slate-400 text-sm sm:text-base focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
            />
          </div>

          <button
            type="submit"
            disabled={isCallActive || isConnecting}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold text-sm sm:text-base shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer min-w-[130px]"
          >
            {isConnecting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Calling...</span>
              </>
            ) : (
              <>
                <Phone className="w-4 h-4" />
                <span>Call</span>
              </>
            )}
          </button>
        </div>

        {error && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            {error.toLowerCase().includes('already in progress') && onClearAndCall && (
              <button
                type="button"
                onClick={onClearAndCall}
                className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
              >
                Clear Active Calls & Call
              </button>
            )}
          </div>
        )}
      </form>
    </section>
  );
}

function StatusBadge({ status }) {
  const styles = {
    Ready: 'bg-slate-100 text-slate-700 border-slate-200',
    Connecting: 'bg-amber-50 text-amber-700 border-amber-200',
    Listening: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Thinking: 'bg-blue-50 text-blue-700 border-blue-200',
    Speaking: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    'Call Ended': 'bg-slate-100 text-slate-700 border-slate-200',
    Failed: 'bg-red-50 text-red-700 border-red-200',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border self-start sm:self-auto ${
        styles[status] || styles.Ready
      }`}
    >
      <span
        className={`w-2 h-2 rounded-full ${
          status === 'Listening'
            ? 'bg-emerald-500 animate-pulse'
            : status === 'Thinking'
            ? 'bg-blue-500 animate-pulse'
            : status === 'Speaking'
            ? 'bg-indigo-500 animate-pulse'
            : status === 'Connecting'
            ? 'bg-amber-500 animate-pulse'
            : status === 'Failed'
            ? 'bg-red-500'
            : 'bg-slate-400'
        }`}
      />
      {status}
    </span>
  );
}
