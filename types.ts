
export interface UserProfile {
  name: string;
  gender: 'Masculin' | 'Féminin';
  height: number; // in cm
  weight: number; // in kg
  age: number;
  activityLevel: 'Sédentaire' | 'Léger' | 'Modéré' | 'Actif' | 'Athlète';
}

export interface NutritionInfo {
  foodName: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  confidence: number;
  servingSize: string;
  ingredients?: string[];
  healthScore: number; // 0 to 100
  healthRating: 'Excellent' | 'Bon' | 'Moyen' | 'À limiter';
  healthReason: string;
}

export interface HealthAdvice {
  title: string;
  content: string;
  recommendations: string[];
  exerciseSuggestions?: string[];
}

export interface MealHistoryItem {
  id: string;
  timestamp: number;
  nutrition: NutritionInfo;
  imageUrl?: string;
  description?: string;
}

export enum InputMode {
  TEXT = 'TEXT',
  IMAGE = 'IMAGE'
}
