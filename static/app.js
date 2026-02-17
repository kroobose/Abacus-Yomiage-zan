/* ========================================================================
   読み上げ算 - Yomiage-zan Application Logic
   ======================================================================== */

(() => {
    'use strict';

    // -----------------------------------------------------------------------
    // DOM Elements
    // -----------------------------------------------------------------------
    const elements = {
        // Settings
        minDigits: document.getElementById('minDigits'),
        minDigitsValue: document.getElementById('minDigitsValue'),
        maxDigits: document.getElementById('maxDigits'),
        maxDigitsValue: document.getElementById('maxDigitsValue'),
        count: document.getElementById('count'),
        countValue: document.getElementById('countValue'),
        speed: document.getElementById('speed'),
        speedValue: document.getElementById('speedValue'),
        interval: document.getElementById('interval'),
        intervalValue: document.getElementById('intervalValue'),
        showText: document.getElementById('showText'),
        allowNegative: document.getElementById('allowNegative'),
        negativeRatioItem: document.getElementById('negativeRatioItem'),
        negativeRatio: document.getElementById('negativeRatio'),
        negativeRatioValue: document.getElementById('negativeRatioValue'),
        // Reading
        readingDisplay: document.getElementById('readingDisplay'),
        progressContainer: document.getElementById('progressContainer'),
        progressBar: document.getElementById('progressBar'),
        progressText: document.getElementById('progressText'),
        // Controls
        startBtn: document.getElementById('startBtn'),
        stopBtn: document.getElementById('stopBtn'),
        repeatBtn: document.getElementById('repeatBtn'),
        // Answer
        answerSection: document.getElementById('answerSection'),
        answerInput: document.getElementById('answerInput'),
        checkBtn: document.getElementById('checkBtn'),
        answerResult: document.getElementById('answerResult'),
        historySection: document.getElementById('historySection'),
        historyList: document.getElementById('historyList'),
        // Settings panel
        settingsPanel: document.getElementById('settingsPanel'),
    };

    // -----------------------------------------------------------------------
    // App State
    // -----------------------------------------------------------------------
    let state = {
        isPlaying: false,
        currentScript: [],
        currentNumbers: [],
        correctAnswer: 0,
        currentIndex: 0,
        timeoutId: null,
        availableVoices: [],
    };

    // -----------------------------------------------------------------------
    // Settings
    // -----------------------------------------------------------------------
    function setupSliders() {
        elements.minDigits.addEventListener('input', () => {
            let minVal = parseInt(elements.minDigits.value);
            let maxVal = parseInt(elements.maxDigits.value);
            if (minVal > maxVal) {
                elements.maxDigits.value = minVal;
                elements.maxDigitsValue.textContent = minVal;
            }
            elements.minDigitsValue.textContent = minVal;
        });

        elements.maxDigits.addEventListener('input', () => {
            let minVal = parseInt(elements.minDigits.value);
            let maxVal = parseInt(elements.maxDigits.value);
            if (maxVal < minVal) {
                elements.minDigits.value = maxVal;
                elements.minDigitsValue.textContent = maxVal;
            }
            elements.maxDigitsValue.textContent = maxVal;
        });

        elements.count.addEventListener('input', () => {
            elements.countValue.textContent = elements.count.value;
        });

        elements.speed.addEventListener('input', () => {
            elements.speedValue.textContent = `${parseFloat(elements.speed.value).toFixed(1)}x`;
        });

        elements.interval.addEventListener('input', () => {
            const sec = (parseInt(elements.interval.value) / 1000).toFixed(1);
            elements.intervalValue.textContent = `${sec}秒`;
        });

        elements.allowNegative.addEventListener('change', () => {
            elements.negativeRatioItem.style.display =
                elements.allowNegative.checked ? 'flex' : 'none';
        });

        elements.negativeRatio.addEventListener('input', () => {
            const pct = Math.round(parseFloat(elements.negativeRatio.value) * 100);
            elements.negativeRatioValue.textContent = `${pct}%`;
        });
    }

    // -----------------------------------------------------------------------
    // TTS with Voice Gender
    // -----------------------------------------------------------------------
    function loadVoices() {
        state.availableVoices = speechSynthesis.getVoices();
    }

    function getSelectedVoiceGender() {
        const selected = document.querySelector('input[name="voiceGender"]:checked');
        return selected ? selected.value : 'auto';
    }

    function getJapaneseVoice() {
        const voices = state.availableVoices.length > 0
            ? state.availableVoices
            : speechSynthesis.getVoices();

        const jaVoices = voices.filter(v => v.lang.startsWith('ja'));
        if (jaVoices.length === 0) return voices[0] || null;

        const gender = getSelectedVoiceGender();
        if (gender === 'auto') return jaVoices[0];

        const femaleKW = ['kyoko', 'female', 'woman', 'o-ren', 'haruka', 'sayaka', 'nanami', 'keiko', 'misaki', 'mei'];
        const maleKW = ['otoya', 'male', 'man', 'hattori', 'ichiro', 'takumi', 'koutarou', 'daichi'];

        if (gender === 'female') {
            return jaVoices.find(v => femaleKW.some(k => v.name.toLowerCase().includes(k))) || jaVoices[0];
        }
        if (gender === 'male') {
            const found = jaVoices.find(v => maleKW.some(k => v.name.toLowerCase().includes(k)));
            if (found) return found;
            return jaVoices.find(v => !femaleKW.some(k => v.name.toLowerCase().includes(k))) || jaVoices[0];
        }
        return jaVoices[0];
    }

    function speak(text, rate = 1.0) {
        return new Promise((resolve) => {
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = 'ja-JP';
            utterance.rate = rate;
            utterance.pitch = 1.0;
            const voice = getJapaneseVoice();
            if (voice) utterance.voice = voice;
            utterance.onend = () => resolve();
            utterance.onerror = () => resolve();
            speechSynthesis.speak(utterance);
        });
    }

    loadVoices();
    if (speechSynthesis.onvoiceschanged !== undefined) {
        speechSynthesis.onvoiceschanged = loadVoices;
    }

    // -----------------------------------------------------------------------
    // API
    // -----------------------------------------------------------------------
    async function generateScript() {
        const params = {
            min_digits: parseInt(elements.minDigits.value),
            max_digits: parseInt(elements.maxDigits.value),
            count: parseInt(elements.count.value),
            allow_negative: elements.allowNegative.checked,
            negative_ratio: parseFloat(elements.negativeRatio.value),
        };

        const response = await fetch('/api/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(params),
        });

        if (!response.ok) throw new Error('Failed to generate script');
        return await response.json();
    }

    // -----------------------------------------------------------------------
    // Display
    // -----------------------------------------------------------------------
    function isTextVisible() {
        return elements.showText.checked;
    }

    function showReadingText(text, isTransition = false) {
        elements.readingDisplay.innerHTML = '';

        if (!isTextVisible()) {
            const indicator = document.createElement('div');
            indicator.className = 'reading-listening-indicator';
            indicator.innerHTML = `
                <div class="sound-wave">
                    <div class="bar"></div><div class="bar"></div><div class="bar"></div><div class="bar"></div><div class="bar"></div>
                </div>
                <span class="listening-text">読み上げ中…</span>
            `;
            elements.readingDisplay.appendChild(indicator);
        } else {
            const el = document.createElement('p');
            el.className = 'reading-text';
            if (isTransition) el.classList.add('transition-text');
            el.textContent = text;
            elements.readingDisplay.appendChild(el);
        }
    }

    function showPlaceholder(text = '▶ ボタンで開始') {
        elements.readingDisplay.innerHTML = `<p class="reading-placeholder">${text}</p>`;
    }

    function updateProgress(current, total) {
        const pct = (current / total) * 100;
        elements.progressBar.style.setProperty('--progress', `${pct}%`);
        elements.progressText.textContent = `${current} / ${total}`;
    }

    // -----------------------------------------------------------------------
    // Playback
    // -----------------------------------------------------------------------
    async function playScript() {
        const numberItems = state.currentScript.filter(s => !s.is_transition);
        const totalNumbers = numberItems.length;
        let numberCount = 0;
        updateProgress(0, totalNumbers);

        const rate = parseFloat(elements.speed.value);
        const intervalMs = parseInt(elements.interval.value);

        for (let i = 0; i < state.currentScript.length; i++) {
            if (!state.isPlaying) break;
            const item = state.currentScript[i];
            state.currentIndex = i;
            showReadingText(item.text, item.is_transition);

            if (!item.is_transition) {
                numberCount++;
                updateProgress(numberCount, totalNumbers);
            }

            await speak(item.text, rate);
            if (!state.isPlaying) break;

            if (i < state.currentScript.length - 1) {
                const waitMs = item.is_transition ? 300 : intervalMs;
                await new Promise(r => { state.timeoutId = setTimeout(r, waitMs); });
            }
        }

        if (state.isPlaying) finishReading();
    }

    function setPlayingUI() {
        elements.startBtn.disabled = true;
        elements.stopBtn.disabled = false;
        elements.repeatBtn.disabled = true;
        elements.answerSection.style.display = 'none';
        elements.answerResult.style.display = 'none';
        elements.answerResult.className = 'answer-feedback';
        elements.answerInput.value = '';
        elements.progressContainer.style.display = 'block';
        elements.settingsPanel.style.opacity = '0.5';
        elements.settingsPanel.style.pointerEvents = 'none';
    }

    async function startReading() {
        if (state.isPlaying) return;
        try {
            const data = await generateScript();
            state.currentScript = data.script;
            state.currentNumbers = data.numbers;
            state.correctAnswer = data.answer;
            state.isPlaying = true;
            state.currentIndex = 0;
            setPlayingUI();
            await playScript();
        } catch (error) {
            console.error('Error:', error);
            showPlaceholder('エラーが発生しました');
            resetControls();
        }
    }

    async function repeatReading() {
        if (state.isPlaying || state.currentScript.length === 0) return;
        state.isPlaying = true;
        state.currentIndex = 0;
        setPlayingUI();
        await playScript();
    }

    function stopReading() {
        state.isPlaying = false;
        speechSynthesis.cancel();
        if (state.timeoutId) { clearTimeout(state.timeoutId); state.timeoutId = null; }
        showPlaceholder('停止しました');
        resetControls();
        elements.repeatBtn.disabled = state.currentScript.length === 0;
    }

    function finishReading() {
        state.isPlaying = false;
        showPlaceholder('答えを入力してください…');
        elements.answerSection.style.display = 'block';
        elements.answerInput.focus();
        resetControls();
        elements.repeatBtn.disabled = false;
    }

    function resetControls() {
        elements.startBtn.disabled = false;
        elements.stopBtn.disabled = true;
        elements.settingsPanel.style.opacity = '1';
        elements.settingsPanel.style.pointerEvents = 'auto';
    }

    // -----------------------------------------------------------------------
    // Answer
    // -----------------------------------------------------------------------
    function checkAnswer() {
        const userAnswer = parseInt(elements.answerInput.value);
        if (isNaN(userAnswer)) {
            elements.answerResult.style.display = 'block';
            elements.answerResult.className = 'answer-feedback incorrect';
            elements.answerResult.textContent = '数値を入力してください';
            return;
        }

        const result = elements.answerResult;
        if (userAnswer === state.correctAnswer) {
            result.className = 'answer-feedback correct';
            result.textContent = `🎉 正解！ 答え: ${state.correctAnswer.toLocaleString()}`;
        } else {
            result.className = 'answer-feedback incorrect';
            result.textContent = `❌ 不正解… 正解は ${state.correctAnswer.toLocaleString()} でした`;
        }
        result.style.display = 'block';
        showHistory();
    }

    function showHistory() {
        elements.historySection.style.display = 'block';
        elements.historyList.innerHTML = '';

        let numIndex = 0;
        for (const item of state.currentScript) {
            const div = document.createElement('div');
            div.className = 'history-item';

            if (item.is_transition) {
                div.classList.add('transition-item');
                div.innerHTML = `
                    <span class="number-badge">—</span>
                    <span class="history-text">${item.text}</span>
                `;
            } else {
                numIndex++;
                const val = item.value;
                div.classList.add(val < 0 ? 'negative' : 'positive');
                div.innerHTML = `
                    <span class="number-badge">${numIndex}</span>
                    <span class="history-text">${item.text}</span>
                    <span class="history-value">${val >= 0 ? '+' : ''}${val.toLocaleString()}</span>
                `;
            }
            elements.historyList.appendChild(div);
        }

        const totalDiv = document.createElement('div');
        totalDiv.className = 'history-item';
        totalDiv.style.borderTop = '1px solid var(--c-border)';
        totalDiv.style.marginTop = '6px';
        totalDiv.style.paddingTop = '10px';
        totalDiv.style.fontWeight = '700';
        totalDiv.innerHTML = `
            <span class="number-badge">＝</span>
            <span class="history-text">合計</span>
            <span class="history-value" style="color: var(--c-accent)">${state.correctAnswer.toLocaleString()}</span>
        `;
        elements.historyList.appendChild(totalDiv);
    }

    // -----------------------------------------------------------------------
    // Events & Init
    // -----------------------------------------------------------------------
    function setupEventListeners() {
        elements.startBtn.addEventListener('click', startReading);
        elements.stopBtn.addEventListener('click', stopReading);
        elements.repeatBtn.addEventListener('click', repeatReading);
        elements.checkBtn.addEventListener('click', checkAnswer);
        elements.answerInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') checkAnswer();
        });
    }

    function init() {
        setupSliders();
        setupEventListeners();
    }

    init();
})();
