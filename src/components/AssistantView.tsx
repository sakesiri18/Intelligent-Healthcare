import React, { useEffect, useRef, useState } from 'react';
import { MessageSquareText, RotateCcw, Send, ShieldAlert } from 'lucide-react';
import type { ChatMessage, Department } from '../types';

interface AssistantViewProps {
  departments: Department[];
  initialPrompt?: string | null;
  onClearInitialPrompt?: () => void;
}

const SUGGESTED_PROMPTS = [
  'How do I register a new patient?',
  'Explain the appointment booking and rescheduling process',
  'What documents should I upload for insurance verification?',
  'How do copays and overdue billing reviews work?',
];

const INITIAL_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: 'Hello! I am MediAdmin AI, your healthcare administrative assistant. I can help you with patient registration steps, booking or rescheduling appointments, hospital departments, insurance paperwork, and general billing inquiries. (For medical advice or emergencies, please contact a licensed clinician or emergency services.)',
  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
};

export function AssistantView({
  departments,
  initialPrompt,
  onClearInitialPrompt,
}: AssistantViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      void sendMessage(initialPrompt.trim());
      onClearInitialPrompt?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;

    setError(null);
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setSending(true);

    try {
      const response = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: messages
            .filter((m) => m.id !== 'welcome')
            .slice(-10)
            .map((m) => ({ role: m.role, text: m.text })),
          context: {
            departments: departments.map((d) => d.name),
            topic: 'general',
          },
        }),
      });

      const payload = (await response.json()) as { reply?: string; error?: string };
      if (!response.ok || !payload.reply) {
        setError(payload.error || 'Could not reach the administrative assistant. Please try again.');
        return;
      }

      const aiMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: payload.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch {
      setError('Network error while contacting the AI assistant. Please check your connection and retry.');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleReset = () => {
    setMessages([INITIAL_MESSAGE]);
    setError(null);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Main Chat Panel */}
      <div className="lg:col-span-8 bg-white border border-[#E2E8F0] rounded-xl flex flex-col h-[calc(100vh-11rem)] min-h-[520px]">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0">
              <MessageSquareText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm font-semibold text-[#0F172A] truncate">
                MediAdmin AI Assistant
              </h2>
              <p className="text-xs text-[#64748B] truncate">
                Administrative support for patients and clinic staff
              </p>
            </div>
          </div>
          <button
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#475569] border border-[#E2E8F0] hover:bg-[#F8FAFC] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            New Chat
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F8FAFC]/60">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-[#1D4ED8] text-white'
                    : 'bg-white text-[#0F172A] border border-[#E2E8F0]'
                }`}
              >
                {msg.text}
              </div>
              <span className="text-[11px] text-[#94A3B8] mt-1 tabular-nums">{msg.timestamp}</span>
            </div>
          ))}

          {sending && (
            <div className="flex items-start">
              <div className="bg-white border border-[#E2E8F0] rounded-xl px-4 py-3 text-sm text-[#64748B]">
                Thinking…
              </div>
            </div>
          )}

          {error && (
            <div className="px-4 py-3 text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg" role="alert">
              {error}
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Input */}
        <form onSubmit={handleSubmit} className="p-4 border-t border-[#E2E8F0] bg-white flex gap-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={2000}
            placeholder="Ask about booking, registration, insurance, or billing..."
            className="flex-1 px-4 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            Send
          </button>
        </form>
      </div>

      {/* Sidebar Guidance */}
      <div className="lg:col-span-4 space-y-5">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <h3 className="font-display text-sm font-semibold text-[#0F172A] mb-3">
            Quick Administrative Questions
          </h3>
          <div className="space-y-2">
            {SUGGESTED_PROMPTS.map((q) => (
              <button
                key={q}
                onClick={() => void sendMessage(q)}
                disabled={sending}
                className="w-full text-left px-3.5 py-2.5 text-xs font-medium text-[#334155] border border-[#E2E8F0] hover:border-[#93C5FD] hover:bg-[#EFF6FF]/60 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A] mb-2">
            <ShieldAlert className="w-4 h-4 text-[#B45309]" />
            Administrative Scope Notice
          </div>
          <p className="text-xs leading-relaxed text-[#475569]">
            MediAdmin AI strictly assists with hospital administration such as scheduling, registration, billing, insurance steps, and filing. It does not provide medical diagnoses, symptom checks, or treatment advice. For urgent medical concerns, contact emergency services immediately.
          </p>
        </div>
      </div>
    </div>
  );
}
