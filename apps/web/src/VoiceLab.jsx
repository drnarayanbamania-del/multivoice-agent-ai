import React, { useEffect, useRef, useState } from 'react';
import { apiHeaders } from './lib/session.js';
import { AudioLines, Mic, MicOff, Send, Volume2, VolumeX, Bot } from 'lucide-react';

const API = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:3000') + '/api/v1';

export default function VoiceLab({ agents, knowledge }) {
  const [agentId, setAgentId] = useState(agents[0]?.id || '');
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(true);
  const [error, setError] = useState('');
  const recognitionRef = useRef(null);
  const bottomRef = useRef(null);

  useEffect(() => { if (!agentId && agents[0]) setAgentId(agents[0].id); }, [agents, agentId]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, busy]);

  useEffect(() => () => {
    recognitionRef.current?.stop();
    window.speechSynthesis?.cancel();
  }, []);

  const speak = (text) => {
    if (!speaking || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'hi-IN';
    utterance.rate = 1;
    window.speechSynthesis.speak(utterance);
  };

  const startListening = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('Speech recognition is not supported in this browser. Use Chrome or type your message.');
      return;
    }
    setError('');
    const recognition = new SpeechRecognition();
    recognition.lang = 'hi-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => setDraft((current) => `${current} ${event.results[0][0].transcript}`.trim());
    recognition.onerror = (event) => setError(`Microphone error: ${event.error}. Check browser microphone permission.`);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  const send = async (event) => {
    event?.preventDefault();
    const text = draft.trim();
    if (!text || busy || !agentId) return;
    const next = [...messages, { role: 'user', content: text }];
    setMessages(next);
    setDraft('');
    setBusy(true);
    setError('');
    try {
      const headers = await apiHeaders();
      const response = await fetch(`${API}/voice/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ agentId, messages: next.slice(-12) }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error?.message || payload.error || 'AI response failed.');
      const reply = payload.data.reply;
      setMessages((current) => [...current, { role: 'assistant', content: reply }]);
      speak(reply);
    } catch (err) {
      setError(err.message);
      setMessages((current) => current.filter((message, index) => !(index === current.length - 1 && message.role === 'user' && message.content === text)));
      setDraft(text);
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setMessages([]);
    setError('');
    window.speechSynthesis?.cancel();
    recognitionRef.current?.stop();
  };

  return <div className="voice-lab">
    <div className="panel voice-intro">
      <div className="voice-orb"><AudioLines size={28}/></div>
      <div><span className="eyebrow">ALPHA 5 · LIVE AI CONVERSATION</span><h3>Talk to your AI agent</h3>
      <p>Speak in Hindi or type a message. The AI uses your saved business knowledge and answers in a natural conversational style.</p></div>
      <span className="status draft">Browser voice · AI text engine</span>
    </div>
    <div className="panel voice-panel">
      <div className="voice-toolbar">
        <label>AI agent<select value={agentId} onChange={e=>{setAgentId(e.target.value);reset();}}>{agents.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        <div className="voice-toolbar-actions"><button className="btn secondary smallbtn" onClick={()=>setSpeaking(v=>!v)}>{speaking?<Volume2 size={15}/>:<VolumeX size={15}/>} {speaking?'Voice on':'Voice off'}</button><button className="btn secondary smallbtn" onClick={reset}>New conversation</button></div>
      </div>
      {knowledge&&<div className="knowledge-chip"><Bot size={14}/> Business context: {knowledge.businessName}</div>}
      <div className="voice-transcript">
        {messages.length===0?<div className="voice-empty"><div><Mic size={27}/></div><b>Start a conversation with {agents.find(a=>a.id===agentId)?.name||'your agent'}</b><p>Try: “Namaste, aapke store mein 5 saal ke bachche ke kapde milenge?”</p></div>:messages.map((m,i)=><div key={i} className={`voice-message ${m.role}`}><small>{m.role==='assistant'?'AI AGENT':'YOU'}</small><p>{m.content}</p></div>)}
        {busy&&<div className="voice-message assistant"><small>AI AGENT</small><p className="typing">Thinking…</p></div>}
        <div ref={bottomRef}/>
      </div>
      {error&&<div className="voice-error">{error}</div>}
      <form className="voice-compose" onSubmit={send}>
        <button type="button" className={`mic-button ${listening?'recording':''}`} onClick={()=>listening?recognitionRef.current?.stop():startListening()} title={listening?'Stop listening':'Speak'}>{listening?<MicOff size={19}/>:<Mic size={19}/>}</button>
        <input value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Type in Hindi, English or Hinglish…" disabled={busy}/>
        <button className="btn primary" type="submit" disabled={busy||!draft.trim()}><Send size={16}/> Send</button>
      </form>
      <p className="voice-disclaimer">This is a browser-based AI conversation, not a phone call. Microphone input uses your browser’s speech recognition; spoken replies use your device’s text-to-speech voice.</p>
    </div>
  </div>;
}
