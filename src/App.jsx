import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Plus, Trash2, Edit2, Wallet,
  Car, ShoppingBag,
  Film, Package, TrendingUp,
  X, Check,
  Home, Zap, HeartPulse, GraduationCap,
  PiggyBank, Coffee,
  Coins, CalendarDays, Tag, Shapes
} from 'lucide-react';
import {
  PieChart, Pie, Cell,
  ResponsiveContainer, Tooltip as RechartsTooltip
} from 'recharts';
import './App.css';

const CURRENCIES = [
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen' },
  { code: 'BDT', symbol: '৳', name: 'Bangladeshi Taka' },
];

const getMonthKey = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
};

const getDateForMonth = (monthKey) => {
  const today = new Date();
  return monthKey === getMonthKey(today)
    ? `${monthKey}-${String(today.getDate()).padStart(2, '0')}`
    : `${monthKey}-01`;
};

const formatMonth = (monthKey) => new Date(`${monthKey}-01T12:00:00`).toLocaleDateString(undefined, {
  month: 'long',
  year: 'numeric'
});

const formatMoney = (value) => Number(value || 0).toLocaleString(undefined, {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2
});

const BASE_CATEGORIES = [
  { id: 'food', name: 'Food & Drinks', icon: Coffee, color: '#FF6B6B' },
  { id: 'transport', name: 'Transport', icon: Car, color: '#4DABF7' },
  { id: 'shopping', name: 'Shopping', icon: ShoppingBag, color: '#BE4BDB' },
  { id: 'entertainment', name: 'Entertainment', icon: Film, color: '#FAB005' },
  { id: 'housing', name: 'Rent & Housing', icon: Home, color: '#FF922B' },
  { id: 'utilities', name: 'Utilities', icon: Zap, color: '#20C997' },
  { id: 'health', name: 'Health & Medical', icon: HeartPulse, color: '#FA5252' },
  { id: 'education', name: 'Education', icon: GraduationCap, color: '#748FFC' },
  { id: 'savings', name: 'Savings', icon: PiggyBank, color: '#51CF66' },
  { id: 'other', name: 'Other', icon: Package, color: '#868E96' },
];

function App() {
  const [expenses, setExpenses] = useState(() => {
    const saved = localStorage.getItem('expenses');
    return saved ? JSON.parse(saved) : [];
  });

  const [monthlyBudgets, setMonthlyBudgets] = useState(() => {
    const saved = localStorage.getItem('monthlyBudgets');
    if (saved) return JSON.parse(saved);

    const legacyBalance = localStorage.getItem('initialBalance');
    return legacyBalance ? { [getMonthKey()]: parseFloat(legacyBalance) || 0 } : {};
  });

  const [currency, setCurrency] = useState(() => {
    if (localStorage.getItem('onboardingCompleted') !== 'true') {
      return CURRENCIES.find(item => item.code === 'BDT');
    }
    const saved = localStorage.getItem('currency');
    return saved ? JSON.parse(saved) : CURRENCIES.find(item => item.code === 'BDT');
  });

  const [customCategories, setCustomCategories] = useState(() => {
    const saved = localStorage.getItem('customCategories');
    return saved ? JSON.parse(saved) : [];
  });

  const categories = useMemo(() => [
    ...BASE_CATEGORIES,
    ...customCategories.map(category => ({ ...category, icon: Package }))
  ], [customCategories]);

  const [showOnboarding, setShowOnboarding] = useState(() => {
    return localStorage.getItem('onboardingCompleted') !== 'true';
  });
  const [onboardingName, setOnboardingName] = useState(() => localStorage.getItem('userName') || '');

  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState('');
  const [isChangingCurrency, setIsChangingCurrency] = useState(false);

  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [showSplash, setShowSplash] = useState(true);
  const [formData, setFormData] = useState({
    title: '',
    amount: '',
    category: 'other',
    date: new Date().toISOString().split('T')[0]
  });

  const [userName, setUserName] = useState(() => {
    return localStorage.getItem('userName') || '';
  });
  const [userAvatar, setUserAvatar] = useState(() => {
    return localStorage.getItem('userAvatar') || '';
  });

  const [activeTab, setActiveTab] = useState('home'); // home, trending, wallet

  const [selectedMonth, setSelectedMonth] = useState(() => {
    return getMonthKey();
  });

  useEffect(() => {
    localStorage.setItem('userName', userName);
  }, [userName]);

  useEffect(() => {
    localStorage.setItem('userAvatar', userAvatar);
  }, [userAvatar]);

  useEffect(() => {
    localStorage.setItem('expenses', JSON.stringify(expenses));
  }, [expenses]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    localStorage.setItem('monthlyBudgets', JSON.stringify(monthlyBudgets));
  }, [monthlyBudgets]);

  useEffect(() => {
    localStorage.setItem('currency', JSON.stringify(currency));
  }, [currency]);

  useEffect(() => {
    localStorage.setItem('customCategories', JSON.stringify(customCategories));
  }, [customCategories]);

  const filteredExpenses = useMemo(() => {
    return expenses.filter(exp => exp.date.startsWith(selectedMonth));
  }, [expenses, selectedMonth]);

  const monthlySpending = useMemo(() => {
    return filteredExpenses.reduce((sum, exp) => sum + parseFloat(exp.amount || 0), 0);
  }, [filteredExpenses]);

  const monthlyBudget = Number(monthlyBudgets[selectedMonth] || 0);
  const monthlyRemaining = monthlyBudget - monthlySpending;

  const monthHistory = useMemo(() => {
    const months = new Set([
      ...Object.keys(monthlyBudgets),
      ...expenses.map(exp => exp.date.slice(0, 7)),
      selectedMonth
    ]);

    return [...months].sort((a, b) => b.localeCompare(a)).map(month => {
      const spent = expenses
        .filter(exp => exp.date.startsWith(month))
        .reduce((sum, exp) => sum + Number(exp.amount || 0), 0);
      const budget = Number(monthlyBudgets[month] || 0);
      return { month, budget, spent, remaining: budget - spent };
    });
  }, [expenses, monthlyBudgets, selectedMonth]);

  // const chartData = useMemo(() => {
  //   return CATEGORIES.map(cat => {
  //     const value = filteredExpenses
  //       .filter(exp => exp.category === cat.id)
  //       .reduce((sum, exp) => sum + parseFloat(exp.amount || 0), 0);
  //     return { name: cat.name, value, color: cat.color };
  //   }).filter(cat => cat.value > 0);
  // }, [filteredExpenses]);

  const chartData = useMemo(() => {
    const total = filteredExpenses.reduce(
      (sum, exp) => sum + parseFloat(exp.amount || 0),
      0
    );

    return categories.map(cat => {
      const value = filteredExpenses
        .filter(exp => exp.category === cat.id)
        .reduce((sum, exp) => sum + parseFloat(exp.amount || 0), 0);

      const percentage = total > 0 ? (value / total) * 100 : 0;

      return {
        name: cat.name,
        value,
        percentage,
        color: cat.color
      };
    }).filter(cat => cat.value > 0);
  }, [filteredExpenses, categories]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.title || !formData.amount) return;

    if (editingId) {
      setExpenses(expenses.map(exp =>
        exp.id === editingId ? { ...formData, id: editingId, amount: parseFloat(formData.amount) } : exp
      ));
      setEditingId(null);
    } else {
      setExpenses([...expenses, { ...formData, id: Date.now(), amount: parseFloat(formData.amount) }]);
    }

    setFormData({ title: '', amount: '', category: 'other', date: new Date().toISOString().split('T')[0] });
    setIsAdding(false);
  };

  const handleEdit = (expense) => {
    setFormData({
      title: expense.title,
      amount: expense.amount,
      category: expense.category,
      date: expense.date
    });
    setEditingId(expense.id);
    setIsAdding(true);
  };

  const deleteExpense = (id) => {
    setExpenses(expenses.filter(exp => exp.id !== id));
    cancelForm();
  };

  const openBudgetEditor = () => {
    setBudgetDraft(monthlyBudget ? String(monthlyBudget) : '');
    setIsEditingBudget(true);
  };

  const saveBudget = () => {
    const value = Math.max(0, Number(budgetDraft) || 0);
    setMonthlyBudgets(current => ({ ...current, [selectedMonth]: value }));
    setIsEditingBudget(false);
  };

  const openAddExpense = () => {
    setEditingId(null);
    setFormData({ title: '', amount: '', category: 'other', date: getDateForMonth(selectedMonth) });
    setIsAdding(true);
  };

  const addCustomCategory = (name) => {
    const cleanName = name.trim();
    if (!cleanName) return null;

    const existing = categories.find(category => category.name.toLowerCase() === cleanName.toLowerCase());
    if (existing) return existing.id;

    const id = `custom-${Date.now()}`;
    setCustomCategories(current => [...current, {
      id,
      name: cleanName,
      color: '#64748b'
    }]);
    return id;
  };

  const completeOnboarding = (event) => {
    event.preventDefault();
    const cleanName = onboardingName.trim();
    if (!cleanName) return;
    setUserName(cleanName);
    localStorage.setItem('onboardingCompleted', 'true');
    setShowOnboarding(false);
  };

  const cancelForm = () => {
    setIsAdding(false);
    setEditingId(null);
    setFormData({ title: '', amount: '', category: 'other', date: new Date().toISOString().split('T')[0] });
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'trending':
        return <TrendingView
          filteredExpenses={filteredExpenses}
          currency={currency}
          selectedMonth={selectedMonth}
          setSelectedMonth={setSelectedMonth}
          categories={categories}
        />;
      case 'wallet':
        return <WalletView
          currency={currency}
          selectedMonth={selectedMonth}
          setSelectedMonth={setSelectedMonth}
          monthlyBudget={monthlyBudget}
          monthlySpending={monthlySpending}
          monthlyRemaining={monthlyRemaining}
          monthHistory={monthHistory}
          onEditBudget={openBudgetEditor}
        />;
      default:
        return (
          <>
            <MonthSelector selectedMonth={selectedMonth} setSelectedMonth={setSelectedMonth} />
            <SummaryCard
              monthlyBudget={monthlyBudget}
              monthlySpending={monthlySpending}
              currency={currency}
              chartData={chartData}
              onEditBudget={openBudgetEditor}
              monthlyRemaining={monthlyRemaining}
            />
            <TransactionSection
              filteredExpenses={filteredExpenses}
              currency={currency}
              categories={categories}
              handleEdit={handleEdit}
            />
          </>
        );
    }
  };

  if (showSplash) {
    return (
      <div className="splash-screen">
        <div className="splash-content">
          <div className="splash-icon">
            <Wallet size={64} />
          </div>
          <h1 className="splash-title">EXPENSE TRACKER</h1>
          <div className="splash-loader"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <Header
        userName={userName}
        setUserName={setUserName}
        userAvatar={userAvatar}
        setUserAvatar={setUserAvatar}
        getGreeting={getGreeting}
        setIsChangingCurrency={setIsChangingCurrency}
      />

      {renderContent()}

      {showOnboarding && (
        <OnboardingModal
          name={onboardingName}
          setName={setOnboardingName}
          currency={currency}
          setCurrency={setCurrency}
          onComplete={completeOnboarding}
        />
      )}

      <div className="fab-container">
        <button className="fab-btn" onClick={openAddExpense} aria-label="Add expense">
          <Plus size={32} />
        </button>
      </div>

      <BottomNav activeTab={activeTab} setActiveTab={setActiveTab}  setIsChangingCurrency={setIsChangingCurrency}/>

      {isAdding && (
        <AddExpenseModal
          editingId={editingId}
          formData={formData}
          setFormData={setFormData}
          handleSubmit={handleSubmit}
          cancelForm={cancelForm}
          currency={currency}
          categories={categories}
          deleteExpense={deleteExpense}
          addCustomCategory={addCustomCategory}
        />
      )}

      {isEditingBudget && (
        <div className="modal-overlay" onClick={() => setIsEditingBudget(false)}>
          <div className="card modal-card small" onClick={(event) => event.stopPropagation()}>
            <h2 className="modal-title">Set {formatMonth(selectedMonth)} budget</h2>
            <p className="modal-desc">
              This budget applies only to this month. Other months keep their own amounts.
            </p>
            <div className="form-group">
              <input
                autoFocus
                type="number" min="0" step="0.01" className="input"
                value={budgetDraft}
                onChange={(e) => setBudgetDraft(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && saveBudget()}
                placeholder="0.00"
              />
            </div>
            <button className="btn btn-primary full-width" onClick={saveBudget}>
              Save monthly budget
            </button>
          </div>
        </div>
      )}

      {isChangingCurrency && (
        <CurrencyModal
          CURRENCIES={CURRENCIES}
          currency={currency}
          setCurrency={setCurrency}
          setIsChangingCurrency={setIsChangingCurrency}
        />
      )}
    </div>
  );
}

// Components
const OnboardingModal = ({ name, setName, currency, setCurrency, onComplete }) => (
  <div className="modal-overlay onboarding-overlay">
    <div className="card modal-card onboarding-card">
      <div className="onboarding-icon">
        <Wallet size={30} />
      </div>
      <p className="onboarding-eyebrow">Welcome</p>
      <h2 className="modal-title">Let’s set up your tracker</h2>
      <p className="onboarding-copy">Tell us what to call you and choose the currency you use most.</p>

      <form onSubmit={onComplete}>
        <div className="form-group">
          <label htmlFor="onboarding-name">Your name</label>
          <input
            id="onboarding-name"
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Enter your name"
            autoComplete="name"
            autoFocus
            required
          />
        </div>
        <div className="form-group">
          <label htmlFor="onboarding-currency">Currency</label>
          <select
            id="onboarding-currency"
            className="input select-input"
            value={currency.code}
            onChange={(event) => {
              const selected = CURRENCIES.find(item => item.code === event.target.value);
              if (selected) setCurrency(selected);
            }}
          >
            {CURRENCIES.map(item => (
              <option key={item.code} value={item.code}>
                {item.symbol} — {item.name} ({item.code})
              </option>
            ))}
          </select>
        </div>
        <button className="btn btn-primary full-width" type="submit">Start tracking</button>
      </form>
    </div>
  </div>
);

const Header = ({
  userName,
  setUserName,
  userAvatar,
  setUserAvatar,
  getGreeting,
  setIsChangingCurrency
}) => {
  const [isEditingName, setIsEditingName] = useState(false);
  const fileInputRef = useRef(null);
  const displayUserName = userName || 'John Smith';
  const initials = displayUserName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  const handleAvatarUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;

    const reader = new FileReader();
    reader.onload = () => {
      setUserAvatar(reader.result?.toString() || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="mobile-header">
      <div className="user-profile">
        <button
          type="button"
          className="avatar avatar-button"
          onClick={() => fileInputRef.current?.click()}
          title="Upload profile photo"
        >
          {userAvatar ? (
            <img src={userAvatar} alt={`${displayUserName} avatar`} className="avatar-image" />
          ) : (
            initials
          )}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleAvatarUpload}
          style={{ display: 'none' }}
        />
        <div>
          <p className="welcome-text">{getGreeting()},</p>
          {isEditingName ? (
            <input
              autoFocus
              className="name-input-inline"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              onBlur={() => setIsEditingName(false)}
              onKeyDown={(e) => e.key === 'Enter' && setIsEditingName(false)}
              placeholder="Your name"
            />
          ) : (<div className="user-name-row">
              <h2 className="user-name" onClick={() => setIsEditingName(true)}>{displayUserName}</h2>
            </div>
          )}
        </div>
      </div>
      <button className="currency-btn" onClick={() => setIsChangingCurrency(true)}>
        <Coins   size={20} />
      </button>
    </div>
  );
};

const MonthSelector = ({ selectedMonth, setSelectedMonth }) => (
  <div className="month-selector-bar" aria-label="Selected month">
    <div className="month-selector-label">
      <CalendarDays size={18} />
      <span>Month</span>
    </div>
    <input
      type="month"
      className="month-picker-inline"
      value={selectedMonth}
      onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
      aria-label="Choose month"
    />
  </div>
);

const SummaryCard = ({ monthlyBudget, monthlySpending, currency, chartData, onEditBudget, monthlyRemaining }) => (
  <div className="summary-card-top">
    <div className="stats-group">
      <div className="stat-box income">
        <div className="stat-indicator"></div>

        <div className="stat-content">
          <p className="stat-label">Monthly budget</p>

          <div className="stat-value-row">
            <h3 className="stat-value">
              {currency.symbol}{formatMoney(monthlyBudget)}
            </h3>

            <button className="edit-btn" onClick={onEditBudget} aria-label="Edit monthly budget">
              <Edit2 size={14} />
            </button>
          </div>
        </div>
      </div>
      <div className="stat-box spent">
        <div className="stat-indicator"></div>
        <div>
          <p className="stat-label">Spent</p>
          <h3 className="stat-value">{currency.symbol}{formatMoney(monthlySpending)}</h3>
        </div>
      </div>      
        {/* Savings */}

      <div className="stat-box spent">
            <div className="stat-indicator-savings"></div>
            <div>
              <p className="stat-label">{monthlyRemaining < 0 ? 'Over budget' : 'Remaining'}</p>
              <h3 className={`stat-value ${monthlyRemaining < 0 ? 'negative' : ''}`}>
                {monthlyRemaining < 0 ? '-' : ''}{currency.symbol}{formatMoney(Math.abs(monthlyRemaining))}
              </h3>
            </div>
          </div>

    </div>
    <div className="chart-side">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={chartData.length > 0 ? chartData : [{ name: 'Empty', value: 1, percentage: 100, color: '#f3f4f6' }]}
            innerRadius="65%"
            outerRadius="90%"
            paddingAngle={5}
            dataKey="value"
            stroke="none"
            labelLine={false}
          >
            {chartData.length > 0 ? chartData.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} />
            )) : <Cell fill="#f3f4f6" />}
          </Pie>
          <RechartsTooltip
            formatter={(value, name, props) => [
              `${props.payload.percentage.toFixed(1)}% (${value})`,
              name
            ]}
          />

        </PieChart>
      </ResponsiveContainer>
    </div>
  </div>
);

const TransactionSection = ({ filteredExpenses, currency, categories, handleEdit }) => (
  <>
    {/* <div className="section-header">
      <h2 className="section-title">Recent transactions</h2>
      <button className="see-all-btn">
        See All <Plus size={14} style={{ transform: 'rotate(45deg)' }} />
      </button>
    </div> */}

    <div className="transactions-container">
      <h2 className="transactions-title">Transactions</h2>
      <div className="expense-list-modern">
        {filteredExpenses.length === 0 ? (
          <div className="empty-state-modern">
            <p>No transactions this month</p>
          </div>
        ) : (
          [...filteredExpenses].sort((a, b) => new Date(b.date) - new Date(a.date)).map(exp => {
            const category = categories.find(c => c.id === exp.category) || BASE_CATEGORIES[9];
            const Icon = category.icon;
            return (
              <div key={exp.id} className="transaction-item-modern" onClick={() => handleEdit(exp)}>
                <div className={`icon-box category-${category.id}`}>
                  <Icon size={24} />
                </div>
                <div className="transaction-details">
                  <h3 className="transaction-title">{exp.title}</h3>
                  <p className="transaction-sub">{category.name}</p>
                </div>
                <div className="transaction-right">
                  <p className="transaction-amount">-{currency.symbol}{parseFloat(exp.amount).toFixed(0)}</p>
                  <p className="transaction-date">
                    {new Date(exp.date).toLocaleDateString(undefined, { month: 'short', day: '2-digit', year: 'numeric' })}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  </>
);

const TrendingView = ({ filteredExpenses, currency, selectedMonth, setSelectedMonth, categories }) => {
  const total = filteredExpenses.reduce((sum, exp) => sum + exp.amount, 0);
  const catSpending = categories.map(cat => {
    const value = filteredExpenses
      .filter(exp => exp.category === cat.id)
      .reduce((sum, exp) => sum + exp.amount, 0);
    const percentage = total > 0 ? (value / total) * 100 : 0;
    return { ...cat, value, percentage };
  }).filter(c => c.value > 0).sort((a, b) => b.value - a.value);

  return (
    <div className="view-container">
      <h2 className="view-title">Spending Analytics</h2>
      <MonthSelector selectedMonth={selectedMonth} setSelectedMonth={setSelectedMonth} />
      <div className="analytics-card">
        {catSpending.length > 0 ? catSpending.map(cat => (
          <div key={cat.id} className="analytics-item">
            <div className="analytics-header">
              <div className="analytics-label">
                <cat.icon size={18} />
                <span>{cat.name}</span>
              </div>
              <span className="analytics-val">{currency.symbol}{cat.value.toFixed(0)} ({cat.percentage.toFixed(0)}%)</span>
            </div>
            <div className="progress-bg">
              <div
                className="progress-fill-multi"
                style={{ width: `${cat.percentage}%`, background: cat.color }}
              ></div>
            </div>
          </div>
        )) : (
          <div className="empty-state-modern">
            <TrendingUp size={48} style={{ opacity: 0.1, marginBottom: '1rem' }} />
            <p>No data to analyze yet.</p>
          </div>
        )}
      </div>
    </div>
  );
};

const WalletView = ({
  currency,
  selectedMonth,
  setSelectedMonth,
  monthlyBudget,
  monthlySpending,
  monthlyRemaining,
  monthHistory,
  onEditBudget
}) => (
  <div className="view-container">
    <h2 className="view-title">Budget History</h2>
    <MonthSelector selectedMonth={selectedMonth} setSelectedMonth={setSelectedMonth} />
    <div className="wallet-card-premium">
      <div className="wallet-main">
        <p className="wallet-label">{monthlyRemaining < 0 ? 'Over budget' : 'Remaining this month'}</p>
        <h2 className={`wallet-balance ${monthlyRemaining < 0 ? 'negative' : ''}`}>
          {monthlyRemaining < 0 ? '-' : ''}{currency.symbol}{formatMoney(Math.abs(monthlyRemaining))}
        </h2>
      </div>
      <div className="wallet-footer">
        <p>Budget: {currency.symbol}{formatMoney(monthlyBudget)}</p>
        <p>Spent: {currency.symbol}{formatMoney(monthlySpending)}</p>
      </div>
      <button className="wallet-edit-btn" onClick={onEditBudget}>Edit this month’s budget</button>
    </div>

    <div className="history-section">
      <h3 className="settings-title">All months</h3>
      <div className="history-list">
        {monthHistory.map(item => (
          <button
            key={item.month}
            className={`history-item ${item.month === selectedMonth ? 'active' : ''}`}
            onClick={() => setSelectedMonth(item.month)}
          >
            <div>
              <strong>{formatMonth(item.month)}</strong>
              <span>{currency.symbol}{formatMoney(item.spent)} spent of {currency.symbol}{formatMoney(item.budget)}</span>
            </div>
            <span className={item.remaining < 0 ? 'history-negative' : 'history-positive'}>
              {item.remaining < 0 ? '-' : '+'}{currency.symbol}{formatMoney(Math.abs(item.remaining))}
            </span>
          </button>
        ))}
      </div>
    </div>
  </div>
);

const BottomNav = ({ activeTab, setActiveTab, setIsChangingCurrency }) => (
  <nav className="bottom-nav">
    <button
      className={`nav-item ${activeTab === 'home' ? 'active' : ''}`}
      onClick={() => setActiveTab('home')}
      aria-label="Home"
    >
      <Home size={24} />
    </button>
    <button
      className={`nav-item ${activeTab === 'trending' ? 'active' : ''}`}
      onClick={() => setActiveTab('trending')}
      aria-label="Analytics"
    >
      <TrendingUp size={24} />
    </button>
    <div className="nav-spacer"></div>
    <button
      className={`nav-item ${activeTab === 'wallet' ? 'active' : ''}`}
      onClick={() => setActiveTab('wallet')}
      aria-label="Budget history"
    >
      <Wallet size={24} />
    </button>
    <button className="nav-item" onClick={() => setIsChangingCurrency(true)} aria-label="Change currency">
      <Coins size={24} />
    </button>
  </nav>
);

const AddExpenseModal = ({
  editingId,
  formData,
  setFormData,
  handleSubmit,
  cancelForm,
  currency,
  categories,
  deleteExpense,
  addCustomCategory
}) => {
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  const saveNewCategory = () => {
    const id = addCustomCategory(newCategoryName);
    if (!id) return;
    setFormData({ ...formData, category: id });
    setNewCategoryName('');
    setIsAddingCategory(false);
  };

  return (
  <div className="modal-overlay" onClick={cancelForm}>
    <div className="card modal-card" onClick={(event) => event.stopPropagation()}>
      <button className="close-btn" onClick={cancelForm} aria-label="Close expense form">
        <X size={20} />
      </button>
      <div className="expense-modal-heading">
        <div className="expense-modal-icon"><Wallet size={27} /></div>
        <div>
          <h2 className="modal-title">{editingId ? 'Edit Expense' : 'Add New Expense'}</h2>
          <p>Record your expense quickly and easily.</p>
        </div>
      </div>
      <form onSubmit={handleSubmit} className="modal-form">
        <div className="form-group">
          <label>Title</label>
          <div className="field-with-icon">
            <Tag size={20} />
            <input
              autoFocus
              className="input"
              placeholder="What was this for?"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              required
            />
          </div>
        </div>
        <div className="form-row">
          <div className="form-group">
            <label>Amount ({currency.symbol})</label>
            <div className="field-with-icon">
              <Coins size={20} />
              <input
                type="number" min="0" step="0.01" className="input" placeholder="0.00"
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                required
              />
            </div>
          </div>
          <div className="form-group">
            <label>Date</label>
            <div className="field-with-icon">
              <CalendarDays size={20} />
              <input
                type="date" className="input"
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              />
            </div>
          </div>
        </div>
        <div className="form-group">
          <label>Category</label>
          <div className="field-with-icon">
            <Shapes size={20} />
            <select
              className="input select-input"
              value={formData.category}
              onChange={(e) => {
                if (e.target.value === '__add_category__') {
                  setIsAddingCategory(true);
                  return;
                }
                setFormData({ ...formData, category: e.target.value });
              }}
            >
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
              <option value="__add_category__">+ Add new category</option>
            </select>
          </div>
          {isAddingCategory && (
            <div className="new-category-row">
              <input
                className="input"
                value={newCategoryName}
                onChange={(event) => setNewCategoryName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    saveNewCategory();
                  }
                }}
                placeholder="Category name"
                autoFocus
              />
              <button type="button" className="btn btn-primary" onClick={saveNewCategory}>Add</button>
            </div>
          )}
        </div>
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={cancelForm}>Cancel</button>
          <button type="submit" className="btn btn-primary">
            {editingId ? <><Check size={20} /> Update</> : <><Plus size={20} /> Add Expense</>}
          </button>
        </div>
        {editingId && (
          <button type="button" className="delete-expense-btn" onClick={() => deleteExpense(editingId)}>
            <Trash2 size={18} /> Delete expense
          </button>
        )}
      </form>
    </div>
  </div>
  );
};

const CurrencyModal = ({ CURRENCIES, currency, setCurrency, setIsChangingCurrency }) => {
  const getCurrencyColor = (code) => {
    const colors = {
      USD: '#3b82f6',
      EUR: '#8b5cf6',
      GBP: '#ec4899',
      JPY: '#f59e0b',
      BDT: '#10b981'
    };
    return colors[code] || '#64748b';
  };

  return (
    <div className="modal-overlay" onClick={() => setIsChangingCurrency(false)}>
      <div className="card modal-card currency-modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header-simple">
          <h2 className="modal-title">Select Currency</h2>
          <p className="modal-subtitle">Choose your preferred currency for all transactions</p>
        </div>
        <div className="currency-list-premium">
          {CURRENCIES.map(curr => {
            const isActive = currency.code === curr.code;
            const color = getCurrencyColor(curr.code);
            return (
              <button
                key={curr.code}
                className={`curr-card ${isActive ? 'active' : ''}`}
                style={{ '--curr-color': color }}
                onClick={() => {
                  setCurrency(curr);
                  setIsChangingCurrency(false);
                }}
              >
                <div className="curr-icon-bg">
                  <span className="curr-sym">{curr.symbol}</span>
                </div>
                <div className="curr-text">
                  <span className="curr-name-full">{curr.name}</span>
                  <span className="curr-code-short">{curr.code}</span>
                </div>
                {isActive && <div className="active-dot"></div>}
              </button>
            );
          })}
        </div>
        <button className="btn btn-ghost full-width mt-1" onClick={() => setIsChangingCurrency(false)}>
          Close
        </button>
      </div>
    </div>
  );
};

export default App;
