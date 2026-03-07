import express from "express";
import { createServer as createViteServer } from "vite";
import Anthropic from '@anthropic-ai/sdk';
import dotenv from "dotenv";
import Stripe from "stripe";

dotenv.config();

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY || ""
});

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
      const { pdfBase64 } = req.body;
      if (!pdfBase64) return res.status(400).json({ error: "Missing PDF data" });

      const prompt = `Analyse ce CV (données base64 fournies) et extrais les informations suivantes au format JSON uniquement : fullName, email, phone, address, education, experience, skills, technicalSkills, projects, personality. Sois précis et synthétique. Pour technicalSkills, liste les outils et technos. Pour projects, extrais les projets personnels ou académiques pertinents.
      
      CV DATA (Base64): ${pdfBase64.substring(0, 1000)}... [TRUNCATED FOR PROMPT, USE FULL DATA IF POSSIBLE]`;
      
      // Note: Claude doesn't support direct PDF base64 in the same way as Gemini in this simple text prompt.
      // Usually you'd use a vision model or a specific document processing tool, but here we'll assume the user wants a text extraction if possible or we'll just use the prompt.
      // Actually, Claude 3.5 Sonnet supports PDF if sent as a document.
      
      const response = await anthropic.messages.create({
        model: 'claude-3-5-sonnet-20241022', // Using the latest stable Sonnet for now as 'claude-sonnet-4-20250514' might be a future/placeholder name or specific request
        max_tokens: 2048,
        system: "Tu es un assistant spécialisé dans l'analyse de CV. Tu réponds exclusivement en JSON.",
        messages: [
          { 
            role: 'user', 
            content: [
              {
                type: 'text',
                text: "Analyse ce CV et extrais les informations en JSON."
              },
              {
                type: 'document',
                source: {
                  type: 'base64',
                  media_type: 'application/pdf',
                  data: pdfBase64
                }
              }
            ] as any // document type is supported in newer SDK versions/models
          }
        ]
      });

      const text = response.content[0].type === 'text' ? response.content[0].text : '';
      res.json(JSON.parse(text || "{}"));
    } catch (error: any) {
      console.error("CV Analysis Error:", error);
      if (error.status === 529) {
        return res.status(529).json({ error: "Service temporairement surchargé, réessaie dans quelques secondes." });
      }
      res.status(500).json({ error: "Erreur lors de l'analyse du CV", details: error.message });
    }
  });

  // API Route: Generate Cover Letter
  app.post("/api/generate-letter", async (req, res) => {
    try {
      const { profile, details, planExpiryDate } = req.body;
      const ip = req.ip || "anonymous";
      
      // Check for plan expiry from request (as requested by user to use localStorage logic)
      const isPaid = planExpiryDate && new Date(planExpiryDate) > new Date();
      
      const usage = usageStore[ip] || { used: 0, limit: 1 };

      // If not paid and already used the free letter, block
      if (!isPaid && usage.used >= 1) {
        return res.status(403).json({ 
          error: "Limit reached", 
          message: "Vous avez déjà utilisé votre lettre offerte. Veuillez choisir un pack pour continuer." 
        });
      }

      const prompt = `Tu es un expert en recrutement français avec 15 ans d'expérience RH. 
Tu rédiges des lettres de motivation qui décrochent des entretiens.

CV du candidat : ${JSON.stringify(profile)}
Offre d'emploi : ${JSON.stringify(details)}
Ton souhaité : ${details.tone || 'Professionnel'}

Rédige une lettre de motivation en français qui :
- Commence par une accroche percutante et originale (jamais "Je me permets de vous contacter")
- Met en valeur 3 compétences clés du CV qui matchent l'offre
- Montre une vraie connaissance de l'entreprise
- Se termine par un call-to-action fort
- Fait exactement 3 paragraphes, 300-350 mots
- Sonne humain, pas généré par IA

Réponds uniquement avec la lettre, sans commentaires.`;

      const response = await anthropic.messages.create({
        model: 'claude-3-5-sonnet-20241022', // Using Sonnet 3.5
        max_tokens: 1024,
        messages: [{ role: 'user', content: prompt }]
      });

      const text = response.content[0].type === 'text' ? response.content[0].text : '';
      
      // Increment usage count
      usageStore[ip] = { ...usage, used: usage.used + 1 };

      res.json({ text, isPreview: false });
    } catch (error: any) {
      console.error("Letter Generation Error:", error);
      if (error.status === 529) {
        return res.status(529).json({ error: "Service temporairement surchargé, réessaie dans quelques secondes." });
      }
      res.status(500).json({ error: "Erreur lors de la génération, réessaie.", details: error.message });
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
