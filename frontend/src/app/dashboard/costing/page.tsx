'use client';

import React, { useState, useEffect } from 'react';
import { 
  Calculator, 
  TrendingUp, 
  DollarSign, 
  PieChart,
  ArrowUpRight,
  ArrowDownRight,
  Sparkles,
  Save,
  CheckCircle,
  AlertTriangle,
  Loader2,
  Lock,
  Edit2,
  FileJson,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { API_URL } from '@/lib/api';
import CustomDropdown from '@/components/ui/CustomDropdown';

interface DishOption {
  label: string;
  value: string;
  price: number;
  category?: string;
}

interface IngredientCostDetail {
  itemModel: 'RawMaterial' | 'SemiFinishedGood' | 'Packaging' | 'PortionMaster' | 'PreparationMaster';
  itemId: string;
  name: string;
  quantity: number;
  unit: string;
  rateUnit: string;
  purchasePrice: number;
  unitCost: number;
  totalCost: number;
  isSubIngredient?: boolean;
  parentSfgName?: string;
  conversionFactor?: number;
}

interface CostingData {
  dishId: string;
  dishName: string;
  totalFoodCost: number;
  ingredientsCostDetails: IngredientCostDetail[];
  suggestedPricing: {
    minimumSellingPrice: number;
    maximumSellingPrice: number;
  };
  currentPrice: number;
  packagingLogic?: {
    dineIn: any[];
    takeaway: any[];
    delivery: any[];
  };
}

const noSpinnerStyle = `
  input::-webkit-outer-spin-button,
  input::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }
  input[type=number] {
    -moz-appearance: textfield;
  }
`;

export default function CostingMaster() {
  const [dishes, setDishes] = useState<DishOption[]>([]);
  const [selectedDishId, setSelectedDishId] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [costingData, setCostingData] = useState<CostingData | null>(null);
  
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingDishes, setLoadingDishes] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [successMessage, setSuccessMessage] = useState<string>('');

  const [editingPrices, setEditingPrices] = useState<Record<string, number | string>>({});
  const [savingIngredientId, setSavingIngredientId] = useState<string>('');
  const [sellingPriceInput, setSellingPriceInput] = useState<number | ''>('');
  const [savingSellingPrice, setSavingSellingPrice] = useState<boolean>(false);
  const [businessType, setBusinessType] = useState<string>('Casual Dining');

  // New states for Recipe Builder
  const [availableIngredients, setAvailableIngredients] = useState<any[]>([]);
  const [showAddIngredientModal, setShowAddIngredientModal] = useState(false);
  const [newRawMaterial, setNewRawMaterial] = useState({
    name: '',
    consumptionUnit: '',
    purchaseUnit: '',
    costPerPurchaseUnit: '',
    conversionFactor: 1
  });
  const [savingRawMaterial, setSavingRawMaterial] = useState(false);
  const [savingRecipe, setSavingRecipe] = useState(false);

  const [globalMasterCosting, setGlobalMasterCosting] = useState<any>(null);
  const [showMasterModal, setShowMasterModal] = useState(false);

  // Fetch global master costing
  useEffect(() => {
    fetch(`${API_URL}/api/admin/settings/costing_master`)
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data) {
          setGlobalMasterCosting(data);
        }
      })
      .catch(err => console.error('Failed to load global costing master:', err));
  }, []);

  // Group dishes by category for the template selector
  const ALLOWED_CATEGORIES = ['Cafe', 'Chinese', 'Biryani', 'Mandi', 'South Indian', 'Indian Curry', 'Tandoor'];
  const groupedDishes = dishes.reduce((acc, dish: any) => {
    let cat = dish.category;
    if (!ALLOWED_CATEGORIES.includes(cat)) {
      cat = 'Other';
    }
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(dish);
    return acc;
  }, {} as Record<string, DishOption[]>);

  
  // Fetch Inventory
  const fetchInventory = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/inventory`, { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) {
        const data = await res.json();
        const mappedRM = (data.rawMaterials || []).map((rm: any) => ({ ...rm, model: 'RawMaterial' }));
        const mappedSFG = (data.semiFinishedGoods || []).map((sfg: any) => ({ ...sfg, model: 'SemiFinishedGood' }));
        const mappedPkg = (data.packaging || []).map((pkg: any) => ({ ...pkg, model: 'Packaging' }));
        setAvailableIngredients([...mappedRM, ...mappedSFG, ...mappedPkg]);
      }
    } catch (err) {
      console.error('Failed to load inventory', err);
    }
  };

  useEffect(() => {
    fetchInventory();
  }, []);

  // Fetch Dishes on load
  useEffect(() => {
    const fetchDishes = async () => {
      setLoadingDishes(true);
      setError('');
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(`${API_URL}/api/dishes?withRecipesOnly=true`, {
          headers: {
            'Authorization': `Bearer ${token}`
          },
          cache: 'no-store'
        });
        if (!res.ok) throw new Error('Failed to fetch dishes');
        const data = await res.json();
        const formatted = data.map((d: any) => ({
          label: d.name,
          value: d._id,
          price: d.price,
          category: d.category || 'Uncategorized'
        }));
        setDishes(formatted);
        if (formatted.length > 0) {
          setSelectedDishId(formatted[0].value);
        }
      } catch (err: any) {
        setError(err.message || 'Failed to fetch dishes');
      } finally {
        setLoadingDishes(false);
      }
    };
    fetchDishes();
  }, []);

  const handleDeleteDish = async () => {
    if (!selectedDishId) return;
    if (!window.confirm("Are you sure you want to permanently delete this dish and its recipe?")) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/dishes/${selectedDishId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Failed to delete dish');
      }
      setSuccessMessage('Dish deleted successfully!');
      setTimeout(() => setSuccessMessage(''), 3000);
      
      const newDishes = dishes.filter(d => d.value !== selectedDishId);
      setDishes(newDishes);
      if (newDishes.length > 0) {
        setSelectedDishId(newDishes[0].value);
      } else {
        setSelectedDishId('');
        setLocalIngredients([]);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to delete dish');
    }
  };

  const handleDeleteRecipe = async () => {
    if (!selectedDishId) return;
    if (!window.confirm("Are you sure you want to delete the costing logic (recipe) for this dish? The dish itself will not be deleted.")) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/costing/recipe/${selectedDishId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Failed to delete recipe');
      }
      setSuccessMessage('Costing logic deleted successfully!');
      setTimeout(() => setSuccessMessage(''), 3000);
      
      // Re-fetch costing data which should now be empty/0
      await fetchCosting(selectedDishId, false);
    } catch (err: any) {
      setError(err.message || 'Failed to delete recipe');
    }
  };

  const [localIngredients, setLocalIngredients] = useState<any[]>([]);

  // Fetch costing for selected dish
  const fetchCosting = async (dishId: string, silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/costing/dish/${dishId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        },
        cache: 'no-store'
      });
      if (!res.ok) throw new Error('Failed to calculate dish costing');
      const data = await res.json();
      setCostingData(data);
      setSellingPriceInput(data.currentPrice || '');
      setLocalIngredients(data.ingredientsCostDetails);
      
      // Initialize local input values for editing ingredient prices
      const initialPrices: Record<string, number> = {};
      data.ingredientsCostDetails.forEach((ing: any) => {
        let displayPrice = ing.purchasePrice;
        if (ing.rateUnit === 'gm' || ing.rateUnit === 'ml') {
          displayPrice = ing.purchasePrice * 1000;
        }
        initialPrices[ing.itemId] = displayPrice;
      });
      setEditingPrices(initialPrices);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch costing details');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedDishId) {
      fetchCosting(selectedDishId);
    }
  }, [selectedDishId]);

  const handlePriceChange = (itemId: string, val: string) => {
    if (val === '') {
      setEditingPrices(prev => ({ ...prev, [itemId]: '' }));
      return;
    }
    // Remove leading zeros before any digit
    const cleanVal = val.replace(/^0+(?=\d)/, '');
    setEditingPrices(prev => ({
      ...prev,
      [itemId]: cleanVal
    }));
  };

  const handleSaveIngredientPrice = async (itemId: string, itemModel: string) => {
    if (!itemId || itemId === 'undefined') {
      setError('Cannot update price for this ingredient because it is missing its ID in the database. Please delete this recipe and recreate it.');
      return;
    }
    setSavingIngredientId(itemId);
    setError('');
    setSuccessMessage('');
    try {
      const token = localStorage.getItem('token');
      
      // 1. Save Ingredient Price
      let newPrice = Number(editingPrices[itemId]);
      const ing = localIngredients.find(i => i.itemId === itemId);
      if (ing && (ing.rateUnit === 'gm' || ing.rateUnit === 'ml')) {
        newPrice = newPrice / 1000;
      }

      const resPrice = await fetch(`${API_URL}/api/costing/ingredient`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          itemModel,
          itemId,
          price: newPrice
        })
      });
      if (!resPrice.ok) {
        const errData = await resPrice.json();
        throw new Error(errData.error || 'Failed to update ingredient price');
      }

      // 2. Save Recipe Quantities (so row edits persist)
      if (selectedDishId) {
        const grouped: Record<string, any> = {};
        localIngredients.forEach(ingItem => {
          const pId = ingItem.parentId || selectedDishId;
          const pModel = ingItem.parentModel || 'Dish';
          const key = `${pModel}_${pId}`;
          if (!grouped[key]) {
            grouped[key] = { targetModel: pModel, targetId: pId, ingredients: [] };
          }
          grouped[key].ingredients.push({
            itemModel: ingItem.itemModel,
            itemId: ingItem.itemId,
            quantity: Number(ingItem.rawRecipeQuantity) || Number(ingItem.quantity) || 1,
            unit: ingItem.unit
          });
        });
        
        const bulkUpdates = Object.values(grouped);
        const resRecipe = await fetch(`${API_URL}/api/costing/recipe/bulk`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify({ bulkUpdates })
        });
        if (!resRecipe.ok) throw new Error('Failed to update recipe quantity');
      }
      
      // Re-fetch costing to update values silently
      if (selectedDishId) {
        await fetchCosting(selectedDishId, true);
      }
      setSuccessMessage('Ingredient and recipe updated successfully!');
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to update ingredient');
    } finally {
      setSavingIngredientId('');
    }
  };

  const handleSaveSellingPrice = async () => {
    if (!selectedDishId) return;
    setSavingSellingPrice(true);
    setError('');
    setSuccessMessage('');
    try {
      const token = localStorage.getItem('token');
      
      // We look up the selected dish details from our list
      const currentDishOpt = dishes.find(d => d.value === selectedDishId);
      if (!currentDishOpt) throw new Error('Selected dish not found');

      const res = await fetch(`${API_URL}/api/dishes/${selectedDishId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name: currentDishOpt.label,
          price: Number(sellingPriceInput)
        })
      });
      if (!res.ok) throw new Error('Failed to update selling price');
      
      // Update local dishes list
      setDishes(prev => prev.map(d => d.value === selectedDishId ? { ...d, price: Number(sellingPriceInput) } : d));
      
      // Re-fetch costing to synchronize silently
      await fetchCosting(selectedDishId, true);
      
      setSuccessMessage('Dish selling price updated successfully!');
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to update dish selling price');
    } finally {
      setSavingSellingPrice(false);
    }
  };

  // Compute cost per plate locally based on editingPrices and quantities
  const costPerPlate = localIngredients ? localIngredients.reduce((total, ing) => {
    // Top level ingredients only (sub-ingredients are bundled into their parent SFG cost)
    // The backend marks dish-level ingredients with isSubIngredient=true (because parent is Dish).
    // We only want to skip TRUE sub-ingredients (where parent is an SFG/Preparation/etc)
    // If parentModel is undefined, it's from the old backend API where dish-level items didn't have it, so we shouldn't skip them blindly.
    if (ing.isSubIngredient && ing.parentModel !== 'Dish' && ing.parentModel !== undefined) return total;
    
    // Get the current editing price for the display unit
    let currentPurchasePrice = editingPrices[ing.itemId] !== undefined 
      ? editingPrices[ing.itemId] 
      : (ing.rateUnit === 'gm' || ing.rateUnit === 'ml' ? ing.purchasePrice * 1000 : ing.purchasePrice);
    
    // Convert back to backend actual purchase price
    let actualPurchasePrice = currentPurchasePrice;
    if (ing.rateUnit === 'gm' || ing.rateUnit === 'ml') {
        actualPurchasePrice = currentPurchasePrice / 1000;
    }
    
    const factor = ing.conversionFactor || 1;
    let localUnitCost = actualPurchasePrice / factor;
    
    const qty = Number(ing.quantity) || 0;
    return total + (qty * localUnitCost);
  }, 0) : (costingData?.totalFoodCost || 0);
  
  // Psychological Rounding Logic
  const getPsychologicalPrice = (price: number) => {
    if (price <= 0) return 0;
    const endings = [49, 59, 69, 79, 89, 99, 119, 149, 179, 199, 249, 299, 349, 399, 499, 599, 699, 799, 999];
    const closest = endings.reduce((prev, curr) => Math.abs(curr - price) < Math.abs(prev - price) ? curr : prev);
    return closest;
  };

  const multiplier = businessType === 'Street Food / Kiosk' ? 2.5 : businessType === 'Fine Dining' ? 4.0 : 3.0;
  const rawSuggested = costPerPlate * multiplier;
  const suggestedPrice = getPsychologicalPrice(rawSuggested);
  const numericSellingPrice = Number(sellingPriceInput) || 0;
  const foodCostPercentage = numericSellingPrice > 0 ? (costPerPlate / numericSellingPrice) * 100 : 0;
  const profitMargin = numericSellingPrice - costPerPlate;

  const handleUpdateRecipe = async () => {
    if (!selectedDishId) return;
    setSavingRecipe(true);
    try {
      const token = localStorage.getItem('token');
      
      // Group ingredients by their parent recipe
      const grouped: Record<string, any> = {};
      
      localIngredients.forEach(ing => {
        // Skip ingredients that have no valid itemId to prevent crashing the backend
        if (!ing.itemId || ing.itemId === 'undefined') return;

        const pId = ing.parentId || selectedDishId;
        const pModel = ing.parentModel || 'Dish';
        const key = `${pModel}_${pId}`;
        
        if (!grouped[key]) {
          grouped[key] = {
            targetModel: pModel,
            targetId: pId,
            ingredients: []
          };
        }
        
        grouped[key].ingredients.push({
          itemModel: ing.itemModel,
          itemId: ing.itemId,
          quantity: Number(ing.rawRecipeQuantity) || Number(ing.quantity) || 1,
          unit: ing.unit
        });
      });
      
      const bulkUpdates = Object.values(grouped);
      
      const res = await fetch(`${API_URL}/api/costing/recipe/bulk`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ bulkUpdates })
      });
      
      if (!res.ok) throw new Error('Failed to save recipe');
      await fetchCosting(selectedDishId, true);
      setSuccessMessage('Recipe saved successfully!');
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to save recipe');
    } finally {
      setSavingRecipe(false);
    }
  };

  const handleAddExistingIngredient = (item: any) => {
    if (!localIngredients) return;
    if (localIngredients.some(i => i.itemId === item._id && !i.isSubIngredient)) {
      alert('Ingredient already in recipe');
      return;
    }
    
    const newIngredient = {
      itemModel: item.model,
      itemId: item._id,
      name: item.name,
      quantity: 1,
      rawRecipeQuantity: 1,
      parentYieldRatio: 1,
      unit: item.consumptionUnit || item.yieldUnit || item.unit,
      rateUnit: item.purchaseUnit || item.yieldUnit || item.unit,
      purchasePrice: item.costPerPurchaseUnit || item.costPerUnit || 0,
      unitCost: item.costPerPurchaseUnit || item.costPerUnit || 0,
      totalCost: item.costPerPurchaseUnit || item.costPerUnit || 0,
      isSubIngredient: false
    };
    setLocalIngredients(prev => [...prev, newIngredient]);
  };

  const handleRemoveIngredient = (itemId: string) => {
    setLocalIngredients(prev => prev.filter(i => i.isSubIngredient || i.itemId !== itemId));
  };

  const handleUpdateIngredientQuantity = (index: number, newQty: string) => {
    setLocalIngredients(prev => prev.map((i, idx) => {
      if (idx === index) {
        const ratio = i.parentYieldRatio || 1;
        const newRawQty = (Number(newQty) / ratio) || 0;
        return { ...i, quantity: newQty, rawRecipeQuantity: newRawQty };
      }
      return i;
    }));
  };

  const handleCreateNewRawMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRawMaterial(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/inventory/raw-materials`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({
          name: newRawMaterial.name,
          consumptionUnit: newRawMaterial.consumptionUnit,
          purchaseUnit: newRawMaterial.purchaseUnit,
          costPerPurchaseUnit: Number(newRawMaterial.costPerPurchaseUnit),
          conversionFactor: Number(newRawMaterial.conversionFactor)
        })
      });
      if (!res.ok) throw new Error('Failed to create ingredient');
      const savedItem = await res.json();
      
      // Close modal and refresh inventory
      setShowAddIngredientModal(false);
      setNewRawMaterial({ name: '', consumptionUnit: '', purchaseUnit: '', costPerPurchaseUnit: '', conversionFactor: 1 });
      await fetchInventory();
      
      // Auto-add to recipe
      handleAddExistingIngredient({ ...savedItem, model: 'RawMaterial' });
      
    } catch (err: any) {
      alert(err.message || 'Failed to create ingredient');
    } finally {
      setSavingRawMaterial(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-12 pb-24 text-foreground">
      <style>{noSpinnerStyle}</style>

      {/* Header */}
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-10 bg-card/35 p-6 md:p-10 rounded-[2.5rem] md:rounded-[3rem] border border-border relative z-30">
        <div className="absolute inset-0 rounded-[2.5rem] md:rounded-[3rem] overflow-hidden pointer-events-none z-0">
          <div className="absolute top-0 right-0 w-[300px] md:w-[500px] h-[300px] md:h-[500px] bg-gold/5 rounded-full -mr-32 md:-mr-64 -mt-32 md:-mt-64 blur-[80px] md:blur-[120px]"></div>
        </div>
        
        <div className="space-y-4 relative z-10 text-center lg:text-left">
          <div className="flex items-center justify-center lg:justify-start gap-3 text-gold text-xs md:text-xs font-bold uppercase tracking-[0.4em]">
            <span className="w-6 md:w-10 h-[2px] bg-gold"></span>
            Financial Intelligence
          </div>
          <h1 className="text-3xl md:text-5xl font-black tracking-tighter leading-none">
            COSTING <span className="text-gold">MASTER</span>
          </h1>
          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 mt-2">
            <p className="text-foreground/40 text-sm md:text-lg font-medium leading-relaxed italic">
              "Optimize your margins. Protect your profits."
            </p>
            {globalMasterCosting && (
              <button
                onClick={() => setShowMasterModal(true)}
                className="flex items-center gap-2 bg-gold/10 hover:bg-gold/20 text-gold px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest border border-gold/20 transition-colors"
              >
                <FileJson size={14} /> View Global Master
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col items-center lg:items-end gap-3 relative z-10 w-full lg:w-[450px]">
          {loadingDishes ? (
            <div className="flex items-center gap-2 text-foreground/40">
              <Loader2 className="animate-spin text-gold" size={16} />
              <span>Loading dishes...</span>
            </div>
          ) : (
            <div className="w-full flex flex-col md:flex-row gap-2">
              <select 
                value={selectedCategory} 
                onChange={e => {
                  setSelectedCategory(e.target.value);
                  const filtered = e.target.value === 'All' ? dishes : dishes.filter(d => d.category === e.target.value);
                  if (filtered.length > 0) setSelectedDishId(filtered[0].value);
                  else setSelectedDishId('');
                }}
                className="md:w-1/3 w-full bg-card border border-border rounded-xl px-3 py-3 text-sm font-bold text-foreground focus:border-gold outline-none"
              >
                <option value="All">All Categories</option>
                {Array.from(new Set(dishes.map(d => d.category))).map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
              <div className="md:w-2/3 w-full flex items-center gap-2">
                <div className="flex-1">
                  <CustomDropdown
                    options={selectedCategory === 'All' ? dishes : dishes.filter(d => d.category === selectedCategory)}
                    value={selectedDishId}
                    onChange={setSelectedDishId}
                    label=""
                    placeholder="Select dish to analyze"
                    searchable={true}
                  />
                </div>
                {selectedDishId && (
                  <>
                    <button 
                      onClick={handleDeleteRecipe}
                      className="h-[52px] px-4 bg-orange-500/10 hover:bg-orange-500/20 text-orange-500 rounded-xl border border-orange-500/20 flex items-center justify-center transition-all"
                      title="Delete Costing Logic (Recipe)"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
                    </button>
                    <button 
                      onClick={handleDeleteDish}
                      className="h-[52px] px-4 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-xl border border-red-500/20 flex items-center justify-center transition-all"
                      title="Delete Dish Permanently"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path></svg>
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Status Notifications */}
      <AnimatePresence>
        {error && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="p-5 bg-red-950/40 border border-red-500/30 rounded-2xl flex items-center gap-3 text-red-400 text-sm font-bold"
          >
            <AlertTriangle size={18} className="shrink-0" />
            {error}
          </motion.div>
        )}
        {successMessage && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="p-5 bg-green-950/40 border border-green-500/30 rounded-2xl flex items-center gap-3 text-green-400 text-sm font-bold"
          >
            <CheckCircle size={18} className="shrink-0" />
            {successMessage}
          </motion.div>
        )}
      </AnimatePresence>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-32 space-y-4">
          <Loader2 className="animate-spin text-gold" size={48} />
          <p className="text-foreground/40 font-bold uppercase tracking-widest text-xs">Recalculating plate costing...</p>
        </div>
      ) : costingData ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start relative z-10">
          
          {/* Left Column: Standard Recipe Ledger */}
          <div className="lg:col-span-8 space-y-6 sm:space-y-10">
            <div className="bg-card rounded-2xl sm:rounded-[2.5rem] border border-border p-4 sm:p-6 md:p-10 shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gold-gradient opacity-50"></div>
              
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 sm:mb-8 gap-3">
                <h3 className="text-base sm:text-xl font-black uppercase tracking-[0.15em] sm:tracking-[0.2em] flex items-center gap-3">
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-gold/10 flex items-center justify-center shrink-0">
                    <Edit2 className="text-gold" size={14} />
                  </div>
                  Standard Recipe Ledger
                </h3>
                <div className="flex items-center gap-4">
                  <span className="text-[10px] sm:text-xs bg-gold/20 border border-gold/30 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full font-black text-gold uppercase tracking-wider flex items-center gap-1.5">
                    {savingRecipe ? <Loader2 className="animate-spin" size={10} /> : <CheckCircle size={10} />} Recipe Active
                  </span>
                </div>
              </div>

              {/* Ingredient List */}
              <div className="space-y-3 sm:space-y-4">
                {localIngredients && localIngredients.length > 0 ? (
                  localIngredients.map((ing: any, index: number) => (
                    <div 
                      key={`${ing.itemId}-${index}`}
                      className={`group relative p-3 sm:p-4 rounded-xl sm:rounded-2xl transition-all duration-300 flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 overflow-hidden bg-white/[0.02] border border-border hover:bg-white/[0.04] hover:border-border w-full max-w-full ${
                        ing.isSubIngredient 
                          ? 'ml-2 sm:ml-6 md:ml-12 border-dashed opacity-85' 
                          : ''
                      }`}
                    >
                      {/* Top / Left: Quantity Badge & Title / Contribution */}
                      <div className="flex items-start sm:items-center gap-3 sm:gap-4 min-w-0 flex-1 w-full">
                        <div className="w-13 sm:w-16 h-12 sm:h-14 bg-card shadow-sm rounded-xl flex flex-col items-center justify-center border border-border shrink-0 py-1">
                          <input
                            type="number"
                            value={ing.quantity}
                            onChange={(e) => handleUpdateIngredientQuantity(index, e.target.value)}
                            className="w-11 sm:w-14 bg-transparent text-center text-xs sm:text-sm font-black text-foreground outline-none focus:text-gold"
                          />
                          <span className="text-[8px] font-black text-foreground/40 uppercase tracking-tight">{ing.unit || 'unit'}</span>
                        </div>
                        <div className="min-w-0 flex-1 overflow-hidden">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {ing.isSubIngredient && <span className="text-gold text-xs font-bold mr-0.5 shrink-0">↳</span>}
                            <h4 className="font-bold text-foreground uppercase tracking-tight text-xs sm:text-sm md:text-base break-words leading-snug">
                              {ing.name && ing.name !== 'Unknown Ingredient' ? ing.name : (ing.itemModel === 'SemiFinishedGood' ? 'Base Gravy / SFG' : 'Raw Ingredient')}
                            </h4>
                            <span className={`text-[8px] font-black px-1.5 py-0.5 rounded-full shrink-0 ${
                              ing.itemModel === 'RawMaterial' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20' :
                              ing.itemModel === 'SemiFinishedGood' ? 'bg-orange-500/10 text-orange-400 border border-orange-500/20' :
                              'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                            }`}>
                              {ing.itemModel === 'RawMaterial' ? 'RAW' : ing.itemModel === 'SemiFinishedGood' ? 'SFG' : 'PKG'}
                            </span>
                          </div>
                          <p className="text-[10px] sm:text-xs text-muted-foreground uppercase font-bold tracking-tight mt-1 leading-snug break-words">
                            {ing.isSubIngredient ? `Used in ${ing.parentSfgName || 'Prep'} • ` : ''}Cost: <span className="text-gold font-black">₹{Number(ing.totalCost || 0).toFixed(2)}</span>
                          </p>
                        </div>
                      </div>

                      {/* Bottom / Right: Ingredient Cost Editing Input */}
                      <div className="flex items-center justify-between md:justify-end gap-2 sm:gap-3 border-t md:border-t-0 pt-2.5 md:pt-0 border-border/50 w-full md:w-auto shrink-0">
                        <div className="flex items-center justify-between md:justify-end gap-2 w-full md:w-auto">
                          <label className="text-[9px] sm:text-[10px] font-black text-muted-foreground uppercase tracking-wider block shrink-0">
                            Rate / {ing.rateUnit === 'gm' ? 'kg' : ing.rateUnit === 'ml' ? 'L' : (ing.rateUnit || 'unit')}:
                          </label>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <div className="relative w-20 sm:w-26">
                              <span className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground text-[11px] font-bold">₹</span>
                              <input 
                                type="number" 
                                value={editingPrices[ing.itemId] !== undefined ? editingPrices[ing.itemId] : (ing.purchasePrice || 0)}
                                onChange={(e) => handlePriceChange(ing.itemId, e.target.value)}
                                className="w-full bg-card shadow-sm border border-border rounded-lg py-1 pl-5 pr-1.5 text-xs font-bold outline-none focus:border-gold/50 text-gold"
                                placeholder="0.00"
                              />
                            </div>
                            <button
                              disabled={savingIngredientId === ing.itemId}
                              onClick={() => handleSaveIngredientPrice(ing.itemId, ing.itemModel)}
                              className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg bg-gold hover:bg-gold/80 disabled:opacity-50 text-black flex items-center justify-center transition-all shrink-0"
                              title="Update Ingredient Price"
                            >
                              {savingIngredientId === ing.itemId ? (
                                <Loader2 className="animate-spin" size={13} />
                              ) : (
                                <Save size={13} />
                              )}
                            </button>
                            {!ing.isSubIngredient && (
                              <button
                                onClick={() => handleRemoveIngredient(ing.itemId)}
                                className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-500 flex items-center justify-center transition-all shrink-0"
                                title="Remove Ingredient"
                              >
                                ✕
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="py-16 sm:py-24 text-center border border-dashed border-border rounded-2xl sm:rounded-[2.5rem] flex flex-col items-center gap-4">
                    <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-card shadow-sm flex items-center justify-center text-foreground/10">
                      <Lock size={28} />
                    </div>
                    <p className="text-foreground/20 font-black uppercase tracking-[0.2em] sm:tracking-[0.4em] text-xs">No ingredients mapped to this recipe</p>
                  </div>
                )}
                
                {/* Save Recipe Button */}
                {localIngredients.length > 0 && (
                  <div className="mt-6 flex justify-stretch sm:justify-end">
                    <button
                      onClick={handleUpdateRecipe}
                      disabled={savingRecipe}
                      className="w-full sm:w-auto justify-center bg-gold text-black px-6 sm:px-8 py-3 rounded-xl font-black uppercase text-xs tracking-widest hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center gap-2"
                    >
                      {savingRecipe ? (
                        <Loader2 className="animate-spin" size={16} />
                      ) : (
                        <Save size={16} />
                      )}
                      Save Recipe Configuration
                    </button>
                  </div>
                )}

                {/* Add Ingredient Dropdown */}
                {selectedDishId && (
                  <div className="mt-4 pt-4 border-t border-dashed border-border">
                    <select
                      onChange={(e) => {
                        if (e.target.value === 'CREATE_NEW') {
                          setShowAddIngredientModal(true);
                        } else {
                          const item = availableIngredients.find(i => i._id === e.target.value);
                          if (item) handleAddExistingIngredient(item);
                        }
                        e.target.value = '';
                      }}
                      className="w-full bg-background p-3 sm:p-4 rounded-xl border border-border text-xs sm:text-sm font-bold text-foreground/70 outline-none cursor-pointer"
                      defaultValue=""
                    >
                      <option value="" disabled>+ Add Ingredient...</option>
                      {availableIngredients.map(item => (
                        <option key={item._id} value={item._id} className="bg-card">{item.name} ({item.model})</option>
                      ))}
                      <option value="CREATE_NEW" className="bg-gold text-black font-black">+ Create New Ingredient</option>
                    </select>
                  </div>
                )}
              </div>
            </div>

            {/* Business Type Selector for Pricing */}
            <div className="bg-card shadow-sm border border-border rounded-2xl sm:rounded-[2rem] p-4 sm:p-6 md:p-8 space-y-4 sm:space-y-6">
              <h5 className="text-xs sm:text-sm md:text-base font-black text-gold uppercase tracking-[0.15em] sm:tracking-[0.2em]">
                Pricing Strategy Simulator
              </h5>
              <p className="text-[11px] text-foreground/60 font-medium leading-relaxed">
                Select your business type to see suggested pricing based on industry standard margins.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                {['Street Food / Kiosk', 'Casual Dining', 'Fine Dining'].map(type => (
                  <button
                    key={type}
                    onClick={() => setBusinessType(type)}
                    className={`p-3.5 sm:p-4 rounded-xl border text-xs font-bold transition-all text-left ${
                      businessType === type 
                        ? 'bg-gold/10 border-gold text-gold shadow-[0_0_15px_rgba(212,175,55,0.2)]' 
                        : 'bg-black/20 border-border text-foreground/50 hover:border-foreground/30'
                    }`}
                  >
                    {type}
                    <div className="text-[10px] font-medium opacity-60 mt-1 uppercase tracking-widest">
                      {type === 'Street Food / Kiosk' ? '2.5x Multiplier' : type === 'Casual Dining' ? '3.0x Multiplier' : '4.0x Multiplier'}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Financial Insights & Actual Pricing */}
          <div className="lg:col-span-4 space-y-6 sm:space-y-8 sticky top-24 lg:top-32">
            <div className="bg-gold-gradient p-0.5 rounded-2xl sm:rounded-[2.5rem] shadow-[0_20px_50px_rgba(212,175,55,0.1)] sm:shadow-[0_30px_100px_rgba(212,175,55,0.15)]">
              <div className="bg-card rounded-[calc(1rem-1px)] sm:rounded-[2.4rem] p-5 sm:p-8 space-y-6 sm:space-y-8 border border-gold/20">
                
                <div className="space-y-5 sm:space-y-6">
                  <div className="flex justify-between items-center">
                    <p className="text-[10px] sm:text-xs font-black text-muted-foreground uppercase tracking-[0.2em] sm:tracking-[0.3em]">Cost Per Plate (Raw)</p>
                    <span className="text-xl sm:text-2xl font-black text-foreground">₹{costPerPlate.toFixed(2)}</span>
                  </div>
                  
                  <div className="pt-4 sm:pt-6 border-t border-border">
                    <p className="text-[10px] sm:text-xs font-black text-gold uppercase tracking-[0.2em] sm:tracking-[0.3em] mb-2 text-center">Suggested Selling Price (Rounded)</p>
                    <h2 className="text-4xl sm:text-6xl font-black tracking-tighter text-foreground text-center">
                      ₹{suggestedPrice}
                    </h2>
                  </div>

                  <div className="pt-3 sm:pt-4 border-t border-border flex justify-between gap-3 sm:gap-4">
                    <div className="text-center flex-1">
                      <p className="text-[9px] sm:text-[10px] font-black text-foreground/40 uppercase tracking-wider sm:tracking-widest mb-1">Min Price (2.5x)</p>
                      <span className="text-base sm:text-lg font-black text-green-500">₹{(costPerPlate * 2.5).toFixed(0)}</span>
                    </div>
                    <div className="text-center flex-1 border-l border-border">
                      <p className="text-[9px] sm:text-[10px] font-black text-foreground/40 uppercase tracking-wider sm:tracking-widest mb-1">Max Price (5x)</p>
                      <span className="text-base sm:text-lg font-black text-red-500">₹{(costPerPlate * 5.0).toFixed(0)}</span>
                    </div>
                  </div>

                  <div className="space-y-3 sm:space-y-4 pt-4 sm:pt-6 border-t border-border">
                    <p className="text-[10px] sm:text-xs font-black text-foreground/40 uppercase tracking-[0.2em] sm:tracking-[0.3em]">Actual Dish Selling Price</p>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gold/40 text-xl sm:text-2xl font-black">₹</span>
                      <input 
                        type="number" 
                        value={sellingPriceInput}
                        onChange={(e) => setSellingPriceInput(e.target.value === '' ? '' : Number(e.target.value))}
                        placeholder="0"
                        className="w-full bg-card shadow-sm border-2 border-gold/30 rounded-xl sm:rounded-2xl py-3 sm:py-4 pl-9 sm:pl-10 pr-4 text-2xl sm:text-3xl font-black text-gold focus:outline-none focus:border-gold text-center"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-3 sm:space-y-4 pt-6 sm:pt-8 border-t border-border">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] sm:text-[11px] font-black text-foreground/40 uppercase tracking-widest">Food Cost %</span>
                    <span className={`text-lg sm:text-xl font-black ${
                      foodCostPercentage <= 30 ? 'text-green-500' :
                      foodCostPercentage <= 35 ? 'text-yellow-500' :
                      'text-red-500'
                    }`}>
                      {foodCostPercentage.toFixed(1)}%
                    </span>
                  </div>
                  
                  {foodCostPercentage > 35 && (
                    <div className="p-2.5 sm:p-3 bg-red-950/20 border border-red-500/20 rounded-xl flex gap-2 text-xs text-red-400 font-bold leading-normal">
                      <AlertTriangle className="shrink-0 text-red-400" size={14} />
                      <span>Warning: High food cost! Target less than 35% for maximum profitability.</span>
                    </div>
                  )}

                  <div className="flex justify-between items-center">
                    <span className="text-[10px] sm:text-[11px] font-black text-muted-foreground uppercase tracking-widest">Gross Profit</span>
                    <span className="text-lg sm:text-xl font-black text-foreground">₹{profitMargin.toFixed(2)}</span>
                  </div>
                </div>

                <button 
                  onClick={handleSaveSellingPrice}
                  disabled={savingSellingPrice || sellingPriceInput === ''}
                  className="w-full bg-gold text-black py-3.5 sm:py-4 rounded-xl sm:rounded-2xl font-black uppercase text-[11px] tracking-widest shadow-2xl hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                >
                  {savingSellingPrice ? (
                    <>
                      <Loader2 className="animate-spin" size={16} />
                      Updating...
                    </>
                  ) : (
                    <>
                      <Save size={16} />
                      Apply Selling Price
                    </>
                  )}
                </button>

              </div>
            </div>
          </div>

        </div>
      ) : (
        <div className="py-24 text-center border-2 border-dashed border-border rounded-[2.5rem] flex flex-col items-center gap-4 text-muted-foreground">
          <Calculator size={48} />
          <p className="font-bold uppercase tracking-widest text-sm">Please select a dish to see its costing calculations</p>
        </div>
      )}

      {/* Create New Ingredient Modal */}
      <AnimatePresence>
        {showAddIngredientModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/95 backdrop-blur-md">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-card border border-border rounded-[3.5rem] p-12 w-full max-w-2xl relative shadow-3xl text-foreground"
            >
              <h3 className="text-3xl font-black uppercase tracking-tighter mb-10 text-gold">Create New Raw Material</h3>
              
              <form onSubmit={handleCreateNewRawMaterial} className="space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-3">
                    <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground block">Item Name</label>
                    <input 
                      type="text" 
                      required
                      value={newRawMaterial.name}
                      onChange={(e) => setNewRawMaterial({ ...newRawMaterial, name: e.target.value })}
                      placeholder="e.g. Tomatoes"
                      className="w-full bg-card shadow-sm border border-border rounded-2xl p-5 text-foreground font-bold outline-none focus:border-gold transition-all"
                    />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[11px] font-black uppercase tracking-[0.2em] text-foreground/40 block">Cost Per Purchase Unit (₹)</label>
                    <input 
                      type="number" 
                      required
                      value={newRawMaterial.costPerPurchaseUnit}
                      onChange={(e) => setNewRawMaterial({ ...newRawMaterial, costPerPurchaseUnit: e.target.value })}
                      placeholder="e.g. 50"
                      className="w-full bg-card shadow-sm border border-border rounded-2xl p-5 text-foreground font-bold outline-none focus:border-gold transition-all"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  <div className="space-y-3">
                    <label className="text-[11px] font-black uppercase tracking-[0.2em] text-foreground/40 block">Purchase Unit</label>
                    <input 
                      type="text" 
                      required
                      value={newRawMaterial.purchaseUnit}
                      onChange={(e) => setNewRawMaterial({ ...newRawMaterial, purchaseUnit: e.target.value })}
                      placeholder="e.g. kg"
                      className="w-full bg-card shadow-sm border border-border rounded-2xl p-5 text-foreground font-bold outline-none focus:border-gold transition-all"
                    />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[11px] font-black uppercase tracking-[0.2em] text-foreground/40 block">Consumption Unit</label>
                    <input 
                      type="text" 
                      required
                      value={newRawMaterial.consumptionUnit}
                      onChange={(e) => setNewRawMaterial({ ...newRawMaterial, consumptionUnit: e.target.value })}
                      placeholder="e.g. g"
                      className="w-full bg-card shadow-sm border border-border rounded-2xl p-5 text-foreground font-bold outline-none focus:border-gold transition-all"
                    />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[11px] font-black uppercase tracking-[0.2em] text-foreground/40 block">Conversion Factor</label>
                    <input 
                      type="number" 
                      required
                      value={newRawMaterial.conversionFactor}
                      onChange={(e) => setNewRawMaterial({ ...newRawMaterial, conversionFactor: Number(e.target.value) })}
                      placeholder="e.g. 1000"
                      className="w-full bg-card shadow-sm border border-border rounded-2xl p-5 text-foreground font-bold outline-none focus:border-gold transition-all"
                    />
                  </div>
                </div>
                
                <div className="flex gap-4 pt-6">
                  <button 
                    type="submit" 
                    disabled={savingRawMaterial}
                    className="flex-1 py-6 rounded-2xl bg-gold text-black font-black uppercase text-[11px] tracking-widest shadow-2xl hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                  >
                    {savingRawMaterial ? <Loader2 className="animate-spin" size={16} /> : 'Create & Add to Recipe'}
                  </button>
                  <button 
                    type="button" 
                    onClick={() => setShowAddIngredientModal(false)} 
                    className="px-10 py-6 rounded-2xl bg-card shadow-sm text-foreground/40 font-black uppercase text-[11px] tracking-widest hover:bg-foreground/10 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Global Master Modal */}
      <AnimatePresence>
        {showMasterModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              className="absolute inset-0 bg-black/80 backdrop-blur-sm" 
              onClick={() => setShowMasterModal(false)}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }} 
              animate={{ opacity: 1, scale: 1 }} 
              exit={{ opacity: 0, scale: 0.95 }} 
              className="relative w-full max-w-4xl bg-card rounded-[2.5rem] border border-border shadow-2xl p-8 md:p-10 z-10 overflow-hidden max-h-[90vh] flex flex-col"
            >
              <div className="flex items-center justify-between mb-8 shrink-0">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-gold/10 flex items-center justify-center border border-gold/20">
                    <FileJson className="text-gold" size={24} />
                  </div>
                  <div>
                    <h3 className="text-2xl font-black uppercase tracking-tight text-foreground">Global Costing Master</h3>
                    <p className="text-foreground/40 text-xs font-bold uppercase tracking-widest mt-1">Reference Data</p>
                  </div>
                </div>
                <button 
                  onClick={() => setShowMasterModal(false)} 
                  className="w-10 h-10 rounded-full bg-card shadow-sm flex items-center justify-center text-foreground/40 hover:text-foreground hover:bg-foreground/10 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar pb-10">
                {!globalMasterCosting ? (
                   <p className="text-foreground/40 p-6">Loading...</p>
                ) : (
                  <div className="space-y-10">
                    {Object.entries(globalMasterCosting).map(([key, items]: [string, any]) => {
                      if (!Array.isArray(items) || items.length === 0) return null;
                      return (
                        <div key={key} className="space-y-4">
                          <h4 className="text-sm font-black text-gold uppercase tracking-widest border-b border-white/10 pb-2">
                            {key.replace(/([A-Z])/g, ' $1').trim()}
                          </h4>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {items.map((item, idx) => (
                              <div key={idx} className="p-4 bg-white/5 border border-white/10 rounded-xl flex flex-col gap-2">
                                <p className="font-bold text-foreground text-sm uppercase tracking-wider">{item.name || item.sfgName || item.code || 'Item'}</p>
                                <div className="text-xs text-foreground/60 space-y-1 border-t border-white/5 pt-2 mt-1">
                                  {Object.entries(item).filter(([k]) => k !== 'name' && k !== 'sfgName' && k !== 'code').map(([k, v]) => (
                                    <div key={k} className="flex justify-between items-start gap-4">
                                      <span className="capitalize whitespace-nowrap text-foreground/40">{k.replace(/([A-Z])/g, ' $1').trim()}</span>
                                      <span className="font-medium text-foreground/80 text-right break-words">
                                        {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
