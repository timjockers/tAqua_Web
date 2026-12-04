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
    try {
        const mode = await getJSON('/api/mode');

        if (mode["mode"] === 1) {
            const p = document.querySelector('.quickcontrol-popup');
            const wait = p.querySelector('.wait');
            const card = p.querySelector('.popup-card');

            wait.classList.remove('hidden');
            card.classList.add('hidden');

            await writeJSON("/api/qc_states", { states: 0 });
            await new Promise(resolve => setTimeout(resolve, 250));
            await writeJSON("/api/mode", { mode: 0 });

            wait.classList.add('hidden');
            card.classList.remove('hidden');
        }
    } catch (error) {
        console.error('Error closing popup: ', error);
        return;
    }

    overlay.classList.add('overlay-hidden');
    document.querySelectorAll('.tpopup').forEach(p => {
        p.classList.add('popup-hidden');
    });
}
