function updateQCImages(relayConfigs) {
    const imageSources = {
        0: 'img/no_valve.svg',
        1: 'img/magnetic_valve.svg',
        2: 'img/permanent_power.svg'
    };

    document.querySelectorAll('.qc-valve-number-container .image-container').forEach((container, id) => {
        const config = Number(relayConfigs[id]);
        const src = imageSources[config];

        if (!src) {
            container.replaceChildren();
            return;
        }

        const image = document.createElement('img');
        image.src = src;
        image.alt = ['No valve', 'Magnetic valve', 'Permanent power'][config];
        container.replaceChildren(image);
    });
}

async function initializeQCStates() {
    const relayConfigs = await getJSON('/api/relayConfig');
    updateQCImages(relayConfigs);
    let mask = 0;

    document.querySelectorAll('.qc-button').forEach(btn => {
        const id = Number(btn.getAttribute('data-id'));
        if (Number(relayConfigs[id]) === 2) {
            mask |= 1 << id;
        }
    });

    await writeJSON('/api/qc_states', { states: mask });

    document.querySelectorAll('.qc-button').forEach(btn => {
        const id = Number(btn.getAttribute('data-id'));
        const isOn = (mask & (1 << id)) !== 0;
        btn.setAttribute('data-state', isOn ? "1" : "0");
        btn.setAttribute('aria-pressed', isOn ? "true" : "false");
    });
}

async function loadQCStates() {
    const states = await getJSON('/api/qc_states');
    const mask = Number(states["states"]);

    document.querySelectorAll('.qc-button').forEach(btn => {
        const id = Number(btn.getAttribute('data-id'));
        const isOn = (mask & (1 << id)) !== 0;
        btn.setAttribute('data-state', isOn ? "1" : "0");
        btn.setAttribute('aria-pressed', isOn ? "true" : "false");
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