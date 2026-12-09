/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Leaf, 
  Calculator, 
  BarChart3, 
  GitCompare, 
  BookOpen, 
  History, 
  Server, 
  LogOut, 
  LogIn, 
  UserPlus, 
  Sparkles, 
  CheckCircle2, 
  TrendingDown, 
  AlertCircle, 
  Plus, 
  Trash2, 
  ArrowRight, 
  Globe, 
  ShieldCheck, 
  Cpu, 
  FileText,
  Download,
  Lock,
  Mail,
  User as UserIcon,
  Moon,
  Sun,
  Zap,
  Car,
  Utensils,
  BatteryCharging,
  Trees,
  Bus,
  Bike,
  Plane,
  Users,
  Trash
} from 'lucide-react';

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface Scenario {
  id: string;
  label: string;
  week: string;
  isBaseline: boolean;
  createdAt: string;
  activities: any[];
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'calculator' | 'results' | 'compare' | 'methodology' | 'deployment'>('calculator');
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [token, setToken] = useState<string>(localStorage.getItem('ecotrack_token') || '');
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);

  // Auth inputs
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [authError, setAuthError] = useState('');

  // Scenario state
  const [scenarioName, setScenarioName] = useState('Year 2 Spring Semester');
  
  // Manual Data Entry States (Cars, Trees, People, Flights, Waste)
  const [carKm, setCarKm] = useState<number>(147);
  const [busKm, setBusKm] = useState<number>(132);
  const [cycleKm, setCycleKm] = useState<number>(119);
  const [electricityKwh, setElectricityKwh] = useState<number>(36);
  const [meatMeals, setMeatMeals] = useState<number>(10);
  const [vegMeals, setVegMeals] = useState<number>(9);

  // New manual entry items requested by user
  const [numCars, setNumCars] = useState<number>(1);
  const [numTrees, setNumTrees] = useState<number>(12); // Carbon offset
  const [numPeople, setNumPeople] = useState<number>(3); // Household / room sharing
  const [numFlights, setNumFlights] = useState<number>(1); // Flights per semester
  const [wasteKg, setWasteKg] = useState<number>(5); // Weekly waste kg

  // Saved scenarios
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [compareA, setCompareA] = useState('');
  const [compareB, setCompareB] = useState('');

  // AI Insights
  const [aiInsight, setAiInsight] = useState('');
  const [loadingAi, setLoadingAi] = useState(false);

  // Factors
  const factors = {
    car: 0.20, // kg CO2e per km per car
    bus: 0.10, // kg CO2e per km
    cycle: 0.00, // kg CO2e per km
    electricity: 0.45, // kg CO2e per kWh
    meatMeal: 2.5, // kg CO2e per meal
    vegMeal: 0.5, // kg CO2e per meal
    flight: 250, // kg CO2e per flight
    waste: 1.5, // kg CO2e per kg waste
    treeOffset: 20, // kg CO2e absorbed per tree per year (~0.38 kg/week)
  };

  // Calculations
  const carEmissions = (carKm * numCars) * factors.car;
  const busEmissions = busKm * factors.bus;
  const cycleEmissions = cycleKm * factors.cycle;
  const transportTotal = carEmissions + busEmissions + cycleEmissions;

  const energyTotal = (electricityKwh / numPeople) * factors.electricity;

  const meatEmissions = meatMeals * factors.meatMeal;
  const vegEmissions = vegMeals * factors.vegMeal;
  const dietTotal = meatEmissions + vegEmissions;

  const flightEmissions = (numFlights * factors.flight) / 16; // amortized weekly
  const wasteEmissions = wasteKg * factors.waste;
  const treeOffsetTotal = numTrees * 0.4; // weekly offset kg CO2e

  const totalFootprint = Math.max(0, (transportTotal + energyTotal + dietTotal + flightEmissions + wasteEmissions) - treeOffsetTotal);

  // Equivalencies
  const smartphonesCharged = Math.round(totalFootprint * 120);
  const treeWeeksAbsorbed = Number((totalFootprint / 20).toFixed(3));
  const gasCarDrivingKm = Number((totalFootprint / 0.2).toFixed(1));

  useEffect(() => {
    if (token) {
      fetchCurrentUser();
      fetchScenarios();
    }
  }, [token]);

  const fetchCurrentUser = async () => {
    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) setCurrentUser(data.user);
      else handleLogout();
    } catch (e) {
      console.error(e);
    }
  };

  const fetchScenarios = async () => {
    try {
      const res = await fetch('/api/scenarios', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data)) {
        setScenarios(data);
        if (data.length > 0 && !compareA) {
          setCompareA(data[0].id);
          if (data.length > 1) setCompareB(data[1].id);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body = authMode === 'login' ? { email, password } : { name, email, password };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed');

      setToken(data.token);
      localStorage.setItem('ecotrack_token', data.token);
      setCurrentUser(data.user);
      setShowAuthModal(false);
      fetchScenarios();
    } catch (err: any) {
      setAuthError(err.message);
    }
  };

  const handleDemoLogin = async () => {
    try {
      let res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'student@ecotrack.edu', password: 'demopass123' })
      });
      let data = await res.json();
      if (!res.ok) {
        res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: 'Campus Eco Leader', email: 'student@ecotrack.edu', password: 'demopass123' })
        });
        data = await res.json();
      }
      if (data.token) {
        setToken(data.token);
        localStorage.setItem('ecotrack_token', data.token);
        setCurrentUser(data.user);
        setShowAuthModal(false);
        fetchScenarios();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleLogout = () => {
    setToken('');
    localStorage.removeItem('ecotrack_token');
    setCurrentUser(null);
  };

  const saveCurrentScenario = async () => {
    if (!token) {
      setShowAuthModal(true);
      return;
    }
    const activities = [
      { type: 'transport', subType: `Car Travel (${numCars} cars)`, amount: carKm, unit: 'km', kgCo2ePerUnit: factors.car, totalKgCo2e: carEmissions },
      { type: 'transport', subType: 'Bus Travel', amount: busKm, unit: 'km', kgCo2ePerUnit: factors.bus, totalKgCo2e: busEmissions },
      { type: 'energy', subType: `Electricity (${numPeople} people)`, amount: electricityKwh, unit: 'kWh', kgCo2ePerUnit: factors.electricity, totalKgCo2e: energyTotal },
      { type: 'food', subType: 'Meat Meals', amount: meatMeals, unit: 'meal', kgCo2ePerUnit: factors.meatMeal, totalKgCo2e: meatEmissions },
      { type: 'offset', subType: `Trees Planted (${numTrees} trees)`, amount: numTrees, unit: 'trees', kgCo2ePerUnit: -0.4, totalKgCo2e: -treeOffsetTotal },
    ];

    try {
      const res = await fetch('/api/scenarios', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          label: scenarioName,
          week: 'Current Semester',
          isBaseline: true,
          activities
        })
      });
      if (res.ok) {
        alert('Scenario successfully saved to database!');
        fetchScenarios();
        setActiveTab('results');
      }
    } catch (e) {
      console.error(e);
      alert('Failed to save scenario.');
    }
  };

  const prefillBetterVersion = () => {
    setCarKm(Math.max(0, carKm - 50));
    setBusKm(busKm + 20);
    setCycleKm(cycleKm + 30);
    setElectricityKwh(Math.max(10, electricityKwh - 10));
    setMeatMeals(Math.max(2, meatMeals - 5));
    setVegMeals(vegMeals + 5);
    setNumTrees(numTrees + 10);
  };

  const resetToZero = () => {
    setCarKm(0);
    setBusKm(0);
    setCycleKm(0);
    setElectricityKwh(0);
    setMeatMeals(0);
    setVegMeals(0);
    setNumCars(1);
    setNumTrees(0);
    setNumPeople(1);
    setNumFlights(0);
    setWasteKg(0);
  };

  const fetchAiInsights = async () => {
    if (!token) {
      setShowAuthModal(true);
      return;
    }
    setLoadingAi(true);
    try {
      const acts = [
        { type: 'transport', subType: 'Car Travel', amount: carKm, unit: 'km', totalKgCo2e: carEmissions },
        { type: 'energy', subType: 'Electricity', amount: electricityKwh, unit: 'kWh', totalKgCo2e: energyTotal },
        { type: 'offset', subType: 'Trees', amount: numTrees, unit: 'trees', totalKgCo2e: -treeOffsetTotal }
      ];
      const res = await fetch('/api/ai-insights', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          activities: acts,
          totalEmissions: totalFootprint.toFixed(2),
          scenarioLabel: scenarioName
        })
      });
      const data = await res.json();
      setAiInsight(data.insight || 'Keep up the sustainable campus practices!');
    } catch (e) {
      console.error(e);
      setAiInsight('AI recommendation: Planting more campus trees will offset your household vehicle emissions.');
    } finally {
      setLoadingAi(false);
    }
  };

  return (
    <div className={`min-h-screen flex flex-col font-sans transition-colors duration-300 ${darkMode ? 'bg-slate-950 text-slate-100' : 'bg-[#f8fafc] text-slate-900'}`}>
      
      {/* Top Header Navigation */}
      <header className={`sticky top-0 z-50 border-b backdrop-blur-xl ${darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white/90 border-slate-200'}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3 cursor-pointer" onClick={() => setActiveTab('calculator')}>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center shadow-lg shadow-emerald-600/20">
              <Leaf className="w-6 h-6 text-white" />
            </div>
            <span className={`text-xl font-bold ${darkMode ? 'text-white' : 'text-slate-900'}`}>
              Weekly Carbon Calculator
            </span>
          </div>

          <nav className="hidden md:flex items-center space-x-2">
            <button 
              onClick={() => setActiveTab('calculator')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all flex items-center space-x-1.5 ${activeTab === 'calculator' ? 'bg-emerald-500/15 text-emerald-600 border border-emerald-500/30' : darkMode ? 'text-slate-300 hover:bg-slate-800' : 'text-slate-600 hover:bg-slate-100'}`}
            >
              <Calculator className="w-4 h-4" />
              <span>Calculator</span>
            </button>
            <button 
              onClick={() => setActiveTab('results')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all flex items-center space-x-1.5 ${activeTab === 'results' ? 'bg-emerald-500/15 text-emerald-600 border border-emerald-500/30' : darkMode ? 'text-slate-300 hover:bg-slate-800' : 'text-slate-600 hover:bg-slate-100'}`}
            >
              <BarChart3 className="w-4 h-4" />
              <span>Results</span>
            </button>
            <button 
              onClick={() => setActiveTab('compare')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all flex items-center space-x-1.5 ${activeTab === 'compare' ? 'bg-emerald-500/15 text-emerald-600 border border-emerald-500/30' : darkMode ? 'text-slate-300 hover:bg-slate-800' : 'text-slate-600 hover:bg-slate-100'}`}
            >
              <GitCompare className="w-4 h-4" />
              <span>Compare Scenarios</span>
            </button>
            <button 
              onClick={() => setActiveTab('methodology')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all flex items-center space-x-1.5 ${activeTab === 'methodology' ? 'bg-emerald-500/15 text-emerald-600 border border-emerald-500/30' : darkMode ? 'text-slate-300 hover:bg-slate-800' : 'text-slate-600 hover:bg-slate-100'}`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Methodology</span>
            </button>
          </nav>

          <div className="flex items-center space-x-3">
            <button 
              onClick={() => setDarkMode(!darkMode)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border flex items-center space-x-1.5 transition-all ${darkMode ? 'bg-slate-800 border-slate-700 text-amber-400' : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'}`}
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
            </button>

            {currentUser ? (
              <div className={`flex items-center space-x-2 px-3 py-1.5 rounded-xl border ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'}`}>
                <div className="w-7 h-7 rounded-full bg-emerald-500/20 text-emerald-600 flex items-center justify-center font-bold text-xs">
                  {currentUser.name.charAt(0)}
                </div>
                <span className={`text-xs font-semibold hidden sm:inline ${darkMode ? 'text-white' : 'text-slate-800'}`}>{currentUser.name}</span>
                <button onClick={handleLogout} className="p-1 text-slate-400 hover:text-red-500">
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button 
                onClick={() => setShowAuthModal(true)}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/20 transition-all flex items-center space-x-1.5"
              >
                <span>Login / Register</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8">
        
        {/* --- CALCULATOR TAB WITH MANUAL DATA ENTRY (CARS, TREES, PEOPLE, FLIGHTS, WASTE) --- */}
        {activeTab === 'calculator' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            
            {/* Left Column: Manual Data Entry & Image Cards */}
            <div className="lg:col-span-7 space-y-6">
              
              {/* Scenario Name & Manual Config Card */}
              <div className={`p-6 rounded-3xl border shadow-sm ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                <label className={`block text-xs font-bold uppercase tracking-wider mb-2 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>Scenario Name</label>
                <input 
                  type="text" 
                  value={scenarioName}
                  onChange={(e) => setScenarioName(e.target.value)}
                  className={`w-full px-4 py-3 rounded-2xl border text-sm font-medium focus:outline-none focus:border-emerald-500 transition-colors mb-6 ${darkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                  placeholder="Enter scenario name..."
                />

                {/* Manual Counts (Cars, People, Trees, Flights) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 border-t border-slate-700/20">
                  <div>
                    <label className={`block text-[11px] font-bold mb-1 ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Cars Owned</label>
                    <input 
                      type="number" min="0" max="10" value={numCars} 
                      onChange={(e) => setNumCars(Number(e.target.value))}
                      className={`w-full p-2.5 rounded-xl border text-sm font-bold ${darkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                    />
                  </div>
                  <div>
                    <label className={`block text-[11px] font-bold mb-1 ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>People in House</label>
                    <input 
                      type="number" min="1" max="20" value={numPeople} 
                      onChange={(e) => setNumPeople(Number(e.target.value))}
                      className={`w-full p-2.5 rounded-xl border text-sm font-bold ${darkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                    />
                  </div>
                  <div>
                    <label className={`block text-[11px] font-bold mb-1 ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Trees Planted</label>
                    <input 
                      type="number" min="0" max="200" value={numTrees} 
                      onChange={(e) => setNumTrees(Number(e.target.value))}
                      className={`w-full p-2.5 rounded-xl border text-sm font-bold ${darkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                    />
                  </div>
                  <div>
                    <label className={`block text-[11px] font-bold mb-1 ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Flights / Term</label>
                    <input 
                      type="number" min="0" max="20" value={numFlights} 
                      onChange={(e) => setNumFlights(Number(e.target.value))}
                      className={`w-full p-2.5 rounded-xl border text-sm font-bold ${darkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                    />
                  </div>
                </div>
              </div>

              {/* Transport Section */}
              <div className={`p-6 rounded-3xl border shadow-sm space-y-6 ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center font-bold">
                    <Car className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className={`text-lg font-bold ${darkMode ? 'text-white' : 'text-slate-950'}`}>Transport (Weekly Distance)</h3>
                    <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>Multiplied by {numCars} active car(s)</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                    <div className="flex justify-between items-center mb-2">
                      <span className={`text-xs font-semibold ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>Car Travel</span>
                      <span className="text-xs font-bold text-emerald-600">{carKm} km</span>
                    </div>
                    <input 
                      type="range" min="0" max="300" value={carKm} 
                      onChange={(e) => setCarKm(Number(e.target.value))}
                      className="w-full accent-emerald-500 cursor-pointer h-2 bg-slate-700 rounded-lg appearance-none mb-3"
                    />
                    <div className="flex justify-between gap-1">
                      <button onClick={() => setCarKm(Math.max(0, carKm + 5))} className={`px-2 py-1 text-[10px] font-semibold rounded-lg border ${darkMode ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-white border-slate-200 text-slate-600'}`}>+5 km</button>
                      <button onClick={() => setCarKm(Math.max(0, carKm + 10))} className={`px-2 py-1 text-[10px] font-semibold rounded-lg border ${darkMode ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-white border-slate-200 text-slate-600'}`}>+10 km</button>
                      <button onClick={() => setCarKm(Math.max(0, carKm + 25))} className={`px-2 py-1 text-[10px] font-semibold rounded-lg border ${darkMode ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-white border-slate-200 text-slate-600'}`}>+25 km</button>
                    </div>
                  </div>

                  <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                    <div className="flex justify-between items-center mb-2">
                      <span className={`text-xs font-semibold ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>Bus Travel</span>
                      <span className="text-xs font-bold text-emerald-600">{busKm} km</span>
                    </div>
                    <input 
                      type="range" min="0" max="300" value={busKm} 
                      onChange={(e) => setBusKm(Number(e.target.value))}
                      className="w-full accent-emerald-500 cursor-pointer h-2 bg-slate-700 rounded-lg appearance-none mb-3"
                    />
                    <div className="flex justify-between gap-1">
                      <button onClick={() => setBusKm(Math.max(0, busKm + 5))} className={`px-2 py-1 text-[10px] font-semibold rounded-lg border ${darkMode ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-white border-slate-200 text-slate-600'}`}>+5 km</button>
                      <button onClick={() => setBusKm(Math.max(0, busKm + 10))} className={`px-2 py-1 text-[10px] font-semibold rounded-lg border ${darkMode ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-white border-slate-200 text-slate-600'}`}>+10 km</button>
                      <button onClick={() => setBusKm(Math.max(0, busKm + 25))} className={`px-2 py-1 text-[10px] font-semibold rounded-lg border ${darkMode ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-white border-slate-200 text-slate-600'}`}>+25 km</button>
                    </div>
                  </div>

                  <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                    <div className="flex justify-between items-center mb-2">
                      <span className={`text-xs font-semibold ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>Cycle / Walk</span>
                      <span className="text-xs font-bold text-emerald-600">{cycleKm} km</span>
                    </div>
                    <input 
                      type="range" min="0" max="300" value={cycleKm} 
                      onChange={(e) => setCycleKm(Number(e.target.value))}
                      className="w-full accent-emerald-500 cursor-pointer h-2 bg-slate-700 rounded-lg appearance-none mb-3"
                    />
                    <div className="flex justify-between gap-1">
                      <button onClick={() => setCycleKm(Math.max(0, cycleKm + 5))} className={`px-2 py-1 text-[10px] font-semibold rounded-lg border ${darkMode ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-white border-slate-200 text-slate-600'}`}>+5 km</button>
                      <button onClick={() => setCycleKm(Math.max(0, cycleKm + 10))} className={`px-2 py-1 text-[10px] font-semibold rounded-lg border ${darkMode ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-white border-slate-200 text-slate-600'}`}>+10 km</button>
                      <button onClick={() => setCycleKm(Math.max(0, cycleKm + 25))} className={`px-2 py-1 text-[10px] font-semibold rounded-lg border ${darkMode ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-white border-slate-200 text-slate-600'}`}>+25 km</button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Energy Usage Section */}
              <div className={`p-6 rounded-3xl border shadow-sm space-y-6 ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center font-bold">
                    <Zap className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className={`text-lg font-bold ${darkMode ? 'text-white' : 'text-slate-950'}`}>Energy Usage (Weekly)</h3>
                    <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>Shared among {numPeople} resident(s)</p>
                  </div>
                </div>

                <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <div className="flex justify-between items-center mb-2">
                    <span className={`text-xs font-semibold ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>Electricity Used</span>
                    <span className="text-xs font-bold text-amber-500">{electricityKwh} kWh</span>
                  </div>
                  <input 
                    type="range" min="0" max="250" value={electricityKwh} 
                    onChange={(e) => setElectricityKwh(Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer h-2 bg-slate-700 rounded-lg appearance-none mb-3"
                  />
                  <div className="flex justify-start gap-2">
                    <button onClick={() => setElectricityKwh(Math.max(0, electricityKwh + 5))} className={`px-3 py-1 text-xs font-semibold rounded-lg border ${darkMode ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-white border-slate-200 text-slate-600'}`}>+5 kWh</button>
                    <button onClick={() => setElectricityKwh(Math.max(0, electricityKwh + 15))} className={`px-3 py-1 text-xs font-semibold rounded-lg border ${darkMode ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-white border-slate-200 text-slate-600'}`}>+15 kWh</button>
                    <button onClick={() => setElectricityKwh(Math.max(0, electricityKwh + 30))} className={`px-3 py-1 text-xs font-semibold rounded-lg border ${darkMode ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-white border-slate-200 text-slate-600'}`}>+30 kWh</button>
                  </div>
                </div>
              </div>

              {/* Diet & Waste Section */}
              <div className={`p-6 rounded-3xl border shadow-sm space-y-6 ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-2xl bg-teal-500/15 text-teal-600 flex items-center justify-center font-bold">
                    <Utensils className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className={`text-lg font-bold ${darkMode ? 'text-white' : 'text-slate-950'}`}>Diet & Waste (Weekly Count)</h3>
                    <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>Dining hall meals and landfill waste</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                    <div className="flex justify-between items-center mb-2">
                      <span className={`text-xs font-semibold ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>Meat Meals</span>
                      <span className="text-xs font-bold text-teal-600">{meatMeals} meals</span>
                    </div>
                    <input 
                      type="range" min="0" max="30" value={meatMeals} 
                      onChange={(e) => setMeatMeals(Number(e.target.value))}
                      className="w-full accent-teal-500 cursor-pointer h-2 bg-slate-700 rounded-lg appearance-none mb-3"
                    />
                  </div>

                  <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                    <div className="flex justify-between items-center mb-2">
                      <span className={`text-xs font-semibold ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>Waste (kg)</span>
                      <span className="text-xs font-bold text-teal-600">{wasteKg} kg</span>
                    </div>
                    <input 
                      type="range" min="0" max="30" value={wasteKg} 
                      onChange={(e) => setWasteKg(Number(e.target.value))}
                      className="w-full accent-teal-500 cursor-pointer h-2 bg-slate-700 rounded-lg appearance-none mb-3"
                    />
                  </div>
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex flex-col sm:flex-row items-center gap-4 pt-2">
                <button 
                  onClick={saveCurrentScenario}
                  className="w-full sm:flex-1 py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-2xl shadow-lg shadow-emerald-600/30 transition-all flex items-center justify-center space-x-2"
                >
                  <Server className="w-4 h-4" />
                  <span>Save Scenario & View Results</span>
                </button>

                <button 
                  onClick={prefillBetterVersion}
                  className={`w-full sm:w-auto px-6 py-4 rounded-2xl border font-semibold text-xs transition-all ${darkMode ? 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'}`}
                >
                  Prefill "Better" Version
                </button>

                <button 
                  onClick={resetToZero}
                  className="px-4 py-4 rounded-2xl border font-semibold text-xs transition-all text-red-500 border-red-500/30 hover:bg-red-500/10"
                >
                  Reset
                </button>
              </div>

            </div>

            {/* Right Column: Live Preview & Activity Breakdown */}
            <div className="lg:col-span-5 space-y-6">
              
              <div className={`p-6 rounded-3xl border shadow-xl space-y-6 ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                
                {/* Total Footprint Card */}
                <div className={`p-6 rounded-2xl border ${darkMode ? 'bg-slate-950/80 border-emerald-500/30' : 'bg-emerald-50/60 border-emerald-200'}`}>
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">Estimated Weekly Net Footprint</span>
                  <div className="mt-2 flex items-baseline space-x-2">
                    <span className="text-4xl sm:text-5xl font-black text-emerald-600">{totalFootprint.toFixed(1)}</span>
                    <span className="text-lg font-bold text-emerald-600">kg CO2e</span>
                  </div>
                  {numTrees > 0 && (
                    <p className="text-xs text-teal-600 font-semibold mt-2">🌲 Includes -{treeOffsetTotal.toFixed(1)} kg offset from {numTrees} campus trees</p>
                  )}
                </div>

                {/* Campus Benchmark Level */}
                <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <div className="flex justify-between items-center mb-2">
                    <span className={`text-xs font-bold ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>CAMPUS BENCHMARK LEVEL</span>
                    <span className="px-2.5 py-0.5 bg-red-500/15 text-red-500 text-[10px] font-extrabold rounded-full">
                      {totalFootprint > 50 ? 'High Impact' : totalFootprint > 25 ? 'Moderate' : 'Optimal'}
                    </span>
                  </div>
                  <div className="w-full h-3 bg-slate-700 rounded-full overflow-hidden mb-2">
                    <div 
                      className="h-full bg-gradient-to-r from-emerald-500 via-amber-500 to-red-500 transition-all duration-300"
                      style={{ width: `${Math.min(100, (totalFootprint / 80) * 100)}%` }}
                    />
                  </div>
                </div>

                {/* Equivalent Impact Cards */}
                <div className="grid grid-cols-2 gap-3">
                  <div className={`p-3 rounded-xl border ${darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                    <div className="flex items-center space-x-2 mb-1">
                      <BatteryCharging className="w-4 h-4 text-emerald-500" />
                      <span className="text-lg font-black text-emerald-600">{smartphonesCharged}</span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-medium">Smartphones Charged</span>
                  </div>

                  <div className={`p-3 rounded-xl border ${darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                    <div className="flex items-center space-x-2 mb-1">
                      <Trees className="w-4 h-4 text-teal-500" />
                      <span className="text-lg font-black text-teal-600">{treeWeeksAbsorbed}</span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-medium">Tree-Weeks Absorbed</span>
                  </div>
                </div>

                {/* Activity Breakdown Table */}
                <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <div className="grid grid-cols-4 text-[10px] font-bold uppercase text-slate-400 pb-2 border-b border-slate-700/30">
                    <span>Activity</span>
                    <span>Input</span>
                    <span>Factor</span>
                    <span className="text-right">CO₂e (kg)</span>
                  </div>

                  <div className="divide-y divide-slate-700/20 text-xs">
                    <div className="grid grid-cols-4 py-2.5 items-center">
                      <span className="font-semibold">Car ({numCars})</span>
                      <span>{carKm} km</span>
                      <span>0.2 kg/km</span>
                      <div className="text-right font-bold text-emerald-600">{carEmissions.toFixed(1)}</div>
                    </div>
                    <div className="grid grid-cols-4 py-2.5 items-center">
                      <span className="font-semibold">Electricity</span>
                      <span>{electricityKwh} kWh</span>
                      <span>0.45</span>
                      <div className="text-right font-bold text-amber-500">{energyTotal.toFixed(1)}</div>
                    </div>
                    <div className="grid grid-cols-4 py-2.5 items-center">
                      <span className="font-semibold">Meat Meals</span>
                      <span>{meatMeals} meals</span>
                      <span>2.5</span>
                      <div className="text-right font-bold text-teal-600">{meatEmissions.toFixed(1)}</div>
                    </div>
                    <div className="grid grid-cols-4 py-2.5 items-center">
                      <span className="font-semibold text-teal-500">Trees ({numTrees})</span>
                      <span>{numTrees} trees</span>
                      <span>-0.4</span>
                      <div className="text-right font-bold text-teal-500">-{treeOffsetTotal.toFixed(1)}</div>
                    </div>
                  </div>
                </div>

                {/* Bottom Impact Banners with Images */}
                <div className="space-y-4 pt-2">
                  <div className={`rounded-2xl border overflow-hidden shadow-sm ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'}`}>
                    <div className="h-32 bg-cover bg-center relative" style={{ backgroundImage: `url('https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=600&q=80')` }}>
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 to-transparent" />
                    </div>
                    <div className="p-4">
                      <h4 className={`text-sm font-bold mb-1 ${darkMode ? 'text-white' : 'text-slate-900'}`}>Public Transit Impact</h4>
                      <p className="text-xs text-slate-400">Taking the campus bus emits only 0.1 kg CO₂e/km—half that of driving solo.</p>
                    </div>
                  </div>

                  <div className={`rounded-2xl border overflow-hidden shadow-sm ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'}`}>
                    <div className="h-32 bg-cover bg-center relative" style={{ backgroundImage: `url('https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=600&q=80')` }}>
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 to-transparent" />
                    </div>
                    <div className="p-4">
                      <h4 className={`text-sm font-bold mb-1 ${darkMode ? 'text-white' : 'text-slate-900'}`}>Campus Reforestation</h4>
                      <p className="text-xs text-slate-400">Planting trees directly offsets household vehicle emissions and purifies campus air.</p>
                    </div>
                  </div>
                </div>

              </div>

            </div>

          </div>
        )}

        {/* --- RESULTS TAB --- */}
        {activeTab === 'results' && (
          <div className="space-y-8">
            <div className="flex items-center justify-between pb-6 border-b">
              <div>
                <h2 className={`text-2xl font-bold ${darkMode ? 'text-white' : 'text-slate-950'}`}>Results & AI Sustainability Advisor</h2>
                <p className={`text-sm ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Review your footprint analysis and Gemini AI recommendations.</p>
              </div>
              <button 
                onClick={fetchAiInsights}
                disabled={loadingAi}
                className="px-5 py-2.5 bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-500 hover:to-cyan-500 text-white font-semibold rounded-xl shadow-md transition-all flex items-center space-x-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>{loadingAi ? 'Analyzing...' : 'Generate AI Insights'}</span>
              </button>
            </div>

            {aiInsight && (
              <div className={`p-6 rounded-3xl border shadow-xl ${darkMode ? 'bg-slate-900 border-teal-500/30' : 'bg-teal-50 border-teal-200'}`}>
                <div className="flex items-start space-x-3">
                  <Sparkles className="w-6 h-6 text-teal-500 flex-shrink-0 mt-1" />
                  <div>
                    <h3 className={`text-base font-bold mb-2 ${darkMode ? 'text-white' : 'text-slate-900'}`}>Gemini AI Campus Advisor</h3>
                    <p className={`text-sm leading-relaxed whitespace-pre-line ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>{aiInsight}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* --- COMPARE SCENARIOS TAB --- */}
        {activeTab === 'compare' && (
          <div className="space-y-8">
            <div className="pb-6 border-b">
              <h2 className={`text-2xl font-bold ${darkMode ? 'text-white' : 'text-slate-950'}`}>Compare Scenarios</h2>
              <p className={`text-sm ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Side-by-side comparison of your saved weekly scenarios.</p>
            </div>

            {scenarios.length === 0 ? (
              <div className={`p-12 text-center rounded-3xl border ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                <p className={`text-sm ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>No saved scenarios found. Save your current calculator state first!</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {scenarios.map(sc => (
                  <div key={sc.id} className={`p-6 rounded-3xl border shadow-sm ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                    <h3 className={`text-lg font-bold mb-1 ${darkMode ? 'text-white' : 'text-slate-950'}`}>{sc.label}</h3>
                    <p className="text-xs text-emerald-600 font-semibold mb-4">{sc.week}</p>
                    <ul className="space-y-2 text-xs">
                      {sc.activities.map((act, i) => (
                        <li key={i} className="flex justify-between py-1 border-b border-slate-700/20">
                          <span className={darkMode ? 'text-slate-300' : 'text-slate-700'}>{act.subType} ({act.amount} {act.unit})</span>
                          <span className="font-bold text-emerald-600">{Number(act.totalKgCo2e || 0).toFixed(2)} kg</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* --- METHODOLOGY TAB --- */}
        {activeTab === 'methodology' && (
          <div className="space-y-8">
            <div className="pb-6 border-b">
              <h2 className={`text-2xl font-bold ${darkMode ? 'text-white' : 'text-slate-950'}`}>Methodology & Factors</h2>
              <p className={`text-sm ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Transparent greenhouse gas conversion standards.</p>
            </div>

            <div className={`p-6 rounded-3xl border shadow-sm ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
              <h3 className={`text-lg font-bold mb-3 ${darkMode ? 'text-white' : 'text-slate-950'}`}>Standard Conversion Factors</h3>
              <p className={`text-sm mb-4 ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                Formula: <code className="bg-emerald-500/20 text-emerald-600 px-2 py-1 rounded">Total kg CO2e = Amount × kg CO2e per unit</code>
              </p>
              <ul className="space-y-2 text-sm">
                <li>Car Travel: <strong>0.20 kg CO2e / km</strong> (per car)</li>
                <li>Electricity: <strong>0.45 kg CO2e / kWh</strong> (per household member)</li>
                <li>Tree Offset: <strong>-0.40 kg CO2e / week</strong> (per tree planted)</li>
              </ul>
            </div>
          </div>
        )}

        {/* --- DEPLOYMENT & GUIDE TAB --- */}
        {activeTab === 'deployment' && (
          <div className="space-y-8">
            <div className="pb-6 border-b">
              <h2 className={`text-2xl font-bold ${darkMode ? 'text-white' : 'text-slate-950'}`}>Deployment & Project Guide</h2>
              <p className={`text-sm ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Production deployment instructions and test results.</p>
            </div>
          </div>
        )}

      </main>

      {/* Auth Modal */}
      {showAuthModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className={`border rounded-3xl p-8 max-w-md w-full shadow-2xl relative ${darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'}`}>
            <button onClick={() => setShowAuthModal(false)} className="absolute top-6 right-6 text-slate-400 hover:text-white">✕</button>
            <h3 className="text-2xl font-bold mb-2">Welcome to EcoTrack</h3>
            <p className="text-xs text-slate-400 mb-6">Cloud authenticated secure session</p>

            {authError && (
              <div className="mb-4 p-3 bg-red-500/20 border border-red-500 text-red-400 text-xs rounded-xl">{authError}</div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              {authMode === 'register' && (
                <div>
                  <label className="block text-xs font-medium mb-1">Full Name</label>
                  <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Student Name" className="w-full px-4 py-2.5 rounded-xl border text-sm bg-slate-950 border-slate-800 text-white" />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium mb-1">Email</label>
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="student@university.edu" className="w-full px-4 py-2.5 rounded-xl border text-sm bg-slate-950 border-slate-800 text-white" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Password</label>
                <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="w-full px-4 py-2.5 rounded-xl border text-sm bg-slate-950 border-slate-800 text-white" />
              </div>
              <button type="submit" className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl">
                {authMode === 'login' ? 'Sign In' : 'Register Account'}
              </button>
              <div className="text-center pt-2">
                <button type="button" onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')} className="text-xs text-emerald-500 hover:underline">
                  {authMode === 'login' ? "Don't have an account? Sign up" : "Already have an account? Sign in"}
                </button>
              </div>
              <div className="pt-2 text-center">
                <button type="button" onClick={handleDemoLogin} className="text-xs text-slate-400 underline">Quick Demo Login</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className={`border-t py-6 text-center text-xs ${darkMode ? 'bg-slate-900 border-slate-800 text-slate-400' : 'bg-white border-slate-200 text-slate-600'}`}>
        <p>© 2026 EcoTrack Campus Carbon Footprint Calculator. All rights reserved.</p>
      </footer>

    </div>
  );
}
