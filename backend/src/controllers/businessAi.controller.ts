import { Response } from 'express';
import Groq from 'groq-sdk';
import mongoose from 'mongoose';
import { AuthRequest } from '../middleware/auth.middleware';
import Order from '../models/Order';
import Dish from '../models/Dish';
import Customer from '../models/Customer';
import Wastage from '../models/Wastage';
import User from '../models/User';

const getGroqClient = () => {
  if (!process.env.GROQ_API_KEY) return null;
  return new Groq({ apiKey: process.env.GROQ_API_KEY });
};

export const chatWithBusinessAi = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { message, history = [], lang = 'en' } = req.body;
    const userId = req.user?.userId;

    if (!message || typeof message !== 'string') {
      res.status(400).json({ error: 'Message is required' });
      return;
    }

    if (!userId) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const groq = getGroqClient();
    if (!groq) {
      res.status(200).json({ 
        reply: "Groq API key is not configured on the server. Please check your GROQ_API_KEY environment variable." 
      });
      return;
    }

    const userObjectId = new mongoose.Types.ObjectId(userId);

    // 1. Determine user and any connected branch outlet accounts
    const currentUser = await User.findById(userObjectId).select('name shopName email role isLocation ownerId');
    const targetOwnerId = currentUser?.ownerId || userObjectId;

    // Accounts under this restaurant ecosystem (owner + branch outlets)
    const allConnectedUsers = await User.find({
      $or: [
        { _id: targetOwnerId },
        { ownerId: targetOwnerId }
      ]
    }).select('_id name shopName');

    const accountIds = allConnectedUsers.map(u => u._id);

    // 2. Fetch Live Restaurant Metrics
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);

    // Aggregate Orders Data
    const [
      allTimeOrdersSummary,
      todayOrdersSummary,
      thisMonthOrdersSummary,
      lastMonthOrdersSummary,
      topDishesRaw,
      customerCount,
      wastageSummary,
      dishesList
    ] = await Promise.all([
      // All-time sales
      Order.aggregate([
        { $match: { userId: { $in: accountIds } } },
        { $group: { _id: null, totalSales: { $sum: '$totalRevenue' }, totalProfit: { $sum: '$totalProfit' }, totalOrders: { $sum: 1 } } }
      ]),
      // Today sales
      Order.aggregate([
        { $match: { userId: { $in: accountIds }, createdAt: { $gte: startOfToday } } },
        { $group: { _id: null, totalSales: { $sum: '$totalRevenue' }, totalProfit: { $sum: '$totalProfit' }, totalOrders: { $sum: 1 } } }
      ]),
      // This month sales
      Order.aggregate([
        { $match: { userId: { $in: accountIds }, createdAt: { $gte: startOfThisMonth } } },
        { $group: { _id: null, totalSales: { $sum: '$totalRevenue' }, totalProfit: { $sum: '$totalProfit' }, totalOrders: { $sum: 1 } } }
      ]),
      // Last month sales
      Order.aggregate([
        { $match: { userId: { $in: accountIds }, createdAt: { $gte: startOfLastMonth, $lte: endOfLastMonth } } },
        { $group: { _id: null, totalSales: { $sum: '$totalRevenue' }, totalProfit: { $sum: '$totalProfit' }, totalOrders: { $sum: 1 } } }
      ]),
      // Top selling dishes
      Order.aggregate([
        { $match: { userId: { $in: accountIds } } },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.dishId',
            totalQuantity: { $sum: '$items.quantity' },
            totalRevenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } }
          }
        },
        { $sort: { totalQuantity: -1 } },
        { $limit: 8 },
        {
          $lookup: {
            from: 'dishes',
            localField: '_id',
            foreignField: '_id',
            as: 'dishDetails'
          }
        },
        { $unwind: { path: '$dishDetails', preserveNullAndEmptyArrays: true } }
      ]),
      // Customer Count
      Customer.countDocuments({ userId: { $in: accountIds } }),
      // Wastage Loss
      Wastage.aggregate([
        { $match: { userId: { $in: accountIds } } },
        { $group: { _id: null, totalLoss: { $sum: '$costLost' }, count: { $sum: 1 } } }
      ]),
      // Active Dishes
      Dish.find({ userId: { $in: accountIds } }).select('name price category').limit(25)
    ]);

    const allTimeSales = allTimeOrdersSummary[0]?.totalSales || 0;
    const allTimeOrders = allTimeOrdersSummary[0]?.totalOrders || 0;
    const allTimeProfit = allTimeOrdersSummary[0]?.totalProfit || 0;

    const todaySales = todayOrdersSummary[0]?.totalSales || 0;
    const todayOrders = todayOrdersSummary[0]?.totalOrders || 0;
    const todayProfit = todayOrdersSummary[0]?.totalProfit || 0;

    const thisMonthSales = thisMonthOrdersSummary[0]?.totalSales || 0;
    const thisMonthOrders = thisMonthOrdersSummary[0]?.totalOrders || 0;
    const thisMonthProfit = thisMonthOrdersSummary[0]?.totalProfit || 0;

    const lastMonthSales = lastMonthOrdersSummary[0]?.totalSales || 0;
    const lastMonthOrders = lastMonthOrdersSummary[0]?.totalOrders || 0;
    const lastMonthProfit = lastMonthOrdersSummary[0]?.totalProfit || 0;

    const totalWastageLoss = wastageSummary[0]?.totalLoss || 0;

    const topDishesFormatted = topDishesRaw.map(d => ({
      name: d.dishDetails?.name || 'Unknown Dish',
      quantitySold: d.totalQuantity,
      revenueGenerated: d.totalRevenue
    }));

    const connectedOutletsFormatted = allConnectedUsers.map(u => ({
      name: u.shopName || u.name,
      id: u._id.toString()
    }));

    // Build Live Restaurant Context for Groq
    const liveBusinessData = {
      restaurantName: currentUser?.shopName || currentUser?.name || 'Restaurant',
      totalCustomers: customerCount,
      connectedBranchesCount: allConnectedUsers.length,
      connectedBranches: connectedOutletsFormatted,
      sales: {
        today: { revenue: `₹${todaySales.toFixed(2)}`, orders: todayOrders, profit: `₹${todayProfit.toFixed(2)}` },
        thisMonth: { revenue: `₹${thisMonthSales.toFixed(2)}`, orders: thisMonthOrders, profit: `₹${thisMonthProfit.toFixed(2)}` },
        lastMonth: { revenue: `₹${lastMonthSales.toFixed(2)}`, orders: lastMonthOrders, profit: `₹${lastMonthProfit.toFixed(2)}` },
        allTime: { revenue: `₹${allTimeSales.toFixed(2)}`, orders: allTimeOrders, profit: `₹${allTimeProfit.toFixed(2)}` }
      },
      wastageRecorded: `₹${totalWastageLoss.toFixed(2)}`,
      topSellingDishes: topDishesFormatted,
      sampleMenuDishes: dishesList.map(d => `${d.name} (₹${d.price}, ${d.category})`)
    };

    const systemPrompt = `You are KYROZ+ Business AI (Premium AI Consultant), an expert financial and restaurant intelligence consultant for ${liveBusinessData.restaurantName}.
You have direct, real-time access to the owner's live restaurant database, POS sales, dish popularity, customers, connected outlet stores, and wastage records.

Here is the LIVE RESTAURANT DATA right now:
${JSON.stringify(liveBusinessData, null, 2)}

STRICT COMMUNICATION RULES:
1. DIRECT & CONCISE: Answer the user's specific question directly in 2 to 4 short, crisp sentences. Do NOT give long generic marketing essays, lengthy bullet lists, or repetitive background lecturing unless the user specifically asks for deep strategies.
2. ACCURATE NUMBERS & CLEAN CURRENCY: Always report exact figures from the data. When stating money in text, write "₹988" or "988 rupees" (do NOT write awkward formats like "9 Rs. 88" or decimals when the amount is whole).
3. NATURAL SPEAKING TONE: Speak cleanly, professionally, and warmly in Hindi or English (matching user language). Keep the response punchy so speech synthesis reads smoothly without getting bogged down in unnecessary text.
4. ACTIONABLE CLOSING: Conclude with at most one concise, high-impact business suggestion.`;

    // Format message history for Groq
    const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
      { role: 'system', content: systemPrompt }
    ];

    if (Array.isArray(history)) {
      for (const h of history.slice(-6)) {
        if (h.role === 'user' || h.role === 'kosa' || h.role === 'assistant') {
          messages.push({
            role: h.role === 'kosa' ? 'assistant' : (h.role as 'user' | 'assistant'),
            content: String(h.content || '')
          });
        }
      }
    }

    messages.push({ role: 'user', content: message });

    // Call Groq AI model with fallback
    let reply = '';
    const preferredModels = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b'];
    
    for (const modelName of preferredModels) {
      try {
        const completion = await groq.chat.completions.create({
          model: modelName,
          messages,
          temperature: 0.5,
          max_tokens: 800
        });
        reply = completion.choices[0]?.message?.content || '';
        if (reply) break;
      } catch (err: any) {
        console.warn(`[BUSINESS AI] Model ${modelName} failed: ${err.message}. Trying next model...`);
      }
    }

    if (!reply) {
      reply = 'I am currently analyzing your restaurant figures. Please re-send your query.';
    }

    // Generate smart context-relevant suggestions
    const suggestions = [
      'Show my top selling dishes',
      'How much sales today?',
      'What is our total customer base?',
      'Any recommendations to improve profit margin?'
    ];

    res.status(200).json({
      reply,
      suggestions,
      detectedLang: lang
    });

  } catch (error: any) {
    console.error('❌ [BUSINESS AI ERROR]:', error);
    res.status(500).json({ 
      error: 'Failed to communicate with Business AI.', 
      details: error.message 
    });
  }
};
