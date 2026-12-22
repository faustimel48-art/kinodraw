import type { AppState } from '../types';

export const defaultState = (): AppState => ({
  profile: {
    name: '', age: null, heightCm: null, weightKg: null, diet: 'alles', allergies: [], dislikes: [],
    mealsPerDay: 4, weeklyBudget: null, maxMinutes: null, kcalGoal: null, carbLimit: 30, proteinGoal: null, fatGoal: null, healthRisk: false,
    medical: { active: false, doctor: '', date: '', kcal: null, carbs: null, protein: null, fat: null, note: '' },
  },
  pantry: [], favorites: [], customRecipes: [], weights: {}, measurements: [], notes: [], plans: {}, log: {}, shop: {},
});
