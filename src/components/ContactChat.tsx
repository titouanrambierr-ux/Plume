import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Send, User, Bot, Loader2, MessageSquare } from 'lucide-react';
import { GoogleGenAI } from "@google/genai";

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export default function ContactChat() {
  const [messages, setMessages] = useState<Message[]>([
    { 
      role: 'assistant', 
      content: "Bonjour ! Je suis l'assistant Plume. Comment puis-je vous aider dans votre recherche d'emploi aujourd'hui ? Que ce soit pour une question technique ou un conseil sur votre lettre, je suis là pour vous." 
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setIsLoading(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
      const model = "gemini-3-flash-preview";
      
      const chat = ai.chats.create({
        model: model,
        config: {
          systemInstruction: `Tu es l'assistant de Plume, un service d'élite de rédaction de lettres de motivation par Kor Group. 
          Ton ton est extrêmement humain, chaleureux, professionnel et encourageant. 
          Tu ne dois pas ressembler à un robot. Utilise des expressions naturelles, montre de l'empathie pour les candidats stressés.
          Tes missions : 
          1. Aider les utilisateurs avec des questions sur Plume (tarifs, fonctionnement).
          2. Donner des conseils de carrière et de rédaction.
          3. Être l'ambassadeur de la marque Plume.
          Réponds toujours en français. Sois concis mais percutant.`,
        },
      });

      const response = await chat.sendMessage({ message: userMessage });
      const assistantMessage = response.text || "Désolé, j'ai rencontré un petit souci technique. Pouvez-vous reformuler ?";
      
      setMessages(prev => [...prev, { role: 'assistant', content: assistantMessage }]);
    } catch (error) {
      console.error("Chat error:", error);
      setMessages(prev => [...prev, { role: 'assistant', content: "Oups, ma connexion a eu un petit raté. Je suis toujours là, n'hésitez pas à me reparler !" }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="max-w-3xl mx-auto py-12 px-6 h-[80vh] flex flex-col space-y-8"
    >
      <div className="text-center space-y-4">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-accent-light rounded-full mb-4">
          <MessageSquare className="text-accent w-8 h-8" />
        </div>
        <h2 className="text-5xl font-display font-bold text-ink">Contactez Plume</h2>
        <p className="text-muted uppercase tracking-widest text-sm">Discutez avec notre assistant humanisé</p>
      </div>

      <div className="flex-1 bg-surface border border-ink/5 rounded-2xl shadow-xl flex flex-col overflow-hidden">
        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide">
          {messages.map((msg, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, x: msg.role === 'user' ? 20 : -20 }}
              animate={{ opacity: 1, x: 0 }}
              className={`flex items-start gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
            >
              <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 shadow-sm ${
                msg.role === 'user' ? 'bg-accent text-white' : 'bg-ink text-white'
              }`}>
                {msg.role === 'user' ? <User size={20} /> : <Bot size={20} />}
              </div>
              <div className={`max-w-[80%] p-4 rounded-2xl text-sm leading-relaxed shadow-sm ${
                msg.role === 'user' 
                  ? 'bg-accent text-white rounded-tr-none' 
                  : 'bg-white text-ink border border-ink/5 rounded-tl-none'
              }`}>
                {msg.content}
              </div>
            </motion.div>
          ))}
          {isLoading && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-start gap-4"
            >
              <div className="w-10 h-10 rounded-full bg-ink text-white flex items-center justify-center shadow-sm">
                <Bot size={20} />
              </div>
              <div className="bg-white border border-ink/5 p-4 rounded-2xl rounded-tl-none shadow-sm">
                <Loader2 className="w-5 h-5 animate-spin text-accent" />
              </div>
            </motion.div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-6 bg-white border-t border-ink/5">
          <div className="relative flex items-center gap-4">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Écrivez votre message ici..."
              className="flex-1 bg-surface border border-ink/10 rounded-xl px-6 py-4 text-ink focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all"
            />
            <button
              onClick={handleSend}
              disabled={isLoading || !input.trim()}
              className="p-4 bg-accent text-white rounded-xl hover:bg-[#b05532] disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-accent/20"
            >
              <Send size={20} />
            </button>
          </div>
          <p className="text-[10px] text-muted uppercase tracking-widest mt-4 text-center">
            Propulsé par l'IA Plume — Kor Group
          </p>
        </div>
      </div>
    </motion.div>
  );
}
