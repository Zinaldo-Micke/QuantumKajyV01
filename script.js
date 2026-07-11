/* ============================================================
   QuantumCalc PRO — script.js
   Zinaldo Quantum Lab
   ============================================================ */

'use strict';

/* ──────────────────────────────────────────────────────────
   NAVIGATION
────────────────────────────────────────────────────────── */
(function initNav() {
  const navBtns = document.querySelectorAll('.nav-btn');
  const views   = document.querySelectorAll('.view');

  navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.view;
      navBtns.forEach(b => b.classList.remove('active'));
      views.forEach(v => v.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('view-' + target).classList.add('active');
      if (target === 'history') renderHistory();
    });
  });
})();


/* ──────────────────────────────────────────────────────────
   CALCULATOR ENGINE
────────────────────────────────────────────────────────── */
const Calc = (() => {
  let expr       = '0';
  let memory     = 0;
  let lastResult = null;
  let freshResult = false; // after '=' was pressed

  const screenExpr   = document.getElementById('screen-expr');
  const screenResult = document.getElementById('screen-result');
  const screenMemory = document.getElementById('screen-memory');
  const screen       = document.querySelector('.calc-screen');

  function updateDisplay() {
    // Shrink font for long expressions
    const len = expr.length;
    screenExpr.style.fontSize = len > 16 ? '1.3rem' : len > 12 ? '1.7rem' : '2.2rem';
    screenExpr.textContent = expr;
  }

  function flash() {
    screen.classList.remove('flash');
    void screen.offsetWidth; // reflow
    screen.classList.add('flash');
    setTimeout(() => screen.classList.remove('flash'), 200);
  }

  function pushHistory(expression, result) {
    const history = getHistory();
    history.unshift({
      expr: expression,
      result: String(result),
      time: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    });
    // Keep last 50 entries
    localStorage.setItem('qcalc_history', JSON.stringify(history.slice(0, 50)));
  }

  function evaluate() {
    try {
      // Prepare expression: replace UI symbols with JS equivalents
      let raw = expr
        .replace(/×/g, '*')
        .replace(/÷/g, '/')
        .replace(/−/g, '-');

      // Safety: only allow math chars
      if (!/^[\d\s+\-*/().eE%]+$/.test(raw.replace(/Infinity|NaN/g, '0'))) {
        throw new Error('invalid');
      }

      // eslint-disable-next-line no-new-func
      const result = Function('"use strict"; return (' + raw + ')')();

      if (!isFinite(result)) throw new Error('Division par zéro');
      const rounded = parseFloat(result.toPrecision(12));
      screenResult.textContent = '= ' + rounded;
      flash();
      pushHistory(expr, rounded);
      lastResult = rounded;
      expr = String(rounded);
      freshResult = true;
      updateDisplay();
    } catch (err) {
      screenResult.textContent = '⚠ ' + (err.message === 'invalid' ? 'Expression invalide' : err.message);
    }
  }

  function factorial(n) {
    if (n < 0 || !Number.isInteger(n)) throw new Error('n doit être un entier positif');
    if (n > 20) throw new Error('n trop grand (max 20)');
    let r = 1;
    for (let i = 2; i <= n; i++) r *= i;
    return r;
  }

  function applyScientific(action) {
    const num = parseFloat(expr);
    const DEG_TO_RAD = Math.PI / 180;
    let result;
    switch (action) {
      case 'sin':  result = Math.sin(num * DEG_TO_RAD); break;
      case 'cos':  result = Math.cos(num * DEG_TO_RAD); break;
      case 'tan':  result = Math.tan(num * DEG_TO_RAD); break;
      case 'log':  result = Math.log10(num); break;
      case 'ln':   result = Math.log(num); break;
      case 'sqrt': result = Math.sqrt(num); break;
      case 'pow2': result = Math.pow(num, 2); break;
      case 'pow3': result = Math.pow(num, 3); break;
      case 'inv':  result = 1 / num; break;
      case 'pi':   expr = String(Math.PI); updateDisplay(); return;
      case 'e':    expr = String(Math.E);  updateDisplay(); return;
      case 'fact': result = factorial(num); break;
      default: return;
    }
    result = parseFloat(result.toPrecision(10));
    pushHistory(action + '(' + num + ')', result);
    expr = String(result);
    freshResult = true;
    screenResult.textContent = '= ' + result;
    flash();
    updateDisplay();
  }

  function applyProgrammer(action) {
    const num = Math.trunc(parseFloat(expr));
    let display = '';
    switch (action) {
      case 'bin': display = '0b' + (num >>> 0).toString(2); break;
      case 'oct': display = '0o' + (num >>> 0).toString(8); break;
      case 'hex': display = '0x' + (num >>> 0).toString(16).toUpperCase(); break;
      case 'and': expr += '&'; updateDisplay(); return;
      case 'or':  expr += '|'; updateDisplay(); return;
      case 'xor': expr += '^'; updateDisplay(); return;
      case 'not': display = String(~num); break;
      case 'lsh': expr += '<<'; updateDisplay(); return;
      case 'rsh': expr += '>>'; updateDisplay(); return;
    }
    if (display) {
      screenResult.textContent = display;
      flash();
    }
  }

  function handleAction(action) {
    // Digits
    if (/^[0-9]$/.test(action)) {
      if (expr === '0' || freshResult) { expr = action; freshResult = false; }
      else expr += action;
      screenResult.textContent = '';
      updateDisplay();
      return;
    }

    // Decimal
    if (action === '.') {
      if (freshResult) { expr = '0.'; freshResult = false; }
      else if (!expr.split(/[\+\-\*\/]/).pop().includes('.')) expr += '.';
      screenResult.textContent = '';
      updateDisplay();
      return;
    }

    // Operators
    if (['+', '-', '*', '/'].includes(action)) {
      freshResult = false;
      const last = expr.slice(-1);
      if (['+', '-', '*', '/'].includes(last)) expr = expr.slice(0, -1);
      expr += action;
      screenResult.textContent = '';
      updateDisplay();
      return;
    }

    switch (action) {
      case '=':       evaluate(); break;
      case 'clear':   expr = '0'; freshResult = false; screenResult.textContent = ''; screenMemory.textContent = ''; updateDisplay(); break;
      case 'backspace':
        if (freshResult) { expr = '0'; freshResult = false; }
        else expr = expr.length > 1 ? expr.slice(0, -1) : '0';
        updateDisplay();
        break;
      case 'sign':
        if (expr !== '0') expr = expr.startsWith('-') ? expr.slice(1) : '-' + expr;
        updateDisplay();
        break;
      case 'percent':
        try { expr = String(parseFloat(expr) / 100); } catch(_) {}
        updateDisplay();
        break;
      case 'mc':  memory = 0; screenMemory.textContent = ''; break;
      case 'mr':
        expr = String(memory);
        freshResult = true;
        screenMemory.textContent = 'MEM: ' + memory;
        updateDisplay();
        break;
      case 'ms':
        memory += parseFloat(expr) || 0;
        screenMemory.textContent = 'MEM: ' + memory;
        break;
      default: break;
    }
  }

  // Public: inject value from constants panel
  function injectValue(val) {
    expr = String(val);
    freshResult = true;
    screenResult.textContent = '';
    updateDisplay();
    flash();
  }

  return { handleAction, applyScientific, applyProgrammer, injectValue };
})();


/* ──────────────────────────────────────────────────────────
   KEYPAD EVENTS
────────────────────────────────────────────────────────── */
(function initKeypad() {
  document.querySelectorAll('.keypad .btn').forEach(btn => {
    btn.addEventListener('click', () => Calc.handleAction(btn.dataset.action));
    // Ripple effect
    btn.addEventListener('mousedown', e => {
      const rect = btn.getBoundingClientRect();
      btn.style.setProperty('--x', ((e.clientX - rect.left) / rect.width * 100) + '%');
      btn.style.setProperty('--y', ((e.clientY - rect.top) / rect.height * 100) + '%');
    });
  });

  document.querySelectorAll('.btn-sci').forEach(btn => {
    btn.addEventListener('click', () => Calc.applyScientific(btn.dataset.action));
  });
  document.querySelectorAll('.btn-prog').forEach(btn => {
    btn.addEventListener('click', () => Calc.applyProgrammer(btn.dataset.action));
  });
})();


/* ──────────────────────────────────────────────────────────
   KEYBOARD SUPPORT
────────────────────────────────────────────────────────── */
(function initKeyboard() {
  const keyMap = {
    '0':'0','1':'1','2':'2','3':'3','4':'4',
    '5':'5','6':'6','7':'7','8':'8','9':'9',
    '+':'+','-':'-','*':'*','/':'/','.':'.',
    'Enter':'=','=':'=',
    'Backspace':'backspace','Delete':'clear','Escape':'clear',
  };
  document.addEventListener('keydown', e => {
    // Ignore if focus is inside an input
    if (e.target.tagName === 'INPUT') return;
    const action = keyMap[e.key];
    if (action) {
      e.preventDefault();
      Calc.handleAction(action);
      // Visual feedback on corresponding button
      const btn = document.querySelector(`.keypad .btn[data-action="${action}"]`);
      if (btn) { btn.classList.add('pressed'); setTimeout(() => btn.classList.remove('pressed'), 120); }
    }
  });
})();


/* ──────────────────────────────────────────────────────────
   MODE TOGGLE
────────────────────────────────────────────────────────── */
(function initModes() {
  const modeBtns = document.querySelectorAll('.mode-btn');
  const sciRow   = document.getElementById('sci-row');
  const progRow  = document.getElementById('prog-row');

  document.getElementById('btn-standard').addEventListener('click', () => {
    modeBtns.forEach(b => b.classList.remove('active'));
    document.getElementById('btn-standard').classList.add('active');
    sciRow.classList.remove('visible');
    progRow.classList.remove('visible');
  });
  document.getElementById('btn-scientific').addEventListener('click', () => {
    modeBtns.forEach(b => b.classList.remove('active'));
    document.getElementById('btn-scientific').classList.add('active');
    sciRow.classList.add('visible');
    progRow.classList.remove('visible');
  });
  document.getElementById('btn-programmer').addEventListener('click', () => {
    modeBtns.forEach(b => b.classList.remove('active'));
    document.getElementById('btn-programmer').classList.add('active');
    sciRow.classList.remove('visible');
    progRow.classList.add('visible');
  });
})();


/* ──────────────────────────────────────────────────────────
   UNIT CONVERSIONS
────────────────────────────────────────────────────────── */
(function initConversions() {
  // Celsius → Fahrenheit
  document.getElementById('conv-c').addEventListener('input', function() {
    const c = parseFloat(this.value);
    document.getElementById('conv-f').value = isNaN(c) ? '' : (c * 9/5 + 32).toFixed(4);
  });
  // km → miles
  document.getElementById('conv-km').addEventListener('input', function() {
    const km = parseFloat(this.value);
    document.getElementById('conv-mi').value = isNaN(km) ? '' : (km * 0.621371).toFixed(6);
  });
  // kg → lbs
  document.getElementById('conv-kg').addEventListener('input', function() {
    const kg = parseFloat(this.value);
    document.getElementById('conv-lb').value = isNaN(kg) ? '' : (kg * 2.20462).toFixed(6);
  });
})();


/* ──────────────────────────────────────────────────────────
   CONSTANTS
────────────────────────────────────────────────────────── */
(function initConstants() {
  document.querySelectorAll('.const-item').forEach(item => {
    item.addEventListener('click', () => {
      Calc.injectValue(item.dataset.value);
      // Switch to calculator view if not already there
      document.querySelector('.nav-btn[data-view="calculator"]').click();
    });
  });
})();


/* ──────────────────────────────────────────────────────────
   HISTORY
────────────────────────────────────────────────────────── */
function getHistory() {
  try { return JSON.parse(localStorage.getItem('qcalc_history')) || []; }
  catch(_) { return []; }
}

function renderHistory() {
  const list = document.getElementById('history-list');
  const history = getHistory();
  if (!history.length) {
    list.innerHTML = '<p class="history-empty">Aucun calcul enregistré.</p>';
    return;
  }
  list.innerHTML = history.map(item => `
    <div class="hist-item" data-result="${escHtml(item.result)}">
      <div>
        <div class="hist-expr">${escHtml(item.expr)}</div>
        <div class="hist-time">${escHtml(item.time)}</div>
      </div>
      <div class="hist-result">${escHtml(item.result)}</div>
    </div>
  `).join('');

  list.querySelectorAll('.hist-item').forEach(el => {
    el.addEventListener('click', () => {
      Calc.injectValue(el.dataset.result);
      document.querySelector('.nav-btn[data-view="calculator"]').click();
    });
  });
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

document.getElementById('btn-clear-hist').addEventListener('click', () => {
  localStorage.removeItem('qcalc_history');
  renderHistory();
});


/* ──────────────────────────────────────────────────────────
   LESSONS DATA
────────────────────────────────────────────────────────── */
const LESSONS = {
  algebra: {
    tag: 'Algèbre',
    title: 'Fondements de l\'Algèbre',
    intro: 'L\'algèbre est la branche des mathématiques qui utilise des symboles pour représenter des nombres et des relations entre eux.',
    sections: [
      {
        heading: 'Variables et expressions',
        body: 'Une variable est un symbole (souvent une lettre) représentant une valeur inconnue. Une expression algébrique combine variables et constantes avec des opérations.',
        formula: 'ax² + bx + c = 0'
      },
      {
        heading: 'Équations du second degré',
        body: 'La formule quadratique permet de résoudre toute équation de degré 2. Le discriminant Δ = b² − 4ac détermine le nombre de solutions réelles.',
        formula: 'x = (−b ± √(b² − 4ac)) / 2a'
      },
      {
        heading: 'Systèmes d\'équations',
        body: 'Un système d\'équations regroupe plusieurs équations à résoudre simultanément. Les méthodes de substitution et d\'élimination sont les plus courantes.',
        formula: '{ a₁x + b₁y = c₁\n{ a₂x + b₂y = c₂'
      }
    ],
    quizzes: [
      { q: 'Quel est le discriminant de x² − 5x + 6 = 0 ?', opts: ['1', '25', '−1', '4'], correct: 0 },
      { q: 'Combien de solutions réelles si Δ < 0 ?', opts: ['0', '1', '2', '∞'], correct: 0 },
      { q: 'Quelle est la racine de 2x − 8 = 0 ?', opts: ['2', '4', '−4', '8'], correct: 1 },
    ]
  },
  trigonometry: {
    tag: 'Trigonométrie',
    title: 'Trigonométrie & Cercle Unité',
    intro: 'La trigonométrie étudie les relations entre les angles et les côtés des triangles, avec des applications en physique, ingénierie et géographie.',
    sections: [
      {
        heading: 'Le cercle unité',
        body: 'Un cercle de rayon 1 centré à l\'origine. Pour un angle θ, le point sur le cercle a pour coordonnées (cos θ, sin θ).',
        formula: 'sin²θ + cos²θ = 1  (identité de Pythagore)'
      },
      {
        heading: 'Valeurs remarquables',
        body: 'Certains angles ont des valeurs exactes : sin(30°) = 1/2, sin(45°) = √2/2, sin(60°) = √3/2. Ces valeurs sont fondamentales.',
        formula: 'tan θ = sin θ / cos θ'
      },
      {
        heading: 'Formules d\'addition',
        body: 'Les formules d\'addition permettent de calculer les fonctions d\'une somme ou différence d\'angles.',
        formula: 'sin(a+b) = sin a·cos b + cos a·sin b'
      }
    ],
    quizzes: [
      { q: 'Quelle est la valeur de sin(90°) ?', opts: ['0', '1', '−1', '√2/2'], correct: 1 },
      { q: 'cos(0°) = ?', opts: ['0', '1', '−1', '0.5'], correct: 1 },
      { q: 'tan(45°) = ?', opts: ['0', '√3', '1', '√2/2'], correct: 2 },
    ]
  },
  calculus: {
    tag: 'Analyse',
    title: 'Calcul Différentiel',
    intro: 'Le calcul différentiel étudie la variation des fonctions. La dérivée mesure le taux de changement instantané d\'une fonction.',
    sections: [
      {
        heading: 'La dérivée',
        body: 'La dérivée f\'(x) d\'une fonction f en un point x représente la pente de la tangente à la courbe en ce point. Elle est la limite du taux d\'accroissement.',
        formula: 'f\'(x) = lim(h→0) [f(x+h) − f(x)] / h'
      },
      {
        heading: 'Règles de dérivation',
        body: 'La règle de puissance est la plus utilisée : la dérivée de xⁿ est n·xⁿ⁻¹. Les règles du produit et de la chaîne étendent ces calculs.',
        formula: '(xⁿ)\' = n·xⁿ⁻¹   |   (uv)\' = u\'v + uv\''
      },
      {
        heading: 'Applications',
        body: 'La dérivée permet de trouver les extrema d\'une fonction (maximum, minimum) en cherchant les points où f\'(x) = 0.',
        formula: 'f\'(x) = 0  →  extremum potentiel'
      }
    ],
    quizzes: [
      { q: 'Quelle est la dérivée de x³ ?', opts: ['x²', '3x', '3x²', 'x⁴/4'], correct: 2 },
      { q: 'Dérivée de la constante 7 ?', opts: ['7', '1', '0', '7x'], correct: 2 },
      { q: 'Dérivée de sin(x) ?', opts: ['-cos(x)', 'cos(x)', 'tan(x)', 'sin(x)'], correct: 1 },
    ]
  },
  statistics: {
    tag: 'Statistiques',
    title: 'Statistiques & Probabilités',
    intro: 'Les statistiques permettent de collecter, analyser et interpréter des données pour en extraire des informations significatives.',
    sections: [
      {
        heading: 'Tendance centrale',
        body: 'La moyenne arithmétique est la somme des valeurs divisée par leur nombre. La médiane est la valeur centrale d\'un ensemble trié.',
        formula: 'μ = (Σxᵢ) / n'
      },
      {
        heading: 'Dispersion',
        body: 'L\'écart-type mesure la dispersion des données autour de la moyenne. Une faible valeur indique des données regroupées ; une grande valeur, des données étalées.',
        formula: 'σ = √[ Σ(xᵢ − μ)² / n ]'
      },
      {
        heading: 'Probabilités',
        body: 'La probabilité d\'un événement est le rapport entre le nombre de cas favorables et le nombre total de cas possibles, entre 0 et 1.',
        formula: 'P(A) = cas favorables / cas totaux'
      }
    ],
    quizzes: [
      { q: 'Moyenne de {2, 4, 6, 8} ?', opts: ['4', '5', '6', '3'], correct: 1 },
      { q: 'P(A) peut-il valoir 1.5 ?', opts: ['Oui', 'Non', 'Parfois', 'Ça dépend'], correct: 1 },
      { q: 'L\'écart-type est toujours…', opts: ['Négatif', 'Nul', '≥ 0', '> 1'], correct: 2 },
    ]
  },
  complex: {
    tag: 'Complexes',
    title: 'Nombres Complexes',
    intro: 'Les nombres complexes étendent les réels en introduisant i, l\'unité imaginaire, définie par i² = −1.',
    sections: [
      {
        heading: 'Forme algébrique',
        body: 'Un nombre complexe s\'écrit z = a + bi où a est la partie réelle et b la partie imaginaire. L\'ensemble des complexes est noté ℂ.',
        formula: 'z = a + bi,  i² = −1'
      },
      {
        heading: 'Module et argument',
        body: 'Le module |z| est la distance de z à l\'origine dans le plan complexe. L\'argument est l\'angle que fait z avec l\'axe réel positif.',
        formula: '|z| = √(a² + b²)   |   arg(z) = arctan(b/a)'
      },
      {
        heading: 'Forme exponentielle',
        body: 'La formule d\'Euler relie la forme exponentielle des complexes aux fonctions trigonométriques.',
        formula: 'z = r·eⁱᶿ = r(cos θ + i·sin θ)'
      }
    ],
    quizzes: [
      { q: 'Quelle est la valeur de i² ?', opts: ['1', '−1', 'i', '0'], correct: 1 },
      { q: 'Module de z = 3 + 4i ?', opts: ['5', '7', '1', '√7'], correct: 0 },
      { q: 'Partie réelle de z = −2 + 5i ?', opts: ['5', '−2', '2', 'i'], correct: 1 },
    ]
  }
};


/* ──────────────────────────────────────────────────────────
   LESSON RENDERER
────────────────────────────────────────────────────────── */
const LessonState = { key: 'algebra', quizIdx: 0, score: 0, answered: false };

function renderLesson(key) {
  const lesson = LESSONS[key];
  LessonState.key = key;
  LessonState.quizIdx = 0;
  LessonState.score = 0;
  LessonState.answered = false;

  const progress = Math.round((LessonState.quizIdx / lesson.quizzes.length) * 100);

  const sectionsHTML = lesson.sections.map(s => `
    <div class="lesson-section">
      <h3>${escHtml(s.heading)}</h3>
      <p>${escHtml(s.body)}</p>
      <div class="formula-box">${escHtml(s.formula)}</div>
    </div>
  `).join('');

  const container = document.getElementById('lesson-content');
  container.innerHTML = `
    <div class="lesson-progress">
      <div class="lesson-progress-bar" id="lesson-progress-bar" style="width:${progress}%"></div>
    </div>
    <div class="lesson-hero">
      <span class="lesson-tag">${escHtml(lesson.tag)}</span>
      <h2 class="lesson-title">${escHtml(lesson.title)}</h2>
      <p class="lesson-intro">${escHtml(lesson.intro)}</p>
    </div>
    ${sectionsHTML}
    <div class="quiz-section" id="quiz-section"></div>
  `;

  renderQuiz();
}

function renderQuiz() {
  const lesson = LESSONS[LessonState.key];
  const quiz   = lesson.quizzes[LessonState.quizIdx];
  const section = document.getElementById('quiz-section');
  if (!quiz) {
    section.innerHTML = `
      <div class="quiz-label">Quiz terminé !</div>
      <p style="color:var(--green);font-weight:600;font-size:1rem;">
        Score : ${LessonState.score} / ${lesson.quizzes.length} 🎉
      </p>
    `;
    document.getElementById('lesson-progress-bar').style.width = '100%';
    return;
  }

  LessonState.answered = false;
  const optsHTML = quiz.opts.map((opt, i) => `
    <button class="quiz-opt" data-idx="${i}">${escHtml(opt)}</button>
  `).join('');

  section.innerHTML = `
    <div class="quiz-label">Quiz • Question ${LessonState.quizIdx + 1} / ${lesson.quizzes.length}</div>
    <div class="quiz-question">${escHtml(quiz.q)}</div>
    <div class="quiz-options">${optsHTML}</div>
    <div class="quiz-feedback" id="quiz-feedback"></div>
    <button class="quiz-next" id="quiz-next">Question suivante →</button>
  `;

  section.querySelectorAll('.quiz-opt').forEach(btn => {
    btn.addEventListener('click', () => {
      if (LessonState.answered) return;
      LessonState.answered = true;
      const chosen  = parseInt(btn.dataset.idx);
      const correct = quiz.correct;
      const feedback = document.getElementById('quiz-feedback');
      const nextBtn  = document.getElementById('quiz-next');

      section.querySelectorAll('.quiz-opt').forEach(b => b.classList.add('disabled'));

      if (chosen === correct) {
        btn.classList.add('correct');
        feedback.textContent = '✓ Bonne réponse !';
        feedback.className = 'quiz-feedback correct';
        LessonState.score++;
      } else {
        btn.classList.add('wrong');
        section.querySelectorAll('.quiz-opt')[correct].classList.add('correct');
        feedback.textContent = '✗ Mauvaise réponse. La bonne réponse était : ' + quiz.opts[correct];
        feedback.className = 'quiz-feedback wrong';
      }
      nextBtn.classList.add('visible');
    });
  });

  document.getElementById('quiz-next').addEventListener('click', () => {
    LessonState.quizIdx++;
    const progress = Math.round((LessonState.quizIdx / lesson.quizzes.length) * 100);
    document.getElementById('lesson-progress-bar').style.width = progress + '%';
    renderQuiz();
  });
}

// Init lessons nav
(function initLessons() {
  const navBtns = document.querySelectorAll('.lesson-nav-btn');
  navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      navBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderLesson(btn.dataset.lesson);
    });
  });
  // Render default
  renderLesson('algebra');
})();


/* ──────────────────────────────────────────────────────────
   CSS PRESSED STATE
────────────────────────────────────────────────────────── */
(function() {
  const style = document.createElement('style');
  style.textContent = `.btn.pressed { transform: scale(0.92); filter: brightness(1.3); }`;
  document.head.appendChild(style);
})();
