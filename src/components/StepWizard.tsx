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
                <h2 className="text-3xl font-display font-bold text-ink">Parlons de vous</h2>
                <p className="text-muted">Ces informations apparaîtront dans l'en-tête de votre lettre.</p>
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
                    "flex items-center gap-2 px-6 py-3 rounded-lg text-xs font-bold uppercase tracking-widest transition-all border shadow-sm",
                    analysisSuccess 
                      ? "bg-green-50 border-green-200 text-green-700" 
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
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted flex items-center gap-2">
                  <User className="w-3 h-3" /> Nom Complet
                </label>
                <input
                  required
                  type="text"
                  value={profile.fullName}
                  onChange={e => setProfile({ ...profile, fullName: e.target.value })}
                  className="w-full px-4 py-3 bg-bg border border-ink/5 rounded-lg focus:ring-1 focus:ring-accent focus:border-transparent outline-none transition-all"
                  placeholder="Jean Dupont"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted flex items-center gap-2">
                  <Mail className="w-3 h-3" /> Email
                </label>
                <input
                  required
                  type="email"
                  value={profile.email}
                  onChange={e => setProfile({ ...profile, email: e.target.value })}
                  className="w-full px-4 py-3 bg-bg border border-ink/5 rounded-lg focus:ring-1 focus:ring-accent focus:border-transparent outline-none transition-all"
                  placeholder="jean.dupont@email.com"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted flex items-center gap-2">
                  <Phone className="w-3 h-3" /> Téléphone
                </label>
                <input
                  required
                  type="tel"
                  value={profile.phone}
                  onChange={e => setProfile({ ...profile, phone: e.target.value })}
                  className="w-full px-4 py-3 bg-bg border border-ink/5 rounded-lg focus:ring-1 focus:ring-accent focus:border-transparent outline-none transition-all"
                  placeholder="06 12 34 56 78"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted flex items-center gap-2">
                  <MapPin className="w-3 h-3" /> Adresse
                </label>
                <input
                  required
                  type="text"
                  value={profile.address}
                  onChange={e => setProfile({ ...profile, address: e.target.value })}
                  className="w-full px-4 py-3 bg-bg border border-ink/5 rounded-lg focus:ring-1 focus:ring-accent focus:border-transparent outline-none transition-all"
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
            <div className="space-y-2">
              <h2 className="text-3xl font-display font-bold text-ink">Votre parcours</h2>
              <p className="text-muted">Aidez-nous à comprendre ce qui fait de vous le candidat idéal.</p>
            </div>

            <div className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted flex items-center gap-2">
                  <GraduationCap className="w-3 h-3" /> Études & Diplômes
                </label>
                <textarea
                  required
                  value={profile.education}
                  onChange={e => setProfile({ ...profile, education: e.target.value })}
                  className="w-full px-4 py-3 bg-bg border border-ink/5 rounded-lg focus:ring-1 focus:ring-accent focus:border-transparent outline-none transition-all min-h-[80px]"
                  placeholder="Master en Informatique, Université de Sorbonne..."
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted flex items-center gap-2">
                  <Briefcase className="w-3 h-3" /> Expériences Marquantes
                </label>
                <textarea
                  required
                  value={profile.experience}
                  onChange={e => setProfile({ ...profile, experience: e.target.value })}
                  className="w-full px-4 py-3 bg-bg border border-ink/5 rounded-lg focus:ring-1 focus:ring-accent focus:border-transparent outline-none transition-all min-h-[80px]"
                  placeholder="3 ans en tant que développeur Fullstack chez TechCorp..."
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-muted flex items-center gap-2">
                    <Sparkles className="w-3 h-3" /> Compétences Clés
                  </label>
                  <input
                    required
                    type="text"
                    value={profile.skills}
                    onChange={e => setProfile({ ...profile, skills: e.target.value })}
                    className="w-full px-4 py-3 bg-bg border border-ink/5 rounded-lg focus:ring-1 focus:ring-accent focus:border-transparent outline-none transition-all"
                    placeholder="React, Node.js, Gestion de projet..."
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-muted flex items-center gap-2">
                    <Briefcase className="w-3 h-3" /> Compétences Techniques
                  </label>
                  <input
                    type="text"
                    value={profile.technicalSkills || ''}
                    onChange={e => setProfile({ ...profile, technicalSkills: e.target.value })}
                    className="w-full px-4 py-3 bg-bg border border-ink/5 rounded-lg focus:ring-1 focus:ring-accent focus:border-transparent outline-none transition-all"
                    placeholder="TypeScript, Docker, AWS..."
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted flex items-center gap-2">
                  <FileText className="w-3 h-3" /> Projets Pertinents
                </label>
                <textarea
                  value={profile.projects || ''}
                  onChange={e => setProfile({ ...profile, projects: e.target.value })}
                  className="w-full px-4 py-3 bg-bg border border-ink/5 rounded-lg focus:ring-1 focus:ring-accent focus:border-transparent outline-none transition-all min-h-[80px]"
                  placeholder="Développement d'une application SaaS, Contribution Open Source..."
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted flex items-center gap-2">
                  <Smile className="w-3 h-3" /> Personnalité / Soft Skills
                </label>
                <input
                  required
                  type="text"
                  value={profile.personality}
                  onChange={e => setProfile({ ...profile, personality: e.target.value })}
                  className="w-full px-4 py-3 bg-bg border border-ink/5 rounded-lg focus:ring-1 focus:ring-accent focus:border-transparent outline-none transition-all"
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
            <div className="space-y-2">
              <h2 className="text-3xl font-display font-bold text-ink">Le contexte</h2>
              <p className="text-muted">Où postulez-vous et pourquoi ?</p>
            </div>

            <div className="space-y-8">
              <div className="flex p-1 bg-bg rounded-lg w-fit border border-ink/5">
                <button
                  type="button"
                  onClick={() => setDetails({ ...details, type: 'specific' })}
                  className={cn(
                    "px-6 py-2 rounded-md text-xs font-bold uppercase tracking-widest transition-all",
                    details.type === 'specific' ? "bg-ink shadow-sm text-white" : "text-muted hover:text-ink"
                  )}
                >
                  Poste Spécifique
                </button>
                <button
                  type="button"
                  onClick={() => setDetails({ ...details, type: 'global' })}
                  className={cn(
                    "px-6 py-2 rounded-md text-xs font-bold uppercase tracking-widest transition-all",
                    details.type === 'global' ? "bg-ink shadow-sm text-white" : "text-muted hover:text-ink"
                  )}
                >
                  Candidature Spontanée
                </button>
              </div>

              <div className="space-y-3">
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted">Secteur d'activité</label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {SECTORS.map(s => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setDetails({ ...details, sector: s.id })}
                      className={cn(
                        "flex flex-col items-center justify-center p-4 rounded-lg border transition-all gap-3",
                        details.sector === s.id 
                          ? "bg-accent border-accent text-white shadow-lg" 
                          : "bg-surface border-ink/5 text-muted hover:border-accent/40"
                      )}
                    >
                      {s.icon}
                      <span className="text-[10px] font-bold uppercase tracking-tight">{s.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {details.type === 'specific' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-muted flex items-center gap-2">
                      <Target className="w-3 h-3" /> Poste Visé
                    </label>
                    <input
                      required
                      type="text"
                      value={details.targetPosition}
                      onChange={e => setDetails({ ...details, targetPosition: e.target.value })}
                      className="w-full px-4 py-3 bg-bg border border-ink/5 rounded-lg focus:ring-1 focus:ring-accent focus:border-transparent outline-none transition-all"
                      placeholder="Développeur Frontend Senior"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-muted flex items-center gap-2">
                      <Building2 className="w-3 h-3" /> Entreprise
                    </label>
                    <input
                      required
                      type="text"
                      value={details.companyName}
                      onChange={e => setDetails({ ...details, companyName: e.target.value })}
                      className="w-full px-4 py-3 bg-bg border border-ink/5 rounded-lg focus:ring-1 focus:ring-accent focus:border-transparent outline-none transition-all"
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
            <div className="space-y-2">
              <h2 className="text-3xl font-display font-bold text-ink">Derniers détails</h2>
              <p className="text-muted">Ajoutez du relief à votre candidature.</p>
            </div>

            <div className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted flex items-center gap-2">
                  <FileText className="w-3 h-3" /> Pourquoi ce poste / cette entreprise ?
                </label>
                <textarea
                  value={details.reason}
                  onChange={e => setDetails({ ...details, reason: e.target.value })}
                  className="w-full px-4 py-3 bg-bg border border-ink/5 rounded-lg focus:ring-1 focus:ring-accent focus:border-transparent outline-none transition-all min-h-[100px]"
                  placeholder="J'admire votre culture d'innovation et votre engagement pour l'écologie..."
                />
              </div>

              <div className="space-y-3">
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted">Ton de la lettre</label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {['Professionnel', 'Créatif', 'Direct', 'Enthousiaste'].map(t => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setDetails({ ...details, tone: t })}
                      className={cn(
                        "px-3 py-2 rounded-lg border text-[10px] font-bold uppercase tracking-widest transition-all",
                        details.tone === t || (!details.tone && t === 'Professionnel')
                          ? "bg-ink border-ink text-white shadow-md" 
                          : "bg-surface border-ink/5 text-muted hover:border-accent/40"
                      )}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {details.type === 'specific' && (
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-muted flex items-center gap-2">
                    <Briefcase className="w-3 h-3" /> Description du poste (optionnel)
                  </label>
                  <textarea
                    value={details.jobDescription}
                    onChange={e => setDetails({ ...details, jobDescription: e.target.value })}
                    className="w-full px-4 py-3 bg-bg border border-ink/5 rounded-lg focus:ring-1 focus:ring-accent focus:border-transparent outline-none transition-all min-h-[100px]"
                    placeholder="Copiez-collez l'annonce ici pour une personnalisation maximale..."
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
      <div className="mb-12 space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold text-muted uppercase tracking-[0.3em]">Progression</span>
          <span className="text-[10px] font-bold text-ink uppercase tracking-[0.3em]">Étape {step} sur 4</span>
        </div>
        <div className="flex gap-3">
          {[1, 2, 3, 4].map(s => (
            <div
              key={s}
              className={cn(
                "h-1.5 flex-1 rounded-full transition-all duration-700 ease-out relative overflow-hidden",
                s <= step ? "bg-accent" : "bg-accent-light"
              )}
            >
              {s === step && (
                <motion.div 
                  layoutId="progress-glow"
                  className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent animate-pulse"
                />
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="bg-surface p-8 md:p-12 rounded-xl border border-ink/5 shadow-sm relative">
        <AnimatePresence mode="wait">
          {renderStep()}
        </AnimatePresence>

        <div className="mt-12 flex items-center justify-between">
          <button
            type="button"
            onClick={prevStep}
            disabled={step === 1 || isGenerating}
            className={cn(
              "flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all",
              step === 1 ? "opacity-0 pointer-events-none" : "text-muted hover:text-ink hover:bg-bg"
            )}
          >
            <ChevronLeft className="w-4 h-4" /> Retour
          </button>

          <button
            type="submit"
            disabled={isGenerating}
            className="flex items-center gap-2 px-8 py-3 bg-accent text-white rounded-lg font-bold hover:bg-[#b05532] transition-all shadow-lg shadow-accent/10 active:scale-95 disabled:opacity-50"
          >
            {step === 4 ? (
              <>
                {isGenerating ? "Génération..." : "Générer ma lettre"}
                <Send className="w-4 h-4" />
              </>
            ) : (
              <>
                Suivant
                <ChevronRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
