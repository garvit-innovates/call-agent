import { X, Phone, Clock, Calendar, CheckCircle2, ListChecks } from 'lucide-react';

function formatDuration(seconds) {
  if (!seconds && seconds !== 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function ConversationModal({ conversation, onClose }) {
  if (!conversation) return null;

  const summary = conversation.aiSummary || {};
  const messages = conversation.messages || [];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              {conversation.customerName || conversation.customerPhone}
            </h3>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1">
              <span className="inline-flex items-center gap-1">
                <Phone className="w-3.5 h-3.5" />
                {conversation.customerPhone}
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                {new Date(conversation.createdAt).toLocaleString()}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {formatDuration(conversation.duration)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Collected Customer Details */}
          {(conversation.collectedDetails?.name ||
            conversation.collectedDetails?.age ||
            conversation.collectedDetails?.location ||
            conversation.customerName ||
            conversation.customerAge ||
            conversation.customerLocation) && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-xs font-medium text-slate-500 mb-0.5">Name</div>
                <div className="text-sm font-semibold text-slate-900">
                  {conversation.collectedDetails?.name || conversation.customerName || '—'}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-xs font-medium text-slate-500 mb-0.5">Age</div>
                <div className="text-sm font-semibold text-slate-900">
                  {conversation.collectedDetails?.age || conversation.customerAge || '—'}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-xs font-medium text-slate-500 mb-0.5">Location</div>
                <div className="text-sm font-semibold text-slate-900">
                  {conversation.collectedDetails?.location || conversation.customerLocation || '—'}
                </div>
              </div>
            </div>
          )}

          {/* Status & Lead Qualification */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-xs font-medium text-slate-500 mb-1">
                Lead Qualification
              </div>
              <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-blue-600" />
                {conversation.leadStatus || summary.finalLeadStatus || 'UNKNOWN'}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-xs font-medium text-slate-500 mb-1">
                Final Call Status
              </div>
              <div className="text-sm font-bold text-slate-900">
                {conversation.callStatus || 'Completed'}
              </div>
            </div>
          </div>

          {/* AI Summary */}
          <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-5 space-y-3">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ListChecks className="w-4 h-4 text-blue-600" />
              AI-Generated Summary
            </h4>

            {summary.customerInterest && (
              <div>
                <span className="text-xs font-semibold text-slate-600">
                  Customer Interest:{' '}
                </span>
                <span className="text-sm text-slate-800">
                  {summary.customerInterest}
                </span>
              </div>
            )}

            {Array.isArray(summary.mainRequirements) &&
              summary.mainRequirements.length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-slate-600 mb-1">
                    Important Customer Requirements:
                  </div>
                  <ul className="list-disc list-inside text-sm text-slate-800 space-y-0.5">
                    {summary.mainRequirements.map((req, i) => (
                      <li key={i}>{req}</li>
                    ))}
                  </ul>
                </div>
              )}

            {Array.isArray(summary.questionsAsked) &&
              summary.questionsAsked.length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-slate-600 mb-1">
                    Questions Asked:
                  </div>
                  <ul className="list-disc list-inside text-sm text-slate-800 space-y-0.5">
                    {summary.questionsAsked.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}

            {Array.isArray(summary.objectionsRaised) &&
              summary.objectionsRaised.length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-slate-600 mb-1">
                    Objections Raised:
                  </div>
                  <ul className="list-disc list-inside text-sm text-slate-800 space-y-0.5">
                    {summary.objectionsRaised.map((obj, i) => (
                      <li key={i}>{obj}</li>
                    ))}
                  </ul>
                </div>
              )}

            {summary.importantInformation && (
              <div>
                <span className="text-xs font-semibold text-slate-600">
                  Important Information:{' '}
                </span>
                <span className="text-sm text-slate-800">
                  {summary.importantInformation}
                </span>
              </div>
            )}

            {summary.suggestedNextAction && (
              <div className="pt-2 border-t border-blue-100">
                <span className="text-xs font-semibold text-blue-700">
                  Suggested Next Action:{' '}
                </span>
                <span className="text-sm font-medium text-slate-900">
                  {summary.suggestedNextAction}
                </span>
              </div>
            )}

            {!summary.customerInterest &&
              (conversation.shortSummary || conversation.summary) && (
                <p className="text-sm text-slate-800">
                  {conversation.shortSummary || conversation.summary}
                </p>
              )}
          </div>

          {/* Complete Transcript */}
          <div>
            <h4 className="text-sm font-bold text-slate-900 mb-3">
              Complete Conversation Transcript
            </h4>
            <div className="space-y-3 bg-slate-50 rounded-xl p-4 border border-slate-200">
              {messages.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-4">
                  No messages recorded.
                </p>
              ) : (
                messages.map((m, idx) => {
                  const isUser = m.role === 'user';
                  return (
                    <div
                      key={idx}
                      className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-xl px-3.5 py-2.5 text-sm ${
                          isUser
                            ? 'bg-blue-600 text-white'
                            : 'bg-white text-slate-800 border border-slate-200'
                        }`}
                      >
                        <div
                          className={`text-[10px] font-semibold mb-0.5 ${
                            isUser ? 'text-blue-100' : 'text-slate-400'
                          }`}
                        >
                          {isUser ? 'Customer' : 'AI Agent'} •{' '}
                          {new Date(m.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                        <p className="leading-relaxed whitespace-pre-wrap">
                          {m.text}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
