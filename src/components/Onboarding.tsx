import React, { useState, useRef } from 'react';
import { motion } from 'motion/react';
import { Upload, Loader2, CheckCircle2, Sparkles, ArrowRight } from 'lucide-react';
import { analyzeCV } from '../services/gemini';
import { UserProfile } from '../types';
import { cn } from '../lib/utils';

interface OnboardingProps {
  onComplete: (profile: UserProfile) => void;
}

export default function Onboarding({ onComplete }: OnboardingProps) {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [status, setStatus] = useState('');
  const [success, setSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsAnalyzing(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = (reader.result as string).split(',')[1];
      
      try {
        setStatus("Lecture du CV...");
        const data = await analyzeCV(base64);
        
        setStatus("Analyse du profil...");
        setSuccess(true);
        
        setTimeout(() => {
          onComplete({
            fullName: data.fullName || '',
            email: data.email || '',
            phone: data.phone || '',
            address: data.address || '',
            education: data.education || '',
            experience: data.experience || '',
            skills: data.skills || '',
            personality: data.personality || '',
            cvBase64: base64
          });
        }, 1000);
      } catch (err) {
        console.error(err);
        setStatus("Erreur lors de l'analyse. Essayez manuellement.");
        setIsAnalyzing(false);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="max-w-xl mx-auto text-center space-y-12 py-20">
      <div className="space-y-4">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="w-20 h-20 bg-stone-900 rounded-3xl flex items-center justify-center mx-auto shadow-2xl shadow-stone-900/20"
        >
          <Sparkles className="text-white w-10 h-10" />
        </motion.div>
        <h2 className="text-4xl font-display font-bold text-stone-900">On s'occupe de tout.</h2>
        <p className="text-stone-500 text-lg">Déposez votre CV, l'IA s'occupe de remplir votre profil en 5 secondes.</p>
      </div>

      <div className="relative group">
        <input
          type="file"
          accept=".pdf"
          onChange={handleFileUpload}
          className="hidden"
          ref={fileInputRef}
        />
        
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => fileInputRef.current?.click()}
          disabled={isAnalyzing}
          className={cn(
            "w-full aspect-video rounded-[2rem] border-2 border-dashed flex flex-col items-center justify-center gap-6 transition-all relative overflow-hidden",
            isAnalyzing ? "border-stone-900 bg-stone-50" : "border-stone-200 hover:border-stone-900 hover:bg-stone-50/50"
          )}
        >
          {isAnalyzing ? (
            <div className="space-y-4">
              <Loader2 className="w-12 h-12 text-stone-900 animate-spin mx-auto" />
              <p className="text-stone-900 font-bold uppercase tracking-widest text-xs animate-pulse">{status}</p>
            </div>
          ) : success ? (
            <div className="space-y-4">
              <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto" />
              <p className="text-green-600 font-bold uppercase tracking-widest text-xs">Profil prêt !</p>
            </div>
          ) : (
            <>
              <div className="w-16 h-16 bg-stone-100 rounded-2xl flex items-center justify-center group-hover:bg-stone-900 group-hover:text-white transition-colors">
                <Upload className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <p className="text-stone-900 font-bold">Cliquez ou déposez votre CV</p>
                <p className="text-stone-400 text-sm">Format PDF uniquement</p>
              </div>
            </>
          )}
        </motion.button>
      </div>

      <button
        onClick={() => onComplete({} as any)}
        className="text-stone-400 hover:text-stone-900 text-xs font-bold uppercase tracking-widest flex items-center gap-2 mx-auto transition-colors"
      >
        Continuer sans CV <ArrowRight className="w-3 h-3" />
      </button>
    </div>
  );
}
