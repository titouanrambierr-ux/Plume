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
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-4xl mx-auto py-20 px-6 h-[85vh] flex flex-col space-y-12"
    >
      <div className="text-center space-y-6">
        <div className="inline-flex items-center justify-center w-24 h-24 bg-white border border-ink/5 shadow-2xl rounded-none mb-4">
          <MessageSquare className="text-ink w-10 h-10" />
        </div>
        <h2 className="text-6xl font-serif font-light text-ink italic">La Conciergerie</h2>
        <p className="text-muted uppercase tracking-[0.5em] text-[10px] font-bold">Service d'accompagnement Kor Group Edition</p>
      </div>

      <div className="flex-1 bg-white border border-ink/5 rounded-none shadow-[0_40px_100px_-20px_rgba(0,0,0,0.1)] flex flex-col overflow-hidden">
        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto p-12 space-y-12 scrollbar-hide bg-bg/20">
          {messages.map((msg, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div className={`max-w-[80%] p-10 rounded-none text-xl leading-relaxed font-serif italic font-light shadow-sm ${
                msg.role === 'user' 
                  ? 'bg-ink text-white' 
                  : 'bg-white text-ink border border-ink/5'
              }`}>
                {msg.content}
              </div>
              <span className="mt-4 text-[8px] uppercase tracking-[0.4em] text-muted font-bold">
                {msg.role === 'user' ? 'Votre Message' : 'Concierge Plume'}
              </span>
            </motion.div>
          ))}
          {isLoading && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center gap-6 text-muted"
            >
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-[9px] uppercase tracking-[0.5em] font-bold italic">La Conciergerie compose...</span>
            </motion.div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-12 bg-white border-t border-ink/5">
          <div className="relative flex items-center gap-8">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Comment pouvons-nous vous assister ?"
              className="flex-1 bg-transparent border-b border-ink/10 py-6 text-ink focus:outline-none focus:border-ink transition-all font-serif italic text-2xl placeholder:text-muted/30"
            />
            <button
              onClick={handleSend}
              disabled={isLoading || !input.trim()}
              className="px-12 py-6 bg-ink text-white rounded-none hover:bg-ink/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-2xl text-[10px] font-bold uppercase tracking-[0.4em]"
            >
              Envoyer
            </button>
          </div>
          <div className="mt-10 flex items-center justify-between opacity-30">
            <div className="h-[1px] flex-1 bg-ink/20" />
            <p className="px-8 text-[8px] uppercase tracking-[0.6em] font-bold">
              Kor Group Excellence
            </p>
            <div className="h-[1px] flex-1 bg-ink/20" />
          </div>
        </div>
      </div>
    </motion.div>
  );
}
