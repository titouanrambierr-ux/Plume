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
  CheckCircle2,
  Plus,
  Trash2,
  Image as ImageIcon
} from 'lucide-react';
import { UserProfile, ApplicationDetails, Sector } from '../types';
import { cn } from '../lib/utils';
import { analyzeCV, extractJobFromImage } from '../services/gemini';

interface StepWizardProps {
  onComplete: (profile: UserProfile, details: ApplicationDetails[]) => void;
  isGenerating: boolean;
  initialProfile?: UserProfile | null;
}

const SECTORS: { id: Sector; label: string; icon: React.ReactNode }[] = [
  { id: 'informatique', label: 'Tech', icon: <Briefcase className="w-4 h-4" /> },
  { id: 'sante', label: 'Santé', icon: <Briefcase className="w-4 h-4" /> },
  { id: 'finance', label: 'Finance', icon: <Briefcase className="w-4 h-4" /> },
  { id: 'education', label: 'Éducation', icon: <GraduationCap className="w-4 h-4" /> },
  { id: 'commerce', label: 'Commerce', icon: <Briefcase className="w-4 h-4" /> },
  { id: 'artisanat', label: 'Artisanat', icon: <Briefcase className="w-4 h-4" /> },
  { id: 'marketing', label: 'Marketing', icon: <Sparkles className="w-4 h-4" /> },
  { id: 'autre', label: 'Autre', icon: <Target className="w-4 h-4" /> },
];

export default function StepWizard({ onComplete, isGenerating, initialProfile }: StepWizardProps) {
  const [step, setStep] = useState(initialProfile ? 3 : 1);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [analysisStatus, setAnalysisStatus] = useState('');
  const [analysisSuccess, setAnalysisSuccess] = useState(!!initialProfile);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const [profile, setProfile] = useState<UserProfile>(initialProfile || {
    fullName: '',
    email: '',
    phone: '',
    address: '',
    education: '',
    experience: '',
    skills: '',
    personality: '',
  });

  const [applications, setApplications] = useState<ApplicationDetails[]>([
    {
      id: Math.random().toString(),
      type: 'specific',
      sector: 'informatique',
      targetPosition: '',
      companyName: '',
      jobDescription: '',
      reason: '',
      tone: 'Professionnel',
    }
  ]);

  const addApplication = () => {
    setApplications([...applications, {
      id: Math.random().toString(),
      type: 'specific',
      sector: 'informatique',
      targetPosition: '',
      companyName: '',
      jobDescription: '',
      reason: '',
      tone: 'Professionnel',
    }]);
  };

  const removeApplication = (id: string) => {
    if (applications.length > 1) {
      setApplications(applications.filter(a => a.id !== id));
    }
  };

  const updateApplication = (id: string, updates: Partial<ApplicationDetails>) => {
    setApplications(applications.map(a => a.id === id ? { ...a, ...updates } : a));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, appId: string) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsExtracting(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = (reader.result as string).split(',')[1];
      try {
        const data = await extractJobFromImage(base64);
        updateApplication(appId, {
          targetPosition: data.targetPosition || '',
          companyName: data.companyName || '',
          jobDescription: data.jobDescription || '',
          sector: (data.sector as Sector) || 'autre'
        });
      } catch (err) {
        console.error("Extraction failed:", err);
      } finally {
        setIsExtracting(false);
      }
    };
    reader.readAsDataURL(file);
  };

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
      setProfile(prev => ({ ...prev, cvBase64: base64 }));
      
      try {
        // Status messages for better UX
        const statusMessages = [
          "Extraction des données...",
          "Analyse de votre parcours...",
          "Identification des compétences clés...",
          "Synthèse de votre profil..."
        ];
        
        let msgIndex = 0;
        setAnalysisStatus(statusMessages[0]);
        const interval = setInterval(() => {
          msgIndex = (msgIndex + 1) % statusMessages.length;
          setAnalysisStatus(statusMessages[msgIndex]);
        }, 2000);

        const data = await analyzeCV(base64);
        clearInterval(interval);
        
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
        setAnalysisSuccess(true);
        
        setTimeout(() => {
          setStep(2);
        }, 1200);
      } catch (err) {
        console.error("Analysis failed:", err);
        setAnalysisSuccess(false);
        setTimeout(() => {
          setStep(2);
        }, 1200);
      } finally {
        setIsAnalyzing(false);
      }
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
      onComplete(profile, applications);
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
                <h2 className="text-2xl font-display font-bold text-stone-900">Parlons de vous</h2>
                <p className="text-stone-500">Ces informations apparaîtront dans l'en-tête de votre lettre.</p>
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
                    "flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-bold transition-all border shadow-sm",
                    analysisSuccess 
                      ? "bg-green-50 border-green-200 text-green-700" 
                      : "bg-stone-900 border-stone-800 text-white hover:bg-stone-800"
                  )}
                >
                  {isAnalyzing ? (
                    <div className="flex flex-col items-center gap-2">
                      <div className="flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Analyse en cours...</span>
                      </div>
                      <span className="text-[10px] font-medium text-stone-400 animate-pulse">{analysisStatus}</span>
                    </div>
                  ) : analysisSuccess ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      CV Analysé avec succès !
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      Importer mon CV (PDF)
                    </>
                  )}
                </button>
                {!analysisSuccess && !isAnalyzing && (
                  <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-[10px] text-stone-400 font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity">
                    Recommandé pour gagner du temps
                  </div>
                )}
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold uppercase tracking-wider text-stone-400 flex items-center gap-2">
                  <User className="w-3 h-3" /> Nom Complet
                </label>
                <input
                  required
                  type="text"
                  value={profile.fullName}
                  onChange={e => setProfile({ ...profile, fullName: e.target.value })}
                  className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-900 focus:border-transparent outline-none transition-all"
                  placeholder="Jean Dupont"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold uppercase tracking-wider text-stone-400 flex items-center gap-2">
                  <Mail className="w-3 h-3" /> Email
                </label>
                <input
                  required
                  type="email"
                  value={profile.email}
                  onChange={e => setProfile({ ...profile, email: e.target.value })}
                  className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-900 focus:border-transparent outline-none transition-all"
                  placeholder="jean.dupont@email.com"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold uppercase tracking-wider text-stone-400 flex items-center gap-2">
                  <Phone className="w-3 h-3" /> Téléphone
                </label>
                <input
                  required
                  type="tel"
                  value={profile.phone}
                  onChange={e => setProfile({ ...profile, phone: e.target.value })}
                  className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-900 focus:border-transparent outline-none transition-all"
                  placeholder="06 12 34 56 78"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold uppercase tracking-wider text-stone-400 flex items-center gap-2">
                  <MapPin className="w-3 h-3" /> Adresse
                </label>
                <input
                  required
                  type="text"
                  value={profile.address}
                  onChange={e => setProfile({ ...profile, address: e.target.value })}
                  className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-900 focus:border-transparent outline-none transition-all"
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
              <h2 className="text-2xl font-display font-bold text-stone-900">Votre parcours</h2>
              <p className="text-stone-500">Aidez-nous à comprendre ce qui fait de vous le candidat idéal.</p>
            </div>

            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold uppercase tracking-wider text-stone-400 flex items-center gap-2">
                  <GraduationCap className="w-3 h-3" /> Études & Diplômes
                </label>
                <textarea
                  required
                  value={profile.education}
                  onChange={e => setProfile({ ...profile, education: e.target.value })}
                  className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-900 focus:border-transparent outline-none transition-all min-h-[80px]"
                  placeholder="Master en Informatique, Université de Sorbonne..."
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold uppercase tracking-wider text-stone-400 flex items-center gap-2">
                  <Briefcase className="w-3 h-3" /> Expériences Marquantes
                </label>
                <textarea
                  required
                  value={profile.experience}
                  onChange={e => setProfile({ ...profile, experience: e.target.value })}
                  className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-900 focus:border-transparent outline-none transition-all min-h-[80px]"
                  placeholder="3 ans en tant que développeur Fullstack chez TechCorp..."
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold uppercase tracking-wider text-stone-400 flex items-center gap-2">
                    <Sparkles className="w-3 h-3" /> Compétences Clés
                  </label>
                  <input
                    required
                    type="text"
                    value={profile.skills}
                    onChange={e => setProfile({ ...profile, skills: e.target.value })}
                    className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-900 focus:border-transparent outline-none transition-all"
                    placeholder="React, Node.js, Gestion de projet..."
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold uppercase tracking-wider text-stone-400 flex items-center gap-2">
                    <Briefcase className="w-3 h-3" /> Compétences Techniques
                  </label>
                  <input
                    type="text"
                    value={profile.technicalSkills || ''}
                    onChange={e => setProfile({ ...profile, technicalSkills: e.target.value })}
                    className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-900 focus:border-transparent outline-none transition-all"
                    placeholder="TypeScript, Docker, AWS..."
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold uppercase tracking-wider text-stone-400 flex items-center gap-2">
                  <FileText className="w-3 h-3" /> Projets Pertinents
                </label>
                <textarea
                  value={profile.projects || ''}
                  onChange={e => setProfile({ ...profile, projects: e.target.value })}
                  className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-900 focus:border-transparent outline-none transition-all min-h-[80px]"
                  placeholder="Développement d'une application SaaS, Contribution Open Source..."
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold uppercase tracking-wider text-stone-400 flex items-center gap-2">
                  <Smile className="w-3 h-3" /> Personnalité / Soft Skills
                </label>
                <input
                  required
                  type="text"
                  value={profile.personality}
                  onChange={e => setProfile({ ...profile, personality: e.target.value })}
                  className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-900 focus:border-transparent outline-none transition-all"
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
            className="space-y-8"
          >
            <div className="flex items-center justify-between">
              <div className="space-y-2">
                <h2 className="text-2xl font-display font-bold text-stone-900">Les opportunités</h2>
                <p className="text-stone-500">Ajoutez un ou plusieurs postes pour générer vos lettres.</p>
              </div>
              <button
                type="button"
                onClick={addApplication}
                className="flex items-center gap-2 px-4 py-2 bg-stone-100 text-stone-900 rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-stone-200 transition-all"
              >
                <Plus className="w-4 h-4" /> Ajouter un poste
              </button>
            </div>

            <div className="space-y-12">
              {applications.map((app, index) => (
                <div key={app.id} className="p-8 border border-stone-100 rounded-3xl space-y-6 relative group/app">
                  {applications.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeApplication(app.id!)}
                      className="absolute -top-3 -right-3 p-2 bg-white border border-stone-100 text-stone-400 hover:text-red-500 rounded-full shadow-sm opacity-0 group-hover/app:opacity-100 transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                  
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-stone-300 uppercase tracking-[0.3em]">Poste #{index + 1}</span>
                    <div className="relative">
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        id={`image-upload-${app.id}`}
                        onChange={(e) => handleImageUpload(e, app.id!)}
                      />
                      <label
                        htmlFor={`image-upload-${app.id}`}
                        className="flex items-center gap-2 px-3 py-1.5 bg-stone-50 text-stone-500 rounded-lg text-[10px] font-bold uppercase tracking-widest cursor-pointer hover:bg-stone-900 hover:text-white transition-all"
                      >
                        {isExtracting ? <Loader2 className="w-3 h-3 animate-spin" /> : <ImageIcon className="w-3 h-3" />}
                        Extraire d'un screen
                      </label>
                    </div>
                  </div>

                  <div className="flex p-1 bg-stone-100 rounded-xl w-fit">
                    <button
                      type="button"
                      onClick={() => updateApplication(app.id!, { type: 'specific' })}
                      className={cn(
                        "px-4 py-2 rounded-lg text-sm font-medium transition-all",
                        app.type === 'specific' ? "bg-white shadow-sm text-stone-900" : "text-stone-500 hover:text-stone-700"
                      )}
                    >
                      Poste Spécifique
                    </button>
                    <button
                      type="button"
                      onClick={() => updateApplication(app.id!, { type: 'global' })}
                      className={cn(
                        "px-4 py-2 rounded-lg text-sm font-medium transition-all",
                        app.type === 'global' ? "bg-white shadow-sm text-stone-900" : "text-stone-500 hover:text-stone-700"
                      )}
                    >
                      Candidature Spontanée
                    </button>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold uppercase tracking-wider text-stone-400">Secteur d'activité</label>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                      {SECTORS.map(s => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => updateApplication(app.id!, { sector: s.id })}
                          className={cn(
                            "flex flex-col items-center justify-center p-3 rounded-xl border transition-all gap-2",
                            app.sector === s.id 
                              ? "bg-stone-900 border-stone-900 text-white shadow-lg" 
                              : "bg-white border-stone-200 text-stone-600 hover:border-stone-400"
                          )}
                        >
                          {s.icon}
                          <span className="text-[10px] font-bold uppercase tracking-tight">{s.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {app.type === 'specific' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold uppercase tracking-wider text-stone-400 flex items-center gap-2">
                          <Target className="w-3 h-3" /> Poste Visé
                        </label>
                        <input
                          required
                          type="text"
                          value={app.targetPosition}
                          onChange={e => updateApplication(app.id!, { targetPosition: e.target.value })}
                          className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-900 focus:border-transparent outline-none transition-all"
                          placeholder="Développeur Frontend Senior"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-semibold uppercase tracking-wider text-stone-400 flex items-center gap-2">
                          <Building2 className="w-3 h-3" /> Entreprise
                        </label>
                        <input
                          required
                          type="text"
                          value={app.companyName}
                          onChange={e => updateApplication(app.id!, { companyName: e.target.value })}
                          className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-900 focus:border-transparent outline-none transition-all"
                          placeholder="Google, Startup X..."
                        />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </motion.div>
        );

      case 4:
        return (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-8"
          >
            <div className="space-y-2">
              <h2 className="text-2xl font-display font-bold text-stone-900">Derniers détails</h2>
              <p className="text-stone-500">Personnalisez chaque lettre pour un impact maximal.</p>
            </div>

            <div className="space-y-12">
              {applications.map((app, index) => (
                <div key={app.id} className="p-8 border border-stone-100 rounded-3xl space-y-6">
                  <span className="text-[10px] font-bold text-stone-300 uppercase tracking-[0.3em]">Poste #{index + 1} : {app.targetPosition || 'Candidature'}</span>
                  
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold uppercase tracking-wider text-stone-400 flex items-center gap-2">
                        <FileText className="w-3 h-3" /> Pourquoi ce poste / cette entreprise ?
                      </label>
                      <textarea
                        value={app.reason}
                        onChange={e => updateApplication(app.id!, { reason: e.target.value })}
                        className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-900 focus:border-transparent outline-none transition-all min-h-[100px]"
                        placeholder="J'admire votre culture d'innovation..."
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold uppercase tracking-wider text-stone-400">Ton de la lettre</label>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                        {['Professionnel', 'Créatif', 'Direct', 'Enthousiaste'].map(t => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => updateApplication(app.id!, { tone: t })}
                            className={cn(
                              "px-3 py-2 rounded-xl border text-[10px] font-bold uppercase tracking-tight transition-all",
                              app.tone === t || (!app.tone && t === 'Professionnel')
                                ? "bg-stone-900 border-stone-900 text-white shadow-md" 
                                : "bg-white border-stone-200 text-stone-600 hover:border-stone-400"
                            )}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>

                    {app.type === 'specific' && (
                      <div className="space-y-1">
                        <label className="text-xs font-semibold uppercase tracking-wider text-stone-400 flex items-center gap-2">
                          <Briefcase className="w-3 h-3" /> Description du poste (optionnel)
                        </label>
                        <textarea
                          value={app.jobDescription}
                          onChange={e => updateApplication(app.id!, { jobDescription: e.target.value })}
                          className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-900 focus:border-transparent outline-none transition-all min-h-[100px]"
                          placeholder="Copiez-collez l'annonce ici..."
                        />
                      </div>
                    )}
                  </div>
                </div>
              ))}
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
          <span className="text-xs font-bold text-stone-400 uppercase tracking-[0.2em]">Progression</span>
          <span className="text-xs font-bold text-stone-900 uppercase tracking-widest">Étape {step} sur 4</span>
        </div>
        <div className="flex gap-3">
          {[1, 2, 3, 4].map(s => (
            <div
              key={s}
              className={cn(
                "h-2 flex-1 rounded-full transition-all duration-700 ease-out relative overflow-hidden",
                s <= step ? "bg-stone-900" : "bg-stone-100"
              )}
            >
              {s === step && (
                <motion.div 
                  layoutId="progress-glow"
                  className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-shimmer"
                />
              )}
            </div>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white p-8 md:p-20 rounded-none border border-stone-100 shadow-[0_50px_100px_-20px_rgba(0,0,0,0.1)] relative overflow-hidden">
        {/* Decorative background element */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-stone-50 -translate-y-1/2 translate-x-1/2 rotate-45 -z-10" />
        
        <AnimatePresence mode="wait">
          {renderStep()}
        </AnimatePresence>

        <div className="mt-20 flex items-center justify-between">
          <button
            type="button"
            onClick={prevStep}
            disabled={step === 1 || isGenerating}
            className={cn(
              "flex items-center gap-3 px-8 py-4 rounded-none font-bold text-[10px] uppercase tracking-[0.3em] transition-all",
              step === 1 ? "opacity-0 pointer-events-none" : "text-stone-400 hover:text-stone-900 hover:bg-stone-50"
            )}
          >
            <ChevronLeft className="w-4 h-4" /> Retour
          </button>

          <button
            type="submit"
            disabled={isGenerating}
            className="flex items-center gap-4 px-12 py-5 bg-stone-900 text-white rounded-none font-bold text-[10px] uppercase tracking-[0.4em] hover:bg-stone-800 transition-all shadow-2xl shadow-stone-900/20 active:scale-95 disabled:opacity-50 group"
          >
            {step === 4 ? (
              <>
                {isGenerating ? "Génération..." : "Finaliser"}
                <Send className="w-4 h-4 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
              </>
            ) : (
              <>
                Suivant
                <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
