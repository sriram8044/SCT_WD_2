/**
 * ChronoPulse - Interactive Stopwatch Engine
 * Built with vanilla JavaScript & performance.now()
 */

document.addEventListener('DOMContentLoaded', () => {
    // --- DOM Elements ---
    const hoursEl = document.getElementById('hours');
    const minutesEl = document.getElementById('minutes');
    const secondsEl = document.getElementById('seconds');
    const millisecondsEl = document.getElementById('milliseconds');
    const lapSplitTimeEl = document.getElementById('lapSplitTime');
    
    const startPauseBtn = document.getElementById('startPauseBtn');
    const lapBtn = document.getElementById('lapBtn');
    const resetBtn = document.getElementById('resetBtn');
    const exportCsvBtn = document.getElementById('exportCsvBtn');
    
    const progressCircle = document.getElementById('progressCircle');
    const lapList = document.getElementById('lapList');
    const emptyLapState = document.getElementById('emptyLapState');
    
    const statsSummary = document.getElementById('statsSummary');
    const statTotalLaps = document.getElementById('statTotalLaps');
    const statFastestLap = document.getElementById('statFastestLap');
    const statSlowestLap = document.getElementById('statSlowestLap');
    
    const soundToggleBtn = document.getElementById('soundToggleBtn');
    const shortcutBtn = document.getElementById('shortcutBtn');
    const shortcutModal = document.getElementById('shortcutModal');
    const closeModalBtn = document.getElementById('closeModalBtn');

    // --- State Variables ---
    let isRunning = false;
    let startTime = 0;
    let accumulatedTime = 0; // Elapsed time from previous runs
    let animationFrameId = null;
    
    let laps = []; // Array of { id, lapTime, totalTime }
    let lastLapTotalTime = 0;
    
    let soundEnabled = true;
    const CIRCLE_CIRCUMFERENCE = 816.81; // 2 * PI * 130

    // --- Web Audio API Setup ---
    let audioCtx = null;

    function playSound(type) {
        if (!soundEnabled) return;
        try {
            if (!audioCtx) {
                audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            }
            if (audioCtx.state === 'suspended') {
                audioCtx.resume();
            }
            
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.connect(gain);
            gain.connect(audioCtx.destination);

            const now = audioCtx.currentTime;
            
            if (type === 'start') {
                osc.frequency.setValueAtTime(587.33, now); // D5
                osc.frequency.exponentialRampToValueAtTime(880, now + 0.1); // A5
                gain.gain.setValueAtTime(0.15, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
                osc.start(now);
                osc.stop(now + 0.1);
            } else if (type === 'pause') {
                osc.frequency.setValueAtTime(880, now);
                osc.frequency.exponentialRampToValueAtTime(440, now + 0.1);
                gain.gain.setValueAtTime(0.15, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
                osc.start(now);
                osc.stop(now + 0.1);
            } else if (type === 'lap') {
                osc.frequency.setValueAtTime(1046.50, now); // C6
                gain.gain.setValueAtTime(0.12, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
                osc.start(now);
                osc.stop(now + 0.08);
            } else if (type === 'reset') {
                osc.frequency.setValueAtTime(300, now);
                osc.frequency.exponentialRampToValueAtTime(150, now + 0.15);
                gain.gain.setValueAtTime(0.15, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
                osc.start(now);
                osc.stop(now + 0.15);
            }
        } catch (e) {
            console.warn('Audio context error:', e);
        }
    }

    // --- Helper Functions ---
    /**
     * Formats milliseconds into HH, MM, SS, CS strings
     */
    function parseTime(ms) {
        const totalSeconds = Math.floor(ms / 1000);
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;
        const centiseconds = Math.floor((ms % 1000) / 10);

        return {
            hours: String(hours).padStart(2, '0'),
            minutes: String(minutes).padStart(2, '0'),
            seconds: String(seconds).padStart(2, '0'),
            centiseconds: String(centiseconds).padStart(2, '0')
        };
    }

    function formatFormattedTime(parsed) {
        if (parsed.hours !== '00') {
            return `${parsed.hours}:${parsed.minutes}:${parsed.seconds}.${parsed.centiseconds}`;
        }
        return `${parsed.minutes}:${parsed.seconds}.${parsed.centiseconds}`;
    }

    function formatFullTimeString(ms) {
        const p = parseTime(ms);
        return `${p.hours}:${p.minutes}:${p.seconds}.${p.centiseconds}`;
    }

    // --- UI Update Functions ---
    function updateDisplay(elapsedMs) {
        const { hours, minutes, seconds, centiseconds } = parseTime(elapsedMs);
        hoursEl.textContent = hours;
        minutesEl.textContent = minutes;
        secondsEl.textContent = seconds;
        millisecondsEl.textContent = centiseconds;

        // Update active split lap display
        if (isRunning) {
            const currentLapMs = elapsedMs - lastLapTotalTime;
            const lapParsed = parseTime(currentLapMs);
            lapSplitTimeEl.textContent = `Current Lap: ${formatFormattedTime(lapParsed)}`;
        }

        // Update progress ring (cycles smoothly every second)
        const currentSecondMs = elapsedMs % 1000;
        const progressOffset = CIRCLE_CIRCUMFERENCE - (currentSecondMs / 1000) * CIRCLE_CIRCUMFERENCE;
        progressCircle.style.strokeDashoffset = progressOffset;
    }

    function tick() {
        if (!isRunning) return;
        const now = performance.now();
        const currentElapsed = accumulatedTime + (now - startTime);
        updateDisplay(currentElapsed);
        animationFrameId = requestAnimationFrame(tick);
    }

    // --- Core Timer Controls ---
    function startTimer() {
        if (isRunning) return;
        isRunning = true;
        startTime = performance.now();
        
        // Update UI
        startPauseBtn.classList.add('paused');
        startPauseBtn.querySelector('i').className = 'fa-solid fa-pause';
        startPauseBtn.querySelector('span').textContent = 'Pause';
        
        lapBtn.disabled = false;
        playSound('start');

        animationFrameId = requestAnimationFrame(tick);
    }

    function pauseTimer() {
        if (!isRunning) return;
        isRunning = false;
        accumulatedTime += performance.now() - startTime;
        cancelAnimationFrame(animationFrameId);

        // Update UI
        startPauseBtn.classList.remove('paused');
        startPauseBtn.querySelector('i').className = 'fa-solid fa-play';
        startPauseBtn.querySelector('span').textContent = 'Resume';
        
        lapBtn.disabled = true;
        playSound('pause');
    }

    function toggleStartPause() {
        if (isRunning) {
            pauseTimer();
        } else {
            startTimer();
        }
    }

    function resetTimer() {
        if (isRunning) {
            pauseTimer();
        }

        // Reset states
        accumulatedTime = 0;
        startTime = 0;
        laps = [];
        lastLapTotalTime = 0;

        // Reset UI elements
        updateDisplay(0);
        lapSplitTimeEl.textContent = 'Current Lap: 00:00.00';
        progressCircle.style.strokeDashoffset = CIRCLE_CIRCUMFERENCE;

        startPauseBtn.classList.remove('paused');
        startPauseBtn.querySelector('i').className = 'fa-solid fa-play';
        startPauseBtn.querySelector('span').textContent = 'Start';
        lapBtn.disabled = true;

        renderLaps();
        playSound('reset');
    }

    function recordLap() {
        if (!isRunning) return;

        const now = performance.now();
        const currentTotal = accumulatedTime + (now - startTime);
        const lapTime = currentTotal - lastLapTotalTime;
        lastLapTotalTime = currentTotal;

        const lapEntry = {
            id: laps.length + 1,
            lapTime: lapTime,
            totalTime: currentTotal
        };

        laps.unshift(lapEntry); // Prepend so latest lap is on top
        renderLaps();
        playSound('lap');
    }

    // --- Lap Rendering & Statistics ---
    function renderLaps() {
        if (laps.length === 0) {
            lapList.innerHTML = '';
            emptyLapState.style.display = 'flex';
            statsSummary.classList.add('hidden');
            exportCsvBtn.disabled = true;
            return;
        }

        emptyLapState.style.display = 'none';
        statsSummary.classList.remove('hidden');
        exportCsvBtn.disabled = false;

        // Determine fastest and slowest laps if > 1 lap
        let minTime = Infinity;
        let maxTime = -Infinity;
        let minId = null;
        let maxId = null;

        if (laps.length > 1) {
            laps.forEach(lap => {
                if (lap.lapTime < minTime) {
                    minTime = lap.lapTime;
                    minId = lap.id;
                }
                if (lap.lapTime > maxTime) {
                    maxTime = lap.lapTime;
                    maxId = lap.id;
                }
            });
        }

        // Render table rows
        lapList.innerHTML = laps.map(lap => {
            const isFastest = lap.id === minId;
            const isSlowest = lap.id === maxId;
            let rowClass = '';
            let badge = '';

            if (isFastest) {
                rowClass = 'row-fastest';
                badge = `<span class="badge badge-fastest"><i class="fa-solid fa-bolt"></i> Fast</span>`;
            } else if (isSlowest) {
                rowClass = 'row-slowest';
                badge = `<span class="badge badge-slowest"><i class="fa-solid fa-turtle"></i> Slow</span>`;
            }

            const formattedLap = formatFormattedTime(parseTime(lap.lapTime));
            const formattedTotal = formatFullTimeString(lap.totalTime);

            return `
                <tr class="${rowClass}">
                    <td>Lap ${lap.id}${badge}</td>
                    <td>${formattedLap}</td>
                    <td>${formattedTotal}</td>
                </tr>
            `;
        }).join('');

        // Update Summary Stats Bar
        statTotalLaps.textContent = laps.length;
        if (minId !== null) {
            statFastestLap.textContent = formatFormattedTime(parseTime(minTime));
            statSlowestLap.textContent = formatFormattedTime(parseTime(maxTime));
        } else {
            statFastestLap.textContent = formatFormattedTime(parseTime(laps[0].lapTime));
            statSlowestLap.textContent = formatFormattedTime(parseTime(laps[0].lapTime));
        }
    }

    // --- CSV Export Helper ---
    function exportToCSV() {
        if (laps.length === 0) return;

        let csvContent = "data:text/csv;charset=utf-8,Lap Number,Lap Time,Total Elapsed Time\n";
        
        // Reverse array to export in chronological order (Lap 1, Lap 2...)
        const chronologicalLaps = [...laps].reverse();
        chronologicalLaps.forEach(lap => {
            const lapStr = formatFullTimeString(lap.lapTime);
            const totalStr = formatFullTimeString(lap.totalTime);
            csvContent += `${lap.id},${lapStr},${totalStr}\n`;
        });

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `stopwatch_laps_${new Date().toISOString().slice(0,10)}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    // --- Event Listeners ---
    startPauseBtn.addEventListener('click', toggleStartPause);
    lapBtn.addEventListener('click', recordLap);
    resetBtn.addEventListener('click', resetTimer);
    exportCsvBtn.addEventListener('click', exportToCSV);

    // Sound toggle
    soundToggleBtn.addEventListener('click', () => {
        soundEnabled = !soundEnabled;
        if (soundEnabled) {
            soundToggleBtn.classList.remove('muted');
            soundToggleBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i>';
        } else {
            soundToggleBtn.classList.add('muted');
            soundToggleBtn.innerHTML = '<i class="fa-solid fa-volume-xmark"></i>';
        }
    });

    // Modal listeners
    shortcutBtn.addEventListener('click', () => {
        shortcutModal.classList.remove('hidden');
    });

    closeModalBtn.addEventListener('click', () => {
        shortcutModal.classList.add('hidden');
    });

    shortcutModal.addEventListener('click', (e) => {
        if (e.target === shortcutModal) {
            shortcutModal.classList.add('hidden');
        }
    });

    // Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
        // Ignore if focus is in an input field or modal close
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

        if (e.code === 'Space') {
            e.preventDefault();
            toggleStartPause();
        } else if (e.code === 'KeyL') {
            e.preventDefault();
            if (!lapBtn.disabled) {
                recordLap();
            }
        } else if (e.code === 'KeyR') {
            e.preventDefault();
            resetTimer();
        } else if (e.code === 'Escape' && !shortcutModal.classList.contains('hidden')) {
            shortcutModal.classList.add('hidden');
        }
    });

    // Initial setup
    progressCircle.style.strokeDasharray = CIRCLE_CIRCUMFERENCE;
    progressCircle.style.strokeDashoffset = CIRCLE_CIRCUMFERENCE;
});
