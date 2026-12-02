async function sendQCStates() {
    let mask = 0;
    document.querySelectorAll('.qc-button').forEach(btn => {
        if (btn.getAttribute('data-state') === "1") {
            mask |= 1 << Number(btn.getAttribute('data-id'));
        }
    });
    console.log(`0b${mask.toString(2).padStart(8, '0')}`, mask);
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