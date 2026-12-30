import { RefreshCw, Clock, Phone, ChevronRight, MessageSquare } from 'lucide-react';

function formatDuration(seconds) {
  if (!seconds && seconds !== 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const LEAD_BADGES = {
  INTERESTED: { label: 'Interested', style: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  NOT_INTERESTED: { label: 'Not Interested', style: 'bg-slate-100 text-slate-700 border-slate-200' },
  CALLBACK_REQUESTED: { label: 'Callback Requested', style: 'bg-amber-50 text-amber-700 border-amber-200' },
  UNKNOWN: { label: 'Unknown', style: 'bg-slate-100 text-slate-600 border-slate-200' },
};

const CALL_STATUS_BADGES = {
  Completed: 'bg-blue-50 text-blue-700 border-blue-200',
  Failed: 'bg-red-50 text-red-700 border-red-200',
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export default function RecentConversations({
  conversations,
  loading,
  onRefresh,
  onSelectConversation,
}) {
  return (
    <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-8">
      <div className="flex items-center justify-between gap-4 mb-5">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-slate-900">
            Recent Conversations
          </h2>
          <p className="text-sm text-slate-500">
            Click any call record to inspect the full transcript and AI summary.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {conversations.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-slate-200 rounded-xl">
          <MessageSquare className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-medium text-slate-600">No conversations yet</p>
          <p className="text-xs text-slate-400 mt-1">
            Start a call above to see saved transcripts and summaries here.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {conversations.map((conv) => {
            const lead = LEAD_BADGES[conv.leadStatus] || LEAD_BADGES.UNKNOWN;
            const statusStyle =
              CALL_STATUS_BADGES[conv.callStatus] || CALL_STATUS_BADGES.Completed;

            return (
              <button
                key={conv.id || conv._id}
                type="button"
                onClick={() => onSelectConversation(conv)}
                className="w-full text-left py-4 px-3 -mx-3 rounded-xl hover:bg-slate-50 transition-colors flex items-start justify-between gap-4 group cursor-pointer"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900 text-sm sm:text-base flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      {conv.customerName
                        ? `${conv.customerName} (${conv.customerPhone})`
                        : conv.customerPhone}
                    </span>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${lead.style}`}
                    >
                      {lead.label}
                    </span>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${statusStyle}`}
                    >
                      {conv.callStatus}
                    </span>
                  </div>

                  <p className="text-sm text-slate-600 line-clamp-2">
                    {conv.shortSummary || conv.summary || 'No summary available.'}
                  </p>

                  {(conv.collectedDetails?.name ||
                    conv.collectedDetails?.age ||
                    conv.collectedDetails?.location ||
                    conv.customerAge ||
                    conv.customerLocation) && (
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                      {(conv.collectedDetails?.name || conv.customerName) && (
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200">
                          Name: {conv.collectedDetails?.name || conv.customerName}
                        </span>
                      )}
                      {(conv.collectedDetails?.age || conv.customerAge) && (
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200">
                          Age: {conv.collectedDetails?.age || conv.customerAge}
                        </span>
                      )}
                      {(conv.collectedDetails?.location || conv.customerLocation) && (
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200">
                          Location: {conv.collectedDetails?.location || conv.customerLocation}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                    <span>
                      {new Date(conv.createdAt).toLocaleString([], {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatDuration(conv.duration)}
                    </span>
                  </div>
                </div>

                <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-slate-600 shrink-0 mt-1 transition-colors" />
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
