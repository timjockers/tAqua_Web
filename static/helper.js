// API
function getJSON(path) {
    return fetch(path)
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP-Error! Status: ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            return data;
        })
        .catch(error => {
            console.error("Error:", error);
            throw error;
        });
}

function writeJSON(path, data) {
    const body = typeof data === 'string' ? data : JSON.stringify(data);

    return fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: body
    })
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP-Error! Status: ${response.status}`);
            }
            return response.text();
        })
        .then(result => {
            return result;
        })
        .catch(error => {
            console.error("Error:", error);
            throw error;
        });
}


// POPUP
async function openPopup(p, resumeQuickControl = false) {
    overlay.classList.remove('overlay-hidden');
    p.classList.remove('popup-hidden');

    switch (true) {
        case p.classList.contains("quickcontrol-popup"):
            // The opened popup is the quick control popup
            const wait = p.querySelector('.wait');
            const card = p.querySelector('.popup-card');

            wait.classList.remove('hidden');
            card.classList.add('hidden');

            try {
                if (resumeQuickControl) {
                    await loadQCStates();
                } else {
                    await writeJSON("/api/mode", { mode: 1 });
                    await initializeQCStates();
                }
            } catch (error) {
                console.error('Error initializing quick control: ', error);
                closeAllPopup();
                break;
            }

            wait.classList.add('hidden');
            card.classList.remove('hidden');

            break;
        default:
            // No special handling for this popup
            break;
    }
}

async function closeAllPopup() {
    getJSON('/api/mode').then(mode => {
        const m = mode["mode"];

        switch (m) {
            case 1:
                try {
                    writeJSON("/api/qc_states", { states: 0 });
                } catch (error) {
                    console.error('Error turning all relays off: ', error);
                }

                try {
                    writeJSON("/api/mode", { mode: 0 });
                } catch (error) {
                    console.error('Error setting default mode: ', error);
                }
                break;
            default:
                // No special handling for this popup without special mode
                break;
        }
    });

    overlay.classList.add('overlay-hidden');
    document.querySelectorAll('.tpopup').forEach(p => {
        p.classList.add('popup-hidden');
    });
}
