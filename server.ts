import express from "express";
import { createServer as createViteServer } from "vite";
import Anthropic from '@anthropic-ai/sdk';
import dotenv from "dotenv";
import Stripe from "stripe";

dotenv.config();

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY || process.env.GEMINI_API_KEY || ""
});

// Helper to check if API key is valid-ish
const hasApiKey = () => {
  const key = process.env.ANTHROPIC_API_KEY || process.env.GEMINI_API_KEY;
  return key && key.length > 10;
};

// Lazy init Stripe
let stripe: Stripe | null = null;
function getStripe() {
  if (!stripe && process.env.STRIPE_SECRET_KEY) {
    stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  }
  return stripe;
}

// Simple in-memory usage tracking (for demo purposes)
// In production, use a database (Redis, Postgres, etc.)
const usageStore: Record<string, { used: number; limit: number; expiresAt?: number | null }> = {};

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.set('trust proxy', true);
  app.use(express.json({ limit: '10mb' }));

  // API Route: Health Check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", time: new Date().toISOString() });
  });

  // API Route: Check Usage
  app.get("/api/usage", (req, res) => {
    const ip = req.ip || "anonymous";
    let usage = usageStore[ip] || { used: 0, limit: 1 };

    // Check for expiration and reset if needed
    if (usage.expiresAt && Date.now() > usage.expiresAt) {
      usage = { used: usage.used, limit: 1, expiresAt: null };
      usageStore[ip] = usage;
    }

    res.json({ count: usage.used, limit: usage.limit, expiresAt: usage.expiresAt });
  });

  // API Route: Create Stripe Checkout Session
  app.post("/api/create-checkout-session", async (req, res) => {
    const stripeClient = getStripe();
    if (!stripeClient) {
      return res.status(500).json({ error: "Stripe is not configured" });
    }

    const { priceId, limit } = req.body;
    if (!priceId) {
      return res.status(400).json({ error: "Missing priceId" });
    }

    try {
      // Determine if it's a subscription or one-time payment based on priceId
      const monthlyPriceId = process.env.VITE_STRIPE_PRICE_MONTH || 'price_1T7dbeGyyK4nIHPgf8HSXE5X';
      const weeklyPriceId = process.env.VITE_STRIPE_PRICE_WEEK || 'price_1T7dc5GyyK4nIHPgt30Hgcrr';
      
      const isSubscription = priceId === monthlyPriceId;
      
      const session = await stripeClient.checkout.sessions.create({
        payment_method_types: ["card"],
        line_items: [
          {
            price: priceId,
            quantity: 1,
          },
        ],
        mode: isSubscription ? "subscription" : "payment",
        success_url: `${process.env.APP_URL}?payment=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${process.env.APP_URL}?payment=cancel`,
        metadata: {
          limit: limit.toString(),
          planId: priceId === weeklyPriceId ? 'week' : 'month'
        },
      });

      res.json({ url: session.url });
    } catch (error: any) {
      console.error("Stripe Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // API Route: Verify Payment and Update Limit
  app.post("/api/verify-payment", async (req, res) => {
    const stripeClient = getStripe();
    if (!stripeClient) return res.status(500).json({ error: "Stripe not configured" });

    const { sessionId } = req.body;
    if (!sessionId) return res.status(400).json({ error: "Missing sessionId" });

    try {
      const session = await stripeClient.checkout.sessions.retrieve(sessionId);
      if (session.payment_status === 'paid') {
        const ip = req.ip || "anonymous";
        const planId = session.metadata?.planId;
        
        let expirationDate = null;
        if (planId === 'week') {
          expirationDate = Date.now() + 7 * 24 * 60 * 60 * 1000;
        } else if (planId === 'month') {
          expirationDate = Date.now() + 31 * 24 * 60 * 60 * 1000;
        }

        // Update the limit in memory
        const currentUsage = usageStore[ip] || { used: 0, limit: 1 };
        usageStore[ip] = { 
          used: currentUsage.used, 
          limit: 9999, // Unlimited for paid plans
          expiresAt: expirationDate
        };
        
        res.json({ success: true, limit: usageStore[ip].limit, planId });
      } else {
        res.status(400).json({ error: "Payment not completed" });
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // API Route: Analyze CV
  app.post("/api/analyze-cv", async (req, res) => {
    try {
      if (!hasApiKey()) {
        return res.status(401).json({ error: "Clé API manquante." });
      }

      const { pdfBase64 } = req.body;
      if (!pdfBase64) return res.status(400).json({ error: "Données PDF manquantes." });

      const response = await anthropic.messages.create({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 2048,
        system: "Tu es un expert en recrutement et analyse de carrière. Ton rôle est d'extraire avec une précision chirurgicale les informations d'un CV pour permettre la rédaction d'une lettre de motivation parfaite. Tu réponds exclusivement en JSON. Ne mets pas de balises markdown autour du JSON.",
        messages: [
          { 
            role: 'user', 
            content: [
              {
                type: 'text',
                text: "Analyse ce CV et extrais les informations suivantes en JSON : fullName, email, phone, address, education (liste d'objets avec diplôme et école), experience (liste d'objets avec poste, entreprise, durée et réalisations clés), skills (compétences douces), technicalSkills (compétences dures), projects (projets marquants), personality (traits de caractère déduits)."
              },
              {
                type: 'document',
                source: {
                  type: 'base64',
                  media_type: 'application/pdf',
                  data: pdfBase64
                }
              }
            ] as any
          }
        ]
      });

      const text = response.content[0].type === 'text' ? response.content[0].text : '';
      const jsonStr = text.replace(/```json/g, '').replace(/```/g, '').trim();
      res.json(JSON.parse(jsonStr || "{}"));
    } catch (error: any) {
      console.error("CV Analysis Error:", error);
      res.status(500).json({ error: "Erreur lors de l'analyse du CV", details: error.message });
    }
  });

  // API Route: Generate Cover Letter
  app.post("/api/generate-letter", async (req, res) => {
    try {
      if (!hasApiKey()) {
        return res.status(401).json({ 
          error: "Clé API manquante ou invalide.", 
          details: "Veuillez configurer ANTHROPIC_API_KEY dans les secrets de l'application." 
        });
      }

      const { profile, details, planExpiryDate, refinement } = req.body;
      const ip = req.ip || "anonymous";
      
      const isPaid = planExpiryDate && new Date(planExpiryDate) > new Date();
      const usage = usageStore[ip] || { used: 0, limit: 1 };

      if (!isPaid && usage.used >= 1 && !refinement) {
        return res.status(403).json({ 
          error: "Limit reached", 
          message: "Vous avez déjà utilisé votre lettre offerte. Veuillez choisir un pack pour continuer." 
        });
      }

      const response = await anthropic.messages.create({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 1500,
        system: `Tu es le plus grand expert français en rédaction de lettres de motivation, reconnu pour ton style à la fois élégant, moderne et extrêmement convaincant. 
Ton objectif est de rédiger une lettre si parfaite qu'elle semble avoir été écrite par le candidat lui-même après des jours de réflexion.

RÈGLES D'OR :
1. HUMANITÉ : Évite absolument tout ce qui ressemble à une IA. Pas de listes à puces, pas de phrases trop longues ou trop complexes, pas de termes génériques comme "synergie", "catalyseur", "passionné par les défis".
2. STRUCTURE "VOUS - MOI - NOUS" :
   - VOUS (L'entreprise) : Montre que tu as compris leurs enjeux actuels, leur culture et pourquoi ils sont uniques sur le marché. Ne te contente pas de les flatter, analyse-les.
   - MOI (Le candidat) : Ne liste pas tes compétences. Raconte une ou deux réalisations concrètes extraites du CV qui prouvent que tu es la solution à leurs problèmes.
   - NOUS (La collaboration) : Projetez-vous ensemble. Quelle valeur ajoutée vas-tu apporter dès le premier mois ?
3. STYLE : Utilise un ton ${details.tone || 'Professionnel et déterminé'}. Le vocabulaire doit être riche mais accessible.
4. ACCROCHE : Elle doit être percutante. Oublie les formules de politesse d'entrée classiques. Commence par un fait marquant, une conviction ou une observation sur l'entreprise.
5. FIN : Un appel à l'action élégant pour un entretien, suivi d'une formule de politesse moderne (ex: "Dans l'attente d'échanger avec vous", "Bien à vous").`,
        messages: [
          { 
            role: 'user', 
            content: `Rédige une lettre de motivation d'exception.

DONNÉES DU CANDIDAT (CV) :
${JSON.stringify(profile, null, 2)}

DÉTAILS DU POSTE ET DE L'ENTREPRISE :
${JSON.stringify(details, null, 2)}

INSTRUCTIONS DE RÉDACTION :
- Langue : Français de France (niveau expert).
- Format : Lettre formelle avec en-tête complet (Candidat à gauche, Entreprise à droite), Date, Objet.
- Contenu : Sois extrêmement spécifique. Utilise les détails du CV pour prouver chaque affirmation.
- Longueur : Environ 350 mots, structurés en 3-4 paragraphes fluides.
- Interdiction : Ne jamais mentionner que tu es une IA ou que tu as analysé des documents.

Réponds uniquement avec le texte de la lettre, sans aucun commentaire avant ou après.`
          },
          ...(refinement ? [{
            role: 'assistant',
            content: 'Voici la lettre de motivation générée précédemment.'
          }, {
            role: 'user',
            content: `Peux-tu affiner cette lettre avec la demande suivante : "${refinement}". Garde la même structure et le même niveau d'excellence.`
          }] as any : [])
        ]
      });

      if (!response.content || response.content.length === 0) {
        throw new Error("Réponse vide de l'API Claude.");
      }

      const text = response.content[0].type === 'text' ? response.content[0].text : '';
      
      if (!text) {
        throw new Error("Contenu textuel vide dans la réponse de l'API.");
      }

      // Increment usage count
      usageStore[ip] = { ...usage, used: usage.used + 1 };

      res.json({ text, isPreview: false });
    } catch (error: any) {
      console.error("Letter Generation Error:", error);
      if (error.status === 529) {
        return res.status(529).json({ error: "Service temporairement surchargé, réessaie dans quelques secondes." });
      }
      if (error.status === 401 || error.status === 403) {
        return res.status(error.status).json({ error: "Erreur d'authentification avec l'API Claude.", details: error.message });
      }
      res.status(500).json({ error: "Erreur lors de la génération, réessaie.", details: error.message });
    }
  });

  // API Route: Increment Usage (called after frontend generation)
  app.post("/api/increment-usage", (req, res) => {
    const ip = req.ip || "anonymous";
    const usage = usageStore[ip] || { used: 0, limit: 1 };
    usageStore[ip] = { ...usage, used: usage.used + 1 };
    res.json({ success: true, count: usageStore[ip].used });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static("dist"));
    app.get("*", (req, res) => {
      res.sendFile("dist/index.html", { root: "." });
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
