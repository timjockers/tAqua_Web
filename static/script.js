// OVERLAY
const overlay = document.querySelector('.overlay');
overlay.addEventListener('click', closeAllPopup);

// SETTINGS-POPUP
const settingsButton = document.querySelector('.settings-button-container');
const settingsPopup = document.querySelector('.settings-popup');

settingsPopup.querySelector('.popup-close-button').addEventListener('click', closeAllPopup);
settingsButton.addEventListener('click', function(event) { openPopup(settingsPopup); });

// SCHEDULE-POPUP
const scheduledButton = document.querySelector('.scheduled-box');
const scheduledPopup = document.querySelector('.scheduled-popup');

scheduledPopup.querySelector('.popup-close-button').addEventListener('click', closeAllPopup);
scheduledButton.addEventListener('click', function(event) { openPopup(scheduledPopup); });

// QUICKCONTROL-POPUP
const qcButton = document.querySelector('.quick-control-box');
const qcPopup = document.querySelector('.quickcontrol-popup');

qcPopup.querySelector('.popup-close-button').addEventListener('click', closeAllPopup);
qcButton.addEventListener('click', function(event) { openPopup(qcPopup); });

// QUEUED-POPUP
const queuedButton = document.querySelector('.next-event-box.queued');
const queuedPopup = document.querySelector('.queued-popup');

queuedPopup.querySelector('.popup-close-button').addEventListener('click', closeAllPopup);
queuedButton.addEventListener('click', function(event) { openPopup(queuedPopup); });

// SCHEDULED-24H-POPUP
const scheduled24hButton = document.querySelector('.next-event-box.scheduled');
const scheduled24hPopup = document.querySelector('.scheduled-24h-popup');

scheduled24hPopup.querySelector('.popup-close-button').addEventListener('click', closeAllPopup);
scheduled24hButton.addEventListener('click', function(event) { openPopup(scheduled24hPopup); });

// LOG-POPUP
const logButton = document.querySelector('.bottom-log');
const logPopup = document.querySelector('.log-popup');

logPopup.querySelector('.popup-close-button').addEventListener('click', closeAllPopup);
logButton.addEventListener('click', function(event) { openPopup(logPopup); updateLogContent(); });

function updateLogContent() {
    fetch('/api/log')
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP-Error! Status: ${response.status}`);
            }
            return response.text();
        })
        .then(l => {
            const escapedLog = l.replace(/[&<>"']/g, char => ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            }[char]));

            logPopup.querySelector('.log-content').innerHTML = escapedLog.replace(/(\[[^\]\r\n]*\])/g, '<span class="log-time">$1</span>');
            const logScrollBox = logPopup.querySelector('.log-scroll-box');
            logScrollBox.scrollTop = logScrollBox.scrollHeight;
        })
        .catch(error => {
            console.error("Error:", error);
            throw error;
        });
}

// INITIAL SETTING MODE
document.addEventListener('DOMContentLoaded', () => {
    getJSON('/api/mode').then(conf => {
        switch (conf['mode']) {
            case 1:
                openPopup(qcPopup, true);
                break;
            default:
                // Standard, no special mode active
        }
    });
});

// RELAIS-CONFIGURATION
function loadConfig() {
    getJSON('/api/relayConfig').then(conf => {
        const valveBtns = document.querySelectorAll('.settings-valve');
        for (let v = 0; v < 8; v++) {
            valveBtns.item(v).dataset.state = conf[v];
        }
        updateQCImages(conf);
    });
}
loadConfig();

document.querySelectorAll('.settings-valve').forEach(valve => {
    valve.addEventListener('click', async () => {
        const currentState = valve.getAttribute('data-state');

        let s = "0";
        if (currentState === "0") {
            valve.setAttribute('data-state', "1");
            s = "1";
        } else if (currentState === "1") {
            valve.setAttribute('data-state', "2");
            s = "2";
        } else {
            valve.setAttribute('data-state', "0");
        }

        try {
            await writeJSON("/api/relayConfig", "{\"id\": " + valve.getAttribute('data-id') + ", \"status\": " + s + "}");
            hideStatusPopup();
            updateQCImages(await getJSON('/api/relayConfig'));
        } catch (error) {
            console.error('Error saving relay configuration: ', error);
        }
    });
});

// BTN-IRR-DURATION-CONFIGURATION
const minuteInput = document.getElementById('btn-irr-duration-m');
const secondInput = document.getElementById('btn-irr-duration-s');

let oldIrrTime = -1;

function loadBtnIrrTime() {
    getJSON('/api/buttonIrrigationTime').then(conf => {
        oldIrrTime = conf["seconds"];

        minuteInput.value = Math.floor(oldIrrTime / 60);
        secondInput.value = oldIrrTime % 60;
    });
}
loadBtnIrrTime();

function getDurationSeconds() {
    const minutes = Number(minuteInput.value || 0);
    const seconds = Number(secondInput.value || 0);

    return minutes * 60 + seconds;
}

function saveDuration() {
    const totalSeconds = getDurationSeconds();

    if (oldIrrTime != totalSeconds) {
        oldIrrTime = totalSeconds;
        writeJSON("/api/buttonIrrigationTime", JSON.stringify({
            seconds: totalSeconds
        }));
    }
}

minuteInput.addEventListener('blur', saveDuration);
secondInput.addEventListener('blur', saveDuration);
