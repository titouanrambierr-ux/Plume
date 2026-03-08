import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, FileText, PenTool, History, ArrowLeft, CreditCard, CheckCircle2, X, Check, ChevronRight, Menu, LayoutDashboard, Zap, ShieldCheck, Award } from 'lucide-react';
import StepWizard from './components/StepWizard';
import LetterPreview from './components/LetterPreview';
import { UserProfile, ApplicationDetails, CoverLetterRequest } from './types';
import { createCheckoutSession, getUsage, verifyPayment, incrementUsage } from './services/claude';
import { generateCoverLetter } from './services/gemini';
import { cn } from './lib/utils';

export default function App() {
  const [view, setView] = useState<'landing' | 'wizard' | 'preview' | 'pricing'>('landing');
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
      
      // Force preview mode for free users
      const isPaid = planExpiryDate && new Date(planExpiryDate) > new Date();
      const finalResult = {
        ...result,
        isPreview: !isPaid
      };
      
      setLetter(finalResult);
      
      // Increment usage in backend
      await incrementUsage();
      
      // Save to history
      if (finalResult) {
        const newEntry = {
          id: Date.now().toString(),
          date: new Date().toLocaleDateString('fr-FR'),
          position: details.targetPosition || 'Candidature',
          company: details.companyName || 'Spontanée',
          content: finalResult.text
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
      name: 'Gratuit',
      price: '0€',
      limit: 1,
      description: 'Essaie gratuitement — aucune carte requise',
      features: ['1 lettre offerte', 'Analyse CV incluse', 'Ton personnalisé'],
      color: 'stone-100',
      textColor: 'stone-900',
      cta: 'Commencer'
    },
    {
      id: 'semaine',
      name: 'Semaine',
      price: '9,90€',
      limit: 9999,
      priceId: import.meta.env.VITE_STRIPE_PRICE_WEEK || 'price_1T7dc5GyyK4nIHPgt30Hgcrr',
      description: 'Accès immédiat après paiement',
      features: ['Lettres illimitées (7j)', 'Analyse CV incluse', 'Export PDF + Word', 'Aucun abonnement'],
      color: 'stone-100',
      textColor: 'stone-900',
      cta: 'Choisir'
    },
    {
      id: 'mensuel',
      name: 'Mensuel',
      price: '14,90€',
      limit: 9999,
      priceId: import.meta.env.VITE_STRIPE_PRICE_MONTH || 'price_1T7dbeGyyK4nIHPgf8HSXE5X',
      description: 'Accès immédiat après paiement',
      features: ['Lettres illimitées (30j)', 'Analyse CV incluse', 'Export PDF + Word', 'Badge POPULAIRE', 'Aucun abonnement'],
      popular: true,
      color: 'stone-900',
      textColor: 'white',
      cta: 'Choisir'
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
    <div className="min-h-screen flex flex-col grain-bg selection:bg-stone-900 selection:text-white">
      {/* Navigation Rail */}
      <nav className="fixed left-0 top-0 bottom-0 w-20 border-r border-stone-200 bg-white/50 backdrop-blur-xl z-50 hidden lg:flex flex-col items-center py-12 justify-between">
        <div 
          className="w-12 h-12 bg-stone-900 rounded-2xl flex items-center justify-center cursor-pointer hover:rotate-12 transition-transform shadow-xl shadow-stone-900/20"
          onClick={() => setView('landing')}
        >
          <PenTool className="text-white w-5 h-5" />
        </div>
        
        <div className="flex flex-col gap-8">
          <button 
            onClick={() => setView('landing')}
            className={cn("p-3 rounded-xl transition-all", view === 'landing' ? "bg-stone-100 text-stone-900" : "text-stone-400 hover:text-stone-900")}
          >
            <Sparkles className="w-5 h-5" />
          </button>
          <button 
            onClick={() => setView('wizard')}
            className={cn("p-3 rounded-xl transition-all", view === 'wizard' ? "bg-stone-100 text-stone-900" : "text-stone-400 hover:text-stone-900")}
          >
            <FileText className="w-5 h-5" />
          </button>
          <button 
            onClick={() => setView('pricing')}
            className={cn("p-3 rounded-xl transition-all", view === 'pricing' ? "bg-stone-100 text-stone-900" : "text-stone-400 hover:text-stone-900")}
          >
            <CreditCard className="w-5 h-5" />
          </button>
        </div>

        <div className="text-[10px] font-bold uppercase tracking-[0.3em] vertical-text text-stone-300">
          Plume AI — Kor Group
        </div>
      </nav>

      {/* Header Mobile */}
      <header className="lg:hidden px-6 py-6 flex items-center justify-between bg-white/80 backdrop-blur-xl border-b border-stone-100 sticky top-0 z-40">
        <div className="flex items-center gap-3" onClick={() => setView('landing')}>
          <div className="w-8 h-8 bg-stone-900 rounded-lg flex items-center justify-center">
            <PenTool className="text-white w-4 h-4" />
          </div>
          <h1 className="text-lg font-display font-bold tracking-tight text-stone-900">Plume</h1>
        </div>
        <button onClick={() => setView('pricing')} className="text-xs font-bold uppercase tracking-widest text-stone-500">Tarifs</button>
      </header>

      <main className={cn("flex-1 lg:pl-20 transition-all duration-500", view === 'landing' ? "bg-bg" : "bg-white")}>
        <AnimatePresence mode="wait">
          {view === 'landing' && (
            <motion.div
              key="landing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="min-h-screen flex flex-col"
            >
              {/* Hero Section */}
              <section className="relative h-[90vh] flex items-center px-6 md:px-20 overflow-hidden">
                <div className="max-w-5xl z-10 space-y-12">
                  <div className="space-y-6">
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="inline-flex items-center gap-3 px-4 py-1.5 bg-stone-100 rounded-full text-stone-500 text-[10px] font-bold uppercase tracking-[0.2em]"
                    >
                      <Sparkles className="w-3 h-3" />
                      L'excellence à portée de plume
                    </motion.div>
                    <h2 className="text-7xl md:text-[10rem] font-display font-bold text-stone-900 leading-[0.85] tracking-tighter">
                      L'art de la<br />
                      <span className="italic text-stone-300 animate-text-reveal">conviction.</span>
                    </h2>
                    <p className="text-xl md:text-2xl text-stone-500 max-w-2xl leading-relaxed font-light">
                      Plume rédige des lettres de motivation si authentiques qu'elles semblent avoir été écrites par vous-même, après des jours de réflexion.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row items-start gap-6">
                    <button
                      onClick={handleStart}
                      className="px-12 py-6 bg-stone-900 text-white rounded-none font-bold text-sm uppercase tracking-[0.3em] hover:bg-stone-800 transition-all shadow-2xl shadow-stone-900/20 active:scale-95 flex items-center gap-4 group"
                    >
                      Commencer
                      <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </button>
                    <div className="flex flex-col justify-center h-full pt-2">
                      <p className="text-[10px] text-stone-400 font-bold uppercase tracking-widest">
                        Aperçu gratuit • Sans engagement
                      </p>
                    </div>
                  </div>
                </div>

                {/* Decorative Elements */}
                <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-stone-100/50 hidden lg:block -skew-x-12 translate-x-1/2" />
                <div className="absolute right-20 top-1/2 -translate-y-1/2 w-96 h-96 bg-stone-200/30 rounded-full blur-3xl" />
              </section>

              {/* Stats Section */}
              <section className="py-32 px-6 md:px-20 border-t border-stone-100 bg-white">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-20 max-w-7xl mx-auto">
                  <div className="space-y-4">
                    <div className="text-6xl font-display font-bold text-stone-900">98%</div>
                    <p className="text-stone-500 text-sm uppercase tracking-widest font-bold">Taux de succès aux entretiens</p>
                  </div>
                  <div className="space-y-4">
                    <div className="text-6xl font-display font-bold text-stone-900">2min</div>
                    <p className="text-stone-500 text-sm uppercase tracking-widest font-bold">Temps moyen de rédaction</p>
                  </div>
                  <div className="space-y-4">
                    <div className="text-6xl font-display font-bold text-stone-900">10k+</div>
                    <p className="text-stone-500 text-sm uppercase tracking-widest font-bold">Lettres générées ce mois</p>
                  </div>
                </div>
              </section>

              {/* History Section */}
              {history.length > 0 && (
                <section className="py-32 px-6 md:px-20 bg-stone-50">
                  <div className="max-w-4xl mx-auto space-y-12">
                    <div className="flex items-end justify-between">
                      <div className="space-y-2">
                        <h3 className="text-3xl font-display font-bold text-stone-900">Vos archives</h3>
                        <p className="text-stone-500">Retrouvez vos dernières créations.</p>
                      </div>
                      <History className="w-8 h-8 text-stone-200" />
                    </div>
                    <div className="grid gap-4">
                      {history.map((item) => (
                        <button
                          key={item.id}
                          onClick={() => {
                            setLetter({ text: item.content, isPreview: false });
                            setView('preview');
                          }}
                          className="flex items-center justify-between p-8 bg-white border border-stone-100 hover:border-stone-900 transition-all group text-left"
                        >
                          <div className="space-y-1">
                            <div className="text-xs font-bold text-stone-400 uppercase tracking-widest">{item.company}</div>
                            <div className="text-xl font-bold text-stone-900">{item.position}</div>
                          </div>
                          <div className="flex items-center gap-6">
                            <span className="text-xs font-bold text-stone-300 uppercase tracking-widest">{item.date}</span>
                            <ChevronRight className="w-5 h-5 text-stone-200 group-hover:text-stone-900 transition-colors" />
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </section>
              )}

              {/* How it works */}
              <section className="py-32 px-6 md:px-20 bg-white">
                <div className="max-w-7xl mx-auto space-y-24">
                  <div className="text-center space-y-4">
                    <h3 className="text-5xl font-display font-bold text-stone-900">Le processus Plume</h3>
                    <p className="text-stone-500 text-lg">Trois étapes simples pour décrocher votre prochain entretien.</p>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-20">
                    <div className="space-y-8">
                      <div className="text-8xl font-display font-bold text-stone-100">01</div>
                      <div className="space-y-4">
                        <h4 className="text-2xl font-bold text-stone-900">Analyse de profil</h4>
                        <p className="text-stone-500 leading-relaxed">Notre IA analyse votre CV pour extraire vos forces, vos réalisations et votre personnalité unique.</p>
                      </div>
                    </div>
                    <div className="space-y-8">
                      <div className="text-8xl font-display font-bold text-stone-100">02</div>
                      <div className="space-y-4">
                        <h4 className="text-2xl font-bold text-stone-900">Ciblage stratégique</h4>
                        <p className="text-stone-500 leading-relaxed">Indiquez le poste visé. Nous adaptons chaque mot aux attentes spécifiques du recruteur et du secteur.</p>
                      </div>
                    </div>
                    <div className="space-y-8">
                      <div className="text-8xl font-display font-bold text-stone-100">03</div>
                      <div className="space-y-4">
                        <h4 className="text-2xl font-bold text-stone-900">Rédaction d'élite</h4>
                        <p className="text-stone-500 leading-relaxed">Obtenez une lettre d'exception en 30 secondes, prête à être exportée en PDF ou Word haute définition.</p>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Features Grid */}
              <section className="py-32 px-6 md:px-20 border-t border-stone-100">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-7xl mx-auto">
                  <div className="p-10 bg-white border border-stone-100 shadow-sm space-y-6 hover:shadow-xl transition-all">
                    <div className="w-12 h-12 bg-stone-50 flex items-center justify-center">
                      <Sparkles className="text-stone-900 w-6 h-6" />
                    </div>
                    <h3 className="text-xl font-bold text-stone-900">Indétectable</h3>
                    <p className="text-stone-500 text-sm leading-relaxed">Nos algorithmes évitent les clichés de l'IA pour un rendu 100% naturel et humain.</p>
                  </div>
                  <div className="p-10 bg-white border border-stone-100 shadow-sm space-y-6 hover:shadow-xl transition-all">
                    <div className="w-12 h-12 bg-stone-50 flex items-center justify-center">
                      <CreditCard className="text-stone-900 w-6 h-6" />
                    </div>
                    <h3 className="text-xl font-bold text-stone-900">Test gratuit</h3>
                    <p className="text-stone-500 text-sm leading-relaxed">Générez un aperçu de votre lettre gratuitement pour tester la puissance de notre plume.</p>
                  </div>
                  <div className="p-10 bg-white border border-stone-100 shadow-sm space-y-6 hover:shadow-xl transition-all">
                    <div className="w-12 h-12 bg-stone-50 flex items-center justify-center">
                      <History className="text-stone-900 w-6 h-6" />
                    </div>
                    <h3 className="text-xl font-bold text-stone-900">Rapide</h3>
                    <p className="text-stone-500 text-sm leading-relaxed">Générez une lettre complète et personnalisée en moins de 2 minutes chrono.</p>
                  </div>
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
              className="max-w-6xl mx-auto py-20 space-y-12"
            >
              <div className="text-center space-y-4">
                <h2 className="text-5xl font-display font-bold text-stone-900">Tarifs simples et transparents</h2>
                <p className="text-stone-500 text-lg max-w-2xl mx-auto">
                  C'est peut-être les 10€ les plus rentables de votre carrière. Le prix d'un café pour obtenir le job qui va changer votre vie et sécuriser votre futur CDI.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {PLANS.map((plan) => (
                  <div 
                    key={plan.id}
                    className={cn(
                      "p-8 rounded-3xl border flex flex-col space-y-8 relative overflow-hidden transition-all hover:shadow-xl",
                      plan.popular ? "bg-stone-900 border-stone-800 shadow-2xl shadow-stone-900/20" : "bg-white border-stone-200 shadow-sm"
                    )}
                  >
                    {plan.popular && (
                      <div className="absolute top-4 right-4 bg-stone-800 text-stone-300 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest">
                        Populaire
                      </div>
                    )}
                    <div className="space-y-2">
                      <h3 className={cn("text-2xl font-bold", plan.popular ? "text-white" : "text-stone-900")}>
                        {plan.name}
                      </h3>
                      <p className={plan.popular ? "text-stone-400" : "text-stone-500"}>
                        {plan.description}
                      </p>
                    </div>
                    <div className={cn("text-4xl font-display font-bold", plan.popular ? "text-white" : "text-stone-900")}>
                      {plan.price}
                    </div>
                    {plan.popular && (
                      <div className="bg-stone-800 text-stone-300 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest inline-block w-fit">
                        POPULAIRE
                      </div>
                    )}
                    <ul className="space-y-4 flex-1">
                      {plan.features.map((feature, i) => (
                        <li key={i} className={cn("flex items-center gap-3", plan.popular ? "text-stone-300" : "text-stone-600")}>
                          <CheckCircle2 className={cn("w-5 h-5", plan.popular ? "text-stone-400" : "text-green-500")} />
                          {feature}
                        </li>
                      ))}
                    </ul>
                    <button 
                      onClick={() => handleUpgrade(plan.priceId!, plan.limit)}
                      className={cn(
                        "w-full py-4 rounded-xl font-bold transition-all shadow-lg",
                        plan.popular ? "bg-white text-stone-900 hover:bg-stone-100" : "bg-stone-900 text-white hover:bg-stone-800"
                      )}
                    >
                      Choisir ce pack
                    </button>
                  </div>
                ))}
              </div>
              
              <div className="text-center pt-8">
                <p className="text-stone-400 text-sm italic">Générez un aperçu gratuitement pour tester notre service.</p>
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
              className="py-12"
            >
              {isGenerating ? (
                <div className="max-w-2xl mx-auto text-center space-y-8 py-20">
                  <div className="relative inline-block">
                    <div className="w-24 h-24 border-4 border-stone-100 border-t-stone-900 rounded-full animate-spin" />
                    <PenTool className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-stone-900 w-8 h-8" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-2xl font-display font-bold text-stone-900">Plume rédige votre futur...</h3>
                    <p className="text-stone-500 animate-pulse">Analyse de votre profil et adaptation au secteur {lastRequest?.details.sector}...</p>
                  </div>
                </div>
              ) : (
                letter && <LetterPreview content={letter.text} isPreview={letter.isPreview} onRegenerate={handleRegenerate} isGenerating={isGenerating} onShowPricing={() => setView('pricing')} />
              )}
            </motion.div>
          )}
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
              className="absolute inset-0 bg-stone-900/60 backdrop-blur-sm" 
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative bg-white w-full max-w-4xl rounded-3xl p-8 shadow-2xl space-y-8 overflow-y-auto max-h-[90vh]"
            >
              <button 
                onClick={() => setShowPricingModal(false)}
                className="absolute top-4 right-4 p-2 text-stone-400 hover:text-stone-900 transition-all"
              >
                <X className="w-6 h-6" />
              </button>

              <div className="text-center space-y-4">
                <h3 className="text-4xl font-display font-bold text-stone-900">Refonte de votre carrière</h3>
                <p className="text-stone-500 max-w-lg mx-auto">
                  C'est probablement les 10€ les plus rentables de votre vie : le prix d'un déjeuner pour décrocher le CDI de vos rêves.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {PLANS.map((plan) => (
                  <div 
                    key={plan.id} 
                    className={cn(
                      "relative p-8 rounded-3xl border transition-all flex flex-col h-full",
                      plan.popular 
                        ? "bg-stone-900 text-white border-stone-900 shadow-xl scale-105 z-10" 
                        : "bg-white text-stone-900 border-stone-100 hover:border-stone-200"
                    )}
                  >
                    {plan.popular && (
                      <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-stone-900 text-white text-[10px] font-bold px-4 py-1 rounded-full uppercase tracking-widest border border-white/20">
                        POPULAIRE
                      </div>
                    )}
                    
                    <div className="mb-8">
                      <h4 className="text-xl font-bold mb-2">{plan.name}</h4>
                      <div className="flex items-baseline gap-1">
                        <span className="text-3xl font-bold">{plan.price}</span>
                      </div>
                      <p className={cn("text-sm mt-4", plan.popular ? "text-stone-400" : "text-stone-500")}>
                        {plan.description}
                      </p>
                    </div>

                    <ul className="space-y-4 mb-8 flex-grow">
                      {plan.features.map((feature, i) => (
                        <li key={i} className="flex items-center gap-3 text-sm">
                          <div className={cn(
                            "w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0",
                            plan.popular ? "bg-white/10 text-white" : "bg-stone-100 text-stone-900"
                          )}>
                            <Check className="w-3 h-3" />
                          </div>
                          {feature}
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
                        "w-full py-4 rounded-xl font-bold transition-all",
                        plan.popular 
                          ? "bg-white text-stone-900 hover:bg-stone-100" 
                          : "bg-stone-900 text-white hover:bg-stone-800"
                      )}
                    >
                      {plan.cta}
                    </button>
                  </div>
                ))}
              </div>
              
              <div className="text-center space-y-2">
                <p className="text-sm font-medium text-stone-900">Aucun abonnement — accès immédiat après paiement</p>
                <p className="text-xs text-stone-400">Paiement sécurisé par Stripe.</p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Footer */}
      <footer className="px-6 py-12 border-t border-stone-100 mt-20">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <p className="text-stone-400 text-sm">© 2026 Plume AI. Tous droits réservés.</p>
          <div className="flex gap-8">
            <a href="#" className="text-stone-400 hover:text-stone-900 text-sm transition-all">Confidentialité</a>
            <a href="#" className="text-stone-400 hover:text-stone-900 text-sm transition-all">Conditions</a>
            <a href="#" className="text-stone-400 hover:text-stone-900 text-sm transition-all">Contact</a>
          </div>
        </div>
      </footer>
    </div>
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
