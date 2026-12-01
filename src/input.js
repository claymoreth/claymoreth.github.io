// EMBERFALL ISLE — input.js
// Named actions, not raw keys: gameplay reads `move`, `attack`, `use`,
// `craft`, `hotbar`, `sprint`. Edge presses (attack, use, craft, hotbar)
// are queued once per press; held keys give continuous axes. Mouse
// position is tracked in canvas coordinates for aiming and placement.
(function () {
  'use strict';

  function createInput(canvas) {
    var input = {
      keys: {},           // held keys by code
      pressed: {},        // edge-pressed actions, consumed by the loop
      mouseX: 0, mouseY: 0,   // canvas coordinates
      mouseDown: false, mousePressed: false,
      _listeners: [],

      // Axis from held movement keys, normalized (diagonals are not faster).
      moveAxis: function () {
        var x = 0, y = 0;
        if (this.keys['KeyA'] || this.keys['ArrowLeft']) x -= 1;
        if (this.keys['KeyD'] || this.keys['ArrowRight']) x += 1;
        if (this.keys['KeyW'] || this.keys['ArrowUp']) y -= 1;
        if (this.keys['KeyS'] || this.keys['ArrowDown']) y += 1;
        var len = Math.sqrt(x * x + y * y);
        if (len > 1) { x /= len; y /= len; }
        return { x: x, y: y };
      },
      sprint: function () {
        return !!(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
      },
      // Edge press: true once, then cleared at the end of the frame.
      consume: function (action) {
        if (this.pressed[action]) { this.pressed[action] = false; return true; }
        return false;
      },
      endFrame: function () {
        this.pressed = {};
        this.mousePressed = false;
      }
    };

    function toCanvas(e) {
      var r = canvas.getBoundingClientRect();
      input.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
      input.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
    }

    function onKeyDown(e) {
      if (e.repeat) return;
      input.keys[e.code] = true;
      // Named discrete actions from keys.
      if (e.code === 'KeyE') input.pressed.use = true;
      if (e.code === 'KeyC') input.pressed.craft = true;
      if (e.code === 'KeyR') input.pressed.restart = true;
      if (e.code === 'KeyM') input.pressed.mute = true;
      if (e.code === 'Escape' || e.code === 'KeyP') input.pressed.pause = true;
      if (e.code === 'Enter' || e.code === 'Space') input.pressed.confirm = true;
      if (e.code === 'Digit1') input.pressed.slot1 = true;
      if (e.code === 'Digit2') input.pressed.slot2 = true;
      if (e.code === 'Digit3') input.pressed.slot3 = true;
      if (e.code === 'Digit4') input.pressed.slot4 = true;
      if (e.code === 'Digit5') input.pressed.slot5 = true;
      if (e.code === 'Digit6') input.pressed.slot6 = true;
      // Stop the page from scrolling on game keys.
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) {
        e.preventDefault();
      }
      window.AudioSys.init();
    }
    function onKeyUp(e) { input.keys[e.code] = false; }
    function onMouseMove(e) { toCanvas(e); }
    function onMouseDown(e) {
      toCanvas(e);
      if (e.button === 0) {
        input.mouseDown = true;
        input.mousePressed = true;
        input.pressed.attack = true;
      }
      window.AudioSys.init();
    }
    function onMouseUp(e) {
      if (e.button === 0) input.mouseDown = false;
    }
    function onBlur() {
      input.keys = {};
      input.mouseDown = false;
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('blur', onBlur);
    input._listeners = [onKeyDown, onKeyUp, onMouseMove, onMouseDown, onMouseUp, onBlur];
    return input;
  }

  window.createInput = createInput;
})();
