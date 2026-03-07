import express from "express";
import { GoogleGenAI, Type } from "@google/genai";
import Stripe from "stripe";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

let stripe: Stripe | null = null;
function getStripe() {
  if (!stripe && process.env.STRIPE_SECRET_KEY) {
    stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  }
  return stripe;
}

const usageStore: Record<string, { used: number; limit: number; expiresAt?: number | null }> = {};

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '10mb' }));

app.get("/api/usage", (req, res) => {
  const ip = req.ip || "anonymous";
  const usage = usageStore[ip] || { used: 0, limit: 1 };
  res.json({ count: usage.used, limit: usage.limit });
});

app.post("/api/create-checkout-session", async (req, res) => {
  const stripeClient = getStripe();
  if (!stripeClient) return res.status(500).json({ error: "Stripe not configured" });

  const { priceId, limit } = req.body;
  try {
    const monthlyPriceId = process.env.VITE_STRIPE_PRICE_MONTH || 'price_1T7dbeGyyK4nIHPgf8HSXE5X';
    const weeklyPriceId = process.env.VITE_STRIPE_PRICE_WEEK || 'price_1T7dc5GyyK4nIHPgt30Hgcrr';
    
    const isSubscription = priceId === monthlyPriceId;
    const session = await stripeClient.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [{ price: priceId, quantity: 1 }],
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
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/verify-payment", async (req, res) => {
  const stripeClient = getStripe();
  if (!stripeClient) return res.status(500).json({ error: "Stripe not configured" });
  const { sessionId } = req.body;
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

      const currentUsage = usageStore[ip] || { used: 0, limit: 1 };
      usageStore[ip] = { used: currentUsage.used, limit: 9999, expiresAt: expirationDate };
      res.json({ success: true, limit: usageStore[ip].limit });
    } else {
      res.status(400).json({ error: "Payment not completed" });
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/analyze-cv", async (req, res) => {
  try {
    const { pdfBase64 } = req.body;
    const response = await ai.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: [{ parts: [{ inlineData: { mimeType: "application/pdf", data: pdfBase64 } }, { text: "Analyse ce CV et extrais les informations suivantes au format JSON : fullName, email, phone, address, education, experience, skills, personality." }] }],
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
            personality: { type: Type.STRING },
          },
        },
      },
    });
    res.json(JSON.parse(response.text || "{}"));
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/generate-letter", async (req, res) => {
  try {
    const ip = req.ip || "anonymous";
    const usage = usageStore[ip] || { used: 0, limit: 1 };
    
    if (usage.expiresAt && Date.now() > usage.expiresAt) {
      usageStore[ip] = { used: usage.used, limit: 1 };
      return res.status(403).json({ error: "Limit reached", message: "Abonnement expiré." });
    }

    if (usage.used >= usage.limit) {
      return res.status(403).json({ error: "Limit reached", message: `Limite de ${usage.limit === 9999 ? 'illimitée' : usage.limit} atteinte.` });
    }
    const { profile, details } = req.body;
    const systemInstruction = "Tu es un expert en recrutement. Rédige une lettre de motivation humaine et percutante.";
    const parts: any[] = [{ text: `Profil : ${JSON.stringify({ ...profile, cvBase64: undefined })}\nDétails : ${JSON.stringify(details)}` }];
    if (profile.cvBase64) parts.unshift({ inlineData: { mimeType: "application/pdf", data: profile.cvBase64 } });

    const response = await ai.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: { parts },
      config: { systemInstruction, temperature: 0.8 },
    });
    usageStore[ip] = { ...usage, used: usage.used + 1 };
    res.json({ text: response.text });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default app;
