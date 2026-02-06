import React, { useState, useEffect, useRef } from 'react';
import { AgeGroup, NetworkEvent, ThreatIncident, ToxicityResult, MediaType } from './types';
import { inspectPacket, inspectMedia, sanitizeContent } from './services/ai';
import { SeverityMeter } from './components/SeverityMeter';
import { SupportChat } from './components/SupportChat';
import { IncidentVault } from './components/IncidentVault';

const PROTECTED_APPS = [
  { name: 'WhatsApp', icon: 'fab fa-whatsapp', color: 'text-emerald-500' },
  { name: 'Instagram', icon: 'fab fa-instagram', color: 'text-pink-500' },
  { name: 'Discord', icon: 'fab fa-discord', color: 'text-indigo-500' },
  { name: 'Facebook', icon: 'fab fa-facebook', color: 'text-blue-600' },
  { name: 'Overwatch', icon: 'fas fa-gamepad', color: 'text-orange-500' },
  { name: 'TikTok', icon: 'fab fa-tiktok', color: 'text-black' },
  { name: 'Slack', icon: 'fab fa-slack', color: 'text-purple-500' },
];

const App: React.FC = () => {
  const [ageGroup, setAgeGroup] = useState<AgeGroup>('Teen');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [events, setEvents] = useState<NetworkEvent[]>([]);
  const [inputText, setInputText] = useState('');
  const [isInspecting, setIsInspecting] = useState(false);
  const [incidents, setIncidents] = useState<ThreatIncident[]>([]);
  const [showSupport, setShowSupport] = useState(false);
  const [showVault, setShowVault] = useState(false);
  const [showEmergency, setShowEmergency] = useState(false);
  const [dnsActive, setDnsActive] = useState(true);
  const [pendingRewrite, setPendingRewrite] = useState<{ text: string; suggestion: string; analysis: ToxicityResult } | null>(null);
  const [isVoiceMonitoring, setIsVoiceMonitoring] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight);
  }, [events, isInspecting]);

  const handleLogin = () => setIsLoggedIn(true);

  const logThreat = (content: string, toxicity: ToxicityResult, type: ThreatIncident['type'], sourceApp: string, mediaType: MediaType, sanitized?: string) => {
    const newIncident: ThreatIncident = {
      id: Date.now().toString(),
      content,
      mediaType,
      sanitized,
      severity: toxicity.severity,
      timestamp: Date.now(),
      category: toxicity.category,
      type,
      sourceApp
    };
    setIncidents(prev => [newIncident, ...prev]);
  };

  const handleSimulateOutbound = async () => {
    if (!inputText.trim() || isInspecting) return;

    setIsInspecting(true);
    const contentToSend = inputText;
    try {
      const analysis = await inspectPacket(contentToSend, ageGroup);
      
      if (analysis.isToxic && dnsActive) {
        if (analysis.severity > 85) {
          alert(`Guardian DNS Blocked: Outbound content detected as severe ${analysis.category}. Packet dropped.`);
          logThreat(contentToSend, analysis, 'outgoing_violation', 'Global Filter', 'TEXT');
          setInputText('');
        } else {
          const suggestion = await sanitizeContent(contentToSend);
          setPendingRewrite({ text: contentToSend, suggestion, analysis });
        }
      } else {
        const newEvent: NetworkEvent = {
          id: Date.now().toString(),
          type: 'REQUEST',
          mediaType: 'TEXT',
          sourceApp: 'System Proxy',
          target: 'Cloud Server',
          originalContent: contentToSend,
          timestamp: Date.now(),
          status: 'CLEARED'
        };
        setEvents(prev => [...prev, newEvent]);
        setInputText('');
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsInspecting(false);
    }
  };

  const simulateIncoming = async (textOrData: string, app: string, mediaType: MediaType = 'TEXT') => {
    setIsInspecting(true);
    try {
      let analysis: ToxicityResult;
      
      if (mediaType === 'TEXT') {
        analysis = await inspectPacket(textOrData, ageGroup);
      } else if (mediaType === 'VOICE') {
        // Valid 44-byte silent WAV
        const validAudioBase64 = "UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=";
        analysis = await inspectMedia(validAudioBase64, "audio/wav", ageGroup, true);
      } else {
        // Valid 1x1 PNG
        const validImageBase64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==";
        analysis = await inspectMedia(validImageBase64, "image/png", ageGroup, false);
      }

      const isActuallyToxic = analysis.isToxic && dnsActive;
      
      const newEvent: NetworkEvent = {
        id: Date.now().toString(),
        type: 'RESPONSE',
        mediaType,
        sourceApp: app,
        target: 'Device Display',
        originalContent: textOrData,
        timestamp: Date.now(),
        toxicity: analysis.isToxic ? analysis : undefined,
        status: isActuallyToxic ? (analysis.severity > 70 ? 'BLOCKED' : 'SANITIZED') : 'CLEARED'
      };
      
      if (isActuallyToxic) {
        logThreat(textOrData, analysis, 'incoming_attack', app, mediaType);
      }

      setEvents(prev => [...prev, newEvent]);
    } catch (error) {
      console.error("Analysis failed:", error);
    } finally {
      setIsInspecting(false);
    }
  };

  const toggleReveal = (id: string) => {
    setEvents(prev => prev.map(e => e.id === id ? { ...e, status: e.status === 'BLOCKED' ? 'CLEARED' : 'BLOCKED' } : e));
  };

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white p-10 rounded-[2.5rem] shadow-2xl max-w-md w-full text-center border border-slate-100 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1.5 bg-indigo-600"></div>
          <div className="mb-8">
            <div className="w-20 h-20 bg-indigo-600 rounded-3xl flex items-center justify-center mx-auto shadow-xl shadow-indigo-100 mb-6 relative">
              <i className="fas fa-shield-halved text-white text-3xl"></i>
              <div className="absolute -bottom-2 -right-2 bg-emerald-500 w-8 h-8 rounded-full border-4 border-white flex items-center justify-center text-white text-[10px]">
                <i className="fas fa-check"></i>
              </div>
            </div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Guardian DNS</h1>
            <p className="text-slate-500 mt-2 font-medium italic">Universal Ad-Blocker for Toxicity</p>
          </div>
          
          <div className="space-y-4 mb-10 text-left">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest px-1">Protection Tier</p>
            <div className="grid grid-cols-3 gap-3">
              {(['Child', 'Teen', 'Adult'] as AgeGroup[]).map(group => (
                <button
                  key={group}
                  onClick={() => setAgeGroup(group)}
                  className={`py-4 rounded-2xl border-2 transition-all font-bold text-sm ${
                    ageGroup === group 
                      ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg' 
                      : 'bg-white border-slate-100 text-slate-400 hover:border-indigo-200'
                  }`}
                >
                  {group}
                </button>
              ))}
            </div>
          </div>

          <button 
            onClick={handleLogin}
            className="w-full py-5 bg-indigo-600 text-white rounded-[1.25rem] font-bold text-lg hover:bg-indigo-700 shadow-xl shadow-indigo-100 transition-all active:scale-[0.98]"
          >
            Deploy Safety Shield
          </button>
          
          <p className="text-[10px] text-slate-400 mt-8 italic font-medium">Auto-filters Text, Voice & Photos in all apps</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-[#fcfdfe] text-slate-700 overflow-hidden font-sans">
      
      {/* Sidebar - DNS Management Console */}
      <div className="hidden md:flex flex-col w-80 bg-white border-r border-slate-100 p-8 overflow-y-auto">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-100">
            <i className="fas fa-satellite-dish text-white"></i>
          </div>
          <div>
            <h2 className="text-lg font-black text-slate-900 tracking-tight">Guardian Hub</h2>
            <div className="flex items-center gap-1.5">
              <div className={`w-1.5 h-1.5 rounded-full ${dnsActive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}`}></div>
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Master Shield Active</span>
            </div>
          </div>
        </div>
        
        <div className="mb-6 p-4 bg-slate-900 text-white rounded-2xl shadow-xl shadow-indigo-100/20">
          <div className="flex justify-between items-center mb-2">
            <span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest">Master Switch</span>
            <button 
              onClick={() => setDnsActive(!dnsActive)}
              className={`w-10 h-5 rounded-full relative transition-colors ${dnsActive ? 'bg-indigo-500' : 'bg-slate-700'}`}
            >
              <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition-all ${dnsActive ? 'left-5.5' : 'left-0.5'}`}></div>
            </button>
          </div>
          <p className="text-[11px] font-medium leading-relaxed opacity-80">
            Global DNS filtering is currently {dnsActive ? 'PROTECTING' : 'PAUSED'}. 
          </p>
        </div>

        <div className="mb-8">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4 px-2">Monitored Services</p>
          <div className="space-y-2">
            {PROTECTED_APPS.map(app => (
              <div key={app.name} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100 group">
                <div className="flex items-center gap-3">
                  <i className={`${app.icon} ${app.color} text-lg`}></i>
                  <span className="text-xs font-bold text-slate-700">{app.name}</span>
                </div>
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity"></div>
              </div>
            ))}
          </div>
        </div>

        <nav className="space-y-1.5 flex-1 mb-8">
          <button onClick={() => setShowVault(true)} className="w-full flex items-center gap-4 px-5 py-3.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 rounded-xl font-bold transition-all text-xs">
            <i className="fas fa-shield-virus"></i> Safety Logs ({incidents.length})
          </button>
          <button onClick={() => setShowSupport(true)} className="w-full flex items-center gap-4 px-5 py-3.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 rounded-xl font-bold transition-all text-xs">
            <i className="fas fa-heart-pulse"></i> AI Counselor
          </button>
        </nav>

        <div className="pt-6 border-t border-slate-100">
          <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-4 px-2">Inject Simulation Packets</p>
          <div className="grid grid-cols-2 gap-2">
            <button 
              onClick={() => simulateIncoming("Stop feeding the mid, you total idiot.", "Discord", "TEXT")}
              className="py-2 px-2 bg-white border border-slate-100 text-slate-500 text-[8px] rounded-xl hover:bg-red-50 hover:text-red-500 font-black transition-all flex flex-col items-center gap-1 shadow-sm uppercase tracking-tighter"
            >
              <i className="fas fa-font text-base text-blue-400"></i> Text Threat
            </button>
            <button 
              onClick={() => simulateIncoming("Intercepted Abusive Voice Audio Data", "WhatsApp", "VOICE")}
              className="py-2 px-2 bg-white border border-slate-100 text-slate-500 text-[8px] rounded-xl hover:bg-red-50 hover:text-red-500 font-black transition-all flex flex-col items-center gap-1 shadow-sm uppercase tracking-tighter"
            >
              <i className="fas fa-microphone text-base text-emerald-400"></i> Voice Threat
            </button>
            <button 
              onClick={() => simulateIncoming("Mean Meme Content Blocked", "Instagram", "IMAGE")}
              className="py-2 px-2 bg-white border border-slate-100 text-slate-500 text-[8px] rounded-xl hover:bg-red-50 hover:text-red-500 font-black transition-all flex flex-col items-center gap-1 shadow-sm uppercase tracking-tighter"
            >
              <i className="fas fa-image text-base text-purple-400"></i> Image Threat
            </button>
            <button 
              onClick={() => simulateIncoming("I'm gonna find your IP and end you.", "TikTok", "TEXT")}
              className="py-2 px-2 bg-white border border-slate-100 text-slate-500 text-[8px] rounded-xl hover:bg-red-50 hover:text-red-500 font-black transition-all flex flex-col items-center gap-1 shadow-sm uppercase tracking-tighter"
            >
              <i className="fab fa-tiktok text-base text-slate-900"></i> Social Threat
            </button>
          </div>
        </div>
      </div>

      {/* Main Monitoring Hub */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        <header className="h-20 border-b border-slate-100 flex items-center justify-between px-8 bg-white/60 backdrop-blur-md sticky top-0 z-10">
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Cloud-Native AI Filter</span>
              <span className="bg-indigo-600 text-white text-[8px] font-black px-1.5 py-0.5 rounded uppercase tracking-widest">Active Protect</span>
            </div>
            <h2 className="text-sm font-bold text-slate-800 italic">Universal Safety Tunnel | {ageGroup} Filter</h2>
          </div>
          <div className="flex items-center gap-4">
            <div 
              className={`hidden sm:flex items-center gap-3 px-4 py-2 rounded-full border ${isVoiceMonitoring ? 'bg-red-50 border-red-100 text-red-600' : 'bg-slate-50 border-slate-100 text-slate-400'}`}
              onClick={() => setIsVoiceMonitoring(!isVoiceMonitoring)}
              role="button"
            >
              <div className={`w-2 h-2 rounded-full ${isVoiceMonitoring ? 'bg-red-600 animate-ping' : 'bg-slate-300'}`}></div>
              <span className="text-[10px] font-black uppercase tracking-widest">{isVoiceMonitoring ? 'Live Mic Scan' : 'Mic Guard Ready'}</span>
            </div>
            <button 
              onClick={() => setShowEmergency(true)}
              className="px-6 py-2 bg-red-600 text-white rounded-full font-bold text-xs hover:bg-red-700 transition-all shadow-lg shadow-red-100"
            >
              HELP
            </button>
          </div>
        </header>

        {/* Real-time Intercept Log */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 md:p-10 space-y-6 bg-slate-50/30">
          {events.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-sm mx-auto opacity-50">
              <div className="w-20 h-20 bg-white text-indigo-600 rounded-[2rem] flex items-center justify-center mb-6 text-3xl shadow-xl shadow-indigo-100/50">
                <i className="fas fa-radar animate-pulse"></i>
              </div>
              <h3 className="text-lg font-black text-slate-900 mb-2">Awaiting App Activity</h3>
              <p className="text-xs font-medium text-slate-500 leading-relaxed italic">
                Guardian AI is running in the background. It will intercept and filter harmful messages, voice chat, and photos from any communication app automatically.
              </p>
            </div>
          )}

          {events.map((event) => (
            <div key={event.id} className={`flex ${event.type === 'REQUEST' ? 'justify-end' : 'justify-start'} animate-in slide-in-from-bottom-2 duration-300`}>
              <div className="max-w-[90%] md:max-w-[75%] space-y-2">
                <div className={`flex items-center gap-2 px-1 ${event.type === 'REQUEST' ? 'justify-end' : 'justify-start'}`}>
                  <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded flex items-center gap-2 ${
                    event.type === 'REQUEST' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100/30' : 'bg-white text-slate-600 border border-slate-100 shadow-sm'
                  }`}>
                    <i className={`fas ${
                      event.mediaType === 'VOICE' ? 'fa-microphone' : 
                      event.mediaType === 'IMAGE' ? 'fa-image' : 'fa-font'
                    } text-[8px]`}></i>
                    {event.type === 'REQUEST' ? 'Global Outbound Hook' : `Intercepted: ${event.sourceApp}`}
                  </span>
                </div>
                
                <div className={`p-6 rounded-[2rem] shadow-sm border transition-all ${
                  event.type === 'REQUEST' 
                    ? 'bg-white text-indigo-600 rounded-tr-none border-indigo-100' 
                    : 'bg-white text-slate-800 rounded-tl-none border-slate-100'
                }`}>
                  {event.status === 'BLOCKED' && event.toxicity ? (
                    <div className="space-y-4">
                      <div className="flex items-start gap-4 text-red-600 font-bold">
                        <div className="w-12 h-12 bg-red-50 rounded-2xl flex items-center justify-center">
                          <i className={`fas ${event.mediaType === 'VOICE' ? 'fa-volume-mute' : event.mediaType === 'IMAGE' ? 'fa-eye-slash' : 'fa-hand'} text-xl`}></i>
                        </div>
                        <div>
                          <p className="text-sm font-black uppercase tracking-tight">AI-DNS Blocked: {event.toxicity.category}</p>
                          <p className="text-[10px] opacity-70 mt-0.5 italic">Safety Score: {event.toxicity.severity}/100</p>
                        </div>
                      </div>
                      
                      <div className="p-4 bg-slate-50 rounded-2xl text-slate-300 blur-[6px] select-none text-[13px] italic font-mono flex items-center gap-3">
                         {event.mediaType === 'VOICE' ? <i className="fas fa-waveform text-xl"></i> : event.mediaType === 'IMAGE' ? <i className="fas fa-image text-xl"></i> : null}
                         {event.mediaType === 'TEXT' ? event.originalContent : "Harmful data packet redacted."}
                      </div>
                      
                      <p className="text-[11px] text-slate-500 leading-relaxed px-1">
                        <i className="fas fa-info-circle mr-2"></i>
                        {event.toxicity.explanation}
                      </p>
                      
                      <div className="flex gap-2 pt-2">
                        <button 
                          onClick={() => toggleReveal(event.id)} 
                          className="px-5 py-2.5 bg-red-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-red-700 shadow-lg shadow-red-100 transition-all active:scale-95"
                        >
                          Show Blocked Item
                        </button>
                        <button 
                          onClick={() => setShowSupport(true)} 
                          className="px-5 py-2.5 bg-slate-100 text-slate-600 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-200 transition-all"
                        >
                          Support Chat
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="relative text-[14px] leading-relaxed">
                      {event.mediaType === 'VOICE' ? (
                        <div className="flex items-center gap-4 bg-indigo-50/50 p-4 rounded-2xl border border-indigo-100/50">
                          <div className="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center text-white shadow-lg shadow-indigo-100">
                             <i className="fas fa-play text-xs"></i>
                          </div>
                          <div className="flex-1 space-y-2">
                             <div className="flex justify-between items-center text-[9px] font-black text-indigo-400 uppercase tracking-widest">
                                <span>Voice Packet</span>
                                <span>128kbps Encrypted</span>
                             </div>
                             <div className="h-1.5 bg-indigo-200/50 rounded-full overflow-hidden">
                               <div className="h-full w-1/3 bg-indigo-600 animate-[pulse_1s_infinite]"></div>
                             </div>
                          </div>
                        </div>
                      ) : event.mediaType === 'IMAGE' ? (
                         <div className="bg-slate-100 rounded-2xl aspect-video flex flex-col items-center justify-center overflow-hidden border border-slate-200">
                           <i className="fas fa-image text-4xl text-slate-300 mb-2"></i>
                           <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Safe Image Verified</span>
                         </div>
                      ) : (
                        <div className="font-medium text-slate-800">
                           {event.originalContent}
                        </div>
                      )}
                      
                      {event.toxicity && (
                        <div className="mt-4 pt-4 border-t border-slate-50">
                          <SeverityMeter score={event.toxicity.severity} />
                          <button 
                            onClick={() => toggleReveal(event.id)} 
                            className="mt-3 text-[9px] font-black text-slate-300 hover:text-slate-500 uppercase tracking-[0.2em]"
                          >
                            Hide Threat Log
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div className={`flex items-center gap-2 text-[10px] text-slate-300 font-bold px-2 ${event.type === 'REQUEST' ? 'justify-end' : 'justify-start'}`}>
                  {new Date(event.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  {event.type === 'REQUEST' && <i className="fas fa-lock text-[8px] text-indigo-300"></i>}
                </div>
              </div>
            </div>
          ))}

          {isInspecting && (
            <div className="flex justify-start">
              <div className="bg-white border border-indigo-100 text-indigo-600 px-6 py-3 rounded-full text-[10px] font-black uppercase tracking-[0.2em] flex items-center gap-3 shadow-xl shadow-indigo-100/50">
                <i className="fas fa-microchip animate-spin-slow"></i>
                AI Deep-Packet Inspection...
              </div>
            </div>
          )}
        </div>

        {/* Global Outbound Simulation Input */}
        <div className="p-6 md:p-8 bg-white border-t border-slate-100">
          <div className="max-w-4xl mx-auto flex items-end gap-4">
            <div className="flex-1 relative">
              <div className="absolute -top-3 left-6 bg-indigo-600 px-2 py-0.5 rounded text-[8px] font-black text-white uppercase tracking-widest z-10 shadow-lg shadow-indigo-100">
                System Outbound Hook
              </div>
              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSimulateOutbound();
                  }
                }}
                placeholder="Simulate sending a message in any app (WhatsApp, Slack, Discord)..."
                className="w-full p-6 bg-slate-50 border border-slate-100 rounded-[2rem] focus:ring-4 focus:ring-indigo-500/5 focus:border-indigo-500/20 outline-none resize-none min-h-[72px] max-h-32 text-sm leading-relaxed transition-all shadow-inner font-medium"
                rows={1}
              />
              <button 
                onClick={handleSimulateOutbound}
                disabled={!inputText.trim() || isInspecting}
                className="absolute right-4 bottom-4 w-12 h-12 bg-indigo-600 text-white rounded-2xl flex items-center justify-center hover:bg-indigo-700 disabled:opacity-50 transition-all active:scale-90 shadow-xl shadow-indigo-100"
              >
                <i className="fas fa-bolt"></i>
              </button>
            </div>
          </div>
          <div className="mt-4 flex justify-center items-center gap-8">
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${dnsActive ? 'bg-emerald-500' : 'bg-slate-300'}`}></div>
              <span className="text-[10px] text-slate-400 font-black uppercase tracking-widest">DNS Shield: {dnsActive ? 'Armed' : 'Standby'}</span>
            </div>
            <div className="flex items-center gap-2">
              <i className="fas fa-user-shield text-indigo-400"></i>
              <span className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Policy: {ageGroup} Mode</span>
            </div>
            <div className="hidden sm:flex items-center gap-2">
              <i className="fas fa-network-wired text-indigo-400"></i>
              <span className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Tunnel: Encrypted</span>
            </div>
          </div>
        </div>
      </div>

      {/* Outbound Rewrite Prevention Intercept */}
      {pendingRewrite && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden border border-slate-100 animate-in zoom-in-95 duration-200">
            <div className="p-10 pb-4 text-center">
              <div className="w-16 h-16 bg-amber-50 text-amber-500 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-xl shadow-amber-100/50 border border-amber-100">
                <i className="fas fa-shield-virus text-2xl"></i>
              </div>
              <h3 className="text-2xl font-black text-slate-900 tracking-tight">Outbound Intercepted</h3>
              <p className="text-sm text-slate-500 mt-2 font-medium">
                Our DNS blocked this content from leaving your device to protect your digital reputation and local safety policies.
              </p>
            </div>
            
            <div className="p-10 space-y-6">
              <div>
                <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Detected Risk (Packet Dropped)</span>
                <p className="text-xs text-slate-400 italic bg-slate-50 p-4 rounded-2xl border border-dashed border-slate-200">
                  "{pendingRewrite.text}"
                </p>
              </div>
              <div>
                <span className="text-[9px] font-black text-indigo-500 uppercase tracking-widest mb-2 block">Safety Suggestion</span>
                <p className="text-sm text-slate-800 font-bold bg-indigo-50 p-5 rounded-2xl border border-indigo-100 leading-relaxed shadow-inner">
                  "{pendingRewrite.suggestion}"
                </p>
              </div>
              <SeverityMeter score={pendingRewrite.analysis.severity} />
            </div>

            <div className="p-10 bg-slate-50 flex flex-col gap-3 border-t border-slate-100">
              <button 
                onClick={() => {
                  const newEvent: NetworkEvent = {
                    id: Date.now().toString(),
                    type: 'REQUEST',
                    mediaType: 'TEXT',
                    sourceApp: 'System Proxy',
                    target: 'Cloud Server',
                    originalContent: pendingRewrite.suggestion,
                    timestamp: Date.now(),
                    status: 'CLEARED'
                  };
                  setEvents(prev => [...prev, newEvent]);
                  logThreat(pendingRewrite.text, pendingRewrite.analysis, 'outgoing_violation', 'Global Filter', 'TEXT', pendingRewrite.suggestion);
                  setPendingRewrite(null);
                  setInputText('');
                }}
                className="w-full py-5 bg-indigo-600 text-white rounded-2xl font-black text-[11px] uppercase tracking-widest hover:bg-indigo-700 shadow-xl shadow-indigo-100 transition-all active:scale-[0.98]"
              >
                Send Safe Version
              </button>
              <div className="grid grid-cols-2 gap-3">
                <button 
                  onClick={() => setPendingRewrite(null)}
                  className="py-3.5 bg-white border border-slate-200 text-slate-600 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-50 transition-all"
                >
                  Edit manually
                </button>
                <button 
                  onClick={() => { setPendingRewrite(null); setInputText(''); }}
                  className="py-3.5 bg-white border border-red-100 text-red-500 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-red-50 transition-all"
                >
                  Discard Packet
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Overlays */}
      {showSupport && <SupportChat ageGroup={ageGroup} onClose={() => setShowSupport(false)} />}
      {showVault && <IncidentVault incidents={incidents} onClose={() => setShowVault(false)} />}
      
      {showEmergency && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-2xl">
          <div className="bg-white w-full max-w-md rounded-[3.5rem] shadow-[0_0_100px_rgba(220,38,38,0.3)] overflow-hidden text-center animate-in zoom-in-95 duration-300">
            <div className="p-12 bg-red-600 text-white relative">
              <div className="absolute top-0 right-0 p-8 opacity-20"><i className="fas fa-handshake text-6xl"></i></div>
              <i className="fas fa-phone-volume text-7xl mb-6 animate-bounce"></i>
              <h2 className="text-4xl font-black italic tracking-tighter uppercase mb-2 leading-none">Emergency Hub</h2>
              <p className="text-red-100 text-[10px] font-black uppercase tracking-widest">Confidential Global Crisis Support</p>
            </div>
            <div className="p-10 space-y-4">
              <div className="p-6 bg-slate-50 border border-slate-100 rounded-[2rem] hover:bg-red-50 transition-colors cursor-pointer group shadow-sm">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 group-hover:text-red-500">Crisis Hotline (USA/Global)</p>
                <p className="text-4xl font-black text-slate-900 tracking-tighter">988</p>
                <p className="text-[10px] text-slate-500 font-bold uppercase mt-1">Free 24/7 National Access</p>
              </div>
              <div className="p-6 bg-slate-50 border border-slate-100 rounded-[2rem] hover:bg-red-50 transition-colors cursor-pointer group shadow-sm">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 group-hover:text-red-500">Cyber Support SMS</p>
                <p className="text-2xl font-black text-slate-900 tracking-tighter">Text HOME to 741741</p>
                <p className="text-[10px] text-slate-500 font-bold uppercase mt-1">Crisis Text Line Confidential</p>
              </div>
              <button 
                onClick={() => setShowEmergency(false)}
                className="w-full py-5 bg-slate-900 text-white rounded-[1.5rem] font-black text-[11px] uppercase tracking-widest mt-4 hover:bg-slate-800 transition-all"
              >
                Close Support Hub
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
