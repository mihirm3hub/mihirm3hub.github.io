// The Blender export contains one untransformed mesh with packed float attributes.
function readBust(buffer) {
  const jsonSize = new DataView(buffer).getUint32(12, true);
  const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonSize)));
  const attributes = gltf.meshes[0].primitives[0].attributes;
  function vectors(index) {
    const accessor = gltf.accessors[index];
    const view = gltf.bufferViews[accessor.bufferView];
    const start = 28 + jsonSize + (view.byteOffset || 0) + (accessor.byteOffset || 0);
    return new Float32Array(buffer, start, accessor.count * 3);
  }

  const positions = vectors(attributes.POSITION);
  const { min, max } = gltf.accessors[attributes.POSITION];
  const centre = min.map((value, i) => (value + max[i]) / 2);
  let radius = 0;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i] -= centre[0];
    const y = positions[i + 1] -= centre[1];
    const z = positions[i + 2] -= centre[2];
    radius = Math.max(radius, x*x + y*y + z*z);
  }
  return { positions, normals: vectors(attributes.NORMAL), radius: Math.sqrt(radius) };
}

function showBust(model, { positions, normals, radius }) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const width = 95, height = 57;
  const scale = (height - 2) / (2 * radius);
  const depth = new Float32Array(width * height);
  const pixels = new Uint8Array(width * height);
  const ramp = '.:-+*=%@#';
  let yaw = 0.22;
  let pitch = 0;

  function render() {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const a = Math.cos(pitch), b = Math.sin(pitch);
    depth.fill(-Infinity);
    pixels.fill(32);
    // Project the dense vertex cloud onto the character grid. Keep the
    // nearest surface in each cell and light it from the upper left.
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i], y = positions[i + 1], z = positions[i + 2];
      const rotatedZ = c*z - s*x;
      const col = Math.round(47 + (c*x + s*z) * scale / 0.6);
      const row = Math.round(28 - (a*y - b*rotatedZ) * scale);
      const index = row * width + col;
      const distance = b*y + a*rotatedZ;
      if (distance <= depth[index]) continue;
      depth[index] = distance;

      const nx = normals[i], ny = normals[i + 1], nz = normals[i + 2];
      const normalZ = c*nz - s*nx;
      const light = -0.48*(c*nx + s*nz) + 0.56*(a*ny - b*normalZ)
        + 0.67*(b*ny + a*normalZ);
      pixels[index] = ramp.charCodeAt(Math.round(8 - 8 * Math.max(0, light)));
    }
    const lines = [];
    for (let i = 0; i < pixels.length; i += width) {
      lines.push(String.fromCharCode(...pixels.subarray(i, i + width)).trimEnd());
    }
    model.textContent = lines.join('\n');
  }

  let visible = false;
  let drag = null;
  let timer;
  function updateMotion() {
    clearInterval(timer);
    if (!drag && !reducedMotion.matches && visible && !document.hidden) {
      timer = setInterval(() => {
        yaw += Math.PI / 288;
        render();
      }, 1000 / 18);
    }
  }

  model.classList.add('interactive');
  model.addEventListener('pointerdown', event => {
    if (drag || event.button !== 0 || !event.isPrimary) return;
    model.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY,
      scale: Math.PI / model.clientWidth };
    updateMotion();
  });
  model.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    yaw += (event.clientX - drag.x) * drag.scale;
    pitch += (event.clientY - drag.y) * drag.scale;
    drag.x = event.clientX;
    drag.y = event.clientY;
    render();
  });
  // Capture ends on release or cancellation, including outside the model.
  model.addEventListener('lostpointercapture', event => {
    if (event.pointerId !== drag?.id) return;
    drag = null;
    updateMotion();
  });
  reducedMotion.addEventListener('change', updateMotion);
  document.addEventListener('visibilitychange', updateMotion);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updateMotion();
  }).observe(model);
  render();
  updateMotion();
}


const model = document.querySelector('#model');
// Direct file previews cannot fetch local binary files. Keep the still visible.
if (location.protocol !== 'file:') {
  fetch(model.dataset.src)
    .then(response => {
      if (!response.ok) throw new Error('Model HTTP ' + response.status);
      return response.arrayBuffer();
    })
    .then(buffer => showBust(model, readBust(buffer)))
    .catch(error => console.warn('Using the static ASCII view.', error));
}
