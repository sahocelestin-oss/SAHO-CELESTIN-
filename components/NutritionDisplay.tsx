
import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { NutritionInfo } from '../types';

interface Props {
  data: NutritionInfo;
}

const COLORS = ['#059669', '#4F46E5', '#E11D48']; // Couleurs plus saturées

const NutritionDisplay: React.FC<Props> = ({ data }) => {
  const chartData = [
    { name: 'Protéines', value: data.protein },
    { name: 'Glucides', value: data.carbs },
    { name: 'Lipides', value: data.fats },
  ];

  const getHealthTheme = (rating: string) => {
    switch (rating) {
      case 'Excellent': return { bg: 'bg-emerald-600', text: 'text-emerald-700', light: 'bg-emerald-50', border: 'border-emerald-200' };
      case 'Bon': return { bg: 'bg-indigo-600', text: 'text-indigo-700', light: 'bg-indigo-50', border: 'border-indigo-200' };
      case 'Moyen': return { bg: 'bg-amber-600', text: 'text-amber-700', light: 'bg-amber-50', border: 'border-amber-200' };
      case 'À limiter': return { bg: 'bg-rose-600', text: 'text-rose-700', light: 'bg-rose-50', border: 'border-rose-200' };
      default: return { bg: 'bg-slate-700', text: 'text-slate-700', light: 'bg-slate-50', border: 'border-slate-200' };
    }
  };

  const theme = getHealthTheme(data.healthRating);

  return (
    <div className="glass-card rounded-[3rem] shadow-2xl overflow-hidden border-2 border-white p-2 animate-in zoom-in-95 duration-300">
      <div className={`${theme.bg} rounded-[2.5rem] p-8 text-white relative overflow-hidden`}>
        <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full -mr-15 -mt-15 blur-3xl"></div>
        <div className="relative z-10 flex justify-between items-center">
          <div className="max-w-[60%]">
            <h3 className="text-3xl font-black tracking-tighter mb-2 leading-tight uppercase">{data.foodName}</h3>
            <span className="bg-black/20 backdrop-blur-md px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-widest border border-white/30">
              {data.servingSize}
            </span>
          </div>
          <div className="text-right">
            <span className="text-6xl font-black block leading-none">{Math.round(data.calories)}</span>
            <span className="text-xs font-black uppercase opacity-90 tracking-widest">Kcal</span>
          </div>
        </div>
      </div>

      <div className="p-8 space-y-8">
        {/* Info Box */}
        <div className={`${theme.light} ${theme.border} border-2 p-6 rounded-3xl flex gap-4 items-start shadow-sm`}>
          <div className={`${theme.bg} w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-lg`}>
            <i className="fas fa-certificate text-xl"></i>
          </div>
          <div>
            <div className={`text-sm font-black uppercase tracking-wider ${theme.text} mb-1`}>Note IA : {data.healthRating}</div>
            <p className="text-slate-800 text-base font-medium leading-relaxed">"{data.healthReason}"</p>
          </div>
        </div>

        {/* Macros Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
             <div className="grid grid-cols-3 gap-3">
              <div className="bg-slate-100 p-4 rounded-2xl text-center border-2 border-slate-200 group hover:border-emerald-500 transition-colors">
                <span className="block text-[10px] font-black text-slate-500 uppercase mb-1">Protéines</span>
                <span className="text-2xl font-black text-emerald-600">{data.protein}g</span>
              </div>
              <div className="bg-slate-100 p-4 rounded-2xl text-center border-2 border-slate-200 group hover:border-indigo-500 transition-colors">
                <span className="block text-[10px] font-black text-slate-500 uppercase mb-1">Glucides</span>
                <span className="text-2xl font-black text-indigo-600">{data.carbs}g</span>
              </div>
              <div className="bg-slate-100 p-4 rounded-2xl text-center border-2 border-slate-200 group hover:border-rose-500 transition-colors">
                <span className="block text-[10px] font-black text-slate-500 uppercase mb-1">Lipides</span>
                <span className="text-2xl font-black text-rose-600">{data.fats}g</span>
              </div>
            </div>
            
            {data.ingredients && data.ingredients.length > 0 && (
              <div className="pt-4">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] block mb-3">Composants principaux</span>
                <div className="flex flex-wrap gap-2">
                  {data.ingredients.slice(0, 6).map((ing, i) => (
                    <span key={i} className="text-xs bg-slate-200 text-slate-800 px-3 py-1.5 rounded-xl font-bold uppercase border border-slate-300">
                      {ing}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="h-48 relative flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={75}
                  paddingAngle={8}
                  dataKey="value"
                  stroke="none"
                >
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-3xl font-black text-slate-900 leading-none">{data.healthScore}</span>
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest mt-1">Score</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NutritionDisplay;
