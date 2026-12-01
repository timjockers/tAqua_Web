async function sendQCStates() {

}


document.querySelectorAll('.qc-button').forEach(btn => {
    btn.addEventListener('click', async () => {
        const currentState = btn.getAttribute('data-state');

        let s = "0";
        if (currentState === "0") {
            btn.setAttribute('data-state', "1");
            s = "1";
        } else {
            valve.setAttribute('data-state', "0");
        }

        await sendQCStates();
    });
});