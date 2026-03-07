import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, FileText, PenTool, History, ArrowLeft, CreditCard, CheckCircle2, X, Check } from 'lucide-react';
import StepWizard from './components/StepWizard';
import LetterPreview from './components/LetterPreview';
import PrivacyPolicy from './components/PrivacyPolicy';
import TermsOfService from './components/TermsOfService';
import ContactChat from './components/ContactChat';
import { UserProfile, ApplicationDetails, CoverLetterRequest } from './types';
import { generateCoverLetter, createCheckoutSession, getUsage, verifyPayment } from './services/claude';
import { cn } from './lib/utils';

export default function App() {
  const [view, setView] = useState<'landing' | 'wizard' | 'preview' | 'pricing' | 'privacy' | 'terms' | 'contact'>('landing');
  const [isGenerating, setIsGenerating] = useState(false);
  const [letter, setLetter] = useState<{ text: string; isPreview: boolean } | null>(null);
  const [lastRequest, setLastRequest] = useState<CoverLetterRequest | null>(null);
  const [usage, setUsage] = useState<{ count: number; limit: number; expiresAt?: number } | null>(null);
  const [showPricingModal, setShowPricingModal] = useState(false);
  const [history, setHistory] = useState<{ id: string; date: string; position: string; company: string; content: string }[]>([]);

  useEffect(() => {
    // Load history from localStorage
    const savedHistory = localStorage.getItem('plume_history');
    if (savedHistory) {
      try {
        setHistory(JSON.parse(savedHistory));
      } catch (e) {
        console.error("Failed to parse history", e);
      }
    }

    const fetchUsage = async () => {
      try {
        const data = await getUsage();
        setUsage(data);
      } catch (err) {
        console.error(err);
      }
    };
    fetchUsage();

    // Check for payment status in URL
    const urlParams = new URLSearchParams(window.location.search);
    const sessionId = urlParams.get('session_id');
    const paymentStatus = urlParams.get('payment');

    if (paymentStatus === 'success' && sessionId) {
      const verify = async () => {
        try {
          const result = await verifyPayment(sessionId);
          if (result.success) {
            // Set plan expiry in localStorage as requested
            const days = result.planId === 'week' ? 7 : 30;
            const expiryDate = new Date();
            expiryDate.setDate(expiryDate.getDate() + days);
            localStorage.setItem('plume_plan_expiry', expiryDate.toISOString());
            
            alert(`Paiement réussi ! Votre accès illimité est activé jusqu'au ${expiryDate.toLocaleDateString('fr-FR')}.`);
            
            // Refresh usage
            const data = await getUsage();
            setUsage(data);
            // Clean URL
            window.history.replaceState({}, '', window.location.pathname);
          }
        } catch (err) {
          console.error("Verification error:", err);
        }
      };
      verify();
    } else if (paymentStatus === 'success') {
      alert("Paiement réussi !");
    }
  }, []);

  const handleStart = () => {
    const expiry = localStorage.getItem('plume_plan_expiry');
    const isPaid = expiry && new Date(expiry) > new Date();
    
    if (!isPaid && usage && usage.count >= 1) {
      setShowPricingModal(true);
    } else {
      setView('wizard');
    }
  };

  const handleComplete = async (profile: UserProfile, details: ApplicationDetails) => {
    setIsGenerating(true);
    setView('preview');
    
    const planExpiryDate = localStorage.getItem('plume_plan_expiry');
    const request: CoverLetterRequest & { planExpiryDate?: string | null } = { 
      profile, 
      details,
      planExpiryDate 
    };
    setLastRequest(request);
    
    try {
      const result = await generateCoverLetter(request);
      setLetter(result);
      
      // Save to history
      if (result) {
        const newEntry = {
          id: Date.now().toString(),
          date: new Date().toLocaleDateString('fr-FR'),
          position: details.targetPosition || 'Candidature',
          company: details.companyName || 'Spontanée',
          content: result.text
        };
        const updatedHistory = [newEntry, ...history].slice(0, 5); // Keep last 5
        setHistory(updatedHistory);
        localStorage.setItem('plume_history', JSON.stringify(updatedHistory));
      }

      // Refresh usage after generation
      const newUsage = await getUsage();
      setUsage(newUsage);
    } catch (error: any) {
      console.error(error);
      if (error.message.includes("Limit reached")) {
        setShowPricingModal(true);
        setView('landing');
      } else {
        setLetter({ text: error.message || "Erreur lors de la génération, réessaie.", isPreview: false });
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUpgrade = async (priceId: string, limit: number) => {
    try {
      const { url } = await createCheckoutSession(priceId, limit);
      window.location.href = url;
    } catch (err) {
      alert("Erreur lors de la redirection vers Stripe.");
    }
  };

  const PLANS = [
    {
      id: 'gratuit',
      name: 'Découverte',
      price: '0€',
      limit: 1,
      description: 'Découvrez la puissance de Plume',
      features: ['1 lettre offerte', 'Analyse de profil', 'Export texte brut'],
      cta: 'Essayer gratuitement'
    },
    {
      id: 'semaine',
      name: 'Semaine',
      price: '9,90€',
      limit: 9999,
      priceId: import.meta.env.VITE_STRIPE_PRICE_WEEK || 'price_1T7dc5GyyK4nIHPgt30Hgcrr',
      description: 'Idéal pour une recherche active',
      features: ['Lettres illimitées (7j)', 'Analyse CV incluse', 'Export PDF + Word', 'Support prioritaire'],
      cta: 'Choisir ce pack'
    },
    {
      id: 'mensuel',
      name: 'Mensuel',
      price: '14,90€',
      limit: 9999,
      priceId: import.meta.env.VITE_STRIPE_PRICE_MONTH || 'price_1T7dbeGyyK4nIHPgf8HSXE5X',
      description: 'Le choix des carrières ambitieuses',
      features: ['Lettres illimitées (30j)', 'Analyse CV incluse', 'Export PDF + Word', 'Badge POPULAIRE', 'Support prioritaire'],
      popular: true,
      cta: 'Accès Illimité'
    }
  ];

  const handleRegenerate = async (refinement?: string) => {
    if (!lastRequest) return;
    setIsGenerating(true);
    try {
      const result = await generateCoverLetter({ ...lastRequest, refinement });
      setLetter(result);
    } catch (error: any) {
      console.error(error);
      alert(error.message || "Erreur lors de la régénération.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="px-6 py-10 flex items-center justify-between max-w-7xl mx-auto w-full z-10">
        <div 
          className="flex items-center gap-3 cursor-pointer group"
          onClick={() => setView('landing')}
        >
          <div className="relative">
            <div className="absolute -inset-1 bg-accent/20 rounded-full blur opacity-0 group-hover:opacity-100 transition duration-500"></div>
            <Logo className="w-10 h-10 text-accent relative transform group-hover:scale-110 group-hover:rotate-6 transition-all duration-300" />
          </div>
          <div className="flex flex-col">
            <h1 className="text-2xl font-display font-bold tracking-tight text-ink leading-none">Plume</h1>
            <span className="text-[8px] uppercase tracking-[0.3em] text-muted font-bold mt-1">Par Kor Group</span>
          </div>
        </div>
        
        <nav className="flex items-center gap-8">
          {usage?.expiresAt && (
            <div className="hidden md:flex items-center gap-2 px-4 py-1.5 bg-accent-light rounded-full text-[10px] font-bold text-accent uppercase tracking-[0.2em]">
              <Sparkles className="w-3 h-3" />
              Accès Premium
            </div>
          )}
          <button 
            onClick={() => setView('pricing')}
            className="text-muted hover:text-ink font-medium transition-colors duration-200 text-sm uppercase tracking-widest"
          >
            Tarifs
          </button>
          {view !== 'landing' && (
            <button 
              onClick={() => setView('landing')}
              className="flex items-center gap-2 text-muted hover:text-ink font-medium transition-colors duration-200 text-sm uppercase tracking-widest"
            >
              <ArrowLeft className="w-4 h-4" /> Retour
            </button>
          )}
        </nav>
      </header>

      <main className="flex-1 px-6">
        <AnimatePresence mode="wait">
          {view === 'landing' && (
            <motion.div
              key="landing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="grain-bg"
            >
              {/* Hero Section */}
              <section className="max-w-7xl mx-auto py-20 md:py-32 flex flex-col md:flex-row items-center gap-16">
                <div className="w-full md:w-[60%] space-y-10 stagger-fade-in">
                  <div className="space-y-6">
                    <div className="inline-flex items-center gap-2 px-4 py-2 bg-accent-light rounded-full text-accent text-xs font-bold uppercase tracking-widest">
                      <Sparkles className="w-4 h-4" />
                      Technologie de pointe
                    </div>
                    <h2 className="text-6xl md:text-[72px] font-display font-bold text-ink leading-[1.1] tracking-tight">
                      La lettre qui<br />
                      décroche<br />
                      l'entretien.
                    </h2>
                    <p className="text-lg md:text-xl text-muted max-w-xl leading-relaxed">
                      Plume transforme votre parcours en une narration captivante. Fini les modèles génériques, place à une candidature qui impose le respect.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center gap-6">
                    <button
                      onClick={handleStart}
                      className="w-full sm:w-auto px-10 py-5 bg-accent text-white rounded-lg font-bold text-lg hover:bg-[#b05532] hover:-translate-y-1 transition-all duration-300 shadow-xl shadow-accent/20 flex items-center justify-center gap-3 group"
                    >
                      Générer ma lettre gratuite
                      <FileText className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                    </button>
                    <button 
                      onClick={() => setView('pricing')}
                      className="w-full sm:w-auto px-10 py-5 bg-transparent text-ink border border-ink/10 rounded-lg font-bold text-lg hover:bg-ink/5 transition-all duration-300"
                    >
                      Voir les tarifs
                    </button>
                  </div>
                </div>

                <div className="w-full md:w-[40%] relative animate-fade-in-up" style={{ animationDelay: '0.4s' }}>
                  <div className="aspect-[4/5] bg-accent-light rounded-lg overflow-hidden shadow-2xl relative group">
                    <img 
                      src="https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&q=80&w=800" 
                      alt="Writing desk" 
                      className="w-full h-full object-cover grayscale opacity-80 group-hover:scale-105 transition-transform duration-700"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 bg-accent/10 mix-blend-multiply" />
                    <div className="absolute bottom-8 left-8 right-8 p-6 bg-white/90 backdrop-blur-md rounded-lg shadow-xl">
                      <p className="font-display italic text-ink text-lg">"La différence entre un CV et une carrière, c'est la lettre qui l'accompagne."</p>
                    </div>
                  </div>
                </div>
              </section>

              {/* Social Proof Band */}
              <section className="w-screen relative left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] bg-ink py-8 overflow-hidden">
                <div className="flex items-center justify-center gap-12 md:gap-24 text-white/80 font-sans text-xs md:text-sm font-bold uppercase tracking-[0.3em] whitespace-nowrap animate-pulse">
                  <span>+2 400 lettres générées</span>
                  <span className="hidden md:inline">•</span>
                  <span>94% de taux d'entretien</span>
                  <span className="hidden md:inline">•</span>
                  <span>Noté 4.9/5 par nos utilisateurs</span>
                </div>
              </section>

              {/* Features Section */}
              <section className="bg-surface py-32 w-screen relative left-1/2 right-1/2 -ml-[50vw] -mr-[50vw]">
                <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 md:grid-cols-3 gap-20">
                  <div className="flex flex-col items-center text-center space-y-6 group">
                    <div className="w-16 h-16 bg-accent-light rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                      <Sparkles className="text-accent w-8 h-8" />
                    </div>
                    <h3 className="text-3xl font-display italic font-bold text-ink">Rédaction Haute Couture</h3>
                    <p className="text-muted leading-relaxed max-w-sm">
                      Notre technologie analyse les nuances de votre secteur pour produire un texte qui résonne avec les attentes spécifiques des recruteurs.
                    </p>
                  </div>
                  <div className="flex flex-col items-center text-center space-y-6 group">
                    <div className="w-16 h-16 bg-accent-light rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                      <Target className="text-accent w-8 h-8" />
                    </div>
                    <h3 className="text-3xl font-display italic font-bold text-ink">Précision Chirurgicale</h3>
                    <p className="text-muted leading-relaxed max-w-sm">
                      Chaque mot est pesé. Nous extrayons le meilleur de votre CV pour le transformer en arguments percutants et mémorables.
                    </p>
                  </div>
                  <div className="flex flex-col items-center text-center space-y-6 group">
                    <div className="w-16 h-16 bg-accent-light rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                      <History className="text-accent w-8 h-8" />
                    </div>
                    <h3 className="text-3xl font-display italic font-bold text-ink">Rapidité d'Exécution</h3>
                    <p className="text-muted leading-relaxed max-w-sm">
                      Gagnez des heures de recherche et de rédaction. Obtenez un résultat professionnel en moins de deux minutes.
                    </p>
                  </div>
                </div>
              </section>

              {/* Pricing Section */}
              <section className="max-w-7xl mx-auto py-32 space-y-16">
                <div className="text-center space-y-4">
                  <h2 className="text-5xl font-display font-bold text-ink">Investissez dans votre futur</h2>
                  <p className="text-muted text-lg max-w-2xl mx-auto">Accès illimité, sans abonnement. Payez uniquement pour ce dont vous avez besoin.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
                  {PLANS.map((plan) => (
                    <div 
                      key={plan.id}
                      className={cn(
                        "p-10 rounded-lg border flex flex-col space-y-8 relative transition-all duration-300 hover:-translate-y-2",
                        plan.popular 
                          ? "bg-ink border-ink text-white shadow-2xl" 
                          : "bg-surface border-ink/5 shadow-sm hover:border-accent/20"
                      )}
                    >
                      <div className="space-y-2">
                        <h3 className="text-2xl font-display font-bold">
                          {plan.name}
                        </h3>
                        <p className={plan.popular ? "text-white/60" : "text-muted"}>
                          {plan.description}
                        </p>
                      </div>
                      <div className="text-5xl font-display font-bold">
                        {plan.price}
                      </div>
                      {plan.popular && (
                        <div className="bg-accent text-white px-4 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.2em] inline-block w-fit">
                          POPULAIRE
                        </div>
                      )}
                      <ul className="space-y-4 flex-1">
                        {plan.features.map((feature, i) => (
                          <li key={i} className="flex items-center gap-3 text-sm">
                            <CheckCircle2 className={cn("w-5 h-5", plan.popular ? "text-accent" : "text-accent")} />
                            {feature}
                          </li>
                        ))}
                      </ul>
                      <button 
                        onClick={() => plan.id === 'gratuit' ? handleStart() : handleUpgrade(plan.priceId!, plan.limit)}
                        className={cn(
                          "w-full py-5 rounded-lg font-bold transition-all duration-300",
                          plan.popular 
                            ? "bg-accent text-white hover:bg-[#b05532]" 
                            : "bg-ink text-white hover:bg-ink/90"
                        )}
                      >
                        {plan.cta}
                      </button>
                    </div>
                  ))}
                </div>
                <div className="text-center">
                  <p className="text-muted text-sm italic">Aucun abonnement — accès immédiat après paiement</p>
                </div>
              </section>
            </motion.div>
          )}

          {view === 'pricing' && (
            <motion.div
              key="pricing"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="max-w-6xl mx-auto py-24 space-y-16"
            >
              <div className="text-center space-y-4">
                <h2 className="text-5xl font-display font-bold text-ink">Tarifs simples et transparents</h2>
                <p className="text-muted text-lg uppercase tracking-widest text-sm">Choisissez le pack qui correspond à vos besoins</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
                {PLANS.map((plan) => (
                  <div 
                    key={plan.id}
                    className={cn(
                      "p-10 rounded-lg border flex flex-col space-y-10 relative overflow-hidden transition-all",
                      plan.popular 
                        ? "bg-ink border-ink text-white shadow-2xl scale-105 z-10" 
                        : "bg-surface border-ink/5 shadow-sm hover:border-accent/40"
                    )}
                  >
                    {plan.popular && (
                      <div className="absolute top-6 right-6 bg-accent text-white px-4 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest">
                        Populaire
                      </div>
                    )}
                    <div className="space-y-3">
                      <h3 className={cn("text-2xl font-display font-bold", plan.popular ? "text-white" : "text-ink")}>
                        {plan.name}
                      </h3>
                      <p className={cn("text-xs uppercase tracking-widest", plan.popular ? "text-white/60" : "text-muted")}>
                        {plan.description}
                      </p>
                    </div>
                    <div className={cn("text-5xl font-bold", plan.popular ? "text-white" : "text-ink")}>
                      {plan.price}
                    </div>
                    
                    <ul className="space-y-5 flex-1">
                      {plan.features.map((feature, i) => (
                        <li key={i} className={cn("flex items-center gap-4 text-sm", plan.popular ? "text-white/80" : "text-ink/80")}>
                          <div className={cn(
                            "w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0",
                            plan.popular ? "bg-white/10 text-white" : "bg-bg text-ink"
                          )}>
                            <Check className="w-3 h-3" />
                          </div>
                          {feature}
                        </li>
                      ))}
                    </ul>
                    <button 
                      onClick={() => handleUpgrade(plan.priceId!, plan.limit)}
                      className={cn(
                        "w-full py-5 rounded-lg font-bold transition-all uppercase tracking-widest text-xs",
                        plan.popular ? "bg-accent text-white hover:bg-[#b05532]" : "bg-ink text-white hover:bg-ink/90"
                      )}
                    >
                      Choisir ce pack
                    </button>
                  </div>
                ))}
              </div>
              
              <div className="text-center pt-12 border-t border-ink/5">
                <p className="text-ink font-bold uppercase tracking-widest text-xs">Aucun abonnement — accès immédiat après paiement</p>
                <p className="text-muted text-[10px] uppercase tracking-widest mt-2">Paiement sécurisé par Stripe.</p>
              </div>
            </motion.div>
          )}

          {view === 'wizard' && (
            <motion.div
              key="wizard"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="py-12"
            >
              <StepWizard onComplete={handleComplete} isGenerating={isGenerating} />
            </motion.div>
          )}

          {view === 'preview' && (
            <motion.div
              key="preview"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="py-20"
            >
              {isGenerating ? (
                <div className="max-w-2xl mx-auto text-center space-y-10 py-32">
                  <div className="relative inline-block">
                    <div className="w-32 h-32 border border-ink/5 border-t-accent rounded-full animate-spin" />
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 bg-surface rounded-full flex items-center justify-center shadow-lg">
                      <PenTool className="text-accent w-8 h-8" />
                    </div>
                  </div>
                  <div className="space-y-4">
                    <h3 className="text-4xl font-display font-bold text-ink">Plume rédige votre futur...</h3>
                    <p className="text-muted uppercase tracking-[0.3em] text-xs animate-pulse">Analyse de votre profil & Adaptation sur mesure</p>
                  </div>
                </div>
              ) : (
                letter && <LetterPreview content={letter.text} isPreview={letter.isPreview} onRegenerate={handleRegenerate} isGenerating={isGenerating} />
              )}
            </motion.div>
          )}

          {view === 'privacy' && <PrivacyPolicy key="privacy" />}
          {view === 'terms' && <TermsOfService key="terms" />}
          {view === 'contact' && <ContactChat key="contact" />}
        </AnimatePresence>
      </main>

      {/* Pricing Modal */}
      <AnimatePresence>
        {showPricingModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowPricingModal(false)}
              className="absolute inset-0 bg-ink/60 backdrop-blur-sm" 
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative bg-surface w-full max-w-4xl rounded-xl p-8 md:p-12 shadow-2xl space-y-12 overflow-y-auto max-h-[90vh]"
            >
              <button 
                onClick={() => setShowPricingModal(false)}
                className="absolute top-6 right-6 p-2 text-muted hover:text-ink transition-all"
              >
                <X className="w-6 h-6" />
              </button>

              <div className="text-center space-y-4">
                <h3 className="text-4xl font-display font-bold text-ink">Refonte de votre carrière</h3>
                <p className="text-muted max-w-lg mx-auto">Choisissez le plan qui vous correspond pour décrocher votre prochain entretien avec une lettre de motivation percutante.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {PLANS.map((plan) => (
                  <div 
                    key={plan.id} 
                    className={cn(
                      "relative p-8 rounded-lg border transition-all flex flex-col h-full",
                      plan.popular 
                        ? "bg-ink text-white border-ink shadow-2xl scale-105 z-10" 
                        : "bg-surface text-ink border-ink/5 hover:border-accent/40"
                    )}
                  >
                    {plan.popular && (
                      <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-accent text-white text-[10px] font-bold px-4 py-1 rounded-full uppercase tracking-widest">
                        POPULAIRE
                      </div>
                    )}
                    
                    <div className="mb-10">
                      <h4 className="text-xl font-display font-bold mb-2">{plan.name}</h4>
                      <div className="flex items-baseline gap-1">
                        <span className="text-3xl font-bold">{plan.price}</span>
                      </div>
                      <p className={cn("text-xs mt-4 uppercase tracking-widest", plan.popular ? "text-white/60" : "text-muted")}>
                        {plan.description}
                      </p>
                    </div>

                    <ul className="space-y-4 mb-10 flex-grow">
                      {plan.features.map((feature, i) => (
                        <li key={i} className="flex items-center gap-3 text-sm">
                          <div className={cn(
                            "w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0",
                            plan.popular ? "bg-white/10 text-white" : "bg-bg text-ink"
                          )}>
                            <Check className="w-3 h-3" />
                          </div>
                          <span className={plan.popular ? "text-white/80" : "text-ink/80"}>{feature}</span>
                        </li>
                      ))}
                    </ul>

                    <button 
                      onClick={() => {
                        if (plan.id === 'gratuit') {
                          setView('wizard');
                          setShowPricingModal(false);
                        } else {
                          handleUpgrade(plan.priceId!, plan.limit);
                        }
                      }}
                      className={cn(
                        "w-full py-4 rounded-lg font-bold transition-all uppercase tracking-widest text-xs",
                        plan.popular 
                          ? "bg-accent text-white hover:bg-[#b05532]" 
                          : "bg-ink text-white hover:bg-ink/90"
                      )}
                    >
                      {plan.cta}
                    </button>
                  </div>
                ))}
              </div>
              
              <div className="text-center space-y-2 pt-4 border-t border-ink/5">
                <p className="text-xs font-bold text-ink uppercase tracking-widest">Aucun abonnement — accès immédiat après paiement</p>
                <p className="text-[10px] text-muted uppercase tracking-widest">Paiement sécurisé par Stripe.</p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Footer */}
      <footer className="px-6 py-20 bg-ink text-white/40 mt-32">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 items-center gap-12">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <Logo className="w-10 h-10 text-accent brightness-125" />
              <h1 className="text-xl font-display font-bold tracking-tight text-white">Plume</h1>
            </div>
            <p className="text-sm max-w-xs">Le service de rédaction d'élite pour les candidats qui visent l'excellence.</p>
            <div className="space-y-2">
              <p className="text-xs">© 2026 Plume. Tous droits réservés.</p>
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase tracking-[0.2em] opacity-50">Une création de</span>
                <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-white/60">Kor Group</span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-x-12 gap-y-4 justify-start md:justify-end">
            <button 
              onClick={() => { setView('privacy'); window.scrollTo(0, 0); }}
              className="hover:text-white text-sm transition-colors duration-200 uppercase tracking-widest"
            >
              Confidentialité
            </button>
            <button 
              onClick={() => { setView('terms'); window.scrollTo(0, 0); }}
              className="hover:text-white text-sm transition-colors duration-200 uppercase tracking-widest"
            >
              Conditions
            </button>
            <button 
              onClick={() => { setView('contact'); window.scrollTo(0, 0); }}
              className="hover:text-white text-sm transition-colors duration-200 uppercase tracking-widest"
            >
              Contact
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Logo({ className }: { className?: string }) {
  return (
    <svg 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="1.5" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
    >
      <path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z" />
      <line x1="16" y1="8" x2="2" y2="22" />
      <line x1="17.5" y1="15" x2="9" y2="15" />
    </svg>
  );
}

function Target({ className }: { className?: string }) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      width="24" 
      height="24" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
    >
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </svg>
  );
}
