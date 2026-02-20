
import { GoogleGenAI, Type } from "@google/genai";
import { NutritionInfo, HealthAdvice, UserProfile } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });

const nutritionSchema = {
  type: Type.OBJECT,
  properties: {
    foodName: { type: Type.STRING },
    calories: { type: Type.NUMBER },
    protein: { type: Type.NUMBER },
    carbs: { type: Type.NUMBER },
    fats: { type: Type.NUMBER },
    confidence: { type: Type.NUMBER },
    servingSize: { type: Type.STRING },
    ingredients: { type: Type.ARRAY, items: { type: Type.STRING } },
    healthScore: { type: Type.NUMBER, description: "Score de 0 à 100 basé sur la qualité nutritionnelle" },
    healthRating: { type: Type.STRING, enum: ['Excellent', 'Bon', 'Moyen', 'À limiter'] },
    healthReason: { type: Type.STRING, description: "Courte explication du score de santé" },
  },
  required: ["foodName", "calories", "protein", "carbs", "fats", "confidence", "servingSize", "healthScore", "healthRating", "healthReason"],
};

export async function analyzeFoodText(text: string): Promise<NutritionInfo> {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Analyse nutritionnelle pour: ${text}. Évalue la qualité pour la santé (cœur, obésité). Réponse en français.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: nutritionSchema,
    },
  });
  return JSON.parse(response.text || "{}");
}

export async function analyzeFoodImage(base64Image: string): Promise<NutritionInfo> {
  const imagePart = {
    inlineData: {
      mimeType: "image/jpeg",
      data: base64Image.split(",")[1] || base64Image,
    },
  };

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: {
      parts: [
        imagePart,
        { text: "Identifie ce repas. Évalue son impact sur la santé cardiaque et le poids. Réponse en français." }
      ]
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: nutritionSchema,
    },
  });
  return JSON.parse(response.text || "{}");
}

export async function generateHealthAdvice(history: NutritionInfo[], profile: UserProfile, goal: number, currentTotal: number): Promise<HealthAdvice> {
  const summary = history.map(h => `${h.foodName} (${h.calories}kcal, ${h.healthRating})`).join(", ");
  const isOverGoal = currentTotal > goal;
  
  const adviceSchema = {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING },
      content: { type: Type.STRING },
      recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
      exerciseSuggestions: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Suggestions d'activités sportives si calories dépassées" },
    },
    required: ["title", "content", "recommendations"],
  };

  const prompt = `Utilisateur: ${profile.name}, ${profile.gender}, ${profile.height}cm, ${profile.weight}kg.
  Objectif calorique: ${goal} kcal. Consommé: ${currentTotal} kcal.
  Repas du jour: ${summary}.
  ${isOverGoal ? "L'utilisateur a dépassé son quota. Suggère impérativement des exercices physiques pour compenser." : "L'utilisateur est dans son quota. Donne des conseils pour maintenir la forme."}
  Donne des conseils personnalisés pour la santé du cœur et éviter l'obésité. Propose 3 aliments spécifiques à ajouter.
  Réponse en français.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: adviceSchema,
    },
  });
  return JSON.parse(response.text || "{}");
}
