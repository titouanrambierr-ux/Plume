import express from "express";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import Stripe from "stripe";

dotenv.config();

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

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
        
        res.json({ success: true, limit: usageStore[ip].limit });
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
      const { pdfBase64 } = req.body;
      if (!pdfBase64) return res.status(400).json({ error: "Missing PDF data" });

      const response = await ai.models.generateContent({
        model: "gemini-3.1-pro-preview",
        contents: [
          {
            parts: [
              {
                inlineData: {
                  mimeType: "application/pdf",
                  data: pdfBase64,
                },
              },
              {
                text: "Analyse ce CV et extrais les informations suivantes au format JSON : fullName, email, phone, address, education, experience, skills, technicalSkills, projects, personality. Sois précis et synthétique. Pour technicalSkills, liste les outils et technos. Pour projects, extrais les projets personnels ou académiques pertinents.",
              },
            ],
          },
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              fullName: { type: Type.STRING },
              email: { type: Type.STRING },
              phone: { type: Type.STRING },
              address: { type: Type.STRING },
              education: { type: Type.STRING },
              experience: { type: Type.STRING },
              skills: { type: Type.STRING },
              technicalSkills: { type: Type.STRING },
              projects: { type: Type.STRING },
              personality: { type: Type.STRING },
            },
          },
        },
      });

      res.json(JSON.parse(response.text || "{}"));
    } catch (error: any) {
      console.error("CV Analysis Error:", error);
      res.status(500).json({ error: "Erreur lors de l'analyse du CV", details: error.message });
    }
  });

  // API Route: Generate Cover Letter
  app.post("/api/generate-letter", async (req, res) => {
    try {
      const ip = req.ip || "anonymous";
      const usage = usageStore[ip] || { used: 0, limit: 1 };
      const isPaid = usage.limit > 1;

      // Check for expiration strictly
      if (usage.expiresAt && Date.now() > usage.expiresAt) {
        // Reset to free plan if expired
        usageStore[ip] = { used: usage.used, limit: 1, expiresAt: null };
        return res.status(403).json({ 
          error: "Limit reached", 
          message: "Votre abonnement a expiré. Veuillez renouveler pour continuer." 
        });
      }

      // If not paid and already used the free preview, block
      if (!isPaid && usage.used >= usage.limit) {
        return res.status(403).json({ 
          error: "Limit reached", 
          message: "Vous avez déjà utilisé votre essai gratuit. Veuillez choisir un pack pour continuer." 
        });
      }

      // If paid and limit reached (unlikely with 9999 but for safety)
      if (isPaid && usage.used >= usage.limit) {
        return res.status(403).json({ 
          error: "Limit reached", 
          message: "Limite atteinte pour votre pack actuel." 
        });
      }

      const { profile, details } = req.body;
      
      const systemInstruction = `
        Tu es un expert en recrutement de haut niveau. Ta mission est de rédiger une lettre de motivation 100% humaine, naturelle et percutante.
        
        IMPORTANT - FILTRAGE DES DONNÉES :
        Tu dois analyser les informations fournies (profil et CV si présent) et ne garder QUE ce qui est pertinent pour le secteur : ${details.sector.toUpperCase()}.
        Par exemple :
        - Si l'utilisateur postule en DROIT, ignore ses passions pour la pêche ou ses jobs d'été sans rapport, sauf s'ils démontrent une compétence transférable (ex: rigueur, gestion de stress).
        - Mets en avant les diplômes et expériences qui résonnent avec le poste de ${details.targetPosition || 'visé'}.
        - Si les infos sont trop génériques, utilise ton expertise pour "humaniser" le récit sans inventer de faux diplômes.

        STYLE ET TON :
        - Pas de clichés d'IA ("Dans le monde d'aujourd'hui", "Passionné par").
        - Utilise un ton professionnel mais authentique, avec une structure variée.
        - La lettre doit être indétectable par les outils de détection d'IA.
        - Adapte le niveau de langue au secteur ${details.sector}.

        STRUCTURE VISUELLE (CRITIQUE) :
        - En-tête à gauche : Tes coordonnées (Nom, Email, Tel, Adresse).
        - En-tête à droite (optionnel ou décalé) : Date et lieu.
        - Objet : En gras, clair et précis (ex: Objet : Candidature au poste de...).
        - Salutation : "Madame, Monsieur," ou spécifique si connu.
        - Paragraphes : 3 à 4 paragraphes maximum, bien aérés.
        - Signature : Formule de politesse suivie de ton nom.

        CONSEILS DE RÉDACTION :
        - Utilise des sauts de ligne doubles entre les sections pour une clarté maximale.
        - Ne dépasse pas une page A4.
        - Le ton doit être élégant, sobre et percutant.
      `;

      const parts: any[] = [
        { text: `Voici les détails de la demande :
          Profil : ${JSON.stringify({ ...profile, cvBase64: undefined })}
          Détails du poste : ${JSON.stringify(details)}
          Rédige la lettre maintenant en français.` }
      ];

      if (profile.cvBase64) {
        parts.unshift({
          inlineData: {
            mimeType: "application/pdf",
            data: profile.cvBase64,
          },
        });
      }

      const response = await ai.models.generateContent({
        model: "gemini-3.1-pro-preview",
        contents: { parts },
        config: {
          systemInstruction,
          temperature: 0.85,
        },
      });

      let text = response.text || "";
      const isPreview = !isPaid;

      if (isPreview) {
        // For free users, only return a portion of the letter
        const paragraphs = text.split('\n\n');
        // Keep only the first 2 paragraphs (usually header + intro)
        text = paragraphs.slice(0, 2).join('\n\n') + "\n\n[... CONTENU BLOQUÉ - PASSEZ AU PLAN SUPÉRIEUR POUR DÉBLOQUER LA LETTRE ENTIÈRE ...]";
      } else {
        // Increment usage count only for paid users or if we want to track free usage
        usageStore[ip] = { ...usage, used: usage.used + 1 };
      }

      res.json({ text, isPreview });
    } catch (error: any) {
      console.error("Letter Generation Error:", error);
      res.status(500).json({ error: "Erreur lors de la génération de la lettre", details: error.message });
    }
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
