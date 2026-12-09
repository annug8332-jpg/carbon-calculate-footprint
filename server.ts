/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express, { Request, Response, NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import path from 'path';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const app = express();
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET || 'ecotrack_super_secret_jwt_key_2026';
const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI || '';

// Initialize Gemini AI client if API key is present
const geminiApiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
const ai = geminiApiKey ? new GoogleGenAI({ apiKey: geminiApiKey }) : null;

// --- Mongoose Models or In-Memory Fallback ---
let isConnectedToMongo = false;

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, default: 'student' },
  createdAt: { type: Date, default: Date.now }
});

const scenarioSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  label: { type: String, required: true },
  week: { type: String, required: true },
  isBaseline: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

const activitySchema = new mongoose.Schema({
  scenarioId: { type: String, required: true },
  type: { type: String, required: true }, // transport, energy, food, waste
  subType: { type: String, required: true }, // e.g., car, electricity, meat, plastic
  amount: { type: Number, required: true }, // e.g. 10 (km or kWh)
  unit: { type: String, required: true }, // km, kWh, kg, meals
  kgCo2ePerUnit: { type: Number, required: true }, // e.g. 0.1
  totalKgCo2e: { type: Number, required: true } // calculated
});

const factorSchema = new mongoose.Schema({
  type: { type: String, required: true },
  subType: { type: String, required: true },
  kgCo2ePerUnit: { type: Number, required: true },
  unit: { type: String, required: true },
  source: { type: String, required: true },
  version: { type: String, default: '1.0' }
});

const User = mongoose.models.User || mongoose.model('User', userSchema);
const Scenario = mongoose.models.Scenario || mongoose.model('Scenario', scenarioSchema);
const Activity = mongoose.models.Activity || mongoose.model('Activity', activitySchema);
const Factor = mongoose.models.Factor || mongoose.model('Factor', factorSchema);

// In-memory fallback stores if MongoDB is not connected
const memoryStore = {
  users: [] as any[],
  scenarios: [] as any[],
  activities: [] as any[],
  factors: [
    { id: 'f1', type: 'transport', subType: 'Car (Gasoline)', kgCo2ePerUnit: 0.19, unit: 'km', source: 'DEFRA 2024', version: '2.1' },
    { id: 'f2', type: 'transport', subType: 'Electric Car', kgCo2ePerUnit: 0.05, unit: 'km', source: 'IEA Global Average', version: '1.8' },
    { id: 'f3', type: 'transport', subType: 'Campus Shuttle / Bus', kgCo2ePerUnit: 0.08, unit: 'km', source: 'Transit Authority', version: '2.0' },
    { id: 'f4', type: 'transport', subType: 'Walking / Biking', kgCo2ePerUnit: 0.00, unit: 'km', source: 'Zero Emission Standard', version: '1.0' },
    { id: 'f5', type: 'energy', subType: 'Electricity (Grid)', kgCo2ePerUnit: 0.45, unit: 'kWh', source: 'EPA Emissions Grid', version: '3.0' },
    { id: 'f6', type: 'energy', subType: 'Campus Dorm Heating', kgCo2ePerUnit: 0.20, unit: 'kWh', source: 'University Facilities', version: '2.2' },
    { id: 'f7', type: 'food', subType: 'High Meat Meal', kgCo2ePerUnit: 3.30, unit: 'meal', source: 'Oxford Food Index', version: '1.5' },
    { id: 'f8', type: 'food', subType: 'Vegetarian Meal', kgCo2ePerUnit: 1.20, unit: 'meal', source: 'Oxford Food Index', version: '1.5' },
    { id: 'f9', type: 'food', subType: 'Vegan Meal', kgCo2ePerUnit: 0.70, unit: 'meal', source: 'Oxford Food Index', version: '1.5' },
    { id: 'f10', type: 'waste', subType: 'General Landfill Waste', kgCo2ePerUnit: 1.50, unit: 'kg', source: 'EPA Waste Model', version: '2.0' },
    { id: 'f11', type: 'waste', subType: 'Recycled Waste', kgCo2ePerUnit: 0.20, unit: 'kg', source: 'EPA Waste Model', version: '2.0' },
  ] as any[]
};

// Connect to MongoDB if MONGODB_URI is provided
async function connectDB() {
  if (!MONGODB_URI) {
    console.log('ℹ️ MONGODB_URI not provided. Using high-performance in-memory fallback storage.');
    return;
  }
  try {
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    isConnectedToMongo = true;
    console.log('Connected to MongoDB successfully!');
    await seedDefaultFactors();
  } catch (err) {
    console.warn('⚠️ MongoDB connection failed. Falling back to in-memory store:', err);
    isConnectedToMongo = false;
  }
}

async function seedDefaultFactors() {
  try {
    const count = await Factor.countDocuments();
    if (count === 0) {
      await Factor.insertMany(memoryStore.factors);
      console.log('Seeded default emission factors into MongoDB.');
    }
  } catch (e) {
    console.error('Error seeding factors:', e);
  }
}

connectDB();

// --- Auth Middleware ---
interface AuthRequest extends Request {
  user?: { userId: string; email: string; role: string };
}

function authenticateToken(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }
  jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
    if (err) return res.status(403).json({ error: 'Invalid or expired token' });
    req.user = user;
    next();
  });
}

// --- API Routes ---

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', mongoConnected: isConnectedToMongo, timestamp: new Date().toISOString() });
});

// Auth: Register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    if (isConnectedToMongo) {
      const existing = await User.findOne({ email });
      if (existing) return res.status(400).json({ error: 'Email already registered' });
      const hashedPassword = await bcrypt.hash(password, 10);
      const newUser = await User.create({ name, email, password: hashedPassword });
      const token = jwt.sign({ userId: newUser._id.toString(), email: newUser.email, role: newUser.role }, JWT_SECRET, { expiresIn: '7d' });
      return res.json({ token, user: { id: newUser._id, name: newUser.name, email: newUser.email, role: newUser.role } });
    } else {
      const existing = memoryStore.users.find(u => u.email === email);
      if (existing) return res.status(400).json({ error: 'Email already registered' });
      const hashedPassword = await bcrypt.hash(password, 10);
      const newUser = { id: 'usr_' + Date.now(), name, email, password: hashedPassword, role: 'student', createdAt: new Date() };
      memoryStore.users.push(newUser);
      const token = jwt.sign({ userId: newUser.id, email: newUser.email, role: newUser.role }, JWT_SECRET, { expiresIn: '7d' });
      return res.json({ token, user: { id: newUser.id, name: newUser.name, email: newUser.email, role: newUser.role } });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Registration failed' });
  }
});

// Auth: Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    let user: any = null;
    if (isConnectedToMongo) {
      user = await User.findOne({ email });
    } else {
      user = memoryStore.users.find(u => u.email === email);
    }

    if (!user) return res.status(400).json({ error: 'Invalid email or password' });

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) return res.status(400).json({ error: 'Invalid email or password' });

    const userId = user._id ? user._id.toString() : user.id;
    const token = jwt.sign({ userId, email: user.email, role: user.role || 'student' }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: userId, name: user.name, email: user.email, role: user.role || 'student' } });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Login failed' });
  }
});

// Auth: Me
app.get('/api/auth/me', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const userId = req.user?.userId;
    if (isConnectedToMongo) {
      const user = await User.findById(userId).select('-password');
      if (!user) return res.status(404).json({ error: 'User not found' });
      return res.json({ user: { id: user._id, name: user.name, email: user.email, role: user.role } });
    } else {
      const user = memoryStore.users.find(u => u.id === userId);
      if (!user) return res.status(404).json({ error: 'User not found' });
      return res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Factors: Get all factors
app.get('/api/factors', async (req, res) => {
  try {
    if (isConnectedToMongo) {
      const factors = await Factor.find();
      return res.json(factors);
    }
    res.json(memoryStore.factors);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Scenarios: Get user scenarios & activities
app.get('/api/scenarios', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const userId = req.user?.userId;
    if (isConnectedToMongo) {
      const scenarios = await Scenario.find({ userId }).sort({ createdAt: -1 });
      const scenarioIds = scenarios.map(s => s._id.toString());
      const activities = await Activity.find({ scenarioId: { $in: scenarioIds } });
      const result = scenarios.map(s => ({
        ...s.toObject(),
        id: s._id.toString(),
        activities: activities.filter(a => a.scenarioId === s._id.toString()).map(a => ({ ...a.toObject(), id: a._id.toString() }))
      }));
      return res.json(result);
    } else {
      const scenarios = memoryStore.scenarios.filter(s => s.userId === userId);
      const result = scenarios.map(s => ({
        ...s,
        activities: memoryStore.activities.filter(a => a.scenarioId === s.id)
      }));
      return res.json(result);
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Scenarios: Create scenario with activities
app.post('/api/scenarios', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const userId = req.user?.userId;
    const { label, week, isBaseline, activities } = req.body;
    if (!label || !week) {
      return res.status(400).json({ error: 'Label and week are required' });
    }

    if (isConnectedToMongo) {
      const newScenario = await Scenario.create({ userId, label, week, isBaseline: !!isBaseline });
      const scenarioId = newScenario._id.toString();
      const createdActivities = [];
      if (Array.isArray(activities)) {
        for (const act of activities) {
          const createdAct = await Activity.create({
            scenarioId,
            type: act.type,
            subType: act.subType,
            amount: Number(act.amount),
            unit: act.unit,
            kgCo2ePerUnit: Number(act.kgCo2ePerUnit),
            totalKgCo2e: Number(act.amount) * Number(act.kgCo2ePerUnit)
          });
          createdActivities.push({ ...createdAct.toObject(), id: createdAct._id.toString() });
        }
      }
      return res.json({ ...newScenario.toObject(), id: scenarioId, activities: createdActivities });
    } else {
      const scenarioId = 'scn_' + Date.now();
      const newScenario = { id: scenarioId, userId, label, week, isBaseline: !!isBaseline, createdAt: new Date() };
      memoryStore.scenarios.push(newScenario);
      const createdActivities = [];
      if (Array.isArray(activities)) {
        for (const act of activities) {
          const createdAct = {
            id: 'act_' + Math.random().toString(36).substring(2, 9),
            scenarioId,
            type: act.type,
            subType: act.subType,
            amount: Number(act.amount),
            unit: act.unit,
            kgCo2ePerUnit: Number(act.kgCo2ePerUnit),
            totalKgCo2e: Number(act.amount) * Number(act.kgCo2ePerUnit)
          };
          memoryStore.activities.push(createdAct);
          createdActivities.push(createdAct);
        }
      }
      return res.json({ ...newScenario, activities: createdActivities });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Scenarios: Delete scenario
app.delete('/api/scenarios/:id', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    if (isConnectedToMongo) {
      await Scenario.findByIdAndDelete(id);
      await Activity.deleteMany({ scenarioId: id });
    } else {
      memoryStore.scenarios = memoryStore.scenarios.filter(s => s.id !== id);
      memoryStore.activities = memoryStore.activities.filter(a => a.scenarioId !== id);
    }
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// AI Insights Endpoint using Gemini API
app.post('/api/ai-insights', authenticateToken, async (req: AuthRequest, res) => {
  const { activities, totalEmissions, scenarioLabel } = req.body || {};
  try {
    if (!ai) {
      return res.json({
        insight: `Based on your total weekly emissions of ${totalEmissions || 0} kg CO2e for "${scenarioLabel || 'Current Scenario'}", switching your transport from gasoline car to campus shuttle or biking can reduce your footprint by up to 45%. Campus recycling and reducing meat consumption by 2 meals a week will also achieve significant campus eco-targets.`
      });
    }

    const prompt = `You are an expert campus sustainability advisor and carbon accountant. Analyze the following student carbon footprint data and provide 3 concrete, personalized, actionable reduction recommendations in Markdown format with professional tone:
Scenario Label: ${scenarioLabel || 'Weekly Eco-Log'}
Total Emissions: ${totalEmissions || 0} kg CO2e
Activities Breakdown: ${JSON.stringify(activities || [])}

Provide clear bullet points on how to lower this emission level in campus life.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    res.json({ insight: response.text || 'Keep up the sustainable habits on campus!' });
  } catch (err: any) {
    console.error('Gemini AI error:', err);
    res.json({
      insight: `AI Assistant recommendation: Your carbon footprint of ${totalEmissions || 0} kg CO2e can be optimized by replacing car commutes with public transit, opting for plant-based campus dining options, and minimizing single-use plastics.`
    });
  }
});

// --- Vite Middleware Integration in Dev / Static serving in Prod ---
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`EcoTrack server running on port ${PORT}`);
  });
}

startServer();
