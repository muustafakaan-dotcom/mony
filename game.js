// ==========================================
// PARA ÜSTÜ VER! - Game Logic
// ==========================================

const GAME = {
    // State
    score: 0,
    customerCount: 0,
    bankruptcyLevel: 0,
    maxBankruptcy: 100,
    combo: 0,
    maxCombo: 0,
    timerSeconds: 20,
    timerInterval: null,
    currentTransaction: null,
    givenChange: [],
    isGameOver: false,
    difficulty: 1,

    // Denomination configs
    billDenominations: [100, 50, 20, 10, 5, 1],
    coinDenominations: [0.25, 0.10, 0.05, 0.01],

    // Bill color map for visual representation
    billColors: {
        100: 'linear-gradient(135deg, #2d6a3f, #4a7c59)',
        50: 'linear-gradient(135deg, #c2583e, #d4735e)',
        20: 'linear-gradient(135deg, #3a7553, #5a9573)',
        10: 'linear-gradient(135deg, #c4923a, #d4a54e)',
        5: 'linear-gradient(135deg, #6a4c93, #8a6cb3)',
        1: 'linear-gradient(135deg, #3d6b4f, #5d8b6f)'
    },

    coinColors: {
        0.25: 'radial-gradient(circle at 35% 35%, #e8e8e8, #c0c0c0)',
        0.10: 'radial-gradient(circle at 35% 35%, #e0e0e0, #a0a0a0)',
        0.05: 'radial-gradient(circle at 35% 35%, #e8c860, #b8860b)',
        0.01: 'radial-gradient(circle at 35% 35%, #e8a862, #cd7f32)'
    },

    // DOM Elements (cached)
    els: {}
};

// ==========================================
// INITIALIZATION
// ==========================================

function initGame() {
    cacheElements();
    setupEventListeners();
    showScreen('start');
}

function cacheElements() {
    GAME.els = {
        startScreen: document.getElementById('start-screen'),
        gameScreen: document.getElementById('game-screen'),
        gameoverScreen: document.getElementById('gameover-screen'),
        startBtn: document.getElementById('start-btn'),
        restartBtn: document.getElementById('restart-btn'),
        giveBtn: document.getElementById('give-btn'),
        undoBtn: document.getElementById('undo-btn'),
        clearBtn: document.getElementById('clear-btn'),
        scoreValue: document.getElementById('score-value'),
        customerValue: document.getElementById('customer-value'),
        timerValue: document.getElementById('timer-value'),
        bankruptcyBar: document.getElementById('bankruptcy-bar-inner'),
        bankruptcyPct: document.getElementById('bankruptcy-pct'),
        receiptTotal: document.getElementById('receipt-total'),
        receiptPaid: document.getElementById('receipt-paid'),
        receiptChange: document.getElementById('receipt-change'),
        customerMoneyPile: document.getElementById('customer-money-pile'),
        givenMoneyPile: document.getElementById('given-money-pile'),
        givenTotal: document.getElementById('given-total'),
        feedbackOverlay: document.getElementById('feedback-overlay'),
        feedbackText: document.getElementById('feedback-text'),
        finalScore: document.getElementById('final-score'),
        finalCustomers: document.getElementById('final-customers'),
        finalCombo: document.getElementById('final-combo'),
        gameContainer: document.getElementById('game-container')
    };
}

function setupEventListeners() {
    GAME.els.startBtn.addEventListener('click', startGame);
    GAME.els.restartBtn.addEventListener('click', restartGame);
    GAME.els.giveBtn.addEventListener('click', submitChange);
    GAME.els.undoBtn.addEventListener('click', undoLastMoney);
    GAME.els.clearBtn.addEventListener('click', clearGivenMoney);

    // Money slot clicks
    document.querySelectorAll('.money-slot').forEach(slot => {
        slot.addEventListener('click', () => {
            if (GAME.isGameOver || !GAME.currentTransaction) return;
            const value = parseFloat(slot.dataset.value);
            addMoneyToChange(value);
        });
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if (GAME.isGameOver || !GAME.currentTransaction) return;

        const keyMap = {
            '1': 1, '2': 5, '3': 10, '4': 20, '5': 50, '6': 100,
            'q': 0.01, 'w': 0.05, 'e': 0.10, 'r': 0.25
        };

        if (keyMap[e.key] !== undefined) {
            addMoneyToChange(keyMap[e.key]);
        } else if (e.key === 'Enter') {
            submitChange();
        } else if (e.key === 'Backspace') {
            e.preventDefault();
            undoLastMoney();
        } else if (e.key === 'Escape') {
            clearGivenMoney();
        }
    });
}

// ==========================================
// SCREEN MANAGEMENT
// ==========================================

function showScreen(screen) {
    GAME.els.startScreen.classList.add('hidden');
    GAME.els.gameScreen.classList.add('hidden');
    GAME.els.gameoverScreen.classList.add('hidden');

    switch(screen) {
        case 'start':
            GAME.els.startScreen.classList.remove('hidden');
            break;
        case 'game':
            GAME.els.gameScreen.classList.remove('hidden');
            break;
        case 'gameover':
            GAME.els.gameoverScreen.classList.remove('hidden');
            break;
    }
}

// ==========================================
// GAME START / RESTART
// ==========================================

function startGame() {
    GAME.score = 0;
    GAME.customerCount = 0;
    GAME.bankruptcyLevel = 0;
    GAME.combo = 0;
    GAME.maxCombo = 0;
    GAME.difficulty = 1;
    GAME.isGameOver = false;
    GAME.givenChange = [];

    updateUI();
    showScreen('game');
    nextCustomer();
}

function restartGame() {
    startGame();
}

// ==========================================
// TRANSACTION GENERATION
// ==========================================

function generateTransaction() {
    // Item total: increases with difficulty
    const minTotal = 5 + GAME.difficulty * 2;
    const maxTotal = 30 + GAME.difficulty * 15;
    let itemTotal = randomFloat(minTotal, maxTotal);

    // Round to cents
    itemTotal = Math.round(itemTotal * 100) / 100;

    // Customer payment: always more than item total
    // Pick bills the customer would realistically use
    const payment = generateCustomerPayment(itemTotal);

    const changeNeeded = Math.round((payment - itemTotal) * 100) / 100;

    return {
        itemTotal,
        payment,
        changeNeeded,
        paymentBreakdown: getPaymentBreakdown(payment)
    };
}

function generateCustomerPayment(itemTotal) {
    // Customer pays with realistic bills
    // They might pay exact, or overpay with larger bills
    const roundUp = [1, 5, 10, 20, 50, 100, 200];
    const possiblePayments = [];

    for (const r of roundUp) {
        const p = Math.ceil(itemTotal / r) * r;
        if (p >= itemTotal && p <= itemTotal + 100) {
            possiblePayments.push(p);
        }
    }

    // Also add some "awkward" payments where customer gives odd amounts
    if (GAME.difficulty > 2) {
        const awkward = Math.ceil(itemTotal) + randomInt(1, 5);
        possiblePayments.push(awkward);
    }

    // Pick a random payment from possibilities
    if (possiblePayments.length === 0) {
        return Math.ceil(itemTotal / 10) * 10;
    }

    return possiblePayments[randomInt(0, possiblePayments.length - 1)];
}

function getPaymentBreakdown(amount) {
    const breakdown = [];
    let remaining = Math.round(amount * 100);
    const denomsCents = [10000, 5000, 2000, 1000, 500, 100, 25, 10, 5, 1];

    for (const denom of denomsCents) {
        while (remaining >= denom) {
            breakdown.push(denom / 100);
            remaining -= denom;
        }
    }

    return breakdown;
}

// ==========================================
// CUSTOMER FLOW
// ==========================================

function nextCustomer() {
    if (GAME.isGameOver) return;

    GAME.currentTransaction = generateTransaction();
    GAME.givenChange = [];
    GAME.customerCount++;

    // Update receipt
    GAME.els.receiptTotal.textContent = formatMoney(GAME.currentTransaction.itemTotal);
    GAME.els.receiptPaid.textContent = formatMoney(GAME.currentTransaction.payment);
    GAME.els.receiptChange.textContent = formatMoney(GAME.currentTransaction.changeNeeded);

    // Show customer's money
    renderCustomerMoney();

    // Clear given change area
    renderGivenMoney();

    // Update customer count
    GAME.els.customerValue.textContent = GAME.customerCount;

    // Start timer
    startTimer();

    updateUI();
}

function renderCustomerMoney() {
    const pile = GAME.els.customerMoneyPile;
    pile.innerHTML = '';

    const breakdown = GAME.currentTransaction.paymentBreakdown;

    breakdown.forEach((value, index) => {
        const el = document.createElement('div');

        if (value >= 1) {
            el.className = 'customer-bill';
            el.style.background = GAME.billColors[value] || GAME.billColors[1];
            el.textContent = '$' + value;
            el.style.animationDelay = (index * 0.08) + 's';
        } else {
            el.className = 'customer-coin';
            el.style.background = GAME.coinColors[value] || GAME.coinColors[0.01];
            el.textContent = (value * 100) + '¢';
            el.style.animationDelay = (index * 0.08) + 's';
        }

        pile.appendChild(el);
    });
}

// ==========================================
// CHANGE GIVING MECHANICS
// ==========================================

function addMoneyToChange(value) {
    GAME.givenChange.push(value);
    renderGivenMoney();
    playClickSound();
}

function undoLastMoney() {
    if (GAME.givenChange.length > 0) {
        GAME.givenChange.pop();
        renderGivenMoney();
    }
}

function clearGivenMoney() {
    GAME.givenChange = [];
    renderGivenMoney();
}

function renderGivenMoney() {
    const pile = GAME.els.givenMoneyPile;
    pile.innerHTML = '';

    GAME.givenChange.forEach((value, index) => {
        const el = document.createElement('div');

        if (value >= 1) {
            el.className = 'given-bill';
            el.style.background = GAME.billColors[value] || GAME.billColors[1];
            el.textContent = '$' + value;
        } else {
            el.className = 'given-coin';
            el.style.background = GAME.coinColors[value] || GAME.coinColors[0.01];
            el.textContent = Math.round(value * 100) + '¢';
        }

        // Click to remove specific money
        el.addEventListener('click', () => {
            GAME.givenChange.splice(index, 1);
            renderGivenMoney();
        });

        pile.appendChild(el);
    });

    // Update total
    const total = GAME.givenChange.reduce((sum, v) => sum + v, 0);
    GAME.els.givenTotal.textContent = formatMoney(Math.round(total * 100) / 100);
}

// ==========================================
// SUBMIT CHANGE
// ==========================================

function submitChange() {
    if (!GAME.currentTransaction || GAME.isGameOver) return;

    stopTimer();

    const givenTotal = Math.round(GAME.givenChange.reduce((sum, v) => sum + v, 0) * 100) / 100;
    const expectedChange = GAME.currentTransaction.changeNeeded;
    const difference = Math.round((givenTotal - expectedChange) * 100) / 100;

    if (Math.abs(difference) < 0.005) {
        // Correct!
        handleCorrectChange();
    } else {
        // Wrong!
        handleWrongChange(difference);
    }
}

function handleCorrectChange() {
    GAME.combo++;
    if (GAME.combo > GAME.maxCombo) GAME.maxCombo = GAME.combo;

    // Score calculation: base + speed bonus + combo bonus
    const timeLeft = GAME.timerSeconds;
    const baseScore = 100;
    const speedBonus = timeLeft * 10;
    const comboBonus = GAME.combo * 25;
    const totalScore = baseScore + speedBonus + comboBonus;

    GAME.score += totalScore;

    // Show feedback
    if (GAME.combo >= 5) {
        showFeedback('MÜKEMMEL!', 'perfect');
    } else if (GAME.combo >= 3) {
        showFeedback('HARİKA!', 'correct');
    } else {
        showFeedback('DOĞRU! +' + totalScore, 'correct');
    }

    if (GAME.combo > 1) {
        showCombo(GAME.combo);
    }

    // Decrease bankruptcy slightly on correct answers
    GAME.bankruptcyLevel = Math.max(0, GAME.bankruptcyLevel - 2);

    // Increase difficulty
    if (GAME.customerCount % 5 === 0) {
        GAME.difficulty++;
    }

    updateUI();

    // Next customer after delay
    setTimeout(() => {
        nextCustomer();
    }, 1200);
}

function handleWrongChange(difference) {
    GAME.combo = 0;

    // Penalty based on how wrong
    const absDiff = Math.abs(difference);
    let penalty;

    if (absDiff < 1) {
        penalty = 8;
    } else if (absDiff < 5) {
        penalty = 15;
    } else if (absDiff < 20) {
        penalty = 25;
    } else {
        penalty = 35;
    }

    GAME.bankruptcyLevel = Math.min(GAME.maxBankruptcy, GAME.bankruptcyLevel + penalty);

    const directionText = difference > 0 ? 'FAZLA +$' + absDiff.toFixed(2) : 'EKSİK -$' + absDiff.toFixed(2);
    showFeedback('YANLIŞ! ' + directionText, 'wrong');

    // Screen shake
    GAME.els.gameContainer.classList.add('screen-shake');
    setTimeout(() => {
        GAME.els.gameContainer.classList.remove('screen-shake');
    }, 300);

    updateUI();

    // Check bankruptcy
    if (GAME.bankruptcyLevel >= GAME.maxBankruptcy) {
        setTimeout(() => {
            gameOver();
        }, 1000);
    } else {
        // Next customer after delay
        setTimeout(() => {
            nextCustomer();
        }, 1500);
    }
}

// ==========================================
// TIMER
// ==========================================

function startTimer() {
    stopTimer();

    // Timer decreases with difficulty
    const baseTime = 20;
    const minTime = 8;
    GAME.timerSeconds = Math.max(minTime, baseTime - GAME.difficulty);

    GAME.els.timerValue.textContent = GAME.timerSeconds;
    GAME.els.timerValue.classList.remove('timer-warning');

    GAME.timerInterval = setInterval(() => {
        GAME.timerSeconds--;
        GAME.els.timerValue.textContent = GAME.timerSeconds;

        if (GAME.timerSeconds <= 5) {
            GAME.els.timerValue.classList.add('timer-warning');
        }

        if (GAME.timerSeconds <= 0) {
            stopTimer();
            handleTimeout();
        }
    }, 1000);
}

function stopTimer() {
    if (GAME.timerInterval) {
        clearInterval(GAME.timerInterval);
        GAME.timerInterval = null;
    }
}

function handleTimeout() {
    GAME.combo = 0;
    GAME.bankruptcyLevel = Math.min(GAME.maxBankruptcy, GAME.bankruptcyLevel + 20);

    showFeedback('SÜRE DOLDU!', 'wrong');

    GAME.els.gameContainer.classList.add('screen-shake');
    setTimeout(() => {
        GAME.els.gameContainer.classList.remove('screen-shake');
    }, 300);

    updateUI();

    if (GAME.bankruptcyLevel >= GAME.maxBankruptcy) {
        setTimeout(() => {
            gameOver();
        }, 1000);
    } else {
        setTimeout(() => {
            nextCustomer();
        }, 1500);
    }
}

// ==========================================
// GAME OVER
// ==========================================

function gameOver() {
    GAME.isGameOver = true;
    stopTimer();

    GAME.els.finalScore.textContent = GAME.score;
    GAME.els.finalCustomers.textContent = GAME.customerCount;
    GAME.els.finalCombo.textContent = GAME.maxCombo;

    showScreen('gameover');
    GAME.els.gameScreen.classList.remove('hidden');
    GAME.els.gameoverScreen.classList.remove('hidden');
}

// ==========================================
// UI UPDATES
// ==========================================

function updateUI() {
    GAME.els.scoreValue.textContent = GAME.score;
    GAME.els.customerValue.textContent = GAME.customerCount;

    // Bankruptcy bar
    const pct = Math.min(100, (GAME.bankruptcyLevel / GAME.maxBankruptcy) * 100);
    GAME.els.bankruptcyBar.style.width = pct + '%';
    GAME.els.bankruptcyPct.textContent = Math.round(pct) + '%';

    // Color the bar based on level
    if (pct > 75) {
        GAME.els.bankruptcyBar.style.background = 'linear-gradient(90deg, #e74c3c, #ff0000)';
        GAME.els.bankruptcyBar.style.boxShadow = '0 0 12px rgba(255, 0, 0, 0.6)';
    } else if (pct > 50) {
        GAME.els.bankruptcyBar.style.background = 'linear-gradient(90deg, #e67e22, #e74c3c)';
        GAME.els.bankruptcyBar.style.boxShadow = '0 0 8px rgba(231, 76, 60, 0.4)';
    } else {
        GAME.els.bankruptcyBar.style.background = 'linear-gradient(90deg, var(--accent), var(--red))';
        GAME.els.bankruptcyBar.style.boxShadow = '0 0 8px rgba(233, 69, 96, 0.5)';
    }
}

// ==========================================
// FEEDBACK
// ==========================================

function showFeedback(text, type) {
    GAME.els.feedbackText.textContent = text;
    GAME.els.feedbackText.className = type;
    GAME.els.feedbackOverlay.classList.remove('hidden');

    // Reset animation
    GAME.els.feedbackText.style.animation = 'none';
    void GAME.els.feedbackText.offsetHeight; // trigger reflow
    GAME.els.feedbackText.style.animation = '';

    setTimeout(() => {
        GAME.els.feedbackOverlay.classList.add('hidden');
    }, 1000);
}

function showCombo(combo) {
    const existing = document.querySelector('.combo-display');
    if (existing) existing.remove();

    const el = document.createElement('div');
    el.className = 'combo-display';
    el.textContent = combo + 'x KOMBO!';
    GAME.els.gameContainer.appendChild(el);

    setTimeout(() => {
        el.remove();
    }, 1300);
}

// ==========================================
// SOUND (Web Audio API - Simple Pixel Sounds)
// ==========================================

let audioCtx = null;

function getAudioContext() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    return audioCtx;
}

function playClickSound() {
    try {
        const ctx = getAudioContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.frequency.setValueAtTime(800, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(400, ctx.currentTime + 0.08);

        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);

        osc.type = 'square';
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.08);
    } catch (e) {
        // Audio not available, that's okay
    }
}

// ==========================================
// UTILITY FUNCTIONS
// ==========================================

function formatMoney(amount) {
    return '$' + amount.toFixed(2);
}

function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomFloat(min, max) {
    return Math.random() * (max - min) + min;
}

// ==========================================
// START
// ==========================================

document.addEventListener('DOMContentLoaded', initGame);
