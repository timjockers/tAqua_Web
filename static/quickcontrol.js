async function readSetQCStates() {
    getJSON('/api/qc_states').then(states => {
        const mask = Number(states["states"]);

        document.querySelectorAll('.qc-button').forEach(btn => {
            const id = Number(btn.getAttribute('data-id'));
            const isSet = (mask & (1 << id)) !== 0;
            btn.setAttribute('data-state', isSet ? "1" : "0");
            btn.setAttribute('aria-pressed', isSet ? "true" : "false");
        });
    });
}

async function sendQCStates() {
    let mask = 0;
    document.querySelectorAll('.qc-button').forEach(btn => {
        if (btn.getAttribute('data-state') === "1") {
            mask |= 1 << Number(btn.getAttribute('data-id'));
        }
    });

    const wait = document.querySelector('.quickcontrol-popup').querySelector('.wait');

    wait.classList.remove('hidden');

    try {
        await writeJSON("/api/qc_states", { states: mask });
    } catch (error) {
        console.error('Error writing quickcontrol states: ', error);
    }

    wait.classList.add('hidden');
}


document.querySelectorAll('.qc-button').forEach(btn => {
    btn.addEventListener('click', async () => {
        const currentState = btn.getAttribute('data-state');

        let s = "0";
        if (currentState === "0") {
            btn.setAttribute('data-state', "1");
            btn.setAttribute('aria-pressed', "true");
            s = "1";
        } else {
            btn.setAttribute('data-state', "0");
            btn.setAttribute('aria-pressed', "false");
        }

        await sendQCStates();
    });
});