// Preload script for Electron
// This runs in a sandboxed context with access to some Node.js APIs

// We don't need to expose anything to the renderer for this app
// The app is fully self-contained in the browser context

window.addEventListener('DOMContentLoaded', () => {
    // App is ready
    console.log('EDPT Trainer loaded');
});
