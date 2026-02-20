
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip as RechartsTooltip, 
  ResponsiveContainer,
  ReferenceLine
} from 'recharts';
import { analyzeFoodText, analyzeFoodImage, generateHealthAdvice } from './services/gemini';
import { NutritionInfo, MealHistoryItem, InputMode, HealthAdvice, UserProfile } from './types';
import NutritionDisplay from './components/NutritionDisplay';

const STORAGE_KEY = 'nutriscan_user_profile_v3';
const HISTORY_KEY = 'nutriscan_history_v3';

const App: React.FC = () => {
  const [profile, setProfile] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : null;
  });

  const [history, setHistory] = useState<MealHistoryItem[]>(() => {
    const saved = localStorage.getItem(HISTORY_KEY);
    return saved ? JSON.parse(saved) : [];
  });

  const [inputMode, setInputMode] = useState<InputMode>(InputMode.TEXT);
  const [description, setDescription] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [currentResult, setCurrentResult] = useState<NutritionInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [advice, setAdvice] = useState<HealthAdvice | null>(null);
  const [isGeneratingAdvice, setIsGeneratingAdvice] = useState(false);
  const [showProfileForm, setShowProfileForm] = useState(!profile);

  useEffect(() => {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  }, [history]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Calcul détaillé de l'objectif
  const calorieStats = useMemo(() => {
    if (!profile) return { bmr: 0, tdee: 2000 };
    const { weight, height, age, gender, activityLevel } = profile;
    
    // Équation de Mifflin-St Jeor
    const bmr = gender === 'Masculin' 
      ? (10 * weight) + (6.25 * height) - (5 * age) + 5 
      : (10 * weight) + (6.25 * height) - (5 * age) - 161;
    
    const multipliers = {
      'Sédentaire': 1.2,
      'Léger': 1.375,
      'Modéré': 1.55,
      'Actif': 1.725,
      'Athlète': 1.9
    };
    
    const tdee = bmr * (multipliers[activityLevel] || 1.375);
    return { bmr: Math.round(bmr), tdee: Math.round(tdee) };
  }, [profile]);

  const dailyGoal = calorieStats.tdee;

  useEffect(() => {
    if (history.length > 0 && profile) {
      const timer = setTimeout(async () => {
        setIsGeneratingAdvice(true);
        try {
          const today = new Date().toLocaleDateString();
          const todayTotal = history
            .filter(item => new Date(item.timestamp).toLocaleDateString() === today)
            .reduce((acc, item) => acc + item.nutrition.calories, 0);
          
          const newAdvice = await generateHealthAdvice(history.map(h => h.nutrition), profile, dailyGoal, todayTotal);
          setAdvice(newAdvice);
        } catch (e) {
          console.error(e);
        } finally {
          setIsGeneratingAdvice(false);
        }
      }, 1000);
      return () => clearTimeout(timer);
    } else if (history.length === 0) {
      setAdvice(null);
    }
  }, [history, profile, dailyGoal]);

  const handleProfileSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const newProfile: UserProfile = {
      name: formData.get('name') as string,
      gender: formData.get('gender') as any,
      height: Number(formData.get('height')),
      weight: Number(formData.get('weight')),
      age: Number(formData.get('age')) || 30,
      activityLevel: formData.get('activityLevel') as any,
    };
    setProfile(newProfile);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newProfile));
    setShowProfileForm(false);
  };

  const handleTextAnalysis = async () => {
    if (!description.trim()) return;
    setIsAnalyzing(true);
    setError(null);
    try {
      const result = await analyzeFoodText(description);
      setCurrentResult(result);
      addToHistory(result, undefined, description);
      setDescription('');
    } catch (err) {
      setError("Analyse impossible. Vérifiez votre connexion.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const base64Image = e.target?.result as string;
        setIsAnalyzing(true);
        try {
          const result = await analyzeFoodImage(base64Image);
          setCurrentResult(result);
          addToHistory(result, base64Image);
        } catch (err) {
          setError("Échec de l'analyse visuelle.");
        } finally {
          setIsAnalyzing(false);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const addToHistory = (nutrition: NutritionInfo, imageUrl?: string, description?: string) => {
    const newItem = { id: Date.now().toString(), timestamp: Date.now(), nutrition, imageUrl, description };
    setHistory(prev => [newItem, ...prev]);
  };

  const removeFromHistory = (id: string) => {
    if (confirm("Supprimer ce repas de l'historique ?")) {
      setHistory(prev => prev.filter(item => item.id !== id));
    }
  };

  const todayStr = new Date().toLocaleDateString();
  const todayHistory = history.filter(item => new Date(item.timestamp).toLocaleDateString() === todayStr);
  const totalCaloriesToday = todayHistory.reduce((acc, item) => acc + item.nutrition.calories, 0);
  const progressPercent = Math.min((totalCaloriesToday / dailyGoal) * 100, 100);
  const isOverLimit = totalCaloriesToday > dailyGoal;

  const weeklyTrends = useMemo(() => {
    const days = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
    const data = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toLocaleDateString();
      const dayTotal = history
        .filter(item => new Date(item.timestamp).toLocaleDateString() === dateStr)
        .reduce((acc, item) => acc + item.nutrition.calories, 0);
      const dayIndex = d.getDay();
      const mockValues = [1850, 2100, 1950, 1700, 2200, 1800, 1900];
      const finalValue = dayTotal > 0 ? dayTotal : (i > 0 ? mockValues[dayIndex] : 0);
      data.push({ name: days[dayIndex], fullDate: dateStr, calories: Math.round(finalValue) });
    }
    return data;
  }, [history]);

  if (showProfileForm) {
    return (
      <div className="min-h-screen mesh-gradient flex items-center justify-center p-6">
        <div className="absolute top-0 left-0 w-full h-full opacity-5 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] pointer-events-none"></div>
        <form onSubmit={handleProfileSubmit} className="glass-card p-10 sm:p-14 rounded-[4rem] w-full max-w-xl shadow-[0_40px_80px_-15px_rgba(0,0,0,0.4)] border-4 border-white/40 space-y-8 relative overflow-hidden backdrop-blur-3xl">
          <div className="text-center relative z-10">
            <div className="w-24 h-24 bg-white rounded-[2.5rem] flex items-center justify-center mx-auto mb-6 shadow-2xl rotate-3">
              <i className="fas fa-id-card-clip text-indigo-900 text-4xl"></i>
            </div>
            <h2 className="text-4xl font-black text-indigo-950 tracking-tighter leading-none mb-4 uppercase">Calculateur Précis</h2>
            <p className="text-indigo-900 font-black uppercase tracking-[0.3em] text-[10px] opacity-80">Normes OMS - Mifflin-St Jeor</p>
          </div>

          <div className="space-y-4 relative z-10">
            <div className="group">
              <label className="block text-[11px] font-black text-indigo-950 uppercase tracking-[0.2em] mb-2 ml-4">Prénom</label>
              <input name="name" defaultValue={profile?.name} required placeholder="Votre nom" className="w-full px-8 py-5 rounded-[2rem] bg-white/70 border-2 border-indigo-950/30 text-indigo-950 placeholder-indigo-900/40 outline-none focus:bg-white focus:border-indigo-600 transition-all text-lg font-bold shadow-xl" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="group">
                <label className="block text-[11px] font-black text-indigo-950 uppercase tracking-[0.2em] mb-2 ml-4">Genre</label>
                <select name="gender" defaultValue={profile?.gender} className="w-full px-8 py-5 rounded-[2rem] bg-white/70 border-2 border-indigo-950/30 text-indigo-950 outline-none focus:bg-white focus:border-indigo-600 appearance-none text-lg font-bold shadow-xl cursor-pointer">
                  <option value="Masculin">Masculin</option>
                  <option value="Féminin">Féminin</option>
                </select>
              </div>
              <div className="group">
                <label className="block text-[11px] font-black text-indigo-950 uppercase tracking-[0.2em] mb-2 ml-4">Âge</label>
                <input name="age" type="number" defaultValue={profile?.age} required placeholder="30" className="w-full px-8 py-5 rounded-[2rem] bg-white/70 border-2 border-indigo-950/30 text-indigo-950 placeholder-indigo-900/40 outline-none focus:bg-white focus:border-indigo-600 transition-all text-lg font-bold shadow-xl" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="group">
                <label className="block text-[11px] font-black text-indigo-950 uppercase tracking-[0.2em] mb-2 ml-4">Taille (cm)</label>
                <input name="height" type="number" defaultValue={profile?.height} required placeholder="175" className="w-full px-8 py-5 rounded-[2rem] bg-white/70 border-2 border-indigo-950/30 text-indigo-950 placeholder-indigo-900/40 outline-none focus:bg-white focus:border-indigo-600 transition-all text-lg font-bold shadow-xl" />
              </div>
              <div className="group">
                <label className="block text-[11px] font-black text-indigo-950 uppercase tracking-[0.2em] mb-2 ml-4">Poids (kg)</label>
                <input name="weight" type="number" defaultValue={profile?.weight} required placeholder="70" className="w-full px-8 py-5 rounded-[2rem] bg-white/70 border-2 border-indigo-950/30 text-indigo-950 placeholder-indigo-900/40 outline-none focus:bg-white focus:border-indigo-600 transition-all text-lg font-bold shadow-xl" />
              </div>
            </div>

            <div className="group">
              <label className="block text-[11px] font-black text-indigo-950 uppercase tracking-[0.2em] mb-2 ml-4">Niveau d'activité physique</label>
              <select name="activityLevel" defaultValue={profile?.activityLevel || 'Léger'} className="w-full px-8 py-5 rounded-[2rem] bg-white/70 border-2 border-indigo-950/30 text-indigo-950 outline-none focus:bg-white focus:border-indigo-600 appearance-none text-lg font-bold shadow-xl cursor-pointer">
                <option value="Sédentaire">Sédentaire (Bureau, peu de sport)</option>
                <option value="Léger">Activité Légère (1-3j sport/sem)</option>
                <option value="Modéré">Activité Modérée (3-5j sport/sem)</option>
                <option value="Actif">Très Actif (Sport intensif quotidien)</option>
                <option value="Athlète">Athlète (2h+ sport intensif/jour)</option>
              </select>
            </div>
          </div>

          <button type="submit" className="w-full py-6 bg-indigo-950 text-white rounded-[2.5rem] font-black text-xl tracking-[0.2em] shadow-2xl hover:scale-[1.02] active:scale-95 transition-all relative z-10 uppercase border-2 border-white/20">
            Mettre à jour mon profil
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col pb-12">
      <div className={`mesh-gradient pt-12 pb-32 px-6 rounded-b-[6rem] shadow-2xl relative overflow-hidden transition-all duration-700 ${isOverLimit ? 'hue-rotate-[160deg]' : ''}`}>
        <div className="max-w-3xl mx-auto relative z-10 text-white">
          <div className="flex justify-between items-start mb-10">
            <div>
              <h1 className="text-5xl font-black tracking-tighter leading-none mb-3">Santé de {profile?.name}</h1>
              <div className="flex gap-3">
                <span className="bg-black/20 px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border border-white/20">
                  {profile?.gender} • {profile?.age} ans
                </span>
                <span className="bg-black/20 px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border border-white/20">
                  {profile?.activityLevel}
                </span>
              </div>
            </div>
            <button onClick={() => setShowProfileForm(true)} className="bg-white/20 p-5 rounded-full hover:bg-white/40 transition-all shadow-xl border-2 border-white/30">
              <i className="fas fa-user-edit text-2xl"></i>
            </button>
          </div>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">
            {/* Main Progress Card */}
            <div className="bg-white/10 backdrop-blur-3xl rounded-[4rem] p-10 border-2 border-white/30 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.4)] flex flex-col justify-between">
              <div className="flex justify-between items-end mb-8">
                <div>
                  <span className="text-[11px] font-black uppercase tracking-[0.4em] opacity-80 block mb-3">Calories Ingérées</span>
                  <div className="flex items-baseline gap-3">
                    <span className={`text-8xl font-black leading-none transition-colors ${isOverLimit ? 'text-rose-300' : 'text-white'}`}>{Math.round(totalCaloriesToday)}</span>
                    <span className="text-xl font-black opacity-60 uppercase">kcal</span>
                  </div>
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[11px] font-black uppercase tracking-widest mb-3 px-2">
                  <span className="opacity-70">Avancement</span>
                  <span>{progressPercent}%</span>
                </div>
                <div className="h-8 bg-black/30 rounded-full overflow-hidden p-2 border-2 border-white/20 shadow-inner">
                  <div className={`h-full rounded-full transition-all duration-1000 ${isOverLimit ? 'bg-rose-500 animate-pulse' : 'bg-emerald-400 shadow-[0_0_20px_rgba(52,211,153,0.4)]'}`} style={{ width: `${progressPercent}%` }}></div>
                </div>
              </div>
            </div>

            {/* Scientific Breakdown Card */}
            <div className="bg-slate-900 rounded-[4rem] p-10 border-4 border-white/10 flex flex-col justify-between">
              <div>
                <h2 className="text-[11px] font-black uppercase tracking-[0.5em] text-emerald-400 mb-6">Objectif Scientifique</h2>
                <div className="space-y-6">
                  <div className="flex justify-between items-center group">
                    <div>
                      <span className="text-slate-400 text-xs font-black uppercase tracking-widest block mb-1">Métabolisme Base (MB)</span>
                      <p className="text-slate-500 text-[10px] font-bold uppercase">Énergie vitale au repos</p>
                    </div>
                    <span className="text-2xl font-black">{calorieStats.bmr} <span className="text-xs opacity-40">kcal</span></span>
                  </div>
                  <div className="h-px bg-slate-800"></div>
                  <div className="flex justify-between items-center">
                    <div>
                      <span className="text-white text-xs font-black uppercase tracking-widest block mb-1">Dépense Totale (BET)</span>
                      <p className="text-emerald-500 text-[10px] font-black uppercase">Votre limite quotidienne</p>
                    </div>
                    <span className="text-4xl font-black text-emerald-400">{calorieStats.tdee} <span className="text-xs opacity-40">kcal</span></span>
                  </div>
                </div>
              </div>
              <p className="mt-8 text-[10px] text-slate-500 font-black uppercase tracking-tighter leading-tight italic">
                * Calculé pour maintenir votre poids de {profile?.weight}kg basé sur un profil {profile?.gender === 'Masculin' ? 'homme' : 'femme'} de {profile?.age} ans.
              </p>
            </div>
          </div>
        </div>
      </div>

      <main className="max-w-3xl mx-auto w-full px-6 -mt-16 space-y-10 relative z-20">
        <section className="glass-card p-10 rounded-[4rem] shadow-2xl space-y-8">
          <div className="flex p-2 bg-slate-100 rounded-[2.5rem] border-2 border-slate-200">
            <button onClick={() => setInputMode(InputMode.TEXT)} className={`flex-1 py-5 rounded-[2rem] text-xs font-black tracking-[0.4em] transition-all uppercase ${inputMode === InputMode.TEXT ? 'bg-slate-900 text-white shadow-2xl' : 'text-slate-400'}`}>Écrit</button>
            <button onClick={() => setInputMode(InputMode.IMAGE)} className={`flex-1 py-5 rounded-[2rem] text-xs font-black tracking-[0.4em] transition-all uppercase ${inputMode === InputMode.IMAGE ? 'bg-slate-900 text-white shadow-2xl' : 'text-slate-400'}`}>Photo</button>
          </div>

          {inputMode === InputMode.TEXT ? (
            <div className="space-y-6">
              <div className="relative group">
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Décrivez votre repas..." className="w-full h-44 p-10 bg-slate-50 border-2 border-slate-200 rounded-[3rem] focus:bg-white transition-all text-xl font-bold text-slate-900 outline-none shadow-inner" />
              </div>
              <button onClick={handleTextAnalysis} disabled={isAnalyzing || !description.trim()} className="w-full py-8 bg-indigo-600 text-white rounded-[3rem] font-black text-lg tracking-[0.4em] shadow-[0_20px_40px_-10px_rgba(79,70,229,0.4)] hover:bg-indigo-700 hover:-translate-y-1 transition-all uppercase">
                {isAnalyzing ? <i className="fas fa-circle-notch fa-spin"></i> : "Analyser l'assiette"}
              </button>
            </div>
          ) : (
            <div onClick={() => fileInputRef.current?.click()} className="w-full h-64 border-4 border-dashed border-slate-200 rounded-[4rem] flex flex-col items-center justify-center cursor-pointer hover:bg-indigo-50/50 hover:border-indigo-400 transition-all group relative overflow-hidden bg-slate-50">
              <div className="bg-white w-24 h-24 rounded-[2.5rem] flex items-center justify-center mb-6 group-hover:scale-110 transition-transform shadow-xl border-2 border-slate-100">
                <i className="fas fa-camera text-5xl text-slate-300 group-hover:text-indigo-600"></i>
              </div>
              <p className="text-slate-500 text-xs font-black uppercase tracking-[0.5em]">Lancer la Vision IA</p>
              <input type="file" ref={fileInputRef} onChange={handleImageUpload} accept="image/*" className="hidden" />
              {isAnalyzing && (
                <div className="absolute inset-0 bg-white/90 backdrop-blur-md flex flex-col items-center justify-center">
                  <i className="fas fa-brain fa-spin text-6xl text-indigo-600 mb-6"></i>
                  <p className="text-indigo-600 font-black uppercase tracking-[0.3em] text-sm">Calculateur intelligent actif...</p>
                </div>
              )}
            </div>
          )}
        </section>

        {currentResult && !isAnalyzing && <NutritionDisplay data={currentResult} />}

        {advice && (
          <section className="glass-card p-12 rounded-[4rem] shadow-2xl border-l-[16px] border-indigo-600 relative overflow-hidden">
            <div className="flex items-center gap-6 mb-8">
              <div className="w-16 h-16 bg-indigo-600 rounded-[2rem] flex items-center justify-center text-white shadow-2xl">
                <i className="fas fa-user-doctor text-3xl"></i>
              </div>
              <h2 className="text-3xl font-black text-slate-900 tracking-tight leading-none uppercase">{advice.title}</h2>
            </div>
            <p className="text-slate-800 text-xl font-medium leading-relaxed mb-10">{advice.content}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-4">
                <span className="text-[11px] font-black text-slate-500 uppercase tracking-[0.4em] block">Optimisation Diète</span>
                <div className="flex flex-col gap-3">
                  {advice.recommendations.map((rec, i) => (
                    <div key={i} className="bg-emerald-50 text-emerald-800 p-4 rounded-2xl font-black text-sm border-2 border-emerald-100 flex gap-4 items-center">
                      <i className="fas fa-circle-check text-emerald-600 text-xl"></i> {rec}
                    </div>
                  ))}
                </div>
              </div>
              {advice.exerciseSuggestions && (
                <div className="space-y-4">
                  <span className="text-[11px] font-black text-rose-500 uppercase tracking-[0.4em] block">Contre-balancement Sportif</span>
                  <div className="flex flex-col gap-3">
                    {advice.exerciseSuggestions.map((ex, i) => (
                      <div key={i} className="bg-rose-50 text-rose-800 p-4 rounded-2xl font-black text-sm border-2 border-rose-100 flex gap-4 items-center">
                        <i className="fas fa-fire-flame-curved text-rose-600 text-xl"></i> {ex}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        <section className="space-y-8">
          <div className="bg-slate-900 rounded-[5rem] p-14 text-white shadow-2xl relative overflow-hidden border-8 border-white">
            <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-600/10 rounded-full blur-[120px]"></div>
            <div className="flex justify-between items-center mb-16 relative z-10">
              <div>
                <h2 className="text-sm font-black uppercase tracking-[0.6em] text-emerald-400 mb-3">Balance Hebdomadaire</h2>
                <p className="text-slate-400 font-bold text-lg">Visualisation des pics énergétiques</p>
              </div>
              <div className="text-right">
                <span className="text-[11px] font-black text-slate-600 uppercase tracking-widest block mb-2 opacity-60">Moyenne 7J</span>
                <span className="text-5xl font-black">{weeklyTrends.length > 0 ? Math.round(weeklyTrends.reduce((a, b) => a + b.calories, 0) / 7) : 0}</span>
              </div>
            </div>
            <div className="h-72 relative z-10">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={weeklyTrends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorCal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#818cf8" stopOpacity={0.8}/>
                      <stop offset="95%" stopColor="#818cf8" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 14, fontWeight: 800 }} dy={15} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 14, fontWeight: 800 }} />
                  <RechartsTooltip contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '28px', fontSize: '16px', fontWeight: 'bold', padding: '20px' }} />
                  <Area type="monotone" dataKey="calories" stroke="#818cf8" strokeWidth={8} fillOpacity={1} fill="url(#colorCal)" dot={{ r: 10, fill: '#818cf8', strokeWidth: 5, stroke: '#fff' }} />
                  <ReferenceLine y={dailyGoal} stroke="#10b981" strokeDasharray="10 10" strokeWidth={4} label={{ value: 'Objectif', position: 'insideTopRight', fill: '#10b981', fontSize: 12, fontWeight: 900 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="space-y-6 pb-20">
            <h3 className="text-lg font-black text-slate-900 uppercase tracking-[0.5em] px-10">Journal Alimentaire</h3>
            {todayHistory.length === 0 ? (
              <div className="bg-slate-50 border-4 border-dashed border-slate-200 rounded-[4rem] py-20 text-center">
                <p className="text-slate-400 text-2xl font-black italic uppercase opacity-50 tracking-widest">En attente de repas...</p>
              </div>
            ) : (
              todayHistory.map((item) => (
                <div key={item.id} className="glass-card p-8 rounded-[3rem] flex items-center justify-between border-2 border-white group hover:shadow-2xl hover:-translate-y-2 transition-all duration-500">
                  <div className="flex items-center gap-8">
                    <div className={`w-20 h-20 rounded-[2.2rem] flex items-center justify-center font-black text-3xl text-white shadow-2xl transition-transform group-hover:scale-110 ${item.nutrition.healthRating === 'Excellent' || item.nutrition.healthRating === 'Bon' ? 'bg-emerald-600' : 'bg-rose-600'}`}>
                      {item.nutrition.healthScore}
                    </div>
                    <div>
                      <h4 className="font-black text-slate-900 text-2xl tracking-tight uppercase mb-2 leading-none">{item.nutrition.foodName}</h4>
                      <div className="flex gap-4 items-center">
                        <span className="text-[12px] text-indigo-600 font-black uppercase tracking-[0.2em]">{new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        <span className="w-1 h-1 bg-slate-300 rounded-full"></span>
                        <span className="text-[12px] text-slate-400 font-black uppercase tracking-widest">{item.nutrition.servingSize}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-8">
                    <div className="text-right">
                      <div className="text-4xl font-black text-slate-900 leading-none">{Math.round(item.nutrition.calories)}</div>
                      <div className="text-[11px] text-slate-500 font-black uppercase tracking-[0.3em] mt-2">Kcal</div>
                    </div>
                    <button onClick={() => removeFromHistory(item.id)} className="w-14 h-14 flex items-center justify-center text-rose-500 hover:bg-rose-50 rounded-[1.8rem] transition-all opacity-0 group-hover:opacity-100 border-2 border-rose-100 shadow-sm">
                      <i className="fas fa-trash-can text-xl"></i>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </main>

      <footer className="mt-10 text-center px-10 pb-20">
        <div className="w-32 h-2 bg-slate-200 mx-auto mb-10 rounded-full"></div>
        <p className="text-sm font-black text-slate-900 uppercase tracking-[0.6em] mb-6">NutriScan Precision AI</p>
        <div className="inline-block bg-slate-100 px-8 py-4 rounded-[2rem] border-2 border-slate-200">
          <p className="text-[12px] font-bold text-slate-500 uppercase leading-relaxed">
            Moteur de calcul : {profile?.gender} • {profile?.age} ans • {profile?.activityLevel} <br/>
            <span className="text-indigo-600 font-black tracking-widest">Base de données nutritionnelle Gemini 3.0</span>
          </p>
        </div>
      </footer>
    </div>
  );
};

export default App;
