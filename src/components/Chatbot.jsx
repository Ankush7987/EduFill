import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, X, Send, Loader2, Bot } from 'lucide-react';
import { getApiBaseUrl } from '../utils/apiBase';

const API_BASE_URL = getApiBaseUrl();

export default function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);

  const [messages, setMessages] = useState([
    {
      role: 'model',
      text: 'Namaste! 👋 Main Edufills ka AI Assistant hu. Form filling ya documents se juda koi sawal hai toh poochein!',
    },
  ]);

  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput('');

    const historyForApi = messages.slice(-10).map((m) => ({
      role: m.role === 'model' ? 'model' : 'user',
      text: m.text,
    }));

    setMessages((prev) => [...prev, { role: 'user', text: userMessage }]);
    setIsLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMessage,
          history: historyForApi,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.reply) {
        throw new Error(data?.message || 'Unable to reach AI assistant right now.');
      }

      setMessages((prev) => [...prev, { role: 'model', text: String(data.reply) }]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'model',
          text: `Maaf kijiye, abhi AI response nahi aa paya: ${error.message || 'Please try again.'}`,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed bottom-20 right-3 md:bottom-6 md:right-6 z-[9999]">
      {isOpen && (
        <div className="bg-white w-[calc(100vw-1.5rem)] max-w-[360px] h-[68vh] max-h-[460px] rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-gray-200 mb-3 animate-in slide-in-from-bottom-5">
          <div className="bg-gradient-to-r from-emerald-500 to-teal-600 p-4 flex justify-between items-center text-white shadow-md">
            <div className="flex items-center gap-2">
              <div className="bg-white text-emerald-600 p-1.5 rounded-full"><Bot size={20} /></div>
              <div>
                <h3 className="font-extrabold text-sm">EduBot (AI Support)</h3>
                <p className="text-[10px] text-emerald-100 flex items-center gap-1"><span className="w-1.5 h-1.5 bg-green-300 rounded-full animate-pulse"></span> Online</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close EduBot chat"
              title="Close EduBot chat"
              className="hover:bg-white/20 p-1.5 rounded-full transition-colors"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 p-4 overflow-y-auto bg-gray-50 space-y-4">
            {messages.map((msg, index) => (
              <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] p-3 rounded-2xl text-sm whitespace-pre-wrap break-words ${
                    msg.role === 'user'
                      ? 'bg-indigo-600 text-white rounded-br-sm'
                      : 'bg-white border border-gray-200 text-gray-800 rounded-bl-sm shadow-sm'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-white border border-gray-200 text-gray-500 p-3 rounded-2xl rounded-bl-sm shadow-sm flex items-center gap-2">
                  <Loader2 size={16} className="animate-spin" /> <span className="text-xs font-medium">Typing...</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={handleSend} className="p-3 bg-white border-t border-gray-100 flex gap-2 items-end">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend(e);
                }
              }}
              placeholder="Ask about forms, docs..."
              className="flex-1 bg-gray-50 border border-gray-200 focus:border-emerald-500 focus:bg-white focus:ring-0 rounded-2xl px-4 py-2.5 text-sm outline-none transition-all resize-none overflow-y-auto"
              disabled={isLoading}
              rows={Math.min(input.split('\n').length || 1, 4)}
              style={{ minHeight: '44px', maxHeight: '120px' }}
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              aria-label="Send message"
              title="Send message"
              className="bg-emerald-500 hover:bg-emerald-600 disabled:bg-gray-300 text-white p-2.5 rounded-full transition-all flex-shrink-0 mb-0.5"
            >
              <Send size={18} aria-hidden="true" />
            </button>
          </form>
        </div>
      )}

      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open EduBot AI Chat Assistant"
          title="Open EduBot AI Chat Assistant"
          className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:scale-105 active:scale-95 text-white p-4 rounded-full shadow-2xl transition-all flex items-center justify-center relative"
        >
          <MessageSquare size={26} aria-hidden="true" />
          <span className="sr-only">Open EduBot AI Chat Assistant</span>
          <span className="absolute -top-1 -right-1 flex h-4 w-4" aria-hidden="true">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-4 w-4 bg-red-500 border-2 border-white"></span>
          </span>
        </button>
      )}
    </div>
  );
}
