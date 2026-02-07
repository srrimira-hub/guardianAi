
import React, { useState, useEffect, useRef } from 'react';
// Correctly import getSecurityConsultation as it is the exported function in geminiService.ts
import { getSecurityConsultation } from '../services/ai';
import { AgeGroup, ChatMessage } from '../types';

interface SupportChatProps {
  ageGroup: AgeGroup;
  onClose: () => void;
}

export const SupportChat: React.FC<SupportChatProps> = ({ ageGroup, onClose }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'model', text: `Hello. I am your Guardian AI. I'm here to support you if you've encountered something upsetting online. How are you feeling today?` }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight);
  }, [messages, isTyping]);

  const handleSend = async () => {
    if (!input.trim()) return;
    
    const userMsg = input;
    setInput('');
    const newMessages: ChatMessage[] = [...messages, { role: 'user', text: userMsg }];
    setMessages(newMessages);
    setIsTyping(true);

    try {
      // Use getSecurityConsultation instead of non-existent getSupportResponse
      const response = await getSecurityConsultation(newMessages, ageGroup);
      setMessages([...newMessages, { role: 'model', text: response }]);
    } catch (error) {
      console.error(error);
      setMessages([...newMessages, { role: 'model', text: "I'm having a little trouble connecting right now, but I'm still here for you. Take a moment for yourself." }]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl flex flex-col h-[600px] overflow-hidden">
        {/* Header */}
        <div className="bg-indigo-600 p-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-white">
              <i className="fas fa-shield-heart text-xl"></i>
            </div>
            <div>
              <h3 className="text-white font-bold">Guardian Support</h3>
              <p className="text-indigo-100 text-xs">Empathetic AI Assistant</p>
            </div>
          </div>
          <button onClick={onClose} className="text-white hover:bg-white/10 p-2 rounded-full transition-colors">
            <i className="fas fa-times"></i>
          </button>
        </div>

        {/* Chat Area */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
          {messages.map((m, idx) => (
            <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] p-3 rounded-2xl ${
                m.role === 'user' 
                  ? 'bg-indigo-600 text-white rounded-tr-none' 
                  : 'bg-white border text-gray-800 rounded-tl-none shadow-sm'
              }`}>
                {m.text}
              </div>
            </div>
          ))}
          {isTyping && (
            <div className="flex justify-start">
              <div className="bg-white border p-3 rounded-2xl rounded-tl-none shadow-sm flex gap-1">
                <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"></span>
                <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce delay-100"></span>
                <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce delay-200"></span>
              </div>
            </div>
          )}
        </div>

        {/* Input */}
        <div className="p-4 bg-white border-t">
          <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Tell me how you're feeling..."
              className="flex-1 px-4 py-2 border rounded-full focus:ring-2 focus:ring-indigo-500 outline-none"
            />
            <button 
              onClick={handleSend}
              disabled={!input.trim()}
              className="bg-indigo-600 text-white w-10 h-10 rounded-full flex items-center justify-center hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              <i className="fas fa-paper-plane"></i>
            </button>
          </div>
          <p className="text-[10px] text-gray-400 mt-2 text-center">
            Guardian AI is not a substitute for professional mental health care. If in crisis, call emergency services.
          </p>
        </div>
      </div>
    </div>
  );
};
