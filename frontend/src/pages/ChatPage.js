import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth, API } from '../context/AuthContext';
import { useWS } from '../context/WSContext';

export default function ChatPage() {
  const { matchId } = useParams();
  const { user } = useAuth();
  const { send, on, connected } = useWS();
  const navigate = useNavigate();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [match, setMatch] = useState(null);
  const [typing, setTyping] = useState(false);
  const bottomRef = useRef(null);
  const typingTimer = useRef(null);

  useEffect(() => {
    // Load match info
    API.get('/matches').then(r => {
      const m = r.data.find(m => m.id === matchId);
      if (m) setMatch(m);
    });
    // Load message history
    API.get(`/messages/${matchId}`).then(r => setMessages(r.data)).catch(() => {});
  }, [matchId]);

  useEffect(() => {
    const unsub = on('chat', msg => {
      if (msg.matchId === matchId) {
        setMessages(prev => {
          const exists = prev.find(m => m.id === msg.message.id);
          return exists ? prev : [...prev, msg.message];
        });
      }
    });
    const unsubTyping = on('typing', msg => {
      if (msg.matchId === matchId && msg.userId !== user?.id) {
        setTyping(true);
        clearTimeout(typingTimer.current);
        typingTimer.current = setTimeout(() => setTyping(false), 2500);
      }
    });
    return () => { unsub(); unsubTyping(); };
  }, [matchId, on, user]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typing]);

  const sendMsg = () => {
    if (!input.trim()) return;
    send({ type: 'chat', matchId, content: input.trim() });
    setInput('');
  };

  const handleKeyDown = e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMsg(); }
  };

  const handleInput = e => {
    setInput(e.target.value);
    send({ type: 'typing', matchId });
  };

  const isUser1 = match?.user1_id === user?.id;
  const partnerName = match ? (isUser1 ? match.user2_name : match.user1_name) : '...';
  const partnerColor = match ? (isUser1 ? match.user2_color : match.user1_color) : '#6366f1';
  const partnerInitials = partnerName?.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);

  // Group messages by date
  const grouped = messages.reduce((acc, msg) => {
    const date = new Date(msg.created_at).toLocaleDateString();
    if (!acc[date]) acc[date] = [];
    acc[date].push(msg);
    return acc;
  }, {});

  return (
    <div style={{ height: 'calc(100vh - var(--header-h) - 56px)', display: 'flex', flexDirection: 'column', maxWidth: 720 }}>
      {/* Chat header */}
      <div style={{
        padding: '14px 20px', background: 'var(--bg-2)',
        border: '1px solid var(--border)', borderRadius: 'var(--radius-lg) var(--radius-lg) 0 0',
        display: 'flex', alignItems: 'center', gap: 12
      }}>
        <button className="btn btn-ghost btn-sm" onClick={() => navigate('/matches')}>←</button>
        <div className="avatar avatar-md" style={{ background: partnerColor }}>{partnerInitials}</div>
        <div>
          <div style={{ fontWeight: 700 }}>{partnerName}</div>
          <div style={{ fontSize: '0.75rem', color: connected ? 'var(--green)' : 'var(--text-3)' }}>
            {connected ? '● Online' : '○ Connecting...'}
          </div>
        </div>
        {match && (
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 6, fontSize: '0.8rem' }}>
            <span className="badge badge-green">{isUser1 ? match.user1_skill_offer : match.user2_skill_offer}</span>
            <span style={{ color: 'var(--text-3)' }}>⇄</span>
            <span className="badge badge-primary">{isUser1 ? match.user2_skill_offer : match.user1_skill_offer}</span>
          </div>
        )}
      </div>

      {/* Messages */}
      <div style={{
        flex: 1, overflowY: 'auto', padding: '20px',
        background: 'var(--bg-3)', border: '1px solid var(--border)', borderTop: 'none'
      }}>
        {messages.length === 0 && (
          <div style={{ textAlign: 'center', color: 'var(--text-3)', padding: '40px 0' }}>
            <div style={{ fontSize: '2.5rem', marginBottom: 10 }}>💬</div>
            <p>Start the conversation! Say hello to {partnerName}.</p>
          </div>
        )}

        {Object.entries(grouped).map(([date, msgs]) => (
          <div key={date}>
            <div style={{ textAlign: 'center', margin: '16px 0' }}>
              <span style={{ background: 'var(--bg-4)', padding: '4px 12px', borderRadius: 100, fontSize: '0.75rem', color: 'var(--text-3)' }}>
                {date === new Date().toLocaleDateString() ? 'Today' : date}
              </span>
            </div>
            {msgs.map(msg => {
              const isMine = msg.sender_id === user?.id;
              return (
                <div key={msg.id} style={{
                  display: 'flex', justifyContent: isMine ? 'flex-end' : 'flex-start',
                  marginBottom: 12, gap: 8, alignItems: 'flex-end'
                }}>
                  {!isMine && (
                    <div className="avatar avatar-sm" style={{ background: partnerColor, flexShrink: 0 }}>
                      {partnerInitials}
                    </div>
                  )}
                  <div style={{
                    maxWidth: '70%', padding: '10px 14px', borderRadius: 14,
                    background: isMine ? 'var(--primary)' : 'var(--bg-4)',
                    color: isMine ? 'white' : 'var(--text)',
                    borderBottomRightRadius: isMine ? 4 : 14,
                    borderBottomLeftRadius: isMine ? 14 : 4,
                    boxShadow: isMine ? '0 2px 12px var(--primary-glow)' : 'none'
                  }}>
                    <div style={{ fontSize: '0.9rem', lineHeight: 1.5, wordBreak: 'break-word' }}>{msg.content}</div>
                    <div style={{ fontSize: '0.7rem', marginTop: 4, opacity: 0.6, textAlign: 'right' }}>
                      {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ))}

        {typing && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <div className="avatar avatar-sm" style={{ background: partnerColor }}>{partnerInitials}</div>
            <div style={{ background: 'var(--bg-4)', padding: '10px 14px', borderRadius: 14, borderBottomLeftRadius: 4 }}>
              <div style={{ display: 'flex', gap: 4 }}>
                {[0,1,2].map(i => (
                  <div key={i} style={{
                    width: 6, height: 6, borderRadius: '50%', background: 'var(--text-3)',
                    animation: 'bounce 1s infinite', animationDelay: `${i * 0.15}s`
                  }} />
                ))}
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div style={{
        padding: '12px 16px', background: 'var(--bg-2)',
        border: '1px solid var(--border)', borderTop: 'none',
        borderRadius: '0 0 var(--radius-lg) var(--radius-lg)',
        display: 'flex', gap: 10
      }}>
        <textarea
          className="form-textarea"
          placeholder="Type a message... (Enter to send)"
          value={input}
          onChange={handleInput}
          onKeyDown={handleKeyDown}
          style={{ minHeight: 'auto', height: 44, resize: 'none', padding: '10px 14px', flex: 1 }}
          rows={1}
        />
        <button className="btn btn-primary" onClick={sendMsg} disabled={!input.trim()} style={{ padding: '10px 18px' }}>
          ↑
        </button>
      </div>

      <style>{`
        @keyframes bounce {
          0%, 80%, 100% { transform: translateY(0); }
          40% { transform: translateY(-4px); }
        }
      `}</style>
    </div>
  );
}
