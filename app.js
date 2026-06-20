// state management
const STATE_KEY = 'verdant_footprint_state';

let state = {
  activities: [],
  targetGoal: 500, // kg CO2 per month this is the target goal
  streak: 0
};

// Emission factors configuration
const EMISSION_FACTORS = {
  transport: {
    car_gas: { name: 'Car (Gasoline)', factor: 0.21, unit: 'km' },
    car_diesel: { name: 'Car (Diesel)', factor: 0.17, unit: 'km' },
    car_hybrid: { name: 'Car (Hybrid)', factor: 0.11, unit: 'km' },
    car_electric: { name: 'Car (Electric)', factor: 0.05, unit: 'km' },
    public_transit: { name: 'Public Transit (Bus/Train)', factor: 0.07, unit: 'km' },
    flight: { name: 'Flight', factor: 0.15, unit: 'km' },
    walk_bike: { name: 'Walk / Bicycle', factor: 0.00, unit: 'km' }
  },
  energy: {
    electricity: { name: 'Electricity', factor: 0.38, unit: 'kWh' },
    natural_gas: { name: 'Natural Gas', factor: 0.18, unit: 'kWh' },
    heating_oil: { name: 'Heating Oil', factor: 2.68, unit: 'Liters' },
    coal: { name: 'Coal Heating', factor: 0.95, unit: 'kg' }
  },
  food: {
    heavy_meat: { name: 'Heavy Meat Diet', factor: 8.5, unit: 'days' },
    avg_meat: { name: 'Average Meat Diet', factor: 6.0, unit: 'days' },
    vegetarian: { name: 'Vegetarian Diet', factor: 3.8, unit: 'days' },
    vegan: { name: 'Vegan Diet', factor: 2.5, unit: 'days' }
  },
  shopping: {
    clothing: { name: 'New Clothes Item', factor: 15.0, unit: 'items' },
    electronics: { name: 'New Electronics Item', factor: 80.0, unit: 'items' },
    domestic_waste: { name: 'Domestic Waste', factor: 0.50, unit: 'kg' },
    plastics: { name: 'Single-use Plastics', factor: 0.10, unit: 'items' }
  }
};

// Tips list data matching reference
const TIPS_DATABASE = [
  { category: 'transport', title: 'Switch one car trip per week to cycling or walking', savings: '~10 kg CO₂/month', level: 'easy' },
  { category: 'transport', title: 'Use public transit for your daily commute', savings: '~80 kg CO₂/month', level: 'medium' },
  { category: 'transport', title: 'Combine errands into a single trip', savings: '~5 kg CO₂/month', level: 'easy' },
  { category: 'energy', title: 'Replace bulbs with LEDs and unplug standby devices', savings: '~20 kg CO₂/month', level: 'easy' },
  { category: 'energy', title: 'Lower thermostat by 1°C in winter', savings: '~30 kg CO₂/month', level: 'easy' },
  { category: 'energy', title: 'Switch to a green electricity provider', savings: '~150 kg CO₂/month', level: 'medium' },
  { category: 'food', title: 'Try meatless Mondays — one veg day per week', savings: '~22 kg CO₂/month', level: 'easy' },
  { category: 'food', title: 'Reduce beef consumption by half', savings: '~60 kg CO₂/month', level: 'medium' },
  { category: 'food', title: 'Buy local & seasonal produce', savings: '~10 kg CO₂/month', level: 'easy' },
  { category: 'shopping', title: 'Buy second-hand clothing when possible', savings: '~25 kg CO₂/month', level: 'easy' },
  { category: 'shopping', title: 'Repair instead of replace electronics', savings: '~40 kg CO₂/month', level: 'medium' },
  { category: 'shopping', title: 'Refuse single-use plastics; carry a reusable bag', savings: '~5 kg CO₂/month', level: 'easy' }
];

// Helper: Formats dates to YYYY-MM-DD
function formatDateString(date) {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// -------------------------------------------------------------
// CORE DATA METHODS
// -------------------------------------------------------------
function loadState() {
  const stored = localStorage.getItem(STATE_KEY);
  if (stored) {
    try {
      state = JSON.parse(stored);
    } catch (e) {
      console.error('Failed to parse state, initializing default.', e);
      initializeDefaultData();
    }
  } else {
    initializeDefaultData();
  }
}

function saveState() {
  localStorage.setItem(STATE_KEY, JSON.stringify(state));
}

function initializeDefaultData() {
  // Prepopulate with a mock activity matching the screenshot layout
  // 25 km commute on gasoline car on 2026-06-20 -> 5.25 kg
  const defaultDate = '2026-06-20';
  state.activities = [
    {
      id: 'mock-1',
      category: 'transport',
      typeKey: 'car_gas',
      typeName: 'Car (Gasoline)',
      amount: 25,
      unit: 'km',
      notes: 'commute',
      date: defaultDate,
      emission: 5.25
    }
  ];
  state.targetGoal = 500;
  state.streak = 1;
  saveState();
}

// Compute metrics based on logged activities
function computeMetrics() {
  let allTimeTotal = 0;
  let last7DaysTotal = 0;
  let last30DaysTotal = 0;
  
  const todayStr = formatDateString(new Date());
  const oneDay = 24 * 60 * 60 * 1000;
  const todayMs = new Date(todayStr).getTime();
  
  state.activities.forEach(act => {
    const actMs = new Date(act.date).getTime();
    allTimeTotal += act.emission;
    
    // Check if within last 7 days
    if (todayMs - actMs < 7 * oneDay && todayMs - actMs >= 0) {
      last7DaysTotal += act.emission;
    }
    // Check if within last 30 days
    if (todayMs - actMs < 30 * oneDay && todayMs - actMs >= 0) {
      last30DaysTotal += act.emission;
    }
  });

  // Calculate Streak
  const uniqueDates = [...new Set(state.activities.map(a => a.date))].sort().reverse();
  let streak = 0;
  
  if (uniqueDates.length > 0) {
    const latestLoggedDate = new Date(uniqueDates[0]);
    const today = new Date(todayStr);
    const diffDays = Math.floor((today - latestLoggedDate) / oneDay);
    
    if (diffDays <= 1) { // Logged today or yesterday
      streak = 1;
      for (let i = 0; i < uniqueDates.length - 1; i++) {
        const current = new Date(uniqueDates[i]);
        const next = new Date(uniqueDates[i + 1]);
        const dayDiff = Math.round((current - next) / oneDay);
        if (dayDiff === 1) {
          streak++;
        } else if (dayDiff > 1) {
          break;
        }
      }
    }
  }
  
  state.streak = streak;

  return {
    allTime: allTimeTotal,
    last7Days: last7DaysTotal,
    last30Days: last30DaysTotal,
    streak: streak,
    activitiesCount: state.activities.length
  };
}

// -------------------------------------------------------------
// UI RENDERING - TABS & ROUTING
// -------------------------------------------------------------
function setupNavigation() {
  const navBtns = document.querySelectorAll('.nav-btn');
  const sections = document.querySelectorAll('.tab-content');

  navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const tabName = btn.getAttribute('data-tab');
      
      navBtns.forEach(b => b.classList.remove('active'));
      sections.forEach(s => s.classList.remove('active-tab'));
      
      btn.classList.add('active');
      document.getElementById(`tab-${tabName}`).classList.add('active-tab');
      
      // Update specific page details if needed when opened
      if (tabName === 'dashboard') {
        renderDashboard();
      } else if (tabName === 'log') {
        renderLogTab();
      } else if (tabName === 'achievements') {
        renderAchievementsTab();
      } else if (tabName === 'tips') {
        renderTipsTab();
      }
    });
  });

  // Quick navigation buttons from Hero Card
  document.getElementById('go-to-log').addEventListener('click', () => {
    document.querySelector('.nav-btn[data-tab="log"]').click();
  });
  document.getElementById('go-to-tips').addEventListener('click', () => {
    document.querySelector('.nav-btn[data-tab="tips"]').click();
  });
}

// -------------------------------------------------------------
// DASHBOARD RENDERING
// -------------------------------------------------------------
function renderDashboard() {
  const metrics = computeMetrics();
  
  // Hero Values
  document.getElementById('hero-co2').textContent = metrics.last30Days.toFixed(2);
  const targetPercent = Math.min((metrics.last30Days / state.targetGoal) * 100, 100);
  document.getElementById('hero-percent').textContent = targetPercent.toFixed(1);
  
  // Radial Goal Meter
  document.getElementById('goal-percent-text').textContent = `${Math.round((metrics.last30Days / state.targetGoal) * 100)}%`;
  document.getElementById('target-value').textContent = state.targetGoal;
  
  const progressBar = document.getElementById('goal-progress-bar');
  const strokeOffset = 314.16 - (314.16 * Math.min(metrics.last30Days / state.targetGoal, 1));
  progressBar.style.strokeDashoffset = strokeOffset;
  
  // Quick Metrics Strip
  document.getElementById('metric-alltime').textContent = metrics.allTime.toFixed(2);
  document.getElementById('metric-7days').textContent = metrics.last7Days.toFixed(2);
  document.getElementById('metric-streak').textContent = metrics.streak;
  document.getElementById('metric-activities').textContent = metrics.activitiesCount;
  
  // Custom SVG Trend Line Chart (Last 30 Days)
  renderTrendChart();
  
  // Donut Category breakdown
  renderDonutChart();
  
  // AI Coach Insights
  renderAICoachInsights(metrics);
}

// Render trend chart dynamically
function renderTrendChart() {
  const svg = document.getElementById('trend-svg');
  const labelsContainer = document.getElementById('trend-x-labels');
  svg.innerHTML = '';
  labelsContainer.innerHTML = '';
  
  const width = 500;
  const height = 200;
  const paddingLeft = 30;
  const paddingRight = 10;
  const paddingTop = 20;
  const paddingBottom = 20;
  
  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;
  
  // Get last 30 days dates list
  const dates = [];
  const oneDay = 24 * 60 * 60 * 1000;
  const today = new Date();
  
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today.getTime() - i * oneDay);
    dates.push(formatDateString(d));
  }
  
  // Calculate daily emissions
  const dailyEmissions = dates.map(dateStr => {
    return state.activities
      .filter(act => act.date === dateStr)
      .reduce((sum, act) => sum + act.emission, 0);
  });
  
  // Cumulative emission mapping (matching screenshot curve)
  let cumulative = 0;
  const cumulativeEmissions = dailyEmissions.map(val => {
    cumulative += val;
    return cumulative;
  });
  
  const maxVal = Math.max(...cumulativeEmissions, 10); // at least 10 for grid scaling
  
  // Draw Grid lines
  // Horizontal lines
  const gridLinesCount = 4;
  for (let i = 0; i <= gridLinesCount; i++) {
    const y = paddingTop + (chartHeight / gridLinesCount) * i;
    const gridVal = (maxVal - (maxVal / gridLinesCount) * i).toFixed(1);
    
    // Line
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', paddingLeft);
    line.setAttribute('y1', y);
    line.setAttribute('x2', width - paddingRight);
    line.setAttribute('y2', y);
    line.setAttribute('stroke', '#e9ecef');
    line.setAttribute('stroke-width', '1');
    svg.appendChild(line);
    
    // Y-Axis label
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', paddingLeft - 5);
    text.setAttribute('y', y + 3);
    text.setAttribute('text-anchor', 'end');
    text.setAttribute('fill', '#6c757d');
    text.setAttribute('font-size', '9px');
    text.textContent = gridVal;
    svg.appendChild(text);
  }
  
  // Build line path points
  const points = [];
  dates.forEach((date, i) => {
    const x = paddingLeft + (chartWidth / 29) * i;
    const y = paddingTop + chartHeight - (chartHeight * (cumulativeEmissions[i] / maxVal));
    points.push({ x, y });
  });
  
  // Draw Grid Vertical Lines for dates
  const labelInterval = 5;
  dates.forEach((dateStr, i) => {
    if (i % labelInterval === 0 || i === 29) {
      const pt = points[i];
      // Vertical line
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', pt.x);
      line.setAttribute('y1', paddingTop);
      line.setAttribute('x2', pt.x);
      line.setAttribute('y2', paddingTop + chartHeight);
      line.setAttribute('stroke', '#f1f3f5');
      line.setAttribute('stroke-width', '1');
      svg.appendChild(line);
      
      // X Label
      const split = dateStr.split('-');
      const label = `${split[1]}-${split[2]}`;
      const div = document.createElement('div');
      div.textContent = label;
      labelsContainer.appendChild(div);
    }
  });

  // Render Line and Gradient fill
  if (points.length > 0) {
    const linePath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    let pathD = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      pathD += ` L ${points[i].x} ${points[i].y}`;
    }
    linePath.setAttribute('d', pathD);
    linePath.setAttribute('fill', 'none');
    linePath.setAttribute('stroke', '#0f5132'); // Brand green line
    linePath.setAttribute('stroke-width', '2');
    linePath.setAttribute('stroke-linecap', 'round');
    linePath.setAttribute('stroke-linejoin', 'round');
    
    // Polygon for gradient underneath
    const fillPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const fillD = `${pathD} L ${points[points.length - 1].x} ${paddingTop + chartHeight} L ${points[0].x} ${paddingTop + chartHeight} Z`;
    fillPath.setAttribute('d', fillD);
    
    // Create linear gradient
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    const gradient = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
    gradient.setAttribute('id', 'chart-grad');
    gradient.setAttribute('x1', '0%');
    gradient.setAttribute('y1', '0%');
    gradient.setAttribute('x2', '0%');
    gradient.setAttribute('y2', '100%');
    
    const stop1 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
    stop1.setAttribute('offset', '0%');
    stop1.setAttribute('stop-color', '#0f5132');
    stop1.setAttribute('stop-opacity', '0.15');
    
    const stop2 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
    stop2.setAttribute('offset', '100%');
    stop2.setAttribute('stop-color', '#0f5132');
    stop2.setAttribute('stop-opacity', '0');
    
    gradient.appendChild(stop1);
    gradient.appendChild(stop2);
    defs.appendChild(gradient);
    svg.appendChild(defs);
    
    fillPath.setAttribute('fill', 'url(#chart-grad)');
    
    svg.appendChild(fillPath);
    svg.appendChild(linePath);
  }
}

// Donut Chart logic
function renderDonutChart() {
  const segmentsGroup = document.getElementById('donut-segments');
  segmentsGroup.innerHTML = '';
  
  // Aggregate emissions by category
  const categories = { transport: 0, energy: 0, food: 0, shopping: 0 };
  state.activities.forEach(act => {
    if (categories.hasOwnProperty(act.category)) {
      categories[act.category] += act.emission;
    }
  });
  
  const total = Object.values(categories).reduce((a, b) => a + b, 0);
  document.getElementById('donut-total-val').textContent = total.toFixed(2);
  
  // Update Legend Labels
  document.getElementById('legend-val-transport').textContent = `${categories.transport.toFixed(1)} kg`;
  document.getElementById('legend-val-energy').textContent = `${categories.energy.toFixed(1)} kg`;
  document.getElementById('legend-val-food').textContent = `${categories.food.toFixed(1)} kg`;
  document.getElementById('legend-val-shopping').textContent = `${categories.shopping.toFixed(1)} kg`;
  
  if (total === 0) {
    return;
  }
  
  // Draw SVG segments
  // Radius: 60, circumference: 376.99 (2 * PI * 60)
  const r = 60;
  const circ = 2 * Math.PI * r;
  let offset = 0;
  
  const catColors = {
    transport: '#0f5132',
    energy: '#ea580c',
    food: '#0284c7',
    shopping: '#64748b'
  };
  
  Object.keys(categories).forEach(cat => {
    const val = categories[cat];
    if (val === 0) return;
    
    const pct = val / total;
    const len = circ * pct;
    
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', '80');
    circle.setAttribute('cy', '80');
    circle.setAttribute('r', String(r));
    circle.setAttribute('class', 'donut-segment');
    circle.setAttribute('stroke', catColors[cat]);
    circle.setAttribute('stroke-dasharray', `${len} ${circ - len}`);
    circle.setAttribute('stroke-dashoffset', String(-offset));
    
    segmentsGroup.appendChild(circle);
    offset += len;
  });
}

// AI Coach recommendation text engine
function renderAICoachInsights(metrics) {
  const contentDiv = document.getElementById('ai-insight-content');
  
  // Aggregate data to make recommendations personalized
  const categories = { transport: 0, energy: 0, food: 0, shopping: 0 };
  state.activities.forEach(act => {
    if (categories.hasOwnProperty(act.category)) {
      categories[act.category] += act.emission;
    }
  });
  
  const total = Object.values(categories).reduce((a, b) => a + b, 0);
  
  let transportSection = '';
  if (categories.transport > 0) {
    const count = state.activities.filter(a => a.category === 'transport').length;
    transportSection = `
<li>
  <strong>🚗 Try Carpooling or Transit Once a Week</strong>
  <p>Your transport activities produced ${categories.transport.toFixed(2)} kg CO₂ over ${count} log(s). Replacing just one weekly car trip with walking, biking, or public transit can reduce your transport footprint by 15-20% (~18-22 kg CO₂/month).</p>
</li>
<li>
  <strong>🚲 Consider Biking for Shorter Segments</strong>
  <p>Many local trips are under 5 km. Swapping your car for a bicycle for short errands saves roughly 0.21 kg CO₂ per km while improving cardiovascular health.</p>
</li>`;
  } else {
    transportSection = `
<li>
  <strong>🚗 Baseline Carbon Logging</strong>
  <p>You haven't logged any transportation activities yet. Start tracking commutes or flights to build an accurate picture of your travel footprint.</p>
</li>`;
  }
  
  let energySection = '';
  if (categories.energy > 0) {
    energySection = `
<li>
  <strong>⚡ Optimize Household Energy Consumption</strong>
  <p>Your home energy footprint is ${categories.energy.toFixed(1)} kg CO₂. Consider lowering your thermostat by just 1°C in winter to shave 5-10% off heating emissions, or shift appliances to off-peak hours.</p>
</li>`;
  } else {
    energySection = `
<li>
  <strong>⚡ Log Your Home Energy Use</strong>
  <p>Since you haven't tracked energy yet, this is a great next step! Understanding your electricity (kWh) and gas usage helps uncover localized efficiency opportunities. Switching to LED bulbs alone can reduce home footprint by ~20 kg CO₂/month.</p>
</li>`;
  }
  
  let foodSection = '';
  if (categories.food > 0) {
    foodSection = `
<li>
  <strong>🥗 Fine-Tune Your Eating Habits</strong>
  <p>Your food footprint stands at ${categories.food.toFixed(1)} kg CO₂. Transitioning one heavy meat day to vegetarian or vegan meals will reduce food emissions by 35-50% for those days.</p>
</li>`;
  } else {
    foodSection = `
<li>
  <strong>🥗 Track Your Food Patterns</strong>
  <p>Adding dietary logging will reveal easy, high-impact reductions. Even one meat-free day per week typically saves 12-16 kg CO₂/month.</p>
</li>`;
  }
  
  // Format current date and time for the source timestamp
  const now = new Date();
  const formatTime = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const formatDate = now.toLocaleDateString([], { month: '2-digit', day: '2-digit', year: 'numeric' });
  
  const markdownHTML = `
    <h1>Your Personalized Carbon Reduction Plan 🌴</h1>
    <p>Great job starting your tracking journey! Here's how to build on that ${metrics.streak}-day streak:</p>
    <ul>
      ${transportSection}
      ${energySection}
      ${foodSection}
    </ul>
    <p>You're well below your ${state.targetGoal} kg target — awesome! Focus on sustainable habits rather than perfection. Keep that logging streak active! 💚</p>
    <span class="insight-footer">Source: database-comparison — ${formatDate}, ${formatTime}</span>
  `;
  
  contentDiv.innerHTML = markdownHTML;
}

// -------------------------------------------------------------
// LOG TAB RENDERING & HANDLING
// -------------------------------------------------------------
let activeFormCategory = 'transport';

function renderLogTab() {
  setupCategoryTabButtons();
  renderFormInputs();
  renderRecentActivitiesList();
}

function setupCategoryTabButtons() {
  const formTabBtns = document.querySelectorAll('.form-tab-btn');
  formTabBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const cat = btn.getAttribute('data-category');
      formTabBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeFormCategory = cat;
      renderFormInputs();
    });
  });
}

function renderFormInputs() {
  const inputsArea = document.getElementById('form-inputs-area');
  inputsArea.innerHTML = '';
  
  let html = '';
  if (activeFormCategory === 'transport') {
    html = `
      <div class="form-group">
        <label for="activity-type">Activity Type</label>
        <select id="activity-type">
          <option value="car_gas">Car (Gasoline) - 0.21 kg/km</option>
          <option value="car_diesel">Car (Diesel) - 0.17 kg/km</option>
          <option value="car_hybrid">Car (Hybrid) - 0.11 kg/km</option>
          <option value="car_electric">Car (Electric) - 0.05 kg/km</option>
          <option value="public_transit">Public Transit (Bus/Train) - 0.07 kg/km</option>
          <option value="flight">Flight - 0.15 kg/km</option>
          <option value="walk_bike">Walk / Bicycle - 0.00 kg/km</option>
        </select>
      </div>
      <div class="form-group">
        <label for="activity-amount">Amount (km)</label>
        <input type="number" id="activity-amount" placeholder="e.g. 12 km" min="0.1" step="any" required>
      </div>
    `;
  } else if (activeFormCategory === 'energy') {
    html = `
      <div class="form-group">
        <label for="activity-type">Energy Source</label>
        <select id="activity-type">
          <option value="electricity">Electricity - 0.38 kg/kWh</option>
          <option value="natural_gas">Natural Gas - 0.18 kg/kWh</option>
          <option value="heating_oil">Heating Oil - 2.68 kg/L</option>
          <option value="coal">Coal Heating - 0.95 kg/kg</option>
        </select>
      </div>
      <div class="form-group">
        <label for="activity-amount">Usage Amount</label>
        <input type="number" id="activity-amount" placeholder="e.g. 100" min="0.1" step="any" required>
      </div>
    `;
  } else if (activeFormCategory === 'food') {
    html = `
      <div class="form-group">
        <label for="activity-type">Diet for the day</label>
        <select id="activity-type">
          <option value="heavy_meat">Heavy Meat Diet - 8.50 kg/day</option>
          <option value="avg_meat">Average Meat Diet - 6.00 kg/day</option>
          <option value="vegetarian">Vegetarian Diet - 3.80 kg/day</option>
          <option value="vegan">Vegan Diet - 2.50 kg/day</option>
        </select>
      </div>
      <div class="form-group">
        <label for="activity-amount">Number of days</label>
        <input type="number" id="activity-amount" value="1" min="1" max="31" step="1" required>
      </div>
    `;
  } else if (activeFormCategory === 'shopping') {
    html = `
      <div class="form-group">
        <label for="activity-type">Purchase / Waste Item</label>
        <select id="activity-type">
          <option value="clothing">New Clothes - 15.00 kg/item</option>
          <option value="electronics">New Electronics - 80.00 kg/item</option>
          <option value="domestic_waste">Domestic Waste - 0.50 kg/kg</option>
          <option value="plastics">Single-use Plastics - 0.10 kg/item</option>
        </select>
      </div>
      <div class="form-group">
        <label for="activity-amount">Quantity</label>
        <input type="number" id="activity-amount" placeholder="e.g. 1" min="0.1" step="any" required>
      </div>
    `;
  }
  
  inputsArea.innerHTML = html;
  
  // Set default date input value to today's date
  document.getElementById('activity-date').value = formatDateString(new Date());
  
  // Attach listeners to live updates of emissions before submission
  const amountInput = document.getElementById('activity-amount');
  const typeSelect = document.getElementById('activity-type');
  
  const updateEstimation = () => {
    const val = parseFloat(amountInput.value) || 0;
    const typeKey = typeSelect.value;
    const factorObj = EMISSION_FACTORS[activeFormCategory][typeKey];
    
    if (factorObj) {
      const co2 = val * factorObj.factor;
      document.getElementById('estimated-co2').textContent = co2.toFixed(2);
    }
  };
  
  amountInput.addEventListener('input', updateEstimation);
  typeSelect.addEventListener('change', updateEstimation);
  updateEstimation();
}

function renderRecentActivitiesList() {
  const list = document.getElementById('recent-activities-list');
  const countText = document.getElementById('recent-count-text');
  list.innerHTML = '';
  
  // Sort activities by date descending
  const sorted = [...state.activities].sort((a, b) => new Date(b.date) - new Date(a.date));
  countText.textContent = `${sorted.length} total`;
  
  if (sorted.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/></svg>
        <p>No activities logged yet.</p>
        <span style="font-size:0.75rem;">Log what you did today on the left!</span>
      </div>
    `;
    return;
  }
  
  const catIcons = {
    transport: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="3" width="22" height="13" rx="2" ry="2"/><line x1="12" y1="16" x2="12" y2="21"/><line x1="8" y1="21" x2="16" y2="21"/></svg>',
    energy: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
    food: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>',
    shopping: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>'
  };
  
  sorted.forEach(act => {
    const item = document.createElement('div');
    item.className = 'activity-item';
    
    // Meta string details format: "25 km · 2026-06-20 · commute" or "1 days · 2026-06-20 · diet"
    const notesStr = act.notes ? ` · ${act.notes}` : '';
    const metaText = `${act.amount} ${act.unit} · ${act.date}${notesStr}`;
    
    item.innerHTML = `
      <div class="activity-icon-container bg-${act.category}-icon">
        ${catIcons[act.category]}
      </div>
      <div class="activity-details">
        <span class="title">${act.typeName}</span>
        <span class="meta">${metaText}</span>
      </div>
      <div class="activity-emission">
        <span class="activity-emission-val">${act.emission.toFixed(2)} kg</span>
        <button class="btn-icon delete-act-btn" data-id="${act.id}" title="Remove entry">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
        </button>
      </div>
    `;
    
    list.appendChild(item);
  });
  
  // Attach delete buttons listeners
  document.querySelectorAll('.delete-act-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      state.activities = state.activities.filter(a => a.id !== id);
      saveState();
      renderRecentActivitiesList();
      renderDashboard(); // Update stats in background
    });
  });
}

function handleFormSubmission(e) {
  e.preventDefault();
  
  const amountVal = parseFloat(document.getElementById('activity-amount').value);
  const typeKey = document.getElementById('activity-type').value;
  const notesVal = document.getElementById('activity-notes').value.trim();
  const dateVal = document.getElementById('activity-date').value;
  
  if (isNaN(amountVal) || amountVal <= 0) return;
  
  const factorObj = EMISSION_FACTORS[activeFormCategory][typeKey];
  if (!factorObj) return;
  
  const co2 = amountVal * factorObj.factor;
  
  const newActivity = {
    id: 'act-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
    category: activeFormCategory,
    typeKey: typeKey,
    typeName: factorObj.name,
    amount: amountVal,
    unit: factorObj.unit,
    notes: notesVal,
    date: dateVal,
    emission: co2
  };
  
  state.activities.push(newActivity);
  saveState();
  
  // Reset form inputs (except date)
  document.getElementById('activity-amount').value = '';
  document.getElementById('activity-notes').value = '';
  
  // Re-render
  renderLogTab();
}

// -------------------------------------------------------------
// ACHIEVEMENTS TAB RENDERING
// -------------------------------------------------------------
function renderAchievementsTab() {
  const metrics = computeMetrics();
  
  document.getElementById('achievement-streak-days').textContent = metrics.streak;
  
  const container = document.getElementById('achievements-grid');
  container.innerHTML = '';
  
  // Achievements database checks
  const achievements = [
    {
      id: 'first_step',
      name: 'First Step',
      desc: 'Log your first activity',
      target: 1,
      current: metrics.activitiesCount >= 1 ? 1 : 0,
      icon: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 18a2 2 0 0 0-2-2H9a2 2 0 0 0-2 2v3h10v-3Z"/><path d="M19 2a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v10h14V2Z"/><path d="M12 12V2"/></svg>'
    },
    {
      id: 'consistent_tracker',
      name: 'Consistent Tracker',
      desc: 'Log activities 7 days in a row',
      target: 7,
      current: metrics.streak,
      icon: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>'
    },
    {
      id: 'two_week_warrior',
      name: 'Two-Week Warrior',
      desc: '14-day logging streak',
      target: 14,
      current: metrics.streak,
      icon: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>'
    },
    {
      id: 'all_rounder',
      name: 'All Rounder',
      desc: 'Log activities in all 4 categories',
      target: 4,
      current: getCategoryVarietyCount(),
      icon: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>'
    },
    {
      id: 'data_diary',
      name: 'Data Diary',
      desc: 'Log 25 activities total',
      target: 25,
      current: metrics.activitiesCount,
      icon: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>'
    },
    {
      id: 'carbon_aware',
      name: 'Carbon Aware',
      desc: 'Track 100 kg of CO₂ emissions',
      target: 100,
      current: Math.round(metrics.allTime * 10) / 10,
      icon: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 3.5 1 9.8a7 7 0 0 1-9 8.2Z"/></svg>'
    }
  ];
  
  achievements.forEach(ach => {
    const isEarned = ach.current >= ach.target;
    const progressPercent = Math.min((ach.current / ach.target) * 100, 100);
    
    const card = document.createElement('div');
    card.className = `achievement-card card ${isEarned ? 'earned' : ''}`;
    
    card.innerHTML = `
      <div class="achievement-top">
        <div class="achievement-icon-wrapper">
          ${ach.icon}
        </div>
        <span class="achievement-badge">${isEarned ? 'Earned' : 'Locked'}</span>
      </div>
      <div class="achievement-info">
        <h3>${ach.name}</h3>
        <p>${ach.desc}</p>
      </div>
      <div class="achievement-progress-area">
        <div class="achievement-bar-bg">
          <div class="achievement-bar-fill" style="width: ${progressPercent}%;"></div>
        </div>
        <div class="achievement-progress-labels">
          <span>${ach.current}/${ach.target}</span>
          <span>${Math.round(progressPercent)}%</span>
        </div>
      </div>
    `;
    container.appendChild(card);
  });
}

function getCategoryVarietyCount() {
  const cats = new Set(state.activities.map(a => a.category));
  return cats.size;
}

// -------------------------------------------------------------
// TIPS LIBRARY TAB RENDERING
// -------------------------------------------------------------
let activeTipFilter = 'all';

function renderTipsTab() {
  setupTipsFilters();
  renderTipsGrid();
}

function setupTipsFilters() {
  const filterBtns = document.querySelectorAll('.filter-btn');
  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeTipFilter = btn.getAttribute('data-filter');
      renderTipsGrid();
    });
  });
}

function renderTipsGrid() {
  const grid = document.getElementById('tips-grid');
  grid.innerHTML = '';
  
  const filtered = TIPS_DATABASE.filter(tip => {
    if (activeTipFilter === 'all') return true;
    return tip.category === activeTipFilter;
  });
  
  const catIcons = {
    transport: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="3" width="22" height="13" rx="2" ry="2"/><line x1="12" y1="16" x2="12" y2="21"/><line x1="8" y1="21" x2="16" y2="21"/></svg>',
    energy: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
    food: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>',
    shopping: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>'
  };

  filtered.forEach(tip => {
    const card = document.createElement('div');
    card.className = 'tip-card card';
    
    card.innerHTML = `
      <div class="tip-header icon-${tip.category}">
        ${catIcons[tip.category]}
      </div>
      <h3 class="tip-title">${tip.title}</h3>
      <div class="tip-footer-meta">
        <span class="tip-savings">${tip.savings}</span>
        <span class="tip-badge ${tip.level}">${tip.level}</span>
      </div>
    `;
    
    grid.appendChild(card);
  });
}

// -------------------------------------------------------------
// GOAL MODAL MANAGEMENT
// -------------------------------------------------------------
function setupGoalModal() {
  const modal = document.getElementById('goal-modal');
  const editBtn = document.getElementById('edit-goal-btn');
  const cancelBtn = document.getElementById('cancel-goal-btn');
  const saveBtn = document.getElementById('save-goal-btn');
  const closeBtn = document.getElementById('close-goal-modal');
  const input = document.getElementById('monthly-target-input');

  const openModal = () => {
    input.value = state.targetGoal;
    modal.classList.add('open');
  };
  
  const closeModal = () => {
    modal.classList.remove('open');
  };
  
  editBtn.addEventListener('click', openModal);
  cancelBtn.addEventListener('click', closeModal);
  closeBtn.addEventListener('click', closeModal);
  
  saveBtn.addEventListener('click', () => {
    const val = parseInt(input.value);
    if (!isNaN(val) && val >= 10 && val <= 10000) {
      state.targetGoal = val;
      saveState();
      renderDashboard();
      closeModal();
    }
  });

  // Close when overlay is clicked
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      closeModal();
    }
  });
}

// -------------------------------------------------------------
// INITIALIZATION
// -------------------------------------------------------------
window.addEventListener('DOMContentLoaded', () => {
  loadState();
  setupNavigation();
  setupGoalModal();
  
  // Attach activity log submit listener
  document.getElementById('activity-form').addEventListener('submit', handleFormSubmission);
  
  // Render default Dashboard
  renderDashboard();
});
