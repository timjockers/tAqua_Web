async function sendQCStates() {
    const states = [];
    document.querySelectorAll('.qc-button').forEach(btn => {
        states.push(btn.getAttribute('data-state'));
    });
    console.log(states);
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