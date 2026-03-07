import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  User, 
  Briefcase, 
  GraduationCap, 
  Sparkles, 
  ChevronRight, 
  ChevronLeft, 
  Send,
  Building2,
  Target,
  FileText,
  Phone,
  Mail,
  MapPin,
  Smile,
  Upload,
  Loader2,
  CheckCircle2
} from 'lucide-react';
import { UserProfile, ApplicationDetails, Sector } from '../types';
import { cn } from '../lib/utils';
import { analyzeCV } from '../services/claude';

interface StepWizardProps {
  onComplete: (profile: UserProfile, details: ApplicationDetails) => void;
  isGenerating: boolean;
}

const SECTORS: { id: Sector; label: string; icon: React.ReactNode }[] = [
  { id: 'informatique', label: 'Informatique & Tech', icon: <Briefcase className="w-4 h-4" /> },
  { id: 'sante', label: 'Santé & Social', icon: <Briefcase className="w-4 h-4" /> },
  { id: 'finance', label: 'Finance & Gestion', icon: <Briefcase className="w-4 h-4" /> },
  { id: 'education', label: 'Éducation & Formation', icon: <GraduationCap className="w-4 h-4" /> },
  { id: 'commerce', label: 'Commerce & Vente', icon: <Briefcase className="w-4 h-4" /> },
  { id: 'artisanat', label: 'Artisanat & BTP', icon: <Briefcase className="w-4 h-4" /> },
  { id: 'marketing', label: 'Marketing & Com', icon: <Sparkles className="w-4 h-4" /> },
  { id: 'autre', label: 'Autre secteur', icon: <Target className="w-4 h-4" /> },
];

export default function StepWizard({ onComplete, isGenerating }: StepWizardProps) {
  const [step, setStep] = useState(1);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisSuccess, setAnalysisSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [profile, setProfile] = useState<UserProfile>({
    fullName: '',
    email: '',
    phone: '',
    address: '',
    education: '',
    experience: '',
    skills: '',
    personality: '',
  });

  const [details, setDetails] = useState<ApplicationDetails>({
    type: 'specific',
    sector: 'informatique',
    targetPosition: '',
    companyName: '',
    jobDescription: '',
    reason: '',
  });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      alert("Veuillez télécharger un fichier PDF.");
      return;
    }

    setIsAnalyzing(true);
    setAnalysisSuccess(false);

    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = (reader.result as string).split(',')[1];
      
      // Store the CV base64 for final generation
      setProfile(prev => ({ ...prev, cvBase64: base64 }));
      
      // Background analysis to pre-fill if possible, but don't block
      try {
        const data = await analyzeCV(base64);
        setProfile(prev => ({
          ...prev,
          fullName: data.fullName || prev.fullName,
          email: data.email || prev.email,
          phone: data.phone || prev.phone,
          address: data.address || prev.address,
          education: data.education || prev.education,
          experience: data.experience || prev.experience,
          skills: data.skills || prev.skills,
          technicalSkills: data.technicalSkills || prev.technicalSkills,
          projects: data.projects || prev.projects,
          personality: data.personality || prev.personality,
        }));
      } catch (err) {
        console.warn("Background analysis failed, but CV is stored.");
      }

      setAnalysisSuccess(true);
      setIsAnalyzing(false);
      
      // Transition to Step 2 to let the user review the analysis
      setTimeout(() => {
        setStep(2);
      }, 500);
    };
    reader.readAsDataURL(file);
  };

  const nextStep = () => setStep(s => Math.min(s + 1, 4));
  const prevStep = () => setStep(s => Math.max(s - 1, 1));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1 && analysisSuccess) {
      setStep(3);
    } else if (step < 4) {
      nextStep();
    } else {
      onComplete(profile, details);
    }
  };

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-6"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-2">
                <h2 className="text-4xl font-serif font-light text-ink italic">Parlons de vous</h2>
                <p className="text-muted text-[10px] uppercase tracking-[0.3em] font-semibold">Identité & Coordonnées</p>
              </div>
              
              <div className="relative group">
                <input
                  type="file"
                  accept=".pdf"
                  onChange={handleFileUpload}
                  className="hidden"
                  ref={fileInputRef}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isAnalyzing}
                  className={cn(
                    "flex items-center gap-3 px-8 py-4 rounded-none text-[10px] font-bold uppercase tracking-[0.3em] transition-all border shadow-sm",
                    analysisSuccess 
                      ? "bg-bg border-ink/10 text-ink" 
                      : "bg-ink border-ink text-white hover:bg-ink/90"
                  )}
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Analyse...
                    </>
                  ) : analysisSuccess ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      CV Analysé
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      Importer CV
                    </>
                  )}
                </button>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
              <div className="space-y-3">
                <label className="text-[9px] font-bold uppercase tracking-[0.4em] text-muted flex items-center gap-3">
                  <User className="w-3 h-3" /> Nom Complet
                </label>
                <input
                  required
                  type="text"
                  value={profile.fullName}
                  onChange={e => setProfile({ ...profile, fullName: e.target.value })}
                  className="w-full px-0 py-4 bg-transparent border-b border-ink/10 rounded-none focus:border-ink outline-none transition-all font-serif italic text-xl"
                  placeholder="Jean Dupont"
                />
              </div>
              <div className="space-y-3">
                <label className="text-[9px] font-bold uppercase tracking-[0.4em] text-muted flex items-center gap-3">
                  <Mail className="w-3 h-3" /> Email
                </label>
                <input
                  required
                  type="email"
                  value={profile.email}
                  onChange={e => setProfile({ ...profile, email: e.target.value })}
                  className="w-full px-0 py-4 bg-transparent border-b border-ink/10 rounded-none focus:border-ink outline-none transition-all font-serif italic text-xl"
                  placeholder="jean.dupont@email.com"
                />
              </div>
              <div className="space-y-3">
                <label className="text-[9px] font-bold uppercase tracking-[0.4em] text-muted flex items-center gap-3">
                  <Phone className="w-3 h-3" /> Téléphone
                </label>
                <input
                  required
                  type="tel"
                  value={profile.phone}
                  onChange={e => setProfile({ ...profile, phone: e.target.value })}
                  className="w-full px-0 py-4 bg-transparent border-b border-ink/10 rounded-none focus:border-ink outline-none transition-all font-serif italic text-xl"
                  placeholder="06 12 34 56 78"
                />
              </div>
              <div className="space-y-3">
                <label className="text-[9px] font-bold uppercase tracking-[0.4em] text-muted flex items-center gap-3">
                  <MapPin className="w-3 h-3" /> Adresse
                </label>
                <input
                  required
                  type="text"
                  value={profile.address}
                  onChange={e => setProfile({ ...profile, address: e.target.value })}
                  className="w-full px-0 py-4 bg-transparent border-b border-ink/10 rounded-none focus:border-ink outline-none transition-all font-serif italic text-xl"
                  placeholder="Paris, France"
                />
              </div>
            </div>
          </motion.div>
        );

      case 2:
        return (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-6"
          >
            <div className="space-y-4">
              <h2 className="text-4xl font-serif font-light text-ink italic">Votre parcours</h2>
              <p className="text-muted text-[10px] uppercase tracking-[0.3em] font-semibold">Expériences & Compétences</p>
            </div>

            <div className="space-y-10">
              <div className="space-y-3">
                <label className="text-[9px] font-bold uppercase tracking-[0.4em] text-muted flex items-center gap-3">
                  <GraduationCap className="w-3 h-3" /> Études & Diplômes
                </label>
                <textarea
                  required
                  value={profile.education}
                  onChange={e => setProfile({ ...profile, education: e.target.value })}
                  className="w-full px-0 py-4 bg-transparent border-b border-ink/10 rounded-none focus:border-ink outline-none transition-all font-serif italic text-xl min-h-[80px]"
                  placeholder="Master en Informatique, Université de Sorbonne..."
                />
              </div>
              <div className="space-y-3">
                <label className="text-[9px] font-bold uppercase tracking-[0.4em] text-muted flex items-center gap-3">
                  <Briefcase className="w-3 h-3" /> Expériences Marquantes
                </label>
                <textarea
                  required
                  value={profile.experience}
                  onChange={e => setProfile({ ...profile, experience: e.target.value })}
                  className="w-full px-0 py-4 bg-transparent border-b border-ink/10 rounded-none focus:border-ink outline-none transition-all font-serif italic text-xl min-h-[80px]"
                  placeholder="3 ans en tant que développeur Fullstack chez TechCorp..."
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                <div className="space-y-3">
                  <label className="text-[9px] font-bold uppercase tracking-[0.4em] text-muted flex items-center gap-3">
                    <Sparkles className="w-3 h-3" /> Compétences Clés
                  </label>
                  <input
                    required
                    type="text"
                    value={profile.skills}
                    onChange={e => setProfile({ ...profile, skills: e.target.value })}
                    className="w-full px-0 py-4 bg-transparent border-b border-ink/10 rounded-none focus:border-ink outline-none transition-all font-serif italic text-xl"
                    placeholder="React, Node.js, Gestion de projet..."
                  />
                </div>
                <div className="space-y-3">
                  <label className="text-[9px] font-bold uppercase tracking-[0.4em] text-muted flex items-center gap-3">
                    <Briefcase className="w-3 h-3" /> Compétences Techniques
                  </label>
                  <input
                    type="text"
                    value={profile.technicalSkills || ''}
                    onChange={e => setProfile({ ...profile, technicalSkills: e.target.value })}
                    className="w-full px-0 py-4 bg-transparent border-b border-ink/10 rounded-none focus:border-ink outline-none transition-all font-serif italic text-xl"
                    placeholder="TypeScript, Docker, AWS..."
                  />
                </div>
              </div>
              <div className="space-y-3">
                <label className="text-[9px] font-bold uppercase tracking-[0.4em] text-muted flex items-center gap-3">
                  <FileText className="w-3 h-3" /> Projets Pertinents
                </label>
                <textarea
                  value={profile.projects || ''}
                  onChange={e => setProfile({ ...profile, projects: e.target.value })}
                  className="w-full px-0 py-4 bg-transparent border-b border-ink/10 rounded-none focus:border-ink outline-none transition-all font-serif italic text-xl min-h-[80px]"
                  placeholder="Développement d'une application SaaS, Contribution Open Source..."
                />
              </div>
              <div className="space-y-3">
                <label className="text-[9px] font-bold uppercase tracking-[0.4em] text-muted flex items-center gap-3">
                  <Smile className="w-3 h-3" /> Personnalité / Soft Skills
                </label>
                <input
                  required
                  type="text"
                  value={profile.personality}
                  onChange={e => setProfile({ ...profile, personality: e.target.value })}
                  className="w-full px-0 py-4 bg-transparent border-b border-ink/10 rounded-none focus:border-ink outline-none transition-all font-serif italic text-xl"
                  placeholder="Autonome, curieux, esprit d'équipe..."
                />
              </div>
            </div>
          </motion.div>
        );

      case 3:
        return (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-6"
          >
            <div className="space-y-4">
              <h2 className="text-4xl font-serif font-light text-ink italic">Le contexte</h2>
              <p className="text-muted text-[10px] uppercase tracking-[0.3em] font-semibold">Cible & Secteur</p>
            </div>

            <div className="space-y-12">
              <div className="flex p-1 bg-bg rounded-none w-fit border border-ink/5">
                <button
                  type="button"
                  onClick={() => setDetails({ ...details, type: 'specific' })}
                  className={cn(
                    "px-8 py-3 rounded-none text-[10px] font-bold uppercase tracking-[0.3em] transition-all",
                    details.type === 'specific' ? "bg-ink shadow-sm text-white" : "text-muted hover:text-ink"
                  )}
                >
                  Poste Spécifique
                </button>
                <button
                  type="button"
                  onClick={() => setDetails({ ...details, type: 'global' })}
                  className={cn(
                    "px-8 py-3 rounded-none text-[10px] font-bold uppercase tracking-[0.3em] transition-all",
                    details.type === 'global' ? "bg-ink shadow-sm text-white" : "text-muted hover:text-ink"
                  )}
                >
                  Candidature Spontanée
                </button>
              </div>

              <div className="space-y-6">
                <label className="text-[9px] font-bold uppercase tracking-[0.4em] text-muted">Secteur d'activité</label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {SECTORS.map(s => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setDetails({ ...details, sector: s.id })}
                      className={cn(
                        "flex flex-col items-center justify-center p-6 rounded-none border transition-all gap-4",
                        details.sector === s.id 
                          ? "bg-ink border-ink text-white shadow-xl" 
                          : "bg-white border-ink/5 text-muted hover:border-ink/20"
                      )}
                    >
                      {s.icon}
                      <span className="text-[9px] font-bold uppercase tracking-widest">{s.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {details.type === 'specific' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                  <div className="space-y-3">
                    <label className="text-[9px] font-bold uppercase tracking-[0.4em] text-muted flex items-center gap-3">
                      <Target className="w-3 h-3" /> Poste Visé
                    </label>
                    <input
                      required
                      type="text"
                      value={details.targetPosition}
                      onChange={e => setDetails({ ...details, targetPosition: e.target.value })}
                      className="w-full px-0 py-4 bg-transparent border-b border-ink/10 rounded-none focus:border-ink outline-none transition-all font-serif italic text-xl"
                      placeholder="Développeur Frontend Senior"
                    />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[9px] font-bold uppercase tracking-[0.4em] text-muted flex items-center gap-3">
                      <Building2 className="w-3 h-3" /> Entreprise
                    </label>
                    <input
                      required
                      type="text"
                      value={details.companyName}
                      onChange={e => setDetails({ ...details, companyName: e.target.value })}
                      className="w-full px-0 py-4 bg-transparent border-b border-ink/10 rounded-none focus:border-ink outline-none transition-all font-serif italic text-xl"
                      placeholder="Google, Startup X..."
                    />
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        );

      case 4:
        return (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-6"
          >
            <div className="space-y-4">
              <h2 className="text-4xl font-serif font-light text-ink italic">Derniers détails</h2>
              <p className="text-muted text-[10px] uppercase tracking-[0.3em] font-semibold">Nuances & Ton</p>
            </div>

            <div className="space-y-10">
              <div className="space-y-3">
                <label className="text-[9px] font-bold uppercase tracking-[0.4em] text-muted flex items-center gap-3">
                  <FileText className="w-3 h-3" /> Pourquoi ce poste / cette entreprise ?
                </label>
                <textarea
                  value={details.reason}
                  onChange={e => setDetails({ ...details, reason: e.target.value })}
                  className="w-full px-0 py-4 bg-transparent border-b border-ink/10 rounded-none focus:border-ink outline-none transition-all font-serif italic text-xl min-h-[100px]"
                  placeholder="J'admire votre culture d'innovation..."
                />
              </div>

              <div className="space-y-6">
                <label className="text-[9px] font-bold uppercase tracking-[0.4em] text-muted">Ton de la lettre</label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {['Professionnel', 'Créatif', 'Direct', 'Enthousiaste'].map(t => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setDetails({ ...details, tone: t })}
                      className={cn(
                        "px-4 py-3 rounded-none border text-[9px] font-bold uppercase tracking-[0.3em] transition-all",
                        details.tone === t || (!details.tone && t === 'Professionnel')
                          ? "bg-ink border-ink text-white shadow-xl" 
                          : "bg-white border-ink/5 text-muted hover:border-ink/20"
                      )}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {details.type === 'specific' && (
                <div className="space-y-3">
                  <label className="text-[9px] font-bold uppercase tracking-[0.4em] text-muted flex items-center gap-3">
                    <Briefcase className="w-3 h-3" /> Description du poste (optionnel)
                  </label>
                  <textarea
                    value={details.jobDescription}
                    onChange={e => setDetails({ ...details, jobDescription: e.target.value })}
                    className="w-full px-0 py-4 bg-transparent border-b border-ink/10 rounded-none focus:border-ink outline-none transition-all font-serif italic text-xl min-h-[100px]"
                    placeholder="Copiez-collez l'annonce ici..."
                  />
                </div>
              )}
            </div>
          </motion.div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-16 space-y-6">
        <div className="flex items-center justify-between">
          <span className="text-[9px] font-bold text-muted uppercase tracking-[0.5em]">Progression</span>
          <span className="text-[9px] font-bold text-ink uppercase tracking-[0.5em]">Étape {step} / 4</span>
        </div>
        <div className="flex gap-4">
          {[1, 2, 3, 4].map(s => (
            <div
              key={s}
              className={cn(
                "h-[1px] flex-1 transition-all duration-1000 ease-out relative overflow-hidden",
                s <= step ? "bg-ink" : "bg-ink/10"
              )}
            >
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white p-12 md:p-20 border border-ink/5 shadow-2xl relative rounded-none">
        <AnimatePresence mode="wait">
          {renderStep()}
        </AnimatePresence>

        <div className="mt-20 flex items-center justify-between">
          <button
            type="button"
            onClick={prevStep}
            disabled={step === 1 || isGenerating}
            className={cn(
              "flex items-center gap-3 px-8 py-4 rounded-none font-medium transition-all text-[10px] uppercase tracking-[0.3em]",
              step === 1 ? "opacity-0 pointer-events-none" : "text-muted hover:text-ink hover:bg-bg"
            )}
          >
            <ChevronLeft className="w-3 h-3" /> Retour
          </button>

          <button
            type="submit"
            disabled={isGenerating}
            className="flex items-center gap-4 px-12 py-5 bg-ink text-white rounded-none font-medium text-[10px] uppercase tracking-[0.3em] hover:bg-ink/90 transition-all shadow-2xl active:scale-95 disabled:opacity-50"
          >
            {step === 4 ? (
              <>
                {isGenerating ? "Création..." : "Finaliser l'Héritage"}
                <Send className="w-3 h-3" />
              </>
            ) : (
              <>
                Suivant
                <ChevronRight className="w-3 h-3" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
