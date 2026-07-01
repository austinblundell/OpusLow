// Centralised input state for the game.
export class Input {
  constructor(domElement) {
    this.keys = new Set();
    this.mouseX = 0;      // -1..1 across screen
    this.mouseY = 0;      // -1..1 (up positive)
    this.charging = false;
    this.releaseRequested = false;
    this.resetRequested = false;
    this.cameraToggle = false;

    addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      this.keys.add(k);
      if (k === 'r') this.resetRequested = true;
      if (k === 'c') this.cameraToggle = true;
      if (k === ' ') { this.charging = true; e.preventDefault(); }
    });
    addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      this.keys.delete(k);
      if (k === ' ') { this.charging = false; this.releaseRequested = true; }
    });

    domElement.addEventListener('mousemove', (e) => {
      this.mouseX = (e.clientX / window.innerWidth) * 2 - 1;
      this.mouseY = -((e.clientY / window.innerHeight) * 2 - 1);
    });
    domElement.addEventListener('mousedown', (e) => {
      if (e.button === 0) this.charging = true;
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 0 && this.charging) {
        this.charging = false;
        this.releaseRequested = true;
      }
    });
    // touch support
    domElement.addEventListener('touchstart', (e) => {
      this.charging = true;
      const t = e.touches[0];
      this.mouseX = (t.clientX / window.innerWidth) * 2 - 1;
      this.mouseY = -((t.clientY / window.innerHeight) * 2 - 1);
    }, { passive: true });
    domElement.addEventListener('touchmove', (e) => {
      const t = e.touches[0];
      this.mouseX = (t.clientX / window.innerWidth) * 2 - 1;
      this.mouseY = -((t.clientY / window.innerHeight) * 2 - 1);
    }, { passive: true });
    domElement.addEventListener('touchend', () => {
      if (this.charging) { this.charging = false; this.releaseRequested = true; }
    });
  }

  consumeRelease() { const r = this.releaseRequested; this.releaseRequested = false; return r; }
  consumeReset() { const r = this.resetRequested; this.resetRequested = false; return r; }
  consumeCameraToggle() { const r = this.cameraToggle; this.cameraToggle = false; return r; }
}
